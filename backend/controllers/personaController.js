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

exports.getPersonas = async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM persona ORDER BY id_persona DESC');
    res.json(rows);
  } catch (error) {
    console.error('Error getPersonas:', error);
    res.status(500).json({ error: 'Error al obtener personas' });
  }
};

exports.buscarPorDocumento = async (req, res) => {
  try {
    const { doc } = req.params;
    const [rows] = await pool.execute('SELECT * FROM persona WHERE numero_identificacion = ? LIMIT 1', [doc]);
    if (rows.length > 0) {
      res.json({ success: true, persona: rows[0] });
    } else {
      res.json({ success: false, message: 'No encontrado' });
    }
  } catch (error) {
    console.error('Error buscarPorDocumento:', error);
    res.status(500).json({ success: false, error: 'Error en el servidor' });
  }
};

exports.crearPersona = async (req, res) => {
  try {
    const {
      numero_identificacion,
      primer_nombre,
      segundo_nombre,
      primer_apellido,
      segundo_apellido,
      id_tipo_identificacion,
      id_sexo,
      id_pais_nacimiento,
      fecha_nacimiento,
      direccion,
      barrio,
      telefono,
      email
    } = req.body;

    if (!numero_identificacion || !primer_nombre || !primer_apellido) {
      return res.status(400).json({ success: false, error: 'Documento, primer nombre y primer apellido son requeridos' });
    }

    const [existe] = await pool.execute('SELECT id_persona FROM persona WHERE numero_identificacion = ? LIMIT 1', [numero_identificacion]);
    if (existe.length > 0) {
      return res.status(409).json({ success: false, error: 'Ya existe una persona con este documento' });
    }

    const cols = ['numero_identificacion', 'primer_nombre', 'primer_apellido'];
    const vals = [numero_identificacion, primer_nombre, primer_apellido];
    if (await hasColumn('persona', 'segundo_nombre')) { cols.push('segundo_nombre'); vals.push(segundo_nombre || null); }
    if (await hasColumn('persona', 'segundo_apellido')) { cols.push('segundo_apellido'); vals.push(segundo_apellido || null); }
    if (await hasColumn('persona', 'id_tipo_identificacion')) { cols.push('id_tipo_identificacion'); vals.push(id_tipo_identificacion || null); }
    if (await hasColumn('persona', 'id_sexo')) { cols.push('id_sexo'); vals.push(id_sexo || null); }
    if (await hasColumn('persona', 'id_pais_nacimiento')) { cols.push('id_pais_nacimiento'); vals.push(id_pais_nacimiento || null); }
    if (await hasColumn('persona', 'fecha_nacimiento')) { cols.push('fecha_nacimiento'); vals.push(fecha_nacimiento || null); }
    if (await hasColumn('persona', 'direccion')) { cols.push('direccion'); vals.push(direccion || null); }
    if (await hasColumn('persona', 'barrio')) { cols.push('barrio'); vals.push(barrio || null); }
    if (await hasColumn('persona', 'telefono')) { cols.push('telefono'); vals.push(telefono || null); }
    if (await hasColumn('persona', 'email')) { cols.push('email'); vals.push(email || null); }

    const placeholders = cols.map(() => '?').join(', ');
    const sqlInsert = `INSERT INTO persona (${cols.join(', ')}) VALUES (${placeholders})`;
    const [result] = await pool.execute(sqlInsert, vals);

    res.json({ success: true, id_persona: result.insertId });
  } catch (error) {
    console.error('Error crearPersona:', error);
    res.status(500).json({ success: false, error: error?.sqlMessage || 'Error al crear persona' });
  }
};

