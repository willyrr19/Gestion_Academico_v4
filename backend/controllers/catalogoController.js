const pool = require('../config/database');

// Utilidad: verificar si existe una columna en la tabla (para esquemas variables)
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

// PAÍSES
exports.getPaises = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM pais ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// Crear País
exports.crearPais = async (req, res) => {
  try {
    const { nombre, codigo, activo } = req.body;
    if (!nombre) return res.status(400).json({ success: false, error: 'Nombre es requerido' });

    const includeCodigo = await hasColumn('pais', 'codigo');
    const includeActivo = await hasColumn('pais', 'activo');
    const act = Number(activo) === 1 ? 1 : 0;
    let cols = ['nombre'];
    let params = [nombre];
    if (includeCodigo) { cols.push('codigo'); params.push(codigo || null); }
    if (includeActivo) { cols.push('activo'); params.push(act); }
    const sql = `INSERT INTO pais (${cols.join(', ')}) VALUES (${params.map(()=>'?').join(', ')})`;

    const [result] = await pool.execute(sql, params);
    res.json({ success: true, id_pais: result.insertId });
  } catch (error) {
    console.error('Error crearPais:', error);
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'Nombre o código de país ya existe' });
    }
    res.status(500).json({ success: false, error: 'Error al crear país' });
  }
};

// Actualizar País
exports.actualizarPais = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, codigo, activo } = req.body;
    const includeCodigo = await hasColumn('pais', 'codigo');
    const includeActivo = await hasColumn('pais', 'activo');
    const act = Number(activo) === 1 ? 1 : 0;
    let sets = ['nombre = ?'];
    let params = [nombre];
    if (includeCodigo) { sets.push('codigo = ?'); params.push(codigo || null); }
    if (includeActivo) { sets.push('activo = ?'); params.push(act); }
    params.push(id);
    const sql = `UPDATE pais SET ${sets.join(', ')} WHERE id_pais = ?`;

    await pool.execute(sql, params);
    res.json({ success: true });
  } catch (error) {
    console.error('Error actualizarPais:', error);
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'Nombre o código de país ya existe' });
    }
    res.status(500).json({ success: false, error: 'Error al actualizar país' });
  }
};

// Eliminar País
exports.eliminarPais = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.execute('DELETE FROM pais WHERE id_pais = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error eliminarPais:', error);
    if (error && error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ success: false, error: 'No se puede eliminar: hay departamentos asociados' });
    }
    res.status(500).json({ success: false, error: 'Error al eliminar país' });
  }
};

// Cambiar estado País
exports.cambiarEstadoPais = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    await pool.execute('UPDATE pais SET activo = ? WHERE id_pais = ?', [Number(activo) === 1 ? 1 : 0, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error cambiarEstadoPais:', error);
    res.status(500).json({ success: false, error: 'Error al cambiar estado del país' });
  }
};

// DEPARTAMENTOS
exports.getDepartamentos = async (req, res) => {
  try {
    const { idPais } = req.params;
    const query = idPais
      ? 'SELECT * FROM departamento WHERE id_pais = ? ORDER BY nombre'
      : 'SELECT * FROM departamento ORDER BY nombre';
    
    const params = idPais ? [idPais] : [];
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// Crear Departamento
exports.crearDepartamento = async (req, res) => {
  try {
    const { id_pais, nombre, activo, codigo } = req.body;
    if (!id_pais || !nombre) return res.status(400).json({ success: false, error: 'id_pais y nombre son requeridos' });
    const includeActivo = await hasColumn('departamento', 'activo');
    const includeCodigo = await hasColumn('departamento', 'codigo');
    let cols = ['id_pais', 'nombre'];
    let params = [id_pais, nombre];
    if (includeCodigo) { cols.push('codigo'); params.push(codigo || null); }
    if (includeActivo) { cols.push('activo'); params.push(Number(activo) === 1 ? 1 : 0); }
    const sql = `INSERT INTO departamento (${cols.join(', ')}) VALUES (${params.map(()=>'?').join(', ')})`;
    const [result] = await pool.execute(sql, params);
    res.json({ success: true, id_departamento: result.insertId });
  } catch (error) {
    console.error('Error crearDepartamento:', error);
    if (error && error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, error: 'El país especificado no existe' });
    }
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'El departamento ya existe en ese país' });
    }
    res.status(500).json({ success: false, error: 'Error al crear departamento' });
  }
};

