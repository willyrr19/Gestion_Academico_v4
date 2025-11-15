const pool = require('../config/database');

exports.getInfo = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT e.id_estudiante, e.codigo_estudiante,
             p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion, p.fecha_nacimiento, p.direccion, p.telefono, p.email,
             ti.nombre as tipo_identificacion, s.nombre as sexo,
             m.id_matricula, m.numero_matricula, m.fecha_matricula, m.anio_lectivo,
             c.grupo, g.nombre as grado, g.nivel,
             em.nombre as estado_matricula
      FROM estudiante e
      INNER JOIN persona p ON e.id_persona = p.id_persona
      INNER JOIN tipo_identificacion ti ON p.id_tipo_identificacion = ti.id_tipo_identificacion
      INNER JOIN sexo s ON p.id_sexo = s.id_sexo
      LEFT JOIN matricula m ON e.id_estudiante = m.id_estudiante 
        AND m.anio_lectivo = YEAR(CURDATE())
      LEFT JOIN curso c ON m.id_curso = c.id_curso
      LEFT JOIN grado g ON c.id_grado = g.id_grado
      LEFT JOIN estado_matricula em ON m.id_estado_matricula = em.id_estado_matricula
      WHERE e.id_estudiante = ?
    `;
    
    const [rows] = await pool.execute(query, [id]);
    
    if (rows.length > 0) {
      const estudiante = rows[0];
      res.json({
        ...estudiante,
        nombre_completo: `${estudiante.primer_nombre} ${estudiante.segundo_nombre || ''} ${estudiante.primer_apellido} ${estudiante.segundo_apellido || ''}`.trim()
      });
    } else {
      res.status(404).json({ error: 'Estudiante no encontrado' });
    }
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.getResponsables = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT r.id_responsable,
             p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion, p.telefono, p.email, p.direccion,
             re.parentesco, re.es_acudiente_principal
      FROM responsable_estudiante re
      INNER JOIN responsable r ON re.id_responsable = r.id_responsable
      INNER JOIN persona p ON r.id_persona = p.id_persona
      WHERE re.id_estudiante = ?
      ORDER BY re.es_acudiente_principal DESC, p.primer_apellido
    `;
    
    const [rows] = await pool.execute(query, [id]);
    
    const responsables = rows.map(r => ({
      ...r,
      nombre_completo: `${r.primer_nombre} ${r.segundo_nombre || ''} ${r.primer_apellido} ${r.segundo_apellido || ''}`.trim()
    }));
    
    res.json(responsables);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// Asignaturas del estudiante (año lectivo actual)
