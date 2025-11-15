const pool = require('../config/database');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

// ==================== ROLES ====================

exports.getRoles = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM rol ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener roles' });
  }
};

exports.crearRol = async (req, res) => {
  try {
    const { nombre, activo } = req.body;
    
    const [result] = await pool.execute(
      'INSERT INTO rol (nombre, activo) VALUES (?, ?)',
      [nombre, activo || 1]
    );
    
    res.json({
      success: true,
      message: 'Rol creado correctamente',
      id_rol: result.insertId
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al crear rol' 
    });
  }
};

exports.actualizarRol = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, activo } = req.body;
    
    await pool.execute(
      'UPDATE rol SET nombre = ?, activo = ? WHERE id_rol = ?',
      [nombre, activo, id]
    );
    
    res.json({
      success: true,
      message: 'Rol actualizado correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al actualizar rol' 
    });
  }
};

exports.eliminarRol = async (req, res) => {
  try {
    const { id } = req.params;
    
    await pool.execute(
      'DELETE FROM rol WHERE id_rol = ?',
      [id]
    );
    
    res.json({
      success: true,
      message: 'Rol eliminado correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al eliminar rol' 
    });
  }
};

// ==================== PERMISOS ====================

exports.getPermisosPorRol = async (req, res) => {
  try {
    const { idRol } = req.params;
    
    const [rows] = await pool.execute(
      'SELECT * FROM permiso_rol WHERE id_rol = ? ORDER BY modulo',
      [idRol]
    );
    
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener permisos' });
  }
};

exports.guardarPermiso = async (req, res) => {
  try {
    const { id_rol, modulo, crear, consultar, actualizar, eliminar, retornar } = req.body;
    
    await pool.execute(
      `INSERT INTO permiso_rol 
       (id_rol, modulo, crear, consultar, actualizar, eliminar, retornar)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         crear = VALUES(crear),
         consultar = VALUES(consultar),
         actualizar = VALUES(actualizar),
         eliminar = VALUES(eliminar),
         retornar = VALUES(retornar)`,
      [id_rol, modulo, crear || 0, consultar || 0, actualizar || 0, eliminar || 0, retornar || 0]
    );
    
    res.json({
      success: true,
      message: 'Permiso guardado correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al guardar permiso' 
    });
  }
};

// ==================== USUARIOS ====================

