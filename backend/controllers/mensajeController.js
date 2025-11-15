const pool = require('../config/database');

// Asegurar tablas necesarias para mensajería
const ensureMessageTables = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS conversacion (
        id_conversacion INT AUTO_INCREMENT PRIMARY KEY,
        tipo VARCHAR(20) NOT NULL, -- 'directo' | 'curso'
        creador_persona_id INT NOT NULL,
        id_curso INT NULL,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tipo (tipo),
        INDEX idx_curso (id_curso),
        INDEX idx_creador (creador_persona_id)
      ) ENGINE=InnoDB;
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS conversacion_destinatario (
        id_conversacion INT NOT NULL,
        id_persona INT NOT NULL,
        PRIMARY KEY (id_conversacion, id_persona),
        INDEX idx_persona (id_persona)
      ) ENGINE=InnoDB;
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS mensaje (
        id_mensaje INT AUTO_INCREMENT PRIMARY KEY,
        id_conversacion INT NOT NULL,
        remitente_persona_id INT NOT NULL,
        contenido TEXT NOT NULL,
        adjunto_url VARCHAR(255) NULL,
        fecha_envio DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_conversacion (id_conversacion),
        INDEX idx_remitente (remitente_persona_id),
        FULLTEXT INDEX ft_contenido (contenido)
      ) ENGINE=InnoDB;
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS mensaje_estado (
        id_mensaje INT NOT NULL,
        id_persona INT NOT NULL,
        estado VARCHAR(20) NOT NULL DEFAULT 'no_leido', -- 'no_leido' | 'leido'
        fecha_estado DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id_mensaje, id_persona),
        INDEX idx_persona (id_persona),
        INDEX idx_estado (estado)
      ) ENGINE=InnoDB;
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS mensaje_borrado (
        id_mensaje INT NOT NULL,
        id_persona INT NOT NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id_mensaje, id_persona)
      ) ENGINE=InnoDB;
    `);
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS conversacion_borrada (
        id_conversacion INT NOT NULL,
        id_persona INT NOT NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id_conversacion, id_persona)
      ) ENGINE=InnoDB;
    `);
  } catch (e) {
    console.warn('No se pudieron asegurar tablas de mensajería:', e.message);
  }
};

exports.crearConversacion = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await ensureMessageTables();
    await connection.beginTransaction();
    const { tipo = 'directo', creador_persona_id, id_curso = null, destinatarios = [] } = req.body;

    if (!creador_persona_id) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'creador_persona_id es requerido' });
    }

    // Crear conversación
    const [convRes] = await connection.execute(
      `INSERT INTO conversacion (tipo, creador_persona_id, id_curso) VALUES (?, ?, ?)`,
      [tipo, creador_persona_id, id_curso]
    );
    const idConversacion = convRes.insertId;

    let destinatariosFinal = Array.isArray(destinatarios) ? destinatarios.slice() : [];

    // Si es una conversación de curso y no se pasan destinatarios, poblar desde matrícula activa del año
    if (tipo === 'curso' && id_curso && destinatariosFinal.length === 0) {
      const [rows] = await connection.execute(
        `SELECT p.id_persona
         FROM matricula m
         INNER JOIN estudiante e ON m.id_estudiante = e.id_estudiante
         INNER JOIN persona p ON e.id_persona = p.id_persona
         WHERE m.id_curso = ? AND m.anio_lectivo = YEAR(CURDATE()) AND m.id_estado_matricula = 1`,
        [id_curso]
      );
      destinatariosFinal = rows.map(r => r.id_persona);
    }

    // Incluir siempre al creador como participante para que reciba y vea en su inbox
    if (!destinatariosFinal.includes(Number(creador_persona_id))) {
      destinatariosFinal.push(Number(creador_persona_id));
    }

    // Insertar destinatarios de la conversación (deduplicados)
    for (const idPersona of destinatariosFinal) {
      await connection.execute(
        `INSERT IGNORE INTO conversacion_destinatario (id_conversacion, id_persona) VALUES (?, ?)`,
        [idConversacion, idPersona]
      );
    }

    await connection.commit();
    res.json({ success: true, id_conversacion: idConversacion, destinatarios: destinatariosFinal });
  } catch (error) {
    await connection.rollback();
    console.error('Error crearConversacion:', error);
    res.status(500).json({ success: false, error: 'Error al crear conversación' });
  } finally {
    connection.release();
  }
};

