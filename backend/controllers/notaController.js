const pool = require('../config/database');

exports.getCalificaciones = async (req, res) => {
  try {
    const { idMatricula } = req.params;
    
    const query = `
      SELECT 
        a.id_asignatura,
        a.nombre AS asignatura,
        a.intensidad_horaria,
        MAX(CASE WHEN cp.id_periodo = 1 THEN cp.calificacion END) AS periodo1,
        MAX(CASE WHEN cp.id_periodo = 2 THEN cp.calificacion END) AS periodo2,
        MAX(CASE WHEN cp.id_periodo = 3 THEN cp.calificacion END) AS periodo3,
        MAX(CASE WHEN cp.id_periodo = 4 THEN cp.calificacion END) AS periodo4,
        n.nota_final,
        ea.nombre AS estado,
        SUM(CASE WHEN cp.id_periodo IN (1,2,3,4) THEN 1 ELSE 0 END) AS periodos_registrados
      FROM matricula m
      INNER JOIN curso c ON m.id_curso = c.id_curso
      INNER JOIN asignatura a ON c.id_grado = a.id_grado
      LEFT JOIN calificacion_periodo cp ON a.id_asignatura = cp.id_asignatura 
        AND cp.id_matricula = m.id_matricula
      LEFT JOIN nota n ON a.id_asignatura = n.id_asignatura 
        AND n.id_matricula = m.id_matricula
      LEFT JOIN estado_aprobacion ea ON n.id_estado_aprobacion = ea.id_estado_aprobacion
      WHERE m.id_matricula = ? AND a.activo = 1
      GROUP BY a.id_asignatura, a.nombre, a.intensidad_horaria, n.nota_final, ea.nombre
      ORDER BY a.nombre
    `;
    
    const [rows] = await pool.execute(query, [idMatricula]);
    res.json(rows);
  } catch (error) {
    console.error('Error en getCalificaciones:', error);
    res.status(500).json({ 
      success: false,
      error: 'Error al obtener calificaciones',
      details: error.message 
    });
  }
};

exports.registrarNota = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { id_matricula, id_asignatura, id_periodo, calificacion, observaciones } = req.body;
    
    // Validar que vengan los datos necesarios
    if (!id_matricula || !id_asignatura || !id_periodo || calificacion === undefined) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ 
        success: false, 
        error: 'Faltan datos requeridos' 
      });
    }
    
    // Validar calificación
    const notaNum = parseFloat(calificacion);
    if (isNaN(notaNum) || notaNum < 0 || notaNum > 5) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ 
        success: false, 
        error: 'La calificación debe estar entre 0 y 5' 
      });
    }
    
    // Determinar estado
    const id_estado_aprobacion = notaNum >= 3.0 ? 1 : 2;
    
    // Verificar que exista la matrícula
    const [matriculaExiste] = await connection.execute(
      'SELECT id_matricula FROM matricula WHERE id_matricula = ?',
      [id_matricula]
    );
    
    if (matriculaExiste.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({
        success: false,
        error: 'Matrícula no encontrada'
      });
    }
    
    // Verificar que exista la asignatura
    const [asignaturaExiste] = await connection.execute(
      'SELECT id_asignatura FROM asignatura WHERE id_asignatura = ?',
      [id_asignatura]
    );
    
    if (asignaturaExiste.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({
        success: false,
        error: 'Asignatura no encontrada'
      });
    }
    
    // Insertar o actualizar calificación del período
    const [result] = await connection.execute(
      `INSERT INTO calificacion_periodo 
       (id_matricula, id_asignatura, id_periodo, calificacion, id_estado_aprobacion, observaciones)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
         calificacion = VALUES(calificacion),
         id_estado_aprobacion = VALUES(id_estado_aprobacion),
         observaciones = VALUES(observaciones),
         fecha_modificacion = CURRENT_TIMESTAMP`,
      [id_matricula, id_asignatura, id_periodo, notaNum, id_estado_aprobacion, observaciones || null]
    );
    
    // Calcular nota final (promedio de los 4 períodos, faltantes valen 0.1)
    const [periodos] = await connection.execute(
      `SELECT id_periodo, calificacion
       FROM calificacion_periodo
       WHERE id_matricula = ? AND id_asignatura = ?`,
      [id_matricula, id_asignatura]
    );

    const mapa = new Map(periodos.map(p => [Number(p.id_periodo), parseFloat(p.calificacion)]));
    const valores = [1, 2, 3, 4].map(p => {
      const v = mapa.get(p);
      return typeof v === 'number' && !isNaN(v) ? v : 0.0;
    });
    const sum = valores.reduce((acc, v) => acc + v, 0);
    const notaFinal = (sum / 4).toFixed(2);
    const completos = [1, 2, 3, 4].every(p => mapa.has(p));
    // Asegurar que exista el estado 'Pendiente' (id=3)
    if (!completos) {
      await connection.execute(
        `INSERT INTO estado_aprobacion (id_estado_aprobacion, nombre)
         VALUES (3, 'Pendiente')
         ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)`
      );
    }
    const estadoFinal = completos ? (notaFinal >= 3.0 ? 1 : 2) : 3;

    // Actualizar o insertar nota final
    await connection.execute(
      `INSERT INTO nota 
       (id_matricula, id_asignatura, id_estado_aprobacion, nota_final)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
         nota_final = VALUES(nota_final),
         id_estado_aprobacion = VALUES(id_estado_aprobacion),
         fecha_modificacion = CURRENT_TIMESTAMP`,
      [id_matricula, id_asignatura, estadoFinal, notaFinal]
    );
    
    await connection.commit();
    connection.release();
    
    const estadoTexto = estadoFinal === 3 
      ? 'Pendiente' 
      : (estadoFinal === 1 ? 'Aprobado' : 'Reprobado');

    res.json({ 
      success: true, 
      message: 'Nota registrada correctamente',
      calificacion: notaNum,
      estado: estadoTexto
    });
    
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('Error en registrarNota:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Error al registrar nota',
      details: error.message 
    });
  }
};

