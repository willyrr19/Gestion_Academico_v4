const pool = require('../config/database');

exports.getInfo = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT d.id_docente, d.codigo_docente,
             p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion, p.telefono, p.email
      FROM docente d
      INNER JOIN persona p ON d.id_persona = p.id_persona
      WHERE d.id_docente = ? AND d.activo = 1
    `;
    
    const [rows] = await pool.execute(query, [id]);
    
    if (rows.length > 0) {
      const docente = rows[0];
      res.json({
        ...docente,
        nombre_completo: `${docente.primer_nombre} ${docente.segundo_nombre || ''} ${docente.primer_apellido} ${docente.segundo_apellido || ''}`.trim()
      });
    } else {
      res.status(404).json({ error: 'Docente no encontrado' });
    }
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.getCursosAsignados = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT c.id_curso, c.grupo,
             g.id_grado, g.nombre as grado, g.nivel,
             COUNT(m.id_matricula) as total_estudiantes
      FROM curso c
      INNER JOIN grado g ON c.id_grado = g.id_grado
      LEFT JOIN matricula m ON c.id_curso = m.id_curso 
        AND m.id_estado_matricula = 1 
        AND m.anio_lectivo = YEAR(CURDATE())
      WHERE c.id_docente = ? AND c.activo = 1
      GROUP BY c.id_curso, c.grupo, g.id_grado, g.nombre, g.nivel
      ORDER BY g.nivel, c.grupo
    `;
    
    const [rows] = await pool.execute(query, [id]);
    
    const cursos = rows.map(c => ({
      ...c,
      nombre_completo: `${c.grado} ${c.grupo}`
    }));
    
    res.json(cursos);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};