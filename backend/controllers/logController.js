const pool = require('../config/database');

exports.registrarEventoDocumento = async (req, res) => {
  try {
    const { tipo, id_matricula, detalle } = req.body || {};
    if (!tipo) return res.status(400).json({ success: false, error: 'Tipo requerido' });

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS documento_evento (
        id_evento INT AUTO_INCREMENT PRIMARY KEY,
        tipo VARCHAR(64) NOT NULL,
        id_matricula INT NULL,
        detalle VARCHAR(255) NULL,
        actor INT NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tipo (tipo),
        INDEX idx_matricula (id_matricula),
        INDEX idx_actor (actor)
      ) ENGINE=InnoDB;
    `);

    await pool.execute(
      'INSERT INTO documento_evento (tipo, id_matricula, detalle, actor) VALUES (?, ?, ?, ?)',
      [tipo, id_matricula || null, detalle || null, req.user?.persona || null]
    );

    res.json({ success: true });
  } catch (e) {
    console.error('Error registrarEventoDocumento:', e);
    res.status(500).json({ success: false, error: 'Error al registrar evento' });
  }
};