// Helper: asegurar tabla usuario_rol para multi-rol
const ensureUsuarioRolTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS usuario_rol (
        id_usuario INT NOT NULL,
        id_rol INT NOT NULL,
        PRIMARY KEY (id_usuario, id_rol)
      ) ENGINE=InnoDB;
    `);
  } catch (_) {
    // Ignorar fallos silenciosamente para no romper flujos
  }
};

const getOrCreateAdminRole = async () => {
  const [roles] = await pool.execute('SELECT id_rol FROM rol WHERE LOWER(nombre) = "admin" LIMIT 1');
  if (roles.length) return roles[0].id_rol;
  const [ins] = await pool.execute('INSERT INTO rol (nombre, activo) VALUES ("admin", 1)');
  return ins.insertId;
};

exports.bootstrapAdmin = async (req, res) => {
  try {
    await ensureUsuarioRolTable();
    const adminRoleId = await getOrCreateAdminRole();
    const [existing] = await pool.execute(
      `SELECT COUNT(*) as cnt FROM usuario_rol ur 
       INNER JOIN rol r ON ur.id_rol = r.id_rol 
       WHERE LOWER(r.nombre) = 'admin'`
    );
    const admins = existing[0]?.cnt || 0;
    const personaId = req.user?.persona;
    if (!personaId) return res.status(400).json({ success:false, error:'Sesión inválida' });
    const [users] = await pool.execute('SELECT id_usuario FROM usuario WHERE id_persona = ? LIMIT 1', [personaId]);
    if (!users.length) return res.status(404).json({ success:false, error:'Usuario no encontrado' });
    const idUsuario = users[0].id_usuario;
    if (admins > 0) {
      // Si ya existe admin, exigir que el solicitante sea admin para usar este endpoint
      const [hasAdmin] = await pool.execute(
        'SELECT 1 FROM usuario_rol WHERE id_usuario = ? AND id_rol = ? LIMIT 1',
        [idUsuario, adminRoleId]
      );
      if (!hasAdmin.length) return res.status(403).json({ success:false, error:'Permisos insuficientes' });
    }
    await pool.execute('INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [idUsuario, adminRoleId]);
    res.json({ success:true, message:'Rol admin asignado', id_usuario:idUsuario });
  } catch (error) {
    console.error('Error bootstrapAdmin:', error);
    res.status(500).json({ success:false, error:'Error al asignar rol admin' });
  }
};

exports.getUsuarios = async (req, res) => {
  try {
    const query = `
      SELECT u.id_usuario, u.username, u.activo, u.fecha_creacion, u.fecha_ultimo_acceso,
             u.id_rol, u.id_persona,
             r.nombre as rol,
             p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion,
             CONCAT_WS(' ', p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido) as nombre_completo
      FROM usuario u
      INNER JOIN rol r ON u.id_rol = r.id_rol
      INNER JOIN persona p ON u.id_persona = p.id_persona
      ORDER BY u.fecha_creacion DESC
    `;

    const [users] = await pool.execute(query);

    // Cargar roles adicionales si existe la tabla usuario_rol
    let rolesMap = new Map();
    try {
      await ensureUsuarioRolTable();
      const [rolesRows] = await pool.execute(
        `SELECT ur.id_usuario, ro.id_rol, ro.nombre 
         FROM usuario_rol ur 
         INNER JOIN rol ro ON ur.id_rol = ro.id_rol`
      );
      for (const r of rolesRows) {
        const list = rolesMap.get(r.id_usuario) || [];
        list.push({ id_rol: r.id_rol, nombre: r.nombre });
        rolesMap.set(r.id_usuario, list);
      }
    } catch (_) {
      // Si falla, devolvemos sólo el rol principal
    }

    const enriched = users.map(u => {
      const roles = rolesMap.get(u.id_usuario) || [];
      // Incluir el rol principal al inicio si no está ya
      if (!roles.find(r => r.id_rol === u.id_rol)) {
        roles.unshift({ id_rol: u.id_rol, nombre: u.rol });
      }
      return { ...u, roles };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
};

// Obtener usuario(s) por id_persona
exports.getUsuarioPorPersona = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.execute(
      `SELECT id_usuario, username, activo, fecha_creacion, fecha_ultimo_acceso
       FROM usuario WHERE id_persona = ? ORDER BY fecha_creacion DESC`,
      [id]
    );
    res.json({ success: true, usuarios: rows });
  } catch (error) {
    console.error('Error getUsuarioPorPersona:', error);
    res.status(500).json({ success: false, error: 'Error al consultar usuario asociado' });
  }
};
// ==================== ACCESOS DE USUARIOS ====================
const ensureAccesoTable = async () => {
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
  } catch (_) {}
};

// ==================== RECUPERACIÓN DE CONTRASEÑA ====================
const ensureRecuperacionTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS usuario_recuperacion (
        id_recuperacion INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NULL,
        tipo_usuario VARCHAR(20) NOT NULL,
        documento VARCHAR(50) NULL,
        username VARCHAR(100) NULL,
        motivo VARCHAR(255) NULL,
        fecha_solicitud DATETIME DEFAULT CURRENT_TIMESTAMP,
        estado VARCHAR(20) DEFAULT 'pendiente',
        INDEX idx_tipo (tipo_usuario),
        INDEX idx_fecha (fecha_solicitud)
      ) ENGINE=InnoDB;
    `);
  } catch (e) {
    console.warn('No se pudo asegurar la tabla usuario_recuperacion:', e.message);
  }
};

// Auditoría de acciones administrativas
const ensureAdminAuditoriaTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS admin_auditoria (
        id_auditoria INT AUTO_INCREMENT PRIMARY KEY,
        accion VARCHAR(50) NOT NULL,
        id_persona INT NULL,
        id_recuperacion INT NULL,
        actor VARCHAR(100) NULL,
        detalle VARCHAR(255) NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_accion (accion),
        INDEX idx_fecha (fecha)
      ) ENGINE=InnoDB;
    `);
  } catch (e) {
    console.warn('No se pudo asegurar la tabla admin_auditoria:', e.message);
  }
};

// Tokens de restablecimiento de contraseña
const ensurePasswordResetTokenTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS password_reset_token (
        id_reset INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at DATETIME NOT NULL,
        used_at DATETIME NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        origin VARCHAR(50) NULL,
        INDEX idx_persona (id_persona),
        INDEX idx_exp (expires_at)
      ) ENGINE=InnoDB;
    `);
  } catch (e) {
    console.warn('No se pudo asegurar la tabla password_reset_token:', e.message);
  }
};