exports.enviarMensaje = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await ensureMessageTables();
    await connection.beginTransaction();
    const { id_conversacion, remitente_persona_id, contenido, adjunto_url = null } = req.body;

    if (!id_conversacion || !remitente_persona_id || !contenido) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'id_conversacion, remitente_persona_id y contenido son requeridos' });
    }

    // Insertar mensaje
    const [msgRes] = await connection.execute(
      `INSERT INTO mensaje (id_conversacion, remitente_persona_id, contenido, adjunto_url) VALUES (?, ?, ?, ?)`,
      [id_conversacion, remitente_persona_id, contenido, adjunto_url]
    );
    const idMensaje = msgRes.insertId;

    // Poblar estado no_leido para todos los destinatarios de la conversación salvo el remitente
    const [destRows] = await connection.execute(
      `SELECT id_persona FROM conversacion_destinatario WHERE id_conversacion = ?`,
      [id_conversacion]
    );
    for (const d of destRows) {
      if (Number(d.id_persona) === Number(remitente_persona_id)) continue;
      await connection.execute(
        `INSERT INTO mensaje_estado (id_mensaje, id_persona, estado) VALUES (?, ?, 'no_leido')`,
        [idMensaje, d.id_persona]
      );
    }

    await connection.commit();

    // Generar correo de prueba en cada envío (Responder y enviar)
    let emailStatus = 'no_enviado';
    let previewUrl = null;
    try {
      const { sendMail } = require('../services/mailer');
      const subject = `Nuevo mensaje en conversación #${id_conversacion}`;
      const text = contenido;
      const adminTo = process.env.ADMIN_EMAIL || process.env.SMTP_FROM;
      const r = await sendMail({ to: adminTo, subject, text });
      emailStatus = r.status;
      previewUrl = r.previewUrl || null;
    } catch (e) {
      emailStatus = 'error';
      console.warn('Correo de prueba (mensajes) falló:', e.message);
    }

    res.json({ success: true, id_mensaje: idMensaje, emailStatus, previewUrl });
  } catch (error) {
    await connection.rollback();
    console.error('Error enviarMensaje:', error);
    res.status(500).json({ success: false, error: 'Error al enviar mensaje' });
  } finally {
    connection.release();
  }
};

exports.getInbox = async (req, res) => {
  try {
    await ensureMessageTables();
    const { idPersona } = req.params;
    // Listar mensajes dirigidos a la persona, agrupando por conversación y mostrando último mensaje y no leídos
    const [rows] = await pool.execute(`
      SELECT c.id_conversacion, c.tipo, c.id_curso,
             (SELECT COUNT(*) FROM mensaje_estado me WHERE me.id_persona = ? AND me.estado = 'no_leido' AND me.id_mensaje IN (SELECT id_mensaje FROM mensaje m WHERE m.id_conversacion = c.id_conversacion)) as no_leidos,
             (SELECT contenido FROM mensaje m WHERE m.id_conversacion = c.id_conversacion ORDER BY fecha_envio DESC LIMIT 1) as ultimo_contenido,
             (SELECT fecha_envio FROM mensaje m WHERE m.id_conversacion = c.id_conversacion ORDER BY fecha_envio DESC LIMIT 1) as ultima_fecha
      FROM conversacion c
      WHERE EXISTS (SELECT 1 FROM conversacion_destinatario cd WHERE cd.id_conversacion = c.id_conversacion AND cd.id_persona = ?)
         OR c.creador_persona_id = ?
         AND NOT EXISTS (SELECT 1 FROM conversacion_borrada cb WHERE cb.id_conversacion = c.id_conversacion AND cb.id_persona = ?)
      ORDER BY ultima_fecha DESC
    `, [idPersona, idPersona, idPersona, idPersona]);

    res.json(rows);
  } catch (error) {
    console.error('Error getInbox:', error);
    res.status(500).json({ error: 'Error al obtener inbox' });
  }
};

