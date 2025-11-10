const pool = require('../config/database');

exports.status = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({
      api: 'ok',
      database: rows && rows[0] && rows[0].ok === 1 ? 'ok' : 'unknown',
      config: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 3307,
        user: process.env.DB_USER,
        name: process.env.DB_NAME
      }
    });
  } catch (error) {
    res.status(500).json({
      api: 'ok',
      database: 'error',
      error: error.message,
      code: error.code,
      config: {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 3307,
        user: process.env.DB_USER,
        name: process.env.DB_NAME
      }
    });
  }
};

// Debug: echo del cuerpo recibido
exports.echo = (req, res) => {
  res.json({ body: req.body });
};