const generateResetToken = async (idPersona, origin = 'admin-aprobacion') => {
  await ensurePasswordResetTokenTable();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = await bcrypt.hash(rawToken, 10);
  const expiresMinutes = parseInt(process.env.RESET_TOKEN_MINUTES || '60', 10);
  const [result] = await pool.execute(
    'INSERT INTO password_reset_token (id_persona, token_hash, expires_at, origin) VALUES (?, DATE_ADD(NOW(), INTERVAL ? MINUTE), ?, ?)',
    [idPersona, isNaN(expiresMinutes) ? 60 : expiresMinutes, tokenHash, origin]
  );
  return { token: rawToken, id_reset: result.insertId };
};

exports.notificarRecuperacionPassword = async (req, res) => {
  try {
    const { tipoUsuario, documento, username, motivo } = req.body;
    if (!tipoUsuario || (!documento && !username)) {
      return res.status(400).json({ success: false, error: 'Faltan datos: tipoUsuario y documento o username' });
    }

    await ensureRecuperacionTable();

    // Intentar obtener id_persona por documento o username
    let idPersona = null;
    try {
      if (documento) {
        const [pers] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', [documento]);
        if (pers.length) idPersona = pers[0].id_persona;
      } else if (username) {
        const [usr] = await pool.execute('SELECT id_persona FROM usuario WHERE username = ? LIMIT 1', [username]);
        if (usr.length) idPersona = usr[0].id_persona;
      }
    } catch (_) {}

    await pool.execute(
      'INSERT INTO usuario_recuperacion (id_persona, tipo_usuario, documento, username, motivo) VALUES (?, ?, ?, ?, ?)',
      [idPersona, tipoUsuario, documento || null, username || null, motivo || null]
    );

    // Notificación al administrador: usar SMTP si está configurado; si no, usar Ethereal como fallback de prueba
    let notifyStatus = 'simulada';
    let previewUrl = null;
    try {
      const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, ADMIN_EMAIL } = process.env;
      const sujeto = 'Nueva solicitud de recuperación de contraseña';
      const texto = [
        `Se registró una solicitud de recuperación de contraseña`,
        `Tipo de usuario: ${tipoUsuario}`,
        documento ? `Documento: ${documento}` : null,
        username ? `Username: ${username}` : null,
        idPersona ? `ID Persona: ${idPersona}` : `ID Persona: no determinado`,
        motivo ? `Motivo: ${motivo}` : null,
        `Fecha: ${(new Date()).toLocaleString()}`
      ].filter(Boolean).join('\n');

      const { sendMail } = require('../services/mailer');
      const adminTo = ADMIN_EMAIL || SMTP_FROM;
      const result = await sendMail({ to: adminTo, subject: sujeto, text: texto });
      notifyStatus = result.status;
      previewUrl = result.previewUrl || null;
      console.log(`📧 Notificación al administrador (${adminTo}) estado: ${notifyStatus}`);
    } catch (e) {
      notifyStatus = 'error';
      console.warn('No se pudo enviar notificación al administrador:', e.message);
    }

    const msg = notifyStatus === 'enviada'
      ? 'Solicitud registrada y notificada al administrador'
      : (notifyStatus === 'enviada_test'
          ? 'Solicitud registrada; notificación de prueba enviada (Ethereal)'
          : (notifyStatus === 'error' ? 'Solicitud registrada; falló envío de notificación' : 'Solicitud registrada; notificación simulada'));

    res.json({ success: true, message: msg, notifyStatus, previewUrl });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: 'Error al registrar recuperación' });
  }
};

