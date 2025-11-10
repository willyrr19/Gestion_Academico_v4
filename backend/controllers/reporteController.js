const pool = require('../config/database');

// REPORTE DE ESTUDIANTES MATRICULADOS
exports.getEstudiantesMatriculados = async (req, res) => {
  try {
    const { grado, curso, anio } = req.query;
    
    let query = `
      SELECT 
        g.nombre as grado,
        c.grupo,
        COUNT(m.id_matricula) as total_estudiantes,
        SUM(CASE WHEN m.es_nuevo = 1 THEN 1 ELSE 0 END) as nuevos,
        SUM(CASE WHEN m.es_nuevo = 0 THEN 1 ELSE 0 END) as antiguos,
        SUM(CASE WHEN m.id_estado_matricula = 1 THEN 1 ELSE 0 END) as activos,
        SUM(CASE WHEN m.id_estado_matricula = 2 THEN 1 ELSE 0 END) as cancelados
      FROM matricula m
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN grado g ON c.id_grado = g.id_grado
      WHERE 1=1
    `;
    
    const params = [];
    
    if (grado) {
      query += ' AND c.id_grado = ?';
      params.push(grado);
    }
    
    if (curso) {
      query += ' AND m.id_curso = ?';
      params.push(curso);
    }
    
    if (anio) {
      query += ' AND m.anio_lectivo = ?';
      params.push(anio);
    } else {
      query += ' AND m.anio_lectivo = YEAR(CURDATE())';
    }
    
    query += ' GROUP BY g.id_grado, g.nombre, c.id_curso, c.grupo ORDER BY g.nivel, c.grupo';
    
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error en getTendenciasMatricula:', error && error.message ? error.message : error);
    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const safeData = meses.map((nombre) => ({ mes: nombre, matriculados: 0, cancelados: 0 }));
    // Devolver datos seguros para no romper la UI si hay un problema en BD
    res.json(safeData);
  }
};

