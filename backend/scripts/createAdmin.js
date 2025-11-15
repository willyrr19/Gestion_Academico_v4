const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const bcrypt = require('bcrypt');
const pool = require('../config/database');

async function columnExists(table, column) {
  try {
    const [rows] = await pool.execute('SHOW COLUMNS FROM ' + table + ' LIKE ?', [column]);
    return rows.length > 0;
  } catch (_) { return false; }
}

async function ensureRoleAdmin() {
  let roleId = null;
  const [rows] = await pool.execute('SELECT id_rol FROM rol WHERE nombre = ? LIMIT 1', ['admin']);
  if (rows.length) roleId = rows[0].id_rol;
  else {
    const [res] = await pool.execute('INSERT INTO rol (nombre) VALUES (?)', ['admin']);
    roleId = res.insertId;
  }
  return roleId;
}

async function ensureTipoIdentificacion() {
  // Try to pick any existing tipo_identificacion; otherwise create 'CC'
  try {
    const [rows] = await pool.execute('SELECT id_tipo_identificacion FROM tipo_identificacion LIMIT 1');
    if (rows.length) return rows[0].id_tipo_identificacion;
  } catch (_) {}
  try {
    const [res] = await pool.execute('INSERT INTO tipo_identificacion (nombre) VALUES (?)', ['CC']);
    return res.insertId;
  } catch (_) { return 1; }
}

async function main() {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.findIndex(a => a === '--' + name);
    return i >= 0 ? args[i + 1] : null;
  };
  const documento = getArg('doc') || process.env.DEFAULT_ADMIN_DOC || 'admin';
  const password = getArg('password') || process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2025!';

  const roleId = await ensureRoleAdmin();

  // Ensure persona
  let personaId = null;
  const [pRows] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', [documento]);
  if (pRows.length) personaId = pRows[0].id_persona;
  else {
    const cols = ['numero_identificacion', 'primer_nombre', 'primer_apellido'];
    const vals = [documento, 'Admin', 'Sistema'];
    if (await columnExists('persona', 'id_tipo_identificacion')) {
      const tipoId = await ensureTipoIdentificacion();
      cols.push('id_tipo_identificacion'); vals.push(tipoId);
    }
    if (await columnExists('persona', 'email')) { cols.push('email'); vals.push('admin@example.local'); }
    const placeholders = cols.map(() => '?').join(', ');
    const sql = `INSERT INTO persona (${cols.join(', ')}) VALUES (${placeholders})`;
    const [res] = await pool.execute(sql, vals);
    personaId = res.insertId;
  }

  // Ensure usuario by username = documento
  const [uRows] = await pool.execute('SELECT id_usuario FROM usuario WHERE username = ? LIMIT 1', [documento]);
  let usuarioId = null;
  if (uRows.length) usuarioId = uRows[0].id_usuario;
  else {
    const [res] = await pool.execute('INSERT INTO usuario (id_persona, id_rol, username, activo) VALUES (?, ?, ?, ?)', [personaId, roleId, documento, 1]);
    usuarioId = res.insertId;
  }

  const hashed = await bcrypt.hash(password, 10);
  const hasPwdCol = await columnExists('usuario', 'password');
  const hasPwdHashCol = await columnExists('usuario', 'password_hash');
  if (hasPwdHashCol) {
    await pool.execute('UPDATE usuario SET password_hash = ? WHERE id_usuario = ?', [hashed, usuarioId]);
  } else if (hasPwdCol) {
    await pool.execute('UPDATE usuario SET password = ? WHERE id_usuario = ?', [hashed, usuarioId]);
  }

  // Multirol optional
  try {
    await pool.execute('INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [usuarioId, roleId]);
  } catch (_) {}

  console.log(`Admin creado/asegurado: username/documento=${documento}`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

