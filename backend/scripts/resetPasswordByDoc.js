const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), override: true });

const pool = require('../config/database');
const bcrypt = require('bcrypt');

function genPassword(length = 12) {
  const upp = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const low = 'abcdefghijkmnopqrstuvwxyz';
  const num = '23456789';
  const sym = '@#$%!?*';
  const sets = [upp, low, num, sym];
  let pwd = sets.map(s => s[Math.floor(Math.random() * s.length)]).join('');
  const all = sets.join('');
  while (pwd.length < length) {
    pwd += all[Math.floor(Math.random() * all.length)];
  }
  return pwd.split('').sort(() => Math.random() - 0.5).join('');
}

// Nota: algunos entornos han fallado con SHOW COLUMNS LIKE
// Para evitar falsos negativos, intentaremos actualizar primero 'password'
// y, si falla, probamos con 'password_hash'.

async function main() {
  const doc = process.argv[2] || process.env.DEFAULT_ADMIN_DOC;
  if (!doc) {
    console.error('Uso: node backend/scripts/resetPasswordByDoc.js <documento>');
    process.exit(1);
  }

  // Buscar usuario por documento o por username
  let user;
  const [rows] = await pool.execute(
    `SELECT u.id_usuario, u.username
     FROM usuario u
     INNER JOIN persona p ON p.id_persona = u.id_persona
     WHERE p.numero_identificacion = ? OR u.username = ?
     LIMIT 1`,
    [doc, doc]
  );
  if (rows && rows.length) {
    user = rows[0];
  } else if ((process.env.DEFAULT_ADMIN_DOC || '') === doc) {
    const [adminRows] = await pool.execute(
      `SELECT id_usuario, username FROM usuario WHERE username = 'admin' LIMIT 1`
    );
    if (adminRows && adminRows.length) {
      user = adminRows[0];
    }
  }

  if (!user) {
    console.error(`No se encontró usuario para documento/username: ${doc}`);
    process.exit(2);
  }

  const plain = genPassword(12);
  const hashed = await bcrypt.hash(plain, 10);

  // Intentar actualizar columna 'password'; si falla, intentar 'password_hash'
  let updated = false;
  try {
    await pool.execute('UPDATE usuario SET password = ? WHERE id_usuario = ?', [hashed, user.id_usuario]);
    updated = true;
  } catch (e) {
    try {
      await pool.execute('UPDATE usuario SET password_hash = ? WHERE id_usuario = ?', [hashed, user.id_usuario]);
      updated = true;
    } catch (e2) {
      console.error('No se pudo actualizar ninguna columna de contraseña (password/password_hash).');
      console.error('Error password:', e.message);
      console.error('Error password_hash:', e2.message);
      process.exit(3);
    }
  }

  console.log(`Documento/username solicitado: ${doc}`);
  console.log(`Usuario afectado: ${user.username}`);
  console.log(`Contraseña temporal: ${plain}`);
}

main().then(() => process.exit(0)).catch(err => {
  console.error('Error al restablecer contraseña:', err);
  process.exit(1);
});