exports.getAsignaturasEstudiante = async (req, res) => {
  try {
    const { id } = req.params; // id_estudiante
    const query = `
      SELECT 
        a.id_asignatura AS codigo,
        a.nombre AS nombre,
        d.id_docente,
        CONCAT_WS(' ', pd.primer_nombre, pd.segundo_nombre, pd.primer_apellido, pd.segundo_apellido) AS profesor
      FROM estudiante e
      LEFT JOIN matricula m ON e.id_estudiante = m.id_estudiante 
        AND m.anio_lectivo = YEAR(CURDATE())
      LEFT JOIN curso c ON m.id_curso = c.id_curso
      LEFT JOIN grado g ON c.id_grado = g.id_grado
      LEFT JOIN asignatura a ON g.id_grado = a.id_grado AND a.activo = 1
      LEFT JOIN docente d ON c.id_docente = d.id_docente
      LEFT JOIN persona pd ON d.id_persona = pd.id_persona
      WHERE e.id_estudiante = ?
      ORDER BY a.nombre
    `;
    const [rows] = await pool.execute(query, [id]);
    res.json(Array.isArray(rows) ? rows : []);
  } catch (error) {
    console.error('Error getAsignaturasEstudiante:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// Buscar estudiante por documento
exports.buscarPorDocumento = async (req, res) => {
  try {
    const { doc } = req.params;

    const query = `
      SELECT e.id_estudiante, e.codigo_estudiante,
             p.id_persona, p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
             p.numero_identificacion, p.fecha_nacimiento, p.direccion, p.barrio, p.telefono, p.email,
             p.id_tipo_identificacion, p.id_sexo, p.id_pais_nacimiento
      FROM estudiante e
      INNER JOIN persona p ON e.id_persona = p.id_persona
      WHERE p.numero_identificacion = ?
      LIMIT 1
    `;

    const [rows] = await pool.execute(query, [doc]);

    if (rows.length > 0) {
      const est = rows[0];
      res.json({ success: true, estudiante: est });
    } else {
      res.json({ success: false, message: 'No encontrado' });
    }
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, error: 'Error en el servidor' });
  }
};

// Utilidad local: verificar si existe una columna en la tabla (para esquemas variables)
const hasColumn = async (table, column) => {
  try {
    const db = process.env.DB_NAME;
    const [rows] = await pool.execute(
      'SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
      [db, table, column]
    );
    return rows && rows.length > 0;
  } catch (_) {
    return false;
  }
};

exports.registrar = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    console.log('Registrar estudiante - body recibido:', req.body);

    const {
      // Datos persona
      id_tipo_identificacion,
      id_sexo,
      id_pais_nacimiento,
      numero_identificacion,
      primer_nombre,
      segundo_nombre,
      primer_apellido,
      segundo_apellido,
      fecha_nacimiento,
      direccion,
      barrio,
      telefono,
      email
    } = req.body;
    
    // Validaciones mínimas
    if (!numero_identificacion || !primer_nombre || !primer_apellido) {
      await connection.rollback();
      return res.status(400).json({ success: false, error: 'Documento, primer nombre y primer apellido son requeridos' });
    }

    // Verificar si columnas clave existen en el esquema
    const hasTipoIdent = await hasColumn('persona', 'id_tipo_identificacion');
    const hasSexo = await hasColumn('persona', 'id_sexo');
    const hasPaisNac = await hasColumn('persona', 'id_pais_nacimiento');
    const hasSegundoNombre = await hasColumn('persona', 'segundo_nombre');
    const hasSegundoApellido = await hasColumn('persona', 'segundo_apellido');
    const hasFechaNac = await hasColumn('persona', 'fecha_nacimiento');
    const hasDireccion = await hasColumn('persona', 'direccion');
    const hasBarrio = await hasColumn('persona', 'barrio');
    const hasTelefono = await hasColumn('persona', 'telefono');
    const hasEmail = await hasColumn('persona', 'email');

    // Verificar si ya existe (adaptado a esquema)
    let sqlExiste = 'SELECT id_persona FROM persona WHERE numero_identificacion = ?';
    const existeParams = [numero_identificacion];
    if (hasTipoIdent && id_tipo_identificacion) {
      sqlExiste += ' AND id_tipo_identificacion = ?';
      existeParams.push(id_tipo_identificacion);
    }
    const [existe] = await connection.execute(sqlExiste, existeParams);
    
    if (existe.length > 0) {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        error: 'Ya existe una persona con este documento' 
      });
    }
    
    // Construir INSERT dinámico según columnas existentes
    const cols = ['numero_identificacion', 'primer_nombre', 'primer_apellido'];
    const vals = [numero_identificacion, primer_nombre, primer_apellido];
    if (hasTipoIdent) { cols.push('id_tipo_identificacion'); vals.push(id_tipo_identificacion || null); }
    if (hasSexo) { cols.push('id_sexo'); vals.push(id_sexo || null); }
    if (hasPaisNac) { cols.push('id_pais_nacimiento'); vals.push(id_pais_nacimiento || null); }
    if (hasSegundoNombre) { cols.push('segundo_nombre'); vals.push(segundo_nombre || null); }
    if (hasSegundoApellido) { cols.push('segundo_apellido'); vals.push(segundo_apellido || null); }
    if (hasFechaNac) { cols.push('fecha_nacimiento'); vals.push(fecha_nacimiento || null); }
    if (hasDireccion) { cols.push('direccion'); vals.push(direccion || null); }
    if (hasBarrio) { cols.push('barrio'); vals.push(barrio || null); }
    if (hasTelefono) { cols.push('telefono'); vals.push(telefono || null); }
    if (hasEmail) { cols.push('email'); vals.push(email || null); }

    const placeholders = cols.map(() => '?').join(', ');
    const sqlInsert = `INSERT INTO persona (${cols.join(', ')}) VALUES (${placeholders})`;
    const [resultPersona] = await connection.execute(sqlInsert, vals);
    
    const idPersona = resultPersona.insertId;
    
    // Generar código estudiante
    const [countEst] = await connection.execute(
      'SELECT COUNT(*) as total FROM estudiante'
    );
    const codigoEstudiante = `EST${String(countEst[0].total + 1).padStart(6, '0')}`;
    
    // Insertar estudiante
    const [resultEst] = await connection.execute(
      `INSERT INTO estudiante (id_persona, codigo_estudiante, fecha_registro, activo)
       VALUES (?, ?, CURDATE(), 1)`,
      [idPersona, codigoEstudiante]
    );
    
    await connection.commit();
    
    res.json({
      success: true,
      message: 'Estudiante registrado correctamente',
      id_estudiante: resultEst.insertId,
      codigo_estudiante: codigoEstudiante
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error:', error);
    res.status(500).json({ 
      success: false, 
      error: error?.sqlMessage || 'Error al registrar estudiante' 
    });
  } finally {
    connection.release();
  }
};