exports.actualizarPersona = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body || {};
    const cols = [];
    const vals = [];

    const candidateCols = [
      'numero_identificacion','primer_nombre','segundo_nombre','primer_apellido','segundo_apellido',
      'id_tipo_identificacion','id_sexo','id_pais_nacimiento','fecha_nacimiento','direccion','barrio','telefono','email',
      'foto_url'
    ];
    for (const c of candidateCols) {
      if (data.hasOwnProperty(c) && await hasColumn('persona', c)) {
        cols.push(`${c} = ?`);
        vals.push(data[c]);
      }
    }
    if (cols.length === 0) {
      return res.status(400).json({ success: false, error: 'No hay campos válidos para actualizar' });
    }
    const sql = `UPDATE persona SET ${cols.join(', ')} WHERE id_persona = ?`;
    vals.push(id);
    await pool.execute(sql, vals);
    res.json({ success: true });
  } catch (error) {
    console.error('Error actualizarPersona:', error);
    res.status(500).json({ success: false, error: error?.sqlMessage || 'Error al actualizar persona' });
  }
};

// Diagnóstico de dependencias de una persona
exports.getDependencias = async (req, res) => {
  try {
    const { id } = req.params;
    const deps = {
      usuario: 0,
      estudiante: 0,
      docente: 0,
      cursos_asignados: 0,
      matriculas: 0
    };

    // Usuarios
    const [u] = await pool.execute('SELECT COUNT(*) AS c FROM usuario WHERE id_persona = ?', [id]);
    deps.usuario = u[0]?.c || 0;

    // Estudiante
    try {
      const [e] = await pool.execute('SELECT COUNT(*) AS c FROM estudiante WHERE id_persona = ?', [id]);
      deps.estudiante = e[0]?.c || 0;
      const [m] = await pool.execute('SELECT COUNT(*) AS c FROM matricula WHERE id_estudiante IN (SELECT id_estudiante FROM estudiante WHERE id_persona = ?)', [id]);
      deps.matriculas = m[0]?.c || 0;
    } catch (_) {}

    // Docente
    try {
      const [d] = await pool.execute('SELECT COUNT(*) AS c FROM docente WHERE id_persona = ?', [id]);
      deps.docente = d[0]?.c || 0;
      const [c] = await pool.execute('SELECT COUNT(*) AS c FROM curso WHERE id_docente IN (SELECT id_docente FROM docente WHERE id_persona = ?)', [id]);
      deps.cursos_asignados = c[0]?.c || 0;
    } catch (_) {}

    res.json({ success: true, dependencias: deps });
  } catch (error) {
    console.error('Error getDependencias:', error);
    res.status(500).json({ success: false, error: 'Error al consultar dependencias' });
  }
};

exports.eliminarPersona = async (req, res) => {
  try {
    const { id } = req.params;
    const [depEst] = await pool.execute('SELECT 1 FROM estudiante WHERE id_persona = ? LIMIT 1', [id]);
    const [depDoc] = await pool.execute('SELECT 1 FROM docente WHERE id_persona = ? LIMIT 1', [id]);
    const [depUsr] = await pool.execute('SELECT id_usuario FROM usuario WHERE id_persona = ? LIMIT 1', [id]);

    // Bloquear si está asociada a estudiante o docente
    if (depEst.length || depDoc.length) {
      return res.status(409).json({ success: false, error: 'No se puede eliminar: está asociada a estudiante/docente' });
    }

    // Si sólo tiene usuarios asociados, eliminar primero los usuarios (y sus roles múltiples)
    if (depUsr.length) {
      try {
        // Eliminar roles múltiples si la tabla existe
        await pool.execute('DELETE FROM usuario_rol WHERE id_usuario IN (SELECT id_usuario FROM usuario WHERE id_persona = ?)', [id]);
      } catch (_) {
        // Ignorar si la tabla no existe
      }
      await pool.execute('DELETE FROM usuario WHERE id_persona = ?', [id]);
    }

    // Finalmente eliminar la persona
    await pool.execute('DELETE FROM persona WHERE id_persona = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error eliminarPersona:', error);
    res.status(500).json({ success: false, error: 'Error al eliminar persona' });
  }
};