exports.getRecuperacionesPassword = async (req, res) => {
  try {
    const { tipo, estado, limit } = req.query;
    await ensureRecuperacionTable();
    let query = 'SELECT * FROM usuario_recuperacion WHERE 1=1';
    const params = [];
    if (tipo) {
      query += ' AND tipo_usuario = ?';
      params.push(tipo);
    }
    if (estado) {
      query += ' AND estado = ?';
      params.push(estado);
    }
    let lim = parseInt(limit, 10);
    if (isNaN(lim) || lim <= 0) lim = 100;
    if (lim > 1000) lim = 1000;
    query += ' ORDER BY fecha_solicitud DESC LIMIT ?';
    params.push(lim);
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener recuperaciones' });
  }
};

// Atender solicitud y enviar correo al usuario
exports.atenderRecuperacionPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { mensaje, actor } = req.body || {};

    await ensureRecuperacionTable();
    const [rows] = await pool.execute('SELECT * FROM usuario_recuperacion WHERE id_recuperacion = ? LIMIT 1', [id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Solicitud no encontrada' });
    }
    const rec = rows[0];

    // Buscar correo del usuario
    let toEmail = null;
    if (rec.id_persona) {
      const [p] = await pool.execute('SELECT email, numero_identificacion, primer_nombre, primer_apellido FROM persona WHERE id_persona = ? LIMIT 1', [rec.id_persona]);
      if (p.length) toEmail = p[0].email || null;
    } else if (rec.documento) {
      const [p] = await pool.execute('SELECT email, numero_identificacion, primer_nombre, primer_apellido FROM persona WHERE numero_identificacion = ? LIMIT 1', [rec.documento]);
      if (p.length) toEmail = p[0].email || null;
    } else if (rec.username) {
      const [u] = await pool.execute('SELECT pe.email FROM usuario u INNER JOIN persona pe ON u.id_persona = pe.id_persona WHERE u.username = ? LIMIT 1', [rec.username]);
      if (u.length) toEmail = u[0].email || null;
    }

    // En modo prueba, generar correo sin requerir email del usuario
    const forceTest = String(process.env.FORCE_TEST_EMAILS || '').toLowerCase();
    if (!toEmail && (forceTest === 'true' || forceTest === '1' || forceTest === 'yes')) {
      const { sendMail } = require('../services/mailer');
      const adminTo = process.env.ADMIN_EMAIL || process.env.SMTP_FROM;
      const subject = 'Atender recuperación (PRUEBA)';
      const text = `${mensaje || 'Su solicitud ha sido atendida (modo prueba).'}`;
      const r = await sendMail({ to: adminTo, subject, text });

      await pool.execute('UPDATE usuario_recuperacion SET estado = ? WHERE id_recuperacion = ?', ['atendido', id]);
      return res.json({ success: true, message: 'Solicitud atendida (modo prueba) y correo de prueba generado', emailStatus: r.status, previewUrl: r.previewUrl || null });
    }

    if (!toEmail) {
      return res.status(400).json({ success: false, error: 'El usuario no tiene correo registrado. Actualice el email antes de atender.' });
    }

    const { sendMail } = require('../services/mailer');

    // Generar token de restablecimiento y enlace
    const personaId = rec.id_persona || null;
    if (!personaId) {
      // Intentar determinar id_persona por documento o username
      try {
        if (rec.documento && !personaId) {
          const [p2] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', [rec.documento]);
          if (p2.length) rec.id_persona = p2[0].id_persona;
        } else if (rec.username && !personaId) {
          const [u2] = await pool.execute('SELECT id_persona FROM usuario WHERE username = ? LIMIT 1', [rec.username]);
          if (u2.length) rec.id_persona = u2[0].id_persona;
        }
      } catch (_) {}
    }

    if (!rec.id_persona) {
      // En modo prueba, permitir continuar sin persona válida
      if (forceTest === 'true' || forceTest === '1' || forceTest === 'yes') {
        const { sendMail } = require('../services/mailer');
        const adminTo = process.env.ADMIN_EMAIL || process.env.SMTP_FROM;
        const subject = 'Atender recuperación (PRUEBA sin persona)';
        const text = `${mensaje || 'Solicitud atendida en modo prueba sin persona vinculada.'}`;
        const r = await sendMail({ to: adminTo, subject, text });
        await pool.execute('UPDATE usuario_recuperacion SET estado = ? WHERE id_recuperacion = ?', ['atendido', id]);
        return res.json({ success: true, message: 'Solicitud atendida (modo prueba) sin persona', emailStatus: r.status, previewUrl: r.previewUrl || null });
      }
      return res.status(400).json({ success: false, error: 'No se pudo asociar la solicitud a una persona válida.' });
    }

    const { token } = await generateResetToken(rec.id_persona, 'admin-aprobacion');
    const baseUrl = process.env.RESET_BASE_URL || 'http://localhost:5173/reset';
    const resetLink = `${baseUrl}?token=${encodeURIComponent(token)}`;

    const subject = 'Enlace para restablecer su contraseña';
    const text = `${mensaje || 'Su solicitud ha sido atendida.'}\n\nUse el siguiente enlace para restablecer su contraseña. Es válido por tiempo limitado:\n${resetLink}\n\nSi usted no solicitó este proceso, ignore este mensaje.`;

    const { SMTP_FROM } = process.env;
    const mailFrom = SMTP_FROM || 'Sistema <no-reply@sistema.local>';
    const sendRes = await sendMail({ to: toEmail, subject, text, from: mailFrom });
    const previewUrl = sendRes.previewUrl || null;

    // Actualizar estado a atendido
    await pool.execute('UPDATE usuario_recuperacion SET estado = ? WHERE id_recuperacion = ?', ['atendido', id]);

    // Registrar auditoría
    try {
      await ensureAdminAuditoriaTable();
      await pool.execute(
        'INSERT INTO admin_auditoria (accion, id_persona, id_recuperacion, actor, detalle) VALUES (?, ?, ?, ?, ?)',
        ['atender_recuperacion', rec.id_persona || null, Number(id), actor || null, mensaje || null]
      );
    } catch (e) {
      console.warn('Auditoría atender_recuperacion falló:', e.message);
    }

    res.json({ success: true, message: 'Solicitud atendida y enlace enviado por correo', emailStatus: sendRes.status, previewUrl });
  } catch (error) {
    console.error('Error atenderRecuperacionPassword:', error);
    res.status(500).json({ success: false, error: 'Error al atender solicitud' });
  }
};