exports.modificarNota = async (req, res) => {
  try {
    const { id } = req.params;
    const { calificacion, observaciones } = req.body;
    
    if (!calificacion) {
      return res.status(400).json({ 
        success: false, 
        error: 'La calificación es requerida' 
      });
    }
    
    const notaNum = parseFloat(calificacion);
    if (isNaN(notaNum) || notaNum < 0 || notaNum > 5) {
      return res.status(400).json({ 
        success: false, 
        error: 'La calificación debe estar entre 0 y 5' 
      });
    }
    
    const id_estado_aprobacion = notaNum >= 3.0 ? 1 : 2;
    
    const [result] = await pool.execute(
      `UPDATE calificacion_periodo 
       SET calificacion = ?, 
           id_estado_aprobacion = ?, 
           observaciones = ?,
           fecha_modificacion = CURRENT_TIMESTAMP
       WHERE id_calificacion_periodo = ?`,
      [notaNum, id_estado_aprobacion, observaciones || null, id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        error: 'Calificación no encontrada'
      });
    }
    
    // Recalcular nota final para la combinación matricula/asignatura correspondiente
    const [row] = await pool.execute(
      `SELECT id_matricula, id_asignatura FROM calificacion_periodo WHERE id_calificacion_periodo = ?`,
      [id]
    );
    if (row && row[0]) {
      const { id_matricula, id_asignatura } = row[0];
      const [periodos] = await pool.execute(
        `SELECT id_periodo, calificacion
         FROM calificacion_periodo
         WHERE id_matricula = ? AND id_asignatura = ?`,
        [id_matricula, id_asignatura]
      );
      const mapa = new Map(periodos.map(p => [Number(p.id_periodo), parseFloat(p.calificacion)]));
      const valores = [1, 2, 3, 4].map(p => {
        const v = mapa.get(p);
        return typeof v === 'number' && !isNaN(v) ? v : 0.0;
      });
      const sum = valores.reduce((acc, v) => acc + v, 0);
      const notaFinal = (sum / 4).toFixed(2);
      const completos = [1, 2, 3, 4].every(p => mapa.has(p));
      if (!completos) {
        await pool.execute(
          `INSERT INTO estado_aprobacion (id_estado_aprobacion, nombre)
           VALUES (3, 'Pendiente')
           ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)`
        );
      }
      const estadoFinal = completos ? (notaFinal >= 3.0 ? 1 : 2) : 3;
      await pool.execute(
        `INSERT INTO nota 
         (id_matricula, id_asignatura, id_estado_aprobacion, nota_final)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           nota_final = VALUES(nota_final),
           id_estado_aprobacion = VALUES(id_estado_aprobacion),
           fecha_modificacion = CURRENT_TIMESTAMP`,
        [id_matricula, id_asignatura, estadoFinal, notaFinal]
      );
    }

    res.json({ 
      success: true, 
      message: 'Nota modificada correctamente' 
    });
  } catch (error) {
    console.error('Error en modificarNota:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Error al modificar nota',
      details: error.message 
    });
  }
};

// Recalcular todas las notas finales y estados de aprobación
exports.recalcularTodas = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Obtener todas las combinaciones con al menos una calificación registrada
    const [combos] = await connection.execute(
      `SELECT DISTINCT id_matricula, id_asignatura
       FROM calificacion_periodo`
    );

    let total = 0;
    let aprobados = 0;
    let reprobados = 0;
    let pendientes = 0;

    for (const row of combos) {
      const id_matricula = Number(row.id_matricula);
      const id_asignatura = Number(row.id_asignatura);

      const [periodos] = await connection.execute(
        `SELECT id_periodo, calificacion
         FROM calificacion_periodo
         WHERE id_matricula = ? AND id_asignatura = ?`,
        [id_matricula, id_asignatura]
      );

      const mapa = new Map(periodos.map(p => [Number(p.id_periodo), parseFloat(p.calificacion)]));
      const valores = [1, 2, 3, 4].map(p => {
        const v = mapa.get(p);
        return typeof v === 'number' && !isNaN(v) ? v : 0.0;
      });
      const sum = valores.reduce((acc, v) => acc + v, 0);
      const notaFinal = Number((sum / 4).toFixed(2));
      const completos = [1, 2, 3, 4].every(p => mapa.has(p));
      if (!completos) {
        await connection.execute(
          `INSERT INTO estado_aprobacion (id_estado_aprobacion, nombre)
           VALUES (3, 'Pendiente')
           ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)`
        );
      }
      const estadoFinal = completos ? (notaFinal >= 3.0 ? 1 : 2) : 3;

      await connection.execute(
        `INSERT INTO nota 
         (id_matricula, id_asignatura, id_estado_aprobacion, nota_final)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           nota_final = VALUES(nota_final),
           id_estado_aprobacion = VALUES(id_estado_aprobacion),
           fecha_modificacion = CURRENT_TIMESTAMP`,
        [id_matricula, id_asignatura, estadoFinal, notaFinal]
      );

      total += 1;
      if (estadoFinal === 1) aprobados += 1;
      else if (estadoFinal === 2) reprobados += 1;
      else pendientes += 1;
    }

    await connection.commit();
    connection.release();

    res.json({
      success: true,
      message: 'Recalculadas todas las notas finales',
      resumen: { total, aprobados, reprobados, pendientes }
    });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('Error en recalcularTodas:', error);
    res.status(500).json({
      success: false,
      error: 'Error al recalcular notas',
      details: error.message
    });
  }
};
