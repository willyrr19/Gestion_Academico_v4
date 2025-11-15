const pool = require('../config/database');

async function estudiantePuedeVerCalificaciones(req, res, next) {
  try {
    const idMatricula = Number(req.params.idMatricula);
    if (!Number.isFinite(idMatricula) || idMatricula <= 0) {
      return res.status(400).json({ success: false, error: 'Parámetro inválido' });
    }

    const roles = Array.isArray(req.user?.roles) ? req.user.roles.map(r => String(r).toLowerCase()) : [];
    if (roles.includes('estudiante')) {
      const [rows] = await pool.execute(
        `SELECT e.id_persona
         FROM matricula m
         INNER JOIN estudiante e ON m.id_estudiante = e.id_estudiante
         WHERE m.id_matricula = ?
         LIMIT 1`,
        [idMatricula]
      );
      if (!rows.length || rows[0].id_persona !== req.user.persona) {
        return res.status(403).json({ success: false, error: 'Permisos insuficientes' });
      }
    }
    next();
  } catch (e) {
    return res.status(500).json({ success: false, error: 'Error de servidor' });
  }
}

module.exports = { estudiantePuedeVerCalificaciones };