// Completar solicitud cambiando la contraseña de inmediato y moviendo a 'completado'
exports.completarRecuperacionPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { nuevaPassword, mensaje, actor } = req.body || {};
    if (!nuevaPassword || nuevaPassword.length < 6) {
      return res.status(400).json({ success: false, error: 'La nueva contraseña es requerida y debe tener al menos 6 caracteres' });
    }

    await ensureRecuperacionTable();
    const [rows] = await pool.execute('SELECT * FROM usuario_recuperacion WHERE id_recuperacion = ? LIMIT 1', [id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Solicitud no encontrada' });
    }
    const rec = rows[0];

    // Resolver id_persona
    if (!rec.id_persona) {
      try {
        if (rec.documento) {
          const [p] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', [rec.documento]);
          if (p.length) rec.id_persona = p[0].id_persona;
        } else if (rec.username) {
          const [u] = await pool.execute('SELECT id_persona FROM usuario WHERE username = ? LIMIT 1', [rec.username]);
          if (u.length) rec.id_persona = u[0].id_persona;
        }
      } catch (_) {}
    }

    if (!rec.id_persona) {
      return res.status(400).json({ success: false, error: 'No se pudo asociar la solicitud a una persona válida.' });
    }

    // Cambiar contraseña de todos los usuarios ligados a la persona
    const hashed = await bcrypt.hash(nuevaPassword, 10);
    await pool.execute('UPDATE usuario SET password = ? WHERE id_persona = ?', [hashed, rec.id_persona]);

    // Marcar como completado
    await pool.execute('UPDATE usuario_recuperacion SET estado = ? WHERE id_recuperacion = ?', ['completado', id]);

    // Registrar auditoría
    try {
      await ensureAdminAuditoriaTable();
      await pool.execute(
        'INSERT INTO admin_auditoria (accion, id_persona, id_recuperacion, actor, detalle) VALUES (?, ?, ?, ?, ?)',
        ['completar_recuperacion', rec.id_persona || null, Number(id), actor || null, mensaje || null]
      );
    } catch (e) {
      console.warn('Auditoría completar_recuperacion falló:', e.message);
    }

    // Notificar al usuario si tiene correo
    let emailStatus = 'sin_correo';
    let previewUrl = null;
    try {
      // Buscar correo del usuario
      let toEmail = null;
      const [p] = await pool.execute('SELECT email, primer_nombre, primer_apellido FROM persona WHERE id_persona = ? LIMIT 1', [rec.id_persona]);
      if (p.length) toEmail = p[0].email || null;

      if (toEmail) {
        const { sendMail } = require('../services/mailer');
        const subject = 'Su contraseña ha sido actualizada';
        const text = `${mensaje || 'Su solicitud fue atendida.'}\n\nSe ha cambiado su contraseña por el administrador. Si usted no solicitó este proceso, contacte soporte.`;
        const r = await sendMail({ to: toEmail, subject, text });
        emailStatus = r.status;
        previewUrl = r.previewUrl || null;
      }
    } catch (e) {
      emailStatus = 'error';
      console.warn('No se pudo notificar al usuario:', e.message);
    }

    res.json({ success: true, message: 'Contraseña actualizada y solicitud marcada como completada', emailStatus, previewUrl });
  } catch (error) {
    console.error('Error completarRecuperacionPassword:', error);
    res.status(500).json({ success: false, error: 'Error al completar solicitud' });
  }
};