// Actualizar Departamento
exports.actualizarDepartamento = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_pais, nombre, activo, codigo } = req.body;
    const includeActivo = await hasColumn('departamento', 'activo');
    const includeCodigo = await hasColumn('departamento', 'codigo');
    let sets = ['id_pais = ?', 'nombre = ?'];
    let params = [id_pais, nombre];
    if (includeCodigo) { sets.push('codigo = ?'); params.push(codigo || null); }
    if (includeActivo) { sets.push('activo = ?'); params.push(Number(activo) === 1 ? 1 : 0); }
    params.push(id);
    const sql = `UPDATE departamento SET ${sets.join(', ')} WHERE id_departamento = ?`;
    await pool.execute(sql, params);
    res.json({ success: true });
  } catch (error) {
    console.error('Error actualizarDepartamento:', error);
    if (error && error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, error: 'El país especificado no existe' });
    }
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'El departamento ya existe en ese país' });
    }
    res.status(500).json({ success: false, error: 'Error al actualizar departamento' });
  }
};

// Eliminar Departamento
exports.eliminarDepartamento = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.execute('DELETE FROM departamento WHERE id_departamento = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error eliminarDepartamento:', error);
    if (error && error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ success: false, error: 'No se puede eliminar: hay municipios asociados' });
    }
    res.status(500).json({ success: false, error: 'Error al eliminar departamento' });
  }
};

// Cambiar estado Departamento
exports.cambiarEstadoDepartamento = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    await pool.execute('UPDATE departamento SET activo = ? WHERE id_departamento = ?', [Number(activo) === 1 ? 1 : 0, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error cambiarEstadoDepartamento:', error);
    res.status(500).json({ success: false, error: 'Error al cambiar estado del departamento' });
  }
};

// MUNICIPIOS
exports.getMunicipios = async (req, res) => {
  try {
    const { idDepartamento } = req.params;
    const [rows] = await pool.execute(
      'SELECT * FROM municipio WHERE id_departamento = ? ORDER BY nombre',
      [idDepartamento]
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// Crear Municipio
exports.crearMunicipio = async (req, res) => {
  try {
    const { id_departamento, nombre, activo, codigo, codigo_dane } = req.body;
    if (!id_departamento || !nombre) return res.status(400).json({ success: false, error: 'id_departamento y nombre son requeridos' });

    const includeActivo = await hasColumn('municipio', 'activo');
    const includeCodigo = (await hasColumn('municipio', 'codigo')) || (await hasColumn('municipio', 'codigo_dane'));
    const codigoCol = (await hasColumn('municipio', 'codigo')) ? 'codigo' : ((await hasColumn('municipio', 'codigo_dane')) ? 'codigo_dane' : null);

    let sql = 'INSERT INTO municipio (id_departamento, nombre';
    const params = [id_departamento, nombre];
    if (includeCodigo && codigoCol) { sql += `, ${codigoCol}`; params.push(codigo ?? codigo_dane ?? null); }
    if (includeActivo) { sql += ', activo'; params.push(Number(activo) === 1 ? 1 : 0); }
    sql += ') VALUES (' + params.map(()=>'?').join(', ') + ')';

    const [result] = await pool.execute(sql, params);
    res.json({ success: true, id_municipio: result.insertId });
  } catch (error) {
    console.error('Error crearMunicipio:', error);
    if (error && error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, error: 'El departamento especificado no existe' });
    }
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'El municipio ya existe en ese departamento' });
    }
    res.status(500).json({ success: false, error: 'Error al crear municipio' });
  }
};

// Actualizar Municipio
exports.actualizarMunicipio = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_departamento, nombre, activo, codigo, codigo_dane } = req.body;

    const includeActivo = await hasColumn('municipio', 'activo');
    const includeCodigo = (await hasColumn('municipio', 'codigo')) || (await hasColumn('municipio', 'codigo_dane'));
    const codigoCol = (await hasColumn('municipio', 'codigo')) ? 'codigo' : ((await hasColumn('municipio', 'codigo_dane')) ? 'codigo_dane' : null);

    let sql = 'UPDATE municipio SET id_departamento = ?, nombre = ?';
    const params = [id_departamento, nombre];
    if (includeCodigo && codigoCol) { sql += `, ${codigoCol} = ?`; params.push(codigo ?? codigo_dane ?? null); }
    if (includeActivo) { sql += ', activo = ?'; params.push(Number(activo) === 1 ? 1 : 0); }
    sql += ' WHERE id_municipio = ?';
    params.push(id);

    await pool.execute(sql, params);
    res.json({ success: true });
  } catch (error) {
    console.error('Error actualizarMunicipio:', error);
    if (error && error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ success: false, error: 'El departamento especificado no existe' });
    }
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'El municipio ya existe en ese departamento' });
    }
    res.status(500).json({ success: false, error: 'Error al actualizar municipio' });
  }
};

