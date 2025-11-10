const pool = require('../config/database');

// Asegurar tabla de registro de accesos
const ensureAccessLogTable = async () => {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS usuario_acceso (
        id_acceso INT AUTO_INCREMENT PRIMARY KEY,
        id_persona INT NOT NULL,
        tipo_usuario VARCHAR(20) NOT NULL,
        fecha_acceso DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_persona (id_persona),
        INDEX idx_fecha (fecha_acceso)
      ) ENGINE=InnoDB;
    `);
  } catch (_) {
    // evitar romper el flujo de login por fallo de auditoría
  }
};

exports.login = async (req, res) => {
  try {
    const { documento, password, tipoUsuario } = req.body;
    
    let query = '';
    let tablaPrincipal = '';
    let params = [];
    
    if (tipoUsuario === 'estudiante') {
      tablaPrincipal = 'estudiante';
      query = `
        SELECT e.id_estudiante as id, e.codigo_estudiante,
               p.id_persona,
               p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
               p.numero_identificacion,
               m.id_matricula, c.grupo, g.nombre as grado, g.id_grado
        FROM estudiante e
        INNER JOIN persona p ON e.id_persona = p.id_persona
        LEFT JOIN matricula m ON e.id_estudiante = m.id_estudiante 
          AND m.id_estado_matricula = 1
          AND m.anio_lectivo = YEAR(CURDATE())
        LEFT JOIN curso c ON m.id_curso = c.id_curso
        LEFT JOIN grado g ON c.id_grado = g.id_grado
        WHERE p.numero_identificacion = ? AND e.activo = 1
        LIMIT 1
      `;
    } else if (tipoUsuario === 'docente') {
      tablaPrincipal = 'docente';
      query = `
        SELECT d.id_docente as id, d.codigo_docente,
               p.id_persona,
               p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
               p.numero_identificacion
        FROM docente d
        INNER JOIN persona p ON d.id_persona = p.id_persona
        WHERE p.numero_identificacion = ? AND d.activo = 1
        LIMIT 1
      `;
      params = [documento];
    } else if (tipoUsuario === 'admin') {
      tablaPrincipal = 'usuario';
      query = `
        SELECT u.id_usuario as id, u.username,
               p.id_persona,
               p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido,
               p.numero_identificacion, r.nombre as rol
        FROM usuario u
        INNER JOIN persona p ON u.id_persona = p.id_persona
        LEFT JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
        INNER JOIN rol r ON u.id_rol = r.id_rol
        WHERE (p.numero_identificacion = ? OR u.username = ?) 
          AND u.activo = 1 
          AND (u.id_rol = 1 OR ur.id_rol = 1)
        LIMIT 1
      `;
      params = [documento, documento];
    }
    
    const [rows] = await pool.execute(query, params.length ? params : [documento]);
    
    if (rows.length > 0) {
      const usuario = rows[0];
      const nombreCompleto = `${usuario.primer_nombre} ${usuario.segundo_nombre || ''} ${usuario.primer_apellido} ${usuario.segundo_apellido || ''}`.trim();
      // Registrar último acceso para administradores
      try {
        if (tipoUsuario === 'admin' && usuario.id) {
          await pool.execute('UPDATE usuario SET fecha_ultimo_acceso = NOW() WHERE id_usuario = ?', [usuario.id]);
        }
      } catch (e) {
        console.warn('No se pudo actualizar fecha_ultimo_acceso:', e.message);
      }

      // Registrar acceso para auditoría (todos los tipos)
      try {
        await ensureAccessLogTable();
        if (usuario.id_persona) {
          await pool.execute(
            'INSERT INTO usuario_acceso (id_persona, tipo_usuario) VALUES (?, ?)',
            [usuario.id_persona, tipoUsuario]
          );
        }
      } catch (e) {
        console.warn('No se pudo registrar acceso de usuario:', e.message);
      }
      
      res.json({
        success: true,
        usuario: {
          id: usuario.id,
          nombre: nombreCompleto,
          documento: usuario.numero_identificacion,
          tipo: tipoUsuario,
          curso: usuario.grupo ? `${usuario.grado} ${usuario.grupo}` : null,
          id_matricula: usuario.id_matricula,
          id_grado: usuario.id_grado
        }
      });
    } else {
      res.json({ 
        success: false, 
        message: 'Usuario no encontrado o inactivo' 
      });
    }
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Error en el servidor' 
    });
  }
};