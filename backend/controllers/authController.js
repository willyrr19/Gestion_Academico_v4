const pool = require('../config/database');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');

// Utilidad: verificar si una tabla existe en la base actual
const tableExists = async (tableName) => {
  try {
    const [rows] = await pool.execute(
      'SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = ? AND table_name = ? LIMIT 1',
      [process.env.DB_NAME, tableName]
    );
    return rows[0]?.cnt > 0;
  } catch (_) {
    return false;
  }
};

// Asegurar tabla de registro de accesos
const ensureAccessLogTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS usuario_acceso (
        id_acceso INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NOT NULL,
        tipo_usuario VARCHAR(20) NOT NULL,
        fecha_acceso DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_persona (id_persona),
        INDEX idx_fecha (fecha_acceso)
      ) ENGINE=InnoDB;
    `);
  } catch (_) {
    // evitar romper el flujo de login por fallo de auditoría
  }
};

// Asegurar tabla de intentos fallidos
const ensureFailedLoginTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS usuario_login_intento (
        id_intento INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NULL,
        tipo_usuario VARCHAR(20) NOT NULL,
        identificador VARCHAR(100) NOT NULL,
        motivo VARCHAR(20) NOT NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        ip VARCHAR(64) NULL,
        INDEX idx_persona (id_persona),
        INDEX idx_fecha (fecha)
      ) ENGINE=InnoDB;
    `);
  } catch (_) {
    // no bloquear por auditoría
  }
};

const logFailedAttempt = async ({ id_persona = null, tipo_usuario, identificador, motivo, ip = null }) => {
  try {
    await ensureFailedLoginTable();
    await pool.execute(
      'INSERT INTO usuario_login_intento (id_persona, tipo_usuario, identificador, motivo, ip) VALUES (?, ?, ?, ?, ?)',
      [id_persona, tipo_usuario, identificador, motivo, ip]
    );
  } catch (e) {
    // silenciar errores de logging
    console.warn('No se pudo registrar intento fallido:', e.message);
  }
};