// Confirmar restablecimiento: validar token y actualizar contraseña
exports.confirmarResetPassword = async (req, res) => {
  try {
    const { token, nuevaPassword } = req.body || {};
    if (!token || !nuevaPassword) {
      return res.status(400).json({ success: false, error: 'Faltan datos: token y nuevaPassword' });
    }

    await ensurePasswordResetTokenTable();
    const [rows] = await pool.execute(
      'SELECT id_reset, id_persona, token_hash, expires_at, used_at FROM password_reset_token WHERE used_at IS NULL AND expires_at > NOW() ORDER BY created_at DESC'
    );
    let match = null;
    for (const r of rows) {
      const ok = await bcrypt.compare(token, r.token_hash);
      if (ok) { match = r; break; }
    }
    if (!match) {
      return res.status(400).json({ success: false, error: 'Token inválido o expirado' });
    }

    // Actualizar contraseña de usuarios asociados a la persona
    const hashed = await bcrypt.hash(nuevaPassword, 10);
    await pool.execute('UPDATE usuario SET password = ? WHERE id_persona = ?', [hashed, match.id_persona]);
    await pool.execute('UPDATE password_reset_token SET used_at = NOW() WHERE id_reset = ?', [match.id_reset]);

    res.json({ success: true, message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    console.error('Error confirmarResetPassword:', error);
    res.status(500).json({ success: false, error: 'Error al confirmar restablecimiento' });
  }
};

exports.getAccesosUsuarios = async (req, res) => {
  try {
    const { tipo, limit } = req.query;
    await ensureAccesoTable();
    let query = `
      SELECT 
        p.numero_identificacion,
        CONCAT_WS(' ', p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido) AS nombre_completo,
        ua.tipo_usuario,
        MAX(ua.fecha_acceso) AS ultimo_acceso
      FROM usuario_acceso ua
      INNER JOIN persona p ON p.id_persona = ua.id_persona
      WHERE 1=1
    `;
    const params = [];
    const tiposValidos = ['admin','docente','estudiante'];
    if (tipo && tiposValidos.includes(tipo)) {
      query += ' AND ua.tipo_usuario = ?';
      params.push(tipo);
    }
    query += ' GROUP BY ua.id_persona, ua.tipo_usuario ORDER BY ultimo_acceso DESC';

    // Límite seguro
    let lim = parseInt(limit, 10);
    if (isNaN(lim) || lim <= 0) lim = 100;
    if (lim > 1000) lim = 1000;
    query += ' LIMIT ?';
    params.push(lim);

    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener accesos de usuarios' });
  }
};

exports.crearUsuario = async (req, res) => {
  try {
    const { id_rol, roles: rolesBody = [], id_persona, username, password, activo } = req.body;
    
    // Buscar id_persona por documento
    const [personas] = await pool.execute(
      'SELECT id_persona FROM persona WHERE numero_identificacion = ?',
      [id_persona]
    );
    
    if (personas.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No se encontró una persona con ese documento'
      });
    }
    
    const idPersona = personas[0].id_persona;
    
    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Determinar rol principal (back-compat)
    const rolPrincipal = Array.isArray(rolesBody) && rolesBody.length ? rolesBody[0] : id_rol;

    const [result] = await pool.execute(
      'INSERT INTO usuario (id_rol, id_persona, username, password, activo) VALUES (?, ?, ?, ?, ?)',
      [rolPrincipal, idPersona, username, hashedPassword, activo || 1]
    );

    // Guardar roles múltiples
    try {
      await ensureUsuarioRolTable();
      const rolesToInsert = Array.isArray(rolesBody) && rolesBody.length ? rolesBody : (id_rol ? [id_rol] : []);
      for (const r of rolesToInsert) {
        await pool.execute('INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [result.insertId, r]);
      }
    } catch (e) {
      console.warn('No se pudieron guardar roles múltiples:', e.message);
    }
    
    res.json({
      success: true,
      message: 'Usuario creado correctamente',
      id_usuario: result.insertId
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al crear usuario' 
    });
  }
};

exports.actualizarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_rol, roles: rolesBody = [], username, password, activo } = req.body;
    
    if (password && password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      const rolPrincipal = Array.isArray(rolesBody) && rolesBody.length ? rolesBody[0] : id_rol;
      await pool.execute(
        'UPDATE usuario SET id_rol = ?, username = ?, password = ?, activo = ? WHERE id_usuario = ?',
        [rolPrincipal, username, hashedPassword, activo, id]
      );
    } else {
      const rolPrincipal = Array.isArray(rolesBody) && rolesBody.length ? rolesBody[0] : id_rol;
      await pool.execute(
        'UPDATE usuario SET id_rol = ?, username = ?, activo = ? WHERE id_usuario = ?',
        [rolPrincipal, username, activo, id]
      );
    }

    // Actualizar roles múltiples
    try {
      await ensureUsuarioRolTable();
      const rolesToSet = Array.isArray(rolesBody) && rolesBody.length ? rolesBody : (id_rol ? [id_rol] : []);
      await pool.execute('DELETE FROM usuario_rol WHERE id_usuario = ?', [id]);
      for (const r of rolesToSet) {
        await pool.execute('INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [id, r]);
      }
    } catch (e) {
      console.warn('No se pudieron actualizar roles múltiples:', e.message);
    }
    
    res.json({
      success: true,
      message: 'Usuario actualizado correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al actualizar usuario' 
    });
  }
};