exports.borrarConversacion = async (req, res) => {
  try {
    await ensureMessageTables();
    const { id } = req.params;
    const { idPersona } = req.query;
    const cid = Number(id);
    const pid = Number(idPersona);
    if (!cid || !pid) return res.status(400).json({ success: false, error: 'Parámetros inválidos' });
    await pool.execute(
      `INSERT IGNORE INTO conversacion_borrada (id_conversacion, id_persona) VALUES (?, ?)`,
      [cid, pid]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error borrarConversacion:', error);
    res.status(500).json({ success: false, error: 'Error al borrar conversación' });
  }
};

exports.getConversacion = async (req, res) => {
  try {
    await ensureMessageTables();
    const { id } = req.params;
    const { idPersona } = req.query;
    const [mensajes] = await pool.execute(
      `SELECT m.id_mensaje, m.remitente_persona_id, m.contenido, m.adjunto_url, m.fecha_envio,
              (SELECT estado FROM mensaje_estado me WHERE me.id_mensaje = m.id_mensaje AND me.id_persona = ?) as estado
       FROM mensaje m 
       WHERE m.id_conversacion = ?
         AND NOT EXISTS (SELECT 1 FROM mensaje_borrado mb WHERE mb.id_mensaje = m.id_mensaje AND mb.id_persona = ?)
       ORDER BY m.fecha_envio ASC`,
      [idPersona || 0, id, idPersona || 0]
    );
    res.json(mensajes);
  } catch (error) {
    console.error('Error getConversacion:', error);
    res.status(500).json({ error: 'Error al obtener conversación' });
  }
};

exports.marcarLeido = async (req, res) => {
  try {
    await ensureMessageTables();
    const { id_mensaje, id_persona } = req.body;
    if (!id_mensaje || !id_persona) {
      return res.status(400).json({ success: false, error: 'id_mensaje y id_persona son requeridos' });
    }
    await pool.execute(
      `UPDATE mensaje_estado SET estado = 'leido', fecha_estado = NOW() WHERE id_mensaje = ? AND id_persona = ?`,
      [id_mensaje, id_persona]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error marcarLeido:', error);
    res.status(500).json({ success: false, error: 'Error al marcar leído' });
  }
};

exports.getNotificaciones = async (req, res) => {
  try {
    await ensureMessageTables();
    const { idPersona } = req.params;
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as no_leidos FROM mensaje_estado WHERE id_persona = ? AND estado = 'no_leido'`,
      [idPersona]
    );
    const count = rows && rows.length ? rows[0].no_leidos : 0;
    res.json({ no_leidos: count });
  } catch (error) {
    console.error('Error getNotificaciones:', error);
    res.status(500).json({ error: 'Error al obtener notificaciones' });
  }
};

exports.borrarMensaje = async (req, res) => {
  try {
    await ensureMessageTables();
    const { id } = req.params;
    const { idPersona } = req.query;
    const mid = Number(id);
    const pid = Number(idPersona);
    if (!mid || !pid) return res.status(400).json({ success: false, error: 'Parámetros inválidos' });
    await pool.execute(
      `INSERT IGNORE INTO mensaje_borrado (id_mensaje, id_persona) VALUES (?, ?)`,
      [mid, pid]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error borrarMensaje:', error);
    res.status(500).json({ success: false, error: 'Error al borrar mensaje' });
  }
};