exports.login = async (req, res) => {
  try {
    const { documento, password, tipoUsuario } = req.body;

    // Validación mínima
    if (!documento || !password) {
      return res.json({
        success: false,
        code: 'datos_faltantes',
        title: 'Error de autenticación',
        error: 'Debe ingresar documento/usuario y contraseña.',
        solutions: [
          'Verificar credenciales',
          'Contactar al administrador'
        ]
      });
    }

  // Buscar usuario por documento o username, adaptando columnas de password según esquema
  let userRows;
  try {
    const [colsPwd] = await pool.execute(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = ? AND table_name = 'usuario' AND column_name IN ('password','password_hash')`,
      [process.env.DB_NAME]
    );
    const hasPwd = colsPwd.some(c => (c.column_name || '').toLowerCase() === 'password');
    const hasPwdHash = colsPwd.some(c => (c.column_name || '').toLowerCase() === 'password_hash');
    const pwdCols = [hasPwd ? 'u.password' : null, hasPwdHash ? 'u.password_hash' : null].filter(Boolean).join(', ');
    const selectUser = `SELECT u.id_usuario, u.username, u.activo, u.id_persona${pwdCols ? ', ' + pwdCols : ''},
              p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido, p.numero_identificacion
       FROM usuario u
       INNER JOIN persona p ON u.id_persona = p.id_persona
       WHERE (p.numero_identificacion = ? OR u.username = ?)
       LIMIT 1`;
    [userRows] = await pool.execute(selectUser, [documento, documento]);

    if ((!userRows || userRows.length === 0) && tipoUsuario === 'administrador') {
      const fallbackDoc = process.env.DEFAULT_ADMIN_DOC;
      if (fallbackDoc && documento === fallbackDoc) {
        const selectAdmin = `SELECT u.id_usuario, u.username, u.activo, u.id_persona${pwdCols ? ', ' + pwdCols : ''},
                p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido, p.numero_identificacion
         FROM usuario u
         INNER JOIN persona p ON u.id_persona = p.id_persona
         WHERE u.username = ?
         LIMIT 1`;
        const [adminRows] = await pool.execute(selectAdmin, ['admin']);
        userRows = adminRows;
      }
    }
  } catch (dbErr) {
    throw dbErr;
  }

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || null;

    if (!userRows || userRows.length === 0) {
      // Intento fallido: usuario no existe
      await logFailedAttempt({ tipo_usuario: tipoUsuario, identificador: documento, motivo: 'no_existe', ip });
      return res.json({
        success: false,
        code: 'no_existe',
        title: 'Error de autenticación',
        error: 'El usuario no está registrado en el sistema.',
        solutions: [
          'Verificar credenciales',
          'Contactar al administrador',
          'Solicitar registro o asignación de roles adecuados'
        ]
      });
    }

    const usuario = userRows[0];

    if (!usuario.activo) {
      await logFailedAttempt({ id_persona: usuario.id_persona, tipo_usuario: tipoUsuario, identificador: documento, motivo: 'inactivo', ip });
      return res.json({
        success: false,
        code: 'inactivo',
        title: 'Acceso denegado',
        error: 'La cuenta está desactivada.',
        solutions: [
          'Contactar al administrador'
        ]
      });
    }

    // Verificar contraseña
    let okPassword = false;
    const storedHash = usuario.password_hash || usuario.password || null;
    const isBcrypt = storedHash ? /^\$2[aby]\$/.test(storedHash) : false;
    if (storedHash) {
      if (isBcrypt) {
        okPassword = await bcrypt.compare(password, storedHash);
      } else if (usuario.password) {
        okPassword = password === usuario.password;
      }
    }
    if (!okPassword) {
      await logFailedAttempt({ id_persona: usuario.id_persona, tipo_usuario: tipoUsuario, identificador: documento, motivo: 'incorrectas', ip });
      return res.json({
        success: false,
        code: 'incorrectas',
        title: 'Error de autenticación',
        error: 'Las credenciales ingresadas son incorrectas.',
        solutions: [
          'Verificar credenciales',
          'Recuperar contraseña',
          'Contactar al administrador'
        ]
      });
    }

    // Si la contraseña era texto plano y coincidió, migrar a bcrypt de forma transparente
    try {
      if (okPassword && !isBcrypt) {
        const hashed = await bcrypt.hash(password, 10);
        // Detectar columnas disponibles para guardar hash
        const [colsPwd] = await pool.execute(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = ? AND table_name = 'usuario' AND column_name IN ('password','password_hash')`,
          [process.env.DB_NAME]
        );
        const hasPwd = colsPwd.some(c => (c.column_name || '').toLowerCase() === 'password');
        const hasPwdHash = colsPwd.some(c => (c.column_name || '').toLowerCase() === 'password_hash');
        if (hasPwdHash) {
          await pool.execute('UPDATE usuario SET password_hash = ? WHERE id_usuario = ?', [hashed, usuario.id_usuario]);
        } else if (hasPwd) {
          await pool.execute('UPDATE usuario SET password = ? WHERE id_usuario = ?', [hashed, usuario.id_usuario]);
        }
      }
    } catch (_) {
      // no bloquear login por fallo de migración
    }

    // Cargar roles del usuario
    let roleRows;
    try {
      [roleRows] = await pool.execute(
        `SELECT r.nombre FROM rol r
         INNER JOIN usuario u ON r.id_rol = u.id_rol AND u.id_usuario = ?
         UNION
         SELECT r2.nombre FROM rol r2
         INNER JOIN usuario_rol ur ON r2.id_rol = ur.id_rol
         WHERE ur.id_usuario = ?`,
        [usuario.id_usuario, usuario.id_usuario]
      );
    } catch (_) {
      roleRows = [];
    }

    const roles = (roleRows || []).map(r => (r.nombre || '').toLowerCase());
    let effectiveTipo = tipoUsuario || null;
    if (!effectiveTipo) {
      if (roles.includes('admin')) effectiveTipo = 'admin';
      else if (roles.includes('docente')) effectiveTipo = 'docente';
      else if (roles.includes('estudiante')) effectiveTipo = 'estudiante';
      else effectiveTipo = null;
    }
    const requeridoDb = effectiveTipo && effectiveTipo.toLowerCase() === 'administrador' ? 'admin' : (effectiveTipo ? effectiveTipo.toLowerCase() : '');

    if (tipoUsuario && requeridoDb && !roles.includes(requeridoDb)) {
      await logFailedAttempt({ id_persona: usuario.id_persona, tipo_usuario: tipoUsuario, identificador: documento, motivo: 'perfil_no_autorizado', ip });
      return res.json({
        success: false,
        code: 'perfil_no_autorizado',
        title: 'Acceso denegado',
        error: 'El rol asignado no tiene permisos para esta acción.',
        solutions: [
          'Solicitar asignación de roles adecuados',
          'Contactar al administrador',
          'Seleccionar el tipo de usuario correcto al acceder'
        ]
      });
    }

    // Construir respuesta y enriquecer con datos académicos si aplica
    const nombreCompleto = `${usuario.primer_nombre} ${usuario.segundo_nombre || ''} ${usuario.primer_apellido} ${usuario.segundo_apellido || ''}`.trim();
    let curso = null;
    let id_matricula = null;
    let id_grado = null;

    let id_estudiante_res = null;
    if (effectiveTipo === 'estudiante' && (await tableExists('estudiante'))) {
      try {
        const [estRows] = await pool.execute(
          `SELECT e.id_estudiante
           FROM estudiante e
           WHERE e.id_persona = ? AND e.activo = 1
           LIMIT 1`,
          [usuario.id_persona]
        );
        if (estRows.length) {
          const id_estudiante = estRows[0].id_estudiante;
          id_estudiante_res = id_estudiante;
          const [matRows] = await pool.execute(
            `SELECT m.id_matricula, c.grupo, g.nombre as grado, g.id_grado
             FROM matricula m
             LEFT JOIN curso c ON m.id_curso = c.id_curso
             LEFT JOIN grado g ON c.id_grado = g.id_grado
             WHERE m.id_estudiante = ?
               AND m.id_estado_matricula = 1
               AND m.anio_lectivo = YEAR(CURDATE())
             LIMIT 1`,
            [id_estudiante]
          );
          if (matRows.length) {
            curso = `${matRows[0].grado} ${matRows[0].grupo}`;
            id_matricula = matRows[0].id_matricula;
            id_grado = matRows[0].id_grado;
          }
        }
      } catch (e) {
        // no bloquear si no hay datos académicos
      }
    }

    // Registrar último acceso
    try {
      await pool.execute('UPDATE usuario SET fecha_ultimo_acceso = NOW() WHERE id_usuario = ?', [usuario.id_usuario]);
    } catch (_) {}

    // Registrar acceso
    try {
      await ensureAccessLogTable();
      await pool.execute(
        'INSERT INTO usuario_acceso (id_persona, tipo_usuario) VALUES (?, ?)',
        [usuario.id_persona, effectiveTipo]
      );
    } catch (_) {}

    const token = jwt.sign({
      sub: usuario.id_usuario,
      persona: usuario.id_persona,
      documento: usuario.numero_identificacion,
      roles,
      tipo: effectiveTipo
    }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '8h' });

    return res.json({
      success: true,
      token,
      usuario: {
        id: usuario.id_usuario,
        nombre: nombreCompleto,
        documento: usuario.numero_identificacion,
        tipo: effectiveTipo,
        curso,
        id_estudiante: id_estudiante_res,
        id_matricula,
        id_grado
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ success: false, error: 'Error en el servidor' });
  }
};
