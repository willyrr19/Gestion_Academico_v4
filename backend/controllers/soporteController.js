const pool = require('../config/database');

// Asegurar tabla para solicitudes de soporte
const ensureSoporteTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS soporte_contacto (
        id_soporte INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NULL,
        nombre VARCHAR(100) NULL,
        email VARCHAR(150) NULL,
        telefono VARCHAR(50) NULL,
        documento VARCHAR(50) NULL,
        tipo_usuario VARCHAR(20) NULL,
        motivo VARCHAR(255) NOT NULL,
        mensaje TEXT NULL,
        estado VARCHAR(20) DEFAULT 'nuevo', -- nuevo | en_proceso | resuelto
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_estado (estado),
        INDEX idx_fecha (fecha_creacion)
      ) ENGINE=InnoDB;
    `);
    // Intentar agregar columna documento si la tabla ya existía
    try {
      await pool.execute('ALTER TABLE soporte_contacto ADD COLUMN documento VARCHAR(50) NULL');
    } catch (_) { /* ignorar si ya existe */ }
  } catch (e) {
    console.warn('No se pudo asegurar la tabla soporte_contacto:', e.message);
  }
};

// Registrar contacto de soporte
exports.enviarContacto = async (req, res) => {
  try {
    await ensureSoporteTable();
    const { nombre, email, telefono, tipo_usuario, documento, motivo, mensaje, id_persona } = req.body || {};

    if (!motivo || (motivo && String(motivo).trim().length === 0)) {
      return res.status(400).json({ success: false, error: 'El motivo es obligatorio' });
    }

    const nombreSafe = nombre ? String(nombre).substring(0, 100) : null;
    const emailSafe = email ? String(email).substring(0, 150) : null;
    const telSafe = telefono ? String(telefono).substring(0, 50) : null;
    const docSafe = documento ? String(documento).substring(0, 50) : null;
    const tipoSafe = tipo_usuario ? String(tipo_usuario).substring(0, 20) : null;
    const motivoSafe = String(motivo).substring(0, 255);
    const mensajeSafe = mensaje ? String(mensaje) : null;

    const [result] = await pool.execute(
      `INSERT INTO soporte_contacto (id_persona, nombre, email, telefono, documento, tipo_usuario, motivo, mensaje)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id_persona || null, nombreSafe, emailSafe, telSafe, docSafe, tipoSafe, motivoSafe, mensajeSafe]
    );

    // Notificar al administrador vía correo (modo prueba si SMTP no configurado)
    let notifyStatus = 'simulada';
    let previewUrl = null;
    try {
      const { sendMail } = require('../services/mailer');
      const adminTo = process.env.ADMIN_EMAIL || process.env.SMTP_FROM;
      const subject = 'Nueva solicitud de contacto a soporte';
      const text = [
        `Motivo: ${motivoSafe}`,
        nombreSafe ? `Nombre: ${nombreSafe}` : null,
        emailSafe ? `Email: ${emailSafe}` : null,
        telSafe ? `Teléfono: ${telSafe}` : null,
        docSafe ? `Documento: ${docSafe}` : null,
        tipoSafe ? `Tipo de usuario: ${tipoSafe}` : null,
        id_persona ? `ID Persona: ${id_persona}` : null,
        mensajeSafe ? `Mensaje:\n${mensajeSafe}` : null,
        `Fecha: ${(new Date()).toLocaleString()}`
      ].filter(Boolean).join('\n');
      const r = await sendMail({ to: adminTo, subject, text });
      notifyStatus = r.status;
      previewUrl = r.previewUrl || null;
    } catch (e) {
      notifyStatus = 'error';
      console.warn('No se pudo enviar notificación de soporte:', e.message);
    }

    res.json({ success: true, message: 'Solicitud de soporte enviada', id_soporte: result.insertId, notifyStatus, previewUrl });
  } catch (error) {
    console.error('Error enviarContacto:', error);
    res.status(500).json({ success: false, error: 'Error al enviar contacto de soporte' });
  }
};

// Listar solicitudes de soporte para administrador
exports.listarSolicitudes = async (req, res) => {
  try {
    await ensureSoporteTable();
    const { estado, limit } = req.query || {};
    let query = 'SELECT * FROM soporte_contacto WHERE 1=1';
    const params = [];
    if (estado) {
      query += ' AND estado = ?';
      params.push(estado);
    }
    let lim = parseInt(limit, 10);
    if (isNaN(lim) || lim <= 0) lim = 100;
    if (lim > 1000) lim = 1000;
    query += ' ORDER BY fecha_creacion DESC LIMIT ?';
    params.push(lim);
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error listarSolicitudes:', error);
    res.status(500).json({ success: false, error: 'Error al obtener solicitudes de soporte' });
  }
};

// Actualizar estado de solicitud
exports.actualizarEstado = async (req, res) => {
  try {
    await ensureSoporteTable();
    const { id } = req.params;
    const { estado } = req.body || {};
    const estadosValidos = ['nuevo', 'en_proceso', 'resuelto'];
    if (!estadosValidos.includes(estado)) {
      return res.status(400).json({ success: false, error: 'Estado inválido' });
    }
    const [rows] = await pool.execute('SELECT id_soporte FROM soporte_contacto WHERE id_soporte = ? LIMIT 1', [id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Solicitud no encontrada' });
    }
    await pool.execute('UPDATE soporte_contacto SET estado = ? WHERE id_soporte = ?', [estado, id]);
    res.json({ success: true, message: 'Estado actualizado' });
  } catch (error) {
    console.error('Error actualizarEstado soporte:', error);
    res.status(500).json({ success: false, error: 'Error al actualizar estado' });
  }
};