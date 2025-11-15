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
    
    // === Auto-crear usuario de plataforma para el estudiante ===
    let usuarioCreado = false;
    let credencialesEnviadas = 'no_enviadas';
    let credencialesPreview = null;
    try {
      // Obtener persona y documento del estudiante
      const [estu] = await connection.execute(
        'SELECT e.id_estudiante, e.id_persona, p.numero_identificacion, p.email, p.primer_nombre, p.primer_apellido FROM estudiante e INNER JOIN persona p ON e.id_persona = p.id_persona WHERE e.id_estudiante = ? LIMIT 1',
        [id_estudiante]
      );
      if (estu.length) {
        const personaId = estu[0].id_persona;
        const documento = estu[0].numero_identificacion;
        const email = estu[0].email || null;

        // Verificar si ya existe usuario asociado a la persona
        const [usrExist] = await connection.execute('SELECT id_usuario FROM usuario WHERE id_persona = ? LIMIT 1', [personaId]);
        if (!usrExist.length) {
          // Asegurar rol "estudiante"
          let rolEstId = null;
          try {
            const [r] = await connection.execute('SELECT id_rol FROM rol WHERE nombre = ? LIMIT 1', ['estudiante']);
            if (r.length) {
              rolEstId = r[0].id_rol;
            } else {
              const [insR] = await connection.execute('INSERT INTO rol (nombre) VALUES (?)', ['estudiante']);
              rolEstId = insR.insertId;
            }
          } catch (_) {
            // último recurso: rol 2
            rolEstId = 2;
          }

          // Generar credenciales seguras
          const genPassword = () => {
            const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
            const lower = 'abcdefghijkmnopqrstuvwxyz';
            const digits = '23456789';
            const symbols = '!@#$%^&*';
            const pick = (chars) => chars[Math.floor(Math.random() * chars.length)];
            let base = '';
            base += pick(upper);
            base += pick(lower);
            base += pick(digits);
            base += pick(symbols);
            const all = upper + lower + digits + symbols;
            while (base.length < 10) base += pick(all);
            return base.split('').sort(() => 0.5 - Math.random()).join('');
          };

          const username = documento; // usar documento como username
          const password = genPassword();
          const bcrypt = require('bcrypt');
          const hashedPassword = await bcrypt.hash(password, 10);

          // Crear usuario con contraseña hasheada
          await connection.execute(
            'INSERT INTO usuario (id_rol, id_persona, username, password, activo) VALUES (?, ?, ?, ?, 1)',
            [rolEstId, personaId, username, hashedPassword]
          );
          usuarioCreado = true;

          // Registrar multirol si existe tabla
          try {
            await connection.execute('CREATE TABLE IF NOT EXISTS usuario_rol (id_usuario INT NOT NULL, id_rol INT NOT NULL, PRIMARY KEY (id_usuario, id_rol)) ENGINE=InnoDB;');
            // Obtener id_usuario recién creado
            const [uRow] = await connection.execute('SELECT id_usuario FROM usuario WHERE id_persona = ? ORDER BY id_usuario DESC LIMIT 1', [personaId]);
            if (uRow.length) {
              await connection.execute('INSERT IGNORE INTO usuario_rol (id_usuario, id_rol) VALUES (?, ?)', [uRow[0].id_usuario, rolEstId]);
            }
          } catch (_) {}

          // Enviar credenciales por correo (si hay email)
          try {
            if (email) {
              const { sendMail } = require('../services/mailer');
              const loginUrl = process.env.LOGIN_BASE_URL || 'http://localhost:5173/login';
              const subject = 'Credenciales de acceso a la plataforma';
              const text = `Hola ${estu[0].primer_nombre} ${estu[0].primer_apellido},\n\n` +
                `Se ha creado su usuario de plataforma como estudiante.\n` +
                `Usuario: ${username}\nContraseña temporal: ${password}\n\n` +
                `Por seguridad, cambie su contraseña al ingresar.\n` +
                `Acceda aquí: ${loginUrl}`;

              const r = await sendMail({ to: email, subject, text });
              credencialesEnviadas = r.status === 'enviada' ? 'enviadas' : r.status;
              if (r.previewUrl) {
                credencialesPreview = r.previewUrl;
              }
            } else {
              credencialesEnviadas = 'sin_correo';
            }
          } catch (e) {
            console.warn('Fallo envío de credenciales:', e.message);
            credencialesEnviadas = 'error';
          }

          // Auditoría básica
          try {
            await connection.execute(`CREATE TABLE IF NOT EXISTS admin_auditoria (
              id_auditoria INT AUTO_INCREMENT PRIMARY KEY,
              accion VARCHAR(50) NOT NULL,
              id_persona INT NULL,
              actor VARCHAR(100) NULL,
              detalle VARCHAR(255) NULL,
              fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_accion (accion),
              INDEX idx_fecha (fecha)
            ) ENGINE=InnoDB;`);
            await connection.execute(
              'INSERT INTO admin_auditoria (accion, id_persona, detalle) VALUES (?, ?, ?)',
              ['auto_crear_usuario_estudiante', personaId, `matricula ${numeroMatricula}`]
            );
          } catch (_) {}
        }
      }
    } catch (e) {
      // No romper la matrícula si falla creación de usuario
      console.warn('Auto creación de usuario falló:', e.message);
    }

    await connection.commit();
    
    res.json({
      success: true,
      message: 'Matrícula registrada correctamente',
      id_matricula: result.insertId,
      numero_matricula: numeroMatricula,
      usuario_creado: usuarioCreado,
      credenciales: { estado: credencialesEnviadas, previewUrl: credencialesPreview }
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