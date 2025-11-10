const pool = require('../config/database');

exports.getMatriculas = async (req, res) => {
  try {
    const { curso, grado, anio, estado } = req.query;
    
    let query = `
      SELECT m.id_matricula, m.numero_matricula, m.fecha_matricula, m.anio_lectivo,
             m.es_nuevo,
             e.id_estudiante, e.codigo_estudiante,
             p.id_persona, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion,
             c.id_curso, c.grupo,
             g.id_grado, g.nombre as grado, g.nivel,
             em.id_estado_matricula, em.nombre as estado
      FROM matricula m
      INNER JOIN estudiante e ON m.id_estudiante = e.id_estudiante
      INNER JOIN persona p ON e.id_persona = p.id_persona
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN grado g ON c.id_grado = g.id_grado
      INNER JOIN estado_matricula em ON m.id_estado_matricula = em.id_estado_matricula
      WHERE 1=1
    `;
    
    const params = [];
    
    if (curso) {
      query += ' AND m.id_curso = ?';
      params.push(curso);
    }
    
    if (grado) {
      query += ' AND c.id_grado = ?';
      params.push(grado);
    }
    
    if (anio) {
      query += ' AND m.anio_lectivo = ?';
      params.push(anio);
    } else {
      query += ' AND m.anio_lectivo = YEAR(CURDATE())';
    }
    
    if (estado) {
      query += ' AND m.id_estado_matricula = ?';
      params.push(estado);
    }
    
    query += ' ORDER BY g.nivel, c.grupo, p.primer_apellido, p.primer_nombre';
    
    const [rows] = await pool.execute(query, params);
    
    const matriculas = rows.map(m => ({
      ...m,
      nombre_estudiante: `${m.primer_nombre} ${m.segundo_nombre || ''} ${m.primer_apellido} ${m.segundo_apellido || ''}`.trim(),
      curso_completo: `${m.grado} ${m.grupo}`
    }));
    
    res.json(matriculas);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.registrarMatricula = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const {
      id_estudiante,
      id_curso,
      fecha_matricula,
      anio_lectivo,
      es_nuevo
    } = req.body;
    
    // Verificar si ya tiene matrícula activa para este año
    const [existe] = await connection.execute(
      `SELECT id_matricula FROM matricula 
       WHERE id_estudiante = ? AND anio_lectivo = ? AND id_estado_matricula IN (1, 4)`,
      [id_estudiante, anio_lectivo]
    );
    
    if (existe.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        error: 'El estudiante ya tiene una matrícula activa para este año'
      });
    }
    
    // Generar número de matrícula
    const [count] = await connection.execute(
      'SELECT COUNT(*) as total FROM matricula WHERE anio_lectivo = ?',
      [anio_lectivo]
    );
    
    const numeroMatricula = `M${anio_lectivo}${String(count[0].total + 1).padStart(5, '0')}`;
    
    // Insertar matrícula
    const [result] = await connection.execute(
      `INSERT INTO matricula 
       (id_estudiante, id_curso, id_estado_matricula, numero_matricula, 
        fecha_matricula, anio_lectivo, es_nuevo)
       VALUES (?, ?, 1, ?, ?, ?, ?)`,
      [id_estudiante, id_curso, numeroMatricula, fecha_matricula, anio_lectivo, es_nuevo]
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      message: 'Matrícula registrada correctamente',
      id_matricula: result.insertId,
      numero_matricula: numeroMatricula
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      error: 'Error al registrar matrícula'
    });
  } finally {
    connection.release();
  }
};

exports.cancelarMatricula = async (req, res) => {
  try {
    const { id } = req.params;
    // Asegurar columna fecha_cancelacion si no existe
    try {
      const db = process.env.DB_NAME;
      const [col] = await pool.execute(
        'SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
        [db, 'matricula', 'fecha_cancelacion']
      );
      if (!col || col.length === 0) {
        await pool.execute('ALTER TABLE matricula ADD COLUMN fecha_cancelacion DATETIME NULL');
      }
    } catch (e) {
      // continuar aunque no se pueda crear la columna
      console.warn('No se pudo asegurar fecha_cancelacion:', e.message);
    }

    await pool.execute(
      'UPDATE matricula SET id_estado_matricula = 2, fecha_cancelacion = NOW() WHERE id_matricula = ?',
      [id]
    );
    
    res.json({
      success: true,
      message: 'Matrícula cancelada correctamente'
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      error: 'Error al cancelar matrícula'
    });
  }
};

exports.getDetalle = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT m.*, 
             e.codigo_estudiante,
             p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion, p.fecha_nacimiento, p.telefono, p.email,
             ti.nombre as tipo_identificacion, s.nombre as sexo,
             c.id_curso, c.grupo, g.id_grado, g.nombre as grado, g.nivel,
             em.nombre as estado,
             d.codigo_docente,
             pd.primer_nombre as docente_nombre, pd.primer_apellido as docente_apellido
      FROM matricula m
      INNER JOIN estudiante e ON m.id_estudiante = e.id_estudiante
      INNER JOIN persona p ON e.id_persona = p.id_persona
      INNER JOIN tipo_identificacion ti ON p.id_tipo_identificacion = ti.id_tipo_identificacion
      INNER JOIN sexo s ON p.id_sexo = s.id_sexo
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN grado g ON c.id_grado = g.id_grado
      INNER JOIN estado_matricula em ON m.id_estado_matricula = em.id_estado_matricula
      LEFT JOIN docente d ON c.id_docente = d.id_docente
      LEFT JOIN persona pd ON d.id_persona = pd.id_persona
      WHERE m.id_matricula = ?
    `;
    
    const [rows] = await pool.execute(query, [id]);
    
    if (rows.length > 0) {
      const matricula = rows[0];
      res.json({
        ...matricula,
        nombre_estudiante: `${matricula.primer_nombre} ${matricula.segundo_nombre || ''} ${matricula.primer_apellido} ${matricula.segundo_apellido || ''}`.trim(),
        nombre_docente: matricula.docente_nombre ? `${matricula.docente_nombre} ${matricula.docente_apellido}` : 'No asignado'
      });
    } else {
      res.status(404).json({ error: 'Matrícula no encontrada' });
    }
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};