// Eliminar Municipio
exports.eliminarMunicipio = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.execute('DELETE FROM municipio WHERE id_municipio = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error eliminarMunicipio:', error);
    res.status(500).json({ success: false, error: 'Error al eliminar municipio' });
  }
};

// Cambiar estado Municipio
exports.cambiarEstadoMunicipio = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    await pool.execute('UPDATE municipio SET activo = ? WHERE id_municipio = ?', [Number(activo) === 1 ? 1 : 0, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error cambiarEstadoMunicipio:', error);
    res.status(500).json({ success: false, error: 'Error al cambiar estado del municipio' });
  }
};

// TIPOS DE IDENTIFICACIÓN
exports.getTiposIdentificacion = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM tipo_identificacion ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// SEXOS
exports.getSexos = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM sexo ORDER BY id_sexo'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// GRADOS
exports.getGrados = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM grado WHERE activo = 1 ORDER BY nivel'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// CURSOS
exports.getCursos = async (req, res) => {
  try {
    const { idGrado } = req.query;
    
    let query = `
      SELECT c.*, g.nombre as grado, g.nivel,
             d.codigo_docente,
             p.primer_nombre as docente_nombre, p.primer_apellido as docente_apellido
      FROM curso c
      INNER JOIN grado g ON c.id_grado = g.id_grado
      LEFT JOIN docente d ON c.id_docente = d.id_docente
      LEFT JOIN persona p ON d.id_persona = p.id_persona
      WHERE c.activo = 1
    `;
    
    const params = [];
    
    if (idGrado) {
      query += ' AND c.id_grado = ?';
      params.push(idGrado);
    }
    
    query += ' ORDER BY g.nivel, c.grupo';
    
    const [rows] = await pool.execute(query, params);
    
    const cursos = rows.map(c => ({
      ...c,
      nombre_docente: c.docente_nombre ? `${c.docente_nombre} ${c.docente_apellido}` : 'Sin asignar',
      nombre_completo: `${c.grado} ${c.grupo}`
    }));
    
    res.json(cursos);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ASIGNATURAS
exports.getAsignaturas = async (req, res) => {
  try {
    const { idGrado } = req.params;
    const [rows] = await pool.execute(
      'SELECT * FROM asignatura WHERE id_grado = ? AND activo = 1 ORDER BY nombre',
      [idGrado]
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// JORNADAS
exports.getJornadas = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM jornada WHERE activo = 1 ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// INSTITUCIONES
exports.getInstituciones = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM institucion WHERE activo = 1 ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ESTADOS DE MATRÍCULA
exports.getEstadosMatricula = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM estado_matricula ORDER BY nombre'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ESTADOS DE APROBACIÓN
exports.getEstadosAprobacion = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM estado_aprobacion ORDER BY id_estado_aprobacion'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// PERÍODOS
exports.getPeriodos = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM periodo WHERE activo = 1 ORDER BY orden'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ===== CRUD Períodos =====
exports.crearPeriodo = async (req, res) => {
  try {
    const { orden, nombre, ponderacion, activo } = req.body;
    if (!nombre || typeof orden === 'undefined') {
      return res.status(400).json({ error: 'Nombre y orden son obligatorios' });
    }
    const [result] = await pool.execute(
      'INSERT INTO periodo (orden, nombre, ponderacion, activo, fecha_creacion) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
      [parseInt(orden), nombre, ponderacion ?? null, activo ? 1 : 0]
    );
    res.json({ success: true, id_periodo: result.insertId });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.actualizarPeriodo = async (req, res) => {
  try {
    const { id } = req.params;
    const { orden, nombre, ponderacion, activo } = req.body;
    const [result] = await pool.execute(
      'UPDATE periodo SET orden = ?, nombre = ?, ponderacion = ?, activo = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id_periodo = ?',
      [parseInt(orden), nombre, ponderacion ?? null, activo ? 1 : 0, id]
    );
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.eliminarPeriodo = async (req, res) => {
  try {
    const { id } = req.params;
    const [refs] = await pool.execute(
      'SELECT 1 FROM calificacion_periodo WHERE id_periodo = ? LIMIT 1',
      [id]
    );
    if (refs.length > 0) {
      return res.status(400).json({ error: 'No se puede eliminar el período: tiene calificaciones asociadas' });
    }
    const [result] = await pool.execute('DELETE FROM periodo WHERE id_periodo = ?', [id]);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ===== CRUD Jornadas =====
exports.crearJornada = async (req, res) => {
  try {
    const { nombre, horario, activo } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
    const [result] = await pool.execute(
      'INSERT INTO jornada (nombre, horario, activo, fecha_creacion) VALUES (?, ?, ?, CURRENT_TIMESTAMP)',
      [nombre, horario ?? null, activo ? 1 : 0]
    );
    res.json({ success: true, id_jornada: result.insertId });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.actualizarJornada = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, horario, activo } = req.body;
    const [result] = await pool.execute(
      'UPDATE jornada SET nombre = ?, horario = ?, activo = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id_jornada = ?',
      [nombre, horario ?? null, activo ? 1 : 0, id]
    );
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.eliminarJornada = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.execute('DELETE FROM jornada WHERE id_jornada = ?', [id]);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ===== CRUD Asignaturas =====
exports.crearAsignatura = async (req, res) => {
  try {
    const { id_grado, nombre, horas_semanales, activo } = req.body;
    if (!id_grado || !nombre) return res.status(400).json({ error: 'Grado y nombre son obligatorios' });
    const [result] = await pool.execute(
      'INSERT INTO asignatura (id_grado, nombre, horas_semanales, activo, fecha_creacion) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
      [id_grado, nombre, horas_semanales ?? null, activo ? 1 : 0]
    );
    res.json({ success: true, id_asignatura: result.insertId });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.actualizarAsignatura = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_grado, nombre, horas_semanales, activo } = req.body;
    const [result] = await pool.execute(
      'UPDATE asignatura SET id_grado = ?, nombre = ?, horas_semanales = ?, activo = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id_asignatura = ?',
      [id_grado, nombre, horas_semanales ?? null, activo ? 1 : 0, id]
    );
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.eliminarAsignatura = async (req, res) => {
  try {
    const { id } = req.params;
    const [refs1] = await pool.execute('SELECT 1 FROM nota WHERE id_asignatura = ? LIMIT 1', [id]);
    const [refs2] = await pool.execute('SELECT 1 FROM calificacion_periodo WHERE id_asignatura = ? LIMIT 1', [id]);
    if (refs1.length > 0 || refs2.length > 0) {
      return res.status(400).json({ error: 'No se puede eliminar: existen notas asociadas' });
    }
    const [result] = await pool.execute('DELETE FROM asignatura WHERE id_asignatura = ?', [id]);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ===== CRUD Cursos =====
exports.crearCurso = async (req, res) => {
  try {
    const { id_grado, grupo, id_docente, activo } = req.body;
    if (!id_grado || !grupo) return res.status(400).json({ error: 'Grado y grupo son obligatorios' });
    const [result] = await pool.execute(
      'INSERT INTO curso (id_grado, grupo, id_docente, activo, fecha_creacion) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)',
      [id_grado, grupo, id_docente ?? null, activo ? 1 : 0]
    );
    res.json({ success: true, id_curso: result.insertId });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.actualizarCurso = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_grado, grupo, id_docente, activo } = req.body;
    const [result] = await pool.execute(
      'UPDATE curso SET id_grado = ?, grupo = ?, id_docente = ?, activo = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id_curso = ?',
      [id_grado, grupo, id_docente ?? null, activo ? 1 : 0, id]
    );
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};

exports.eliminarCurso = async (req, res) => {
  try {
    const { id } = req.params;
    const [refs] = await pool.execute('SELECT 1 FROM matricula WHERE id_curso = ? LIMIT 1', [id]);
    if (refs.length > 0) {
      return res.status(400).json({ error: 'No se puede eliminar: existen matrículas asociadas' });
    }
    const [result] = await pool.execute('DELETE FROM curso WHERE id_curso = ?', [id]);
    res.json({ success: true, affectedRows: result.affectedRows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
};