// Eliminar usuario (y limpiar roles múltiples si existen)
exports.eliminarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    // Verificar existencia
    const [u] = await pool.execute('SELECT id_usuario FROM usuario WHERE id_usuario = ? LIMIT 1', [id]);
    if (!u.length) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado' });
    }

    // Limpiar roles múltiples si la tabla existe
    try {
      await ensureUsuarioRolTable();
      await pool.execute('DELETE FROM usuario_rol WHERE id_usuario = ?', [id]);
    } catch (_) { /* ignorar fallos silenciosamente */ }

    // Eliminar usuario
    await pool.execute('DELETE FROM usuario WHERE id_usuario = ?', [id]);
    res.json({ success: true, message: 'Usuario eliminado correctamente' });
  } catch (error) {
    console.error('Error eliminarUsuario:', error);
    res.status(500).json({ success: false, error: 'Error al eliminar usuario' });
  }
};

exports.cambiarEstadoUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    
    await pool.execute(
      'UPDATE usuario SET activo = ? WHERE id_usuario = ?',
      [activo ? 1 : 0, id]
    );
    
    res.json({
      success: true,
      message: `Usuario ${activo ? 'activado' : 'desactivado'} correctamente`
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al cambiar estado' 
    });
  }
};

// ==================== CONFIGURACIÓN ====================

