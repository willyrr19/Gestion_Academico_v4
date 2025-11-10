const express = require('express');
const router = express.Router();
const administracionController = require('../controllers/administracionController');

// Controllers
const authController = require('../controllers/authController');
const estudianteController = require('../controllers/estudianteController');
const docenteController = require('../controllers/docenteController');
const matriculaController = require('../controllers/matriculaController');
const notaController = require('../controllers/notaController');
const catalogoController = require('../controllers/catalogoController');
const reporteController = require('../controllers/reporteController');
const healthController = require('../controllers/healthController');
const personaController = require('../controllers/personaController');
const mensajeController = require('../controllers/mensajeController');

// ==================== AUTENTICACIÓN ====================
router.post('/login', authController.login);

// ==================== SALUD ====================
router.get('/health', healthController.status);
router.post('/echo', healthController.echo);

// ==================== ESTUDIANTES ====================
router.get('/estudiante/:id', estudianteController.getInfo);
router.get('/estudiante/:id/responsables', estudianteController.getResponsables);
router.post('/estudiante', estudianteController.registrar);
router.get('/estudiante/documento/:doc', estudianteController.buscarPorDocumento);

// ==================== PERSONAS ====================
router.get('/personas', personaController.getPersonas);
router.get('/persona/documento/:doc', personaController.buscarPorDocumento);
router.post('/personas', personaController.crearPersona);
router.put('/personas/:id', personaController.actualizarPersona);
router.delete('/personas/:id', personaController.eliminarPersona);

// ==================== DOCENTES ====================
router.get('/docente/:id', docenteController.getInfo);
router.get('/docente/:id/cursos', docenteController.getCursosAsignados);

// ==================== MATRÍCULAS ====================
router.get('/matriculas', matriculaController.getMatriculas);
router.get('/matriculas/:id', matriculaController.getDetalle);
router.post('/matriculas', matriculaController.registrarMatricula);
router.put('/matriculas/:id/cancelar', matriculaController.cancelarMatricula);

// ==================== NOTAS ====================
router.get('/calificaciones/:idMatricula', notaController.getCalificaciones);
router.post('/notas', notaController.registrarNota);
router.put('/notas/:id', notaController.modificarNota);
router.post('/notas/recalcular', notaController.recalcularTodas);

// ==================== CATÁLOGOS ====================
router.get('/paises', catalogoController.getPaises);
router.post('/paises', catalogoController.crearPais);
router.put('/paises/:id', catalogoController.actualizarPais);
router.delete('/paises/:id', catalogoController.eliminarPais);
router.get('/departamentos', catalogoController.getDepartamentos);
router.get('/departamentos/:idPais', catalogoController.getDepartamentos);
router.post('/departamentos', catalogoController.crearDepartamento);
router.put('/departamentos/:id', catalogoController.actualizarDepartamento);
router.delete('/departamentos/:id', catalogoController.eliminarDepartamento);
router.get('/municipios/:idDepartamento', catalogoController.getMunicipios);
router.post('/municipios', catalogoController.crearMunicipio);
router.put('/municipios/:id', catalogoController.actualizarMunicipio);
router.delete('/municipios/:id', catalogoController.eliminarMunicipio);
router.get('/tipos-identificacion', catalogoController.getTiposIdentificacion);
router.get('/sexos', catalogoController.getSexos);
router.get('/grados', catalogoController.getGrados);
router.get('/cursos', catalogoController.getCursos);
router.get('/asignaturas/:idGrado', catalogoController.getAsignaturas);
router.get('/jornadas', catalogoController.getJornadas);
router.get('/instituciones', catalogoController.getInstituciones);
router.get('/estados-matricula', catalogoController.getEstadosMatricula);
router.get('/estados-aprobacion', catalogoController.getEstadosAprobacion);
router.get('/periodos', catalogoController.getPeriodos);

// CRUD Académico
router.post('/periodos', catalogoController.crearPeriodo);
router.put('/periodos/:id', catalogoController.actualizarPeriodo);
router.delete('/periodos/:id', catalogoController.eliminarPeriodo);

router.post('/jornadas', catalogoController.crearJornada);
router.put('/jornadas/:id', catalogoController.actualizarJornada);
router.delete('/jornadas/:id', catalogoController.eliminarJornada);

router.post('/asignaturas', catalogoController.crearAsignatura);
router.put('/asignaturas/:id', catalogoController.actualizarAsignatura);
router.delete('/asignaturas/:id', catalogoController.eliminarAsignatura);

router.post('/cursos', catalogoController.crearCurso);
router.put('/cursos/:id', catalogoController.actualizarCurso);
router.delete('/cursos/:id', catalogoController.eliminarCurso);

// ==================== REPORTES ====================
router.get('/reportes/matriculados', reporteController.getEstudiantesMatriculados);
router.get('/reportes/rendimiento', reporteController.getRendimientoAcademico);
router.get('/reportes/historial/:idEstudiante', reporteController.getHistorialEstudiante);
router.get('/reportes/promedio-asignatura', reporteController.getPromedioAsignatura);
router.get('/reportes/estadisticas', reporteController.getEstadisticasGenerales);
router.get('/reportes/tendencias-matricula', reporteController.getTendenciasMatricula);

// ==================== ROLES ====================
router.get('/roles', administracionController.getRoles);
router.post('/roles', administracionController.crearRol);
router.put('/roles/:id', administracionController.actualizarRol);
router.delete('/roles/:id', administracionController.eliminarRol);

// ==================== PERMISOS ====================
router.get('/roles/:idRol/permisos', administracionController.getPermisosPorRol);
router.post('/permisos', administracionController.guardarPermiso);

// ==================== USUARIOS ====================
router.get('/usuarios', administracionController.getUsuarios);
router.post('/usuarios', administracionController.crearUsuario);
router.put('/usuarios/:id', administracionController.actualizarUsuario);
router.patch('/usuarios/:id/estado', administracionController.cambiarEstadoUsuario);
router.get('/usuarios/accesos', administracionController.getAccesosUsuarios);
// Recuperación de contraseña
router.post('/usuarios/recuperacion', administracionController.notificarRecuperacionPassword);
router.get('/usuarios/recuperaciones', administracionController.getRecuperacionesPassword);
router.patch('/usuarios/recuperaciones/:id/atender', administracionController.atenderRecuperacionPassword);
router.patch('/usuarios/recuperaciones/:id/completar', administracionController.completarRecuperacionPassword);

// Reset de contraseña con token
router.post('/password-reset/confirm', administracionController.confirmarResetPassword);

// ==================== CONFIGURACIÓN ====================
router.get('/configuracion', administracionController.getConfiguracion);
router.post('/configuracion', administracionController.guardarConfiguracion);

// ==================== MENSAJERÍA ====================
router.post('/mensajes/conversaciones', mensajeController.crearConversacion);
router.post('/mensajes/enviar', mensajeController.enviarMensaje);
router.get('/mensajes/inbox/:idPersona', mensajeController.getInbox);
router.get('/mensajes/conversacion/:id', mensajeController.getConversacion);
router.post('/mensajes/marcar-leido', mensajeController.marcarLeido);
router.get('/mensajes/notificaciones/:idPersona', mensajeController.getNotificaciones);

module.exports = router;