// REPORTE DE RENDIMIENTO ACADÉMICO
exports.getRendimientoAcademico = async (req, res) => {
  try {
    const { grado, curso, asignatura, anio } = req.query;
    
    let query = `
      SELECT 
        a.nombre as asignatura,
        g.nombre as grado,
        c.grupo,
        COUNT(DISTINCT n.id_matricula) as total_estudiantes,
        ROUND(AVG(n.nota_final), 2) as promedio_general,
        SUM(CASE WHEN n.id_estado_aprobacion = 1 THEN 1 ELSE 0 END) as aprobados,
        SUM(CASE WHEN n.id_estado_aprobacion = 2 THEN 1 ELSE 0 END) as reprobados,
        ROUND((SUM(CASE WHEN n.id_estado_aprobacion = 1 THEN 1 ELSE 0 END) * 100.0) / 
              NULLIF(COUNT(DISTINCT n.id_matricula), 0), 2) as porcentaje_aprobacion
      FROM nota n
      INNER JOIN asignatura a ON n.id_asignatura = a.id_asignatura
      INNER JOIN matricula m ON n.id_matricula = m.id_matricula
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN grado g ON c.id_grado = g.id_grado
      WHERE m.id_estado_matricula = 1
    `;
    
    const params = [];
    
    if (grado) {
      query += ' AND c.id_grado = ?';
      params.push(grado);
    }
    
    if (curso) {
      query += ' AND m.id_curso = ?';
      params.push(curso);
    }
    
    if (asignatura) {
      query += ' AND a.id_asignatura = ?';
      params.push(asignatura);
    }
    
    if (anio) {
      query += ' AND m.anio_lectivo = ?';
      params.push(anio);
    } else {
      query += ' AND m.anio_lectivo = YEAR(CURDATE())';
    }
    
    query += ' GROUP BY a.id_asignatura, a.nombre, g.nombre, c.grupo ORDER BY g.nivel, c.grupo, a.nombre';
    
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// HISTORIAL ACADÉMICO DE ESTUDIANTE
exports.getHistorialEstudiante = async (req, res) => {
  try {
    const { idEstudiante } = req.params;
    
    const query = `
      SELECT 
        m.anio_lectivo,
        g.nombre as grado,
        c.grupo,
        a.nombre as asignatura,
        n.nota_final,
        ea.nombre as estado,
        em.nombre as estado_matricula
      FROM matricula m
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN grado g ON c.id_grado = g.id_grado
      INNER JOIN estado_matricula em ON m.id_estado_matricula = em.id_estado_matricula
      LEFT JOIN nota n ON m.id_matricula = n.id_matricula
      LEFT JOIN asignatura a ON n.id_asignatura = a.id_asignatura
      LEFT JOIN estado_aprobacion ea ON n.id_estado_aprobacion = ea.id_estado_aprobacion
      WHERE m.id_estudiante = ?
      ORDER BY m.anio_lectivo DESC, a.nombre
    `;
    
    const [rows] = await pool.execute(query, [idEstudiante]);
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// PROMEDIO POR ASIGNATURA
exports.getPromedioAsignatura = async (req, res) => {
  try {
    const { idAsignatura, idCurso } = req.query;
    
    const query = `
      SELECT 
        a.nombre as asignatura,
        COUNT(n.id_nota) as total_estudiantes,
        ROUND(AVG(n.nota_final), 2) as promedio,
        MIN(n.nota_final) as nota_minima,
        MAX(n.nota_final) as nota_maxima,
        SUM(CASE WHEN n.id_estado_aprobacion = 1 THEN 1 ELSE 0 END) as aprobados,
        SUM(CASE WHEN n.id_estado_aprobacion = 2 THEN 1 ELSE 0 END) as reprobados
      FROM nota n
      INNER JOIN asignatura a ON n.id_asignatura = a.id_asignatura
      INNER JOIN matricula m ON n.id_matricula = m.id_matricula
      WHERE m.id_estado_matricula = 1
        AND m.anio_lectivo = YEAR(CURDATE())
        AND a.id_asignatura = ?
        AND m.id_curso = ?
      GROUP BY a.id_asignatura, a.nombre
    `;
    
    const [rows] = await pool.execute(query, [idAsignatura, idCurso]);
    res.json(rows[0] || {});
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ESTADÍSTICAS GENERALES
exports.getEstadisticasGenerales = async (req, res) => {
  try {
    const queries = {
      totalEstudiantes: 'SELECT COUNT(*) as total FROM estudiante WHERE activo = 1',
      totalMatriculasActivas: 'SELECT COUNT(*) as total FROM matricula WHERE id_estado_matricula = 1 AND anio_lectivo = YEAR(CURDATE())',
      totalDocentes: 'SELECT COUNT(*) as total FROM docente WHERE activo = 1',
      totalCursos: 'SELECT COUNT(*) as total FROM curso WHERE activo = 1',
      promedioGeneral: `
        SELECT ROUND(AVG(nota_final), 2) as promedio 
        FROM nota n 
        INNER JOIN matricula m ON n.id_matricula = m.id_matricula 
        WHERE m.anio_lectivo = YEAR(CURDATE()) AND m.id_estado_matricula = 1
      `
    };
    
    const resultados = {};
    
    for (const [key, query] of Object.entries(queries)) {
      const [rows] = await pool.execute(query);
      resultados[key] = rows[0].total || rows[0].promedio || 0;
    }
    
    res.json(resultados);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// TENDENCIAS DE MATRÍCULA Y DESERCIÓN (por mes del año)
exports.getTendenciasMatricula = async (req, res) => {
  try {
    const { anio } = req.query;
    const year = anio ? parseInt(anio, 10) : null;

    // Matriculados por mes (fecha_matricula)
    let matRows = [];
    try {
      const db = process.env.DB_NAME;
      const [colMat] = await pool.execute(
        'SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
        [db, 'matricula', 'fecha_matricula']
      );

      if (colMat && colMat.length > 0) {
        const sqlMat = `
          SELECT MONTH(fecha_matricula) AS mes, COUNT(*) AS total
          FROM matricula
          WHERE ${year ? 'YEAR(fecha_matricula) = ?' : 'YEAR(fecha_matricula) = YEAR(CURDATE())'}
          GROUP BY MONTH(fecha_matricula)
          ORDER BY mes
        `;
        const paramsMat = year ? [year] : [];
        const [rows] = await pool.execute(sqlMat, paramsMat);
        matRows = rows;
      } else {
        matRows = [];
      }
    } catch (e) {
      console.warn('Aviso en tendencias (matriculados):', e.message);
      matRows = [];
    }

    // Cancelados por mes (fecha_cancelacion)
    // En algunos entornos la columna puede no existir aún. Si no existe, devolvemos cero en todos los meses.
    let canRows = [];
    try {
      const db = process.env.DB_NAME;
      const [col] = await pool.execute(
        'SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
        [db, 'matricula', 'fecha_cancelacion']
      );

      if (col && col.length > 0) {
        const sqlCan = `
          SELECT MONTH(fecha_cancelacion) AS mes, COUNT(*) AS total
          FROM matricula
          WHERE fecha_cancelacion IS NOT NULL
            AND ${year ? 'YEAR(fecha_cancelacion) = ?' : 'YEAR(fecha_cancelacion) = YEAR(CURDATE())'}
          GROUP BY MONTH(fecha_cancelacion)
          ORDER BY mes
        `;
        const paramsCan = year ? [year] : [];
        const [rows] = await pool.execute(sqlCan, paramsCan);
        canRows = rows;
      } else {
        // columna no existe: mantener canRows vacío (todo en 0)
        canRows = [];
      }
    } catch (e) {
      // Si el chequeo o la consulta fallan, devolvemos cancelados en 0 para no romper el endpoint
      console.warn('Aviso en tendencias (cancelados):', e.message);
      canRows = [];
    }

    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const mapMat = new Map(matRows.map(r => [Number(r.mes), Number(r.total)]));
    const mapCan = new Map(canRows.map(r => [Number(r.mes), Number(r.total)]));

    const data = meses.map((nombre, idx) => {
      const m = idx + 1;
      return {
        mes: nombre,
        matriculados: mapMat.get(m) || 0,
        cancelados: mapCan.get(m) || 0
      };
    });

    res.json(data);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};