exports.getConfiguracion = async (req, res) => {
  try {
    // Por ahora retornamos configuración por defecto
    // Puedes crear una tabla de configuración si lo deseas
    res.json({
      nombre_institucion: 'Institución Educativa',
      nit: '',
      direccion: '',
      telefono: '',
      email: '',
      anio_lectivo_actual: new Date().getFullYear(),
      periodos_activos: 4,
      nota_minima_aprobacion: 3.0,
      escala_valoracion: 5.0,
      password_policy: {
        min_length: 8,
        require_upper: true,
        require_lower: true,
        require_digit: true,
        require_symbol: true
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error al obtener configuración' });
  }
};

exports.guardarConfiguracion = async (req, res) => {
  try {
    // Aquí puedes guardar en una tabla de configuración
    res.json({
      success: true,
      message: 'Configuración guardada correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al guardar configuración' 
    });
  }
};

// ==================== CREDENCIALES (ENVÍO/REENVÍO) ====================
exports.enviarCredencialesUsuario = async (req, res) => {
  try {
    const { documento, id_persona, username, mensaje } = req.body || {};
    // Resolver id_persona y correo
    let personaId = null;
    let toEmail = null;
    let nombre = '';
    let userNameFinal = username || null;

    if (id_persona) {
      const [p] = await pool.execute('SELECT id_persona, email, numero_identificacion, primer_nombre, primer_apellido FROM persona WHERE id_persona = ? LIMIT 1', [id_persona]);
      if (p.length) {
        personaId = p[0].id_persona;
        toEmail = p[0].email || null;
        nombre = `${p[0].primer_nombre} ${p[0].primer_apellido}`;
        userNameFinal = userNameFinal || p[0].numero_identificacion;
      }
    } else if (documento) {
      const [p] = await pool.execute('SELECT id_persona, email, numero_identificacion, primer_nombre, primer_apellido FROM persona WHERE numero_identificacion = ? LIMIT 1', [documento]);
      if (p.length) {
        personaId = p[0].id_persona;
        toEmail = p[0].email || null;
        nombre = `${p[0].primer_nombre} ${p[0].primer_apellido}`;
        userNameFinal = userNameFinal || p[0].numero_identificacion;
      }
    } else if (username) {
      const [u] = await pool.execute('SELECT u.id_persona, pe.email, pe.primer_nombre, pe.primer_apellido FROM usuario u INNER JOIN persona pe ON u.id_persona = pe.id_persona WHERE u.username = ? LIMIT 1', [username]);
      if (u.length) {
        personaId = u[0].id_persona;
        toEmail = u[0].email || null;
        nombre = `${u[0].primer_nombre} ${u[0].primer_apellido}`;
        userNameFinal = username;
      }
    }

    if (!personaId) {
      return res.status(404).json({ success: false, error: 'Persona/Usuario no encontrado' });
    }
    if (!toEmail) {
      return res.status(400).json({ success: false, error: 'La persona no tiene correo registrado' });
    }

    // Generar token de reset y enviar correo
    const { token } = await generateResetToken(personaId, 'credenciales');
    const baseUrl = process.env.RESET_BASE_URL || 'http://localhost:5173/reset';
    const resetLink = `${baseUrl}?token=${encodeURIComponent(token)}`;

    // SMTP real o Ethereal
    const { sendMail } = require('../services/mailer');

    const mailFrom = SMTP_FROM || 'Sistema <no-reply@sistema.local>';
    const subject = 'Credenciales de acceso y restablecimiento de contraseña';
    const text = `${mensaje || 'Sus credenciales de acceso:'}\n\nUsuario: ${userNameFinal}\n` +
      `Para seguridad, configure su contraseña usando este enlace temporal:\n${resetLink}\n\n` +
      `Si no solicitó este mensaje, ignore este correo.`;

    const r2 = await sendMail({ to: toEmail, subject, text, from: mailFrom });
    const previewUrl = r2.previewUrl || null;

    // Auditoría
    try {
      await ensureAdminAuditoriaTable();
      await pool.execute(
        'INSERT INTO admin_auditoria (accion, id_persona, detalle) VALUES (?, ?, ?)',
        ['enviar_credenciales', personaId, `usuario ${userNameFinal}`]
      );
    } catch (_) {}

    res.json({ success: true, message: 'Credenciales enviadas', previewUrl });
  } catch (error) {
    console.error('Error enviarCredencialesUsuario:', error);
    res.status(500).json({ success: false, error: 'Error al enviar credenciales' });
  }
};
