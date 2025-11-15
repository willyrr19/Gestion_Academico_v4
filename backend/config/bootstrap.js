const pool = require('./database');

const columnExists = async (table, column) => {
  try {
    const [rows] = await pool.execute(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
    return rows.length > 0;
  } catch (_) {
    return false;
  }
};

// Crea las tablas núcleo mínimas para permitir login de administrador
const ensureCoreTables = async () => {
  // Tabla tipo_identificacion (por compatibilidad con esquemas existentes)
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS tipo_identificacion (
      id_tipo_identificacion INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      UNIQUE KEY uk_nombre (nombre)
    ) ENGINE=InnoDB;
  `);

  // Tabla persona
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS persona (
      id_persona INT AUTO_INCREMENT PRIMARY KEY,
      numero_identificacion VARCHAR(50) NOT NULL,
      primer_nombre VARCHAR(100) NOT NULL,
      segundo_nombre VARCHAR(100) NULL,
      primer_apellido VARCHAR(100) NOT NULL,
      segundo_apellido VARCHAR(100) NULL,
      email VARCHAR(150) NULL,
      INDEX idx_doc (numero_identificacion)
    ) ENGINE=InnoDB;
  `);

  // Tabla rol (se espera id_rol=1 para admin)
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS rol (
      id_rol INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      UNIQUE KEY uk_nombre (nombre)
    ) ENGINE=InnoDB;
  `);

  // Tabla usuario
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS usuario (
      id_usuario INT AUTO_INCREMENT PRIMARY KEY,
      id_persona INT NOT NULL,
      id_rol INT NOT NULL,
      username VARCHAR(100) NOT NULL,
      password_hash VARCHAR(255) NULL,
      activo TINYINT(1) DEFAULT 1,
      fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
      fecha_ultimo_acceso DATETIME NULL,
      UNIQUE KEY uk_username (username),
      INDEX idx_persona (id_persona),
      CONSTRAINT fk_usuario_persona FOREIGN KEY (id_persona) REFERENCES persona(id_persona),
      CONSTRAINT fk_usuario_rol FOREIGN KEY (id_rol) REFERENCES rol(id_rol)
    ) ENGINE=InnoDB;
  `);

  // Tabla usuario_rol (multirol opcional)
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS usuario_rol (
      id_usuario INT NOT NULL,
      id_rol INT NOT NULL,
      PRIMARY KEY (id_usuario, id_rol)
    ) ENGINE=InnoDB;
  `);
};

// Inserta un rol admin (id_rol=1) y un usuario administrador por defecto si no existen
const ensureDefaultAdmin = async () => {
  // Crear rol admin con id 1 si no existe
  await pool.execute(`
    INSERT INTO rol (id_rol, nombre)
    VALUES (1, 'admin')
    ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);
  `);

  // Verificar si ya hay usuario admin
  const [existing] = await pool.execute('SELECT u.id_usuario FROM usuario u WHERE u.username = ? LIMIT 1', ['admin']);
  if (existing.length > 0) {
    // Asegurar contraseña si falta en esquemas existentes
    try {
      const defaultPwd = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2025!';
      const bcrypt = require('bcrypt');
      const hashed = await bcrypt.hash(defaultPwd, 10);
      const hasPasswordCol = await columnExists('usuario', 'password');
      const hasPasswordHashCol = await columnExists('usuario', 'password_hash');
      if (hasPasswordCol) {
        await pool.execute(
          "UPDATE usuario SET password = COALESCE(NULLIF(password, ''), ?) WHERE username = 'admin'",
          [hashed]
        );
      } else if (hasPasswordHashCol) {
        await pool.execute(
          "UPDATE usuario SET password_hash = COALESCE(NULLIF(password_hash, ''), ?) WHERE username = 'admin'",
          [hashed]
        );
      }
      console.log('🔑 Usuario admin listo: username="admin" password="' + defaultPwd + '"');
    } catch (_) {}
    return; // ya existe
  }

  // Crear persona básica para el admin
  const [pExist] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', ['admin']);
  let personaId = pExist.length ? pExist[0].id_persona : null;
  if (!personaId) {
    // Construir INSERT dinámico para ajustarse a esquemas con columnas NOT NULL
    const cols = ['numero_identificacion', 'primer_nombre', 'primer_apellido'];
    const vals = ['admin', 'Admin', 'Principal'];

    // Asegurar tipo_identificacion por compatibilidad (usar un id existente o crear uno)
    if (await columnExists('persona', 'id_tipo_identificacion')) {
      let tipoId = null;
      try {
        const [rows] = await pool.execute('SELECT id_tipo_identificacion FROM tipo_identificacion LIMIT 1');
        if (rows.length) tipoId = rows[0].id_tipo_identificacion;
      } catch (_) {}
      if (!tipoId) {
        try {
          const [ins] = await pool.execute('INSERT INTO tipo_identificacion (nombre) VALUES (?)', ['CC']);
          tipoId = ins.insertId;
        } catch (_) {
          tipoId = 1; // último recurso
        }
      }
      cols.push('id_tipo_identificacion');
      vals.push(tipoId);
    }
    // Asegurar sexo si existe columna (usar id 1 por defecto)
    if (await columnExists('persona', 'id_sexo')) {
      let sexoId = 1;
      try {
        const [rows] = await pool.execute('SELECT id_sexo FROM sexo ORDER BY id_sexo ASC LIMIT 1');
        if (rows.length) sexoId = rows[0].id_sexo;
      } catch (_) {}
      cols.push('id_sexo');
      vals.push(sexoId);
    }
    // Asegurar país de nacimiento si existe columna (usar id 1 por defecto)
    if (await columnExists('persona', 'id_pais_nacimiento')) {
      let paisId = 1;
      try {
        const [rows] = await pool.execute('SELECT id_pais FROM pais ORDER BY id_pais ASC LIMIT 1');
        if (rows.length) paisId = rows[0].id_pais;
      } catch (_) {}
      cols.push('id_pais_nacimiento');
      vals.push(paisId);
    }
    // Campos adicionales comunes
    if (await columnExists('persona', 'segundo_nombre')) { cols.push('segundo_nombre'); vals.push(null); }
    if (await columnExists('persona', 'segundo_apellido')) { cols.push('segundo_apellido'); vals.push(null); }
    if (await columnExists('persona', 'fecha_nacimiento')) { cols.push('fecha_nacimiento'); vals.push('1970-01-01'); }
    if (await columnExists('persona', 'direccion')) { cols.push('direccion'); vals.push(''); }
    if (await columnExists('persona', 'barrio')) { cols.push('barrio'); vals.push(''); }
    if (await columnExists('persona', 'telefono')) { cols.push('telefono'); vals.push(''); }
    if (await columnExists('persona', 'email')) { cols.push('email'); vals.push('admin@example.local'); }

    const placeholders = cols.map(() => '?').join(', ');
    const sql = `INSERT INTO persona (${cols.join(', ')}) VALUES (${placeholders})`;
    const [res] = await pool.execute(sql, vals);
    personaId = res.insertId;
  }

  // Crear usuario admin activo con rol 1
  await pool.execute(
    'INSERT INTO usuario (id_persona, id_rol, username, activo) VALUES (?, ?, ?, ?)',
    [personaId, 1, 'admin', 1]
  );

  // Asignar una contraseña por defecto si la columna existe y está vacía
  try {
    const defaultPwd = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2025!';
    const bcrypt = require('bcrypt');
    const hashed = await bcrypt.hash(defaultPwd, 10);

    const hasPasswordCol = await columnExists('usuario', 'password');
    const hasPasswordHashCol = await columnExists('usuario', 'password_hash');

    if (hasPasswordCol) {
      await pool.execute(
        "UPDATE usuario SET password = ? WHERE username = 'admin' AND (password IS NULL OR password = '')",
        [hashed]
      );
    } else if (hasPasswordHashCol) {
      await pool.execute(
        "UPDATE usuario SET password_hash = ? WHERE username = 'admin' AND (password_hash IS NULL OR password_hash = '')",
        [hashed]
      );
    }

    console.log('🔑 Usuario admin creado/actualizado: username="admin" password="' + defaultPwd + '"');
  } catch (_) {
    // no bloquear el bootstrap por la asignación de contraseña
  }
};

// Asegura un usuario administrador con username = documento indicado en DEFAULT_ADMIN_DOC
const ensureAdminByDoc = async () => {
  const adminDoc = process.env.DEFAULT_ADMIN_DOC;
  if (!adminDoc) return;

  // ¿Existe ya el usuario con ese username?
  const [uExisting] = await pool.execute(
    'SELECT id_usuario, id_persona FROM usuario WHERE username = ? LIMIT 1',
    [adminDoc]
  );

  let personaId = null;
  if (uExisting.length > 0) {
    personaId = uExisting[0].id_persona;
  } else {
    // Buscar o crear persona por documento
    const [pExisting] = await pool.execute(
      'SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1',
      [adminDoc]
    );
    if (pExisting.length > 0) {
      personaId = pExisting[0].id_persona;
    } else {
      // Asegurar tipo_identificacion básico (CC)
      let tipoId = null;
      if (await columnExists('persona', 'id_tipo_identificacion')) {
        try {
          const [rows] = await pool.execute('SELECT id_tipo_identificacion FROM tipo_identificacion WHERE nombre = ? LIMIT 1', ['CC']);
          if (rows.length) tipoId = rows[0].id_tipo_identificacion;
        } catch (_) {}
        if (!tipoId) {
          try {
            const [ins] = await pool.execute('INSERT INTO tipo_identificacion (nombre) VALUES (?)', ['CC']);
            tipoId = ins.insertId;
          } catch (_) {
            tipoId = 1;
          }
        }
      }

      const cols = ['numero_identificacion', 'primer_nombre', 'primer_apellido'];
      const vals = [adminDoc, 'Admin', 'Sistema'];
      if (tipoId != null) { cols.push('id_tipo_identificacion'); vals.push(tipoId); }
      if (await columnExists('persona', 'email')) { cols.push('email'); vals.push('admin@example.local'); }
      if (await columnExists('persona', 'segundo_nombre')) { cols.push('segundo_nombre'); vals.push(null); }
      if (await columnExists('persona', 'segundo_apellido')) { cols.push('segundo_apellido'); vals.push(null); }

      const placeholders = cols.map(() => '?').join(', ');
      const sql = `INSERT INTO persona (${cols.join(', ')}) VALUES (${placeholders})`;
      const [res] = await pool.execute(sql, vals);
      personaId = res.insertId;
    }

    // Asegurar rol admin
    const [adminRoleRows] = await pool.execute('SELECT id_rol FROM rol WHERE nombre = ? LIMIT 1', ['admin']);
    let adminRoleId;
    if (adminRoleRows.length === 0) {
      const [roleInsert] = await pool.execute('INSERT INTO rol (nombre, descripcion) VALUES (?, ?)', ['admin', 'Administrador del sistema']);
      adminRoleId = roleInsert.insertId;
    } else {
      adminRoleId = adminRoleRows[0].id_rol;
    }

    // Crear usuario vinculado
    const [userInsert] = await pool.execute(
      'INSERT INTO usuario (id_persona, id_rol, username, activo) VALUES (?, ?, ?, ?)',
      [personaId, adminRoleId, adminDoc, 1]
    );

    // Multirol (si existe tabla)
    try {
      await pool.execute('INSERT INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [userInsert.insertId, adminRoleId]);
    } catch (_) {}
  }

  // Asignar/asegurar contraseña por defecto
  try {
    const defaultPwd = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2025!';
    const bcrypt = require('bcrypt');
    const hashed = await bcrypt.hash(defaultPwd, 10);
    const hasPasswordCol = await columnExists('usuario', 'password');
    const hasPasswordHashCol = await columnExists('usuario', 'password_hash');
    if (hasPasswordCol) {
      await pool.execute(
        "UPDATE usuario SET password = COALESCE(NULLIF(password, ''), ?) WHERE username = ?",
        [hashed, adminDoc]
      );
    } else if (hasPasswordHashCol) {
      await pool.execute(
        "UPDATE usuario SET password_hash = COALESCE(NULLIF(password_hash, ''), ?) WHERE username = ?",
        [hashed, adminDoc]
      );
    }
    console.log(`🔑 Admin por documento asegurado: username="${adminDoc}" password="${defaultPwd}"`);
  } catch (_) {}
};

exports.bootstrap = async () => {
  try {
    await ensureCoreTables();
    await ensureDefaultAdmin();
    await ensureAdminByDoc();
    console.log('🧰 Bootstrap DB: tablas núcleo y usuario admin listos');
  } catch (e) {
    console.warn('Bootstrap DB: no se pudo completar:', e.message);
  }
};