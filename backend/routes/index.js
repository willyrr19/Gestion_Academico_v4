const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const ownership = require('../middleware/ownership');
const administracionController = require('../controllers/administracionController');

// Controllers
const authController = require('../controllers/authController');
const estudianteController = require('../controllers/estudianteController');
const docenteController = require('../controllers/docenteController');
const matriculaController = require('../controllers/matriculaController');
const notaController = require('../controllers/notaController');
const catalogoController = require('../controllers/catalogoController');
const reporteController = require('../controllers/reporteController');
const logController = require('../controllers/logController');
const healthController = require('../controllers/healthController');
const personaController = require('../controllers/personaController');
const mensajeController = require('../controllers/mensajeController');
const soporteController = require('../controllers/soporteController');

// ==================== AUTENTICACIÓN ====================
router.post('/login', authController.login);

// ==================== SALUD ====================
router.get('/health', healthController.status);
router.post('/echo', healthController.echo);

// A partir de aquí, todas las rutas requieren autenticación
router.use(auth);

// ==================== ESTUDIANTES ====================
router.get('/estudiante/:id', estudianteController.getInfo);
router.get('/estudiante/:id/responsables', estudianteController.getResponsables);
router.get('/estudiante/:id/asignaturas', estudianteController.getAsignaturasEstudiante);
router.post('/estudiante', estudianteController.registrar);
router.get('/estudiante/documento/:doc', estudianteController.buscarPorDocumento);

// ==================== PERSONAS ====================
router.get('/personas', personaController.getPersonas);
router.get('/persona/documento/:doc', personaController.buscarPorDocumento);
router.post('/personas', personaController.crearPersona);
router.put('/personas/:id', personaController.actualizarPersona);
router.get('/personas/:id/dependencias', personaController.getDependencias);
router.delete('/personas/:id', personaController.eliminarPersona);

// ==================== DOCENTES ====================
router.get('/docente/:id', docenteController.getInfo);
router.get('/docente/:id/cursos', docenteController.getCursosAsignados);

// ==================== MATRÍCULAS ====================
router.get('/matriculas', authorize(['admin','docente']), matriculaController.getMatriculas);
router.get('/matriculas/:id', authorize(['admin','docente']), matriculaController.getDetalle);
router.post('/matriculas', authorize(['admin']), matriculaController.registrarMatricula);
router.put('/matriculas/:id/cancelar', authorize(['admin']), matriculaController.cancelarMatricula);

// ==================== NOTAS ====================
router.get('/calificaciones/:idMatricula', authorize(['admin','docente','estudiante']), ownership.estudiantePuedeVerCalificaciones, notaController.getCalificaciones);
router.post('/notas', authorize(['admin','docente']), notaController.registrarNota);
router.put('/notas/:id', authorize(['admin','docente']), notaController.modificarNota);
router.post('/notas/recalcular', authorize(['admin']), notaController.recalcularTodas);

// ==================== CATÁLOGOS ====================
router.get('/paises', catalogoController.getPaises);
router.post('/paises', authorize(['admin']), catalogoController.crearPais);
router.put('/paises/:id', authorize(['admin']), catalogoController.actualizarPais);
router.patch('/paises/:id/estado', authorize(['admin']), catalogoController.cambiarEstadoPais);
router.delete('/paises/:id', authorize(['admin']), catalogoController.eliminarPais);
router.get('/departamentos', catalogoController.getDepartamentos);
router.get('/departamentos/:idPais', catalogoController.getDepartamentos);
router.post('/departamentos', authorize(['admin']), catalogoController.crearDepartamento);
router.put('/departamentos/:id', authorize(['admin']), catalogoController.actualizarDepartamento);
router.patch('/departamentos/:id/estado', authorize(['admin']), catalogoController.cambiarEstadoDepartamento);
router.delete('/departamentos/:id', authorize(['admin']), catalogoController.eliminarDepartamento);
router.get('/municipios/:idDepartamento', catalogoController.getMunicipios);
router.post('/municipios', authorize(['admin']), catalogoController.crearMunicipio);
router.put('/municipios/:id', authorize(['admin']), catalogoController.actualizarMunicipio);
router.patch('/municipios/:id/estado', authorize(['admin']), catalogoController.cambiarEstadoMunicipio);
router.delete('/municipios/:id', authorize(['admin']), catalogoController.eliminarMunicipio);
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
router.get('/roles', authorize(['admin']), administracionController.getRoles);
router.post('/roles', authorize(['admin']), administracionController.crearRol);
router.put('/roles/:id', authorize(['admin']), administracionController.actualizarRol);
router.delete('/roles/:id', authorize(['admin']), administracionController.eliminarRol);

// ==================== PERMISOS ====================
router.get('/roles/:idRol/permisos', authorize(['admin']), administracionController.getPermisosPorRol);
router.post('/permisos', authorize(['admin']), administracionController.guardarPermiso);

// ==================== USUARIOS ====================
router.get('/usuarios', authorize(['admin']), administracionController.getUsuarios);
router.post('/usuarios', authorize(['admin']), administracionController.crearUsuario);
router.put('/usuarios/:id', authorize(['admin']), administracionController.actualizarUsuario);
router.patch('/usuarios/:id/estado', authorize(['admin']), administracionController.cambiarEstadoUsuario);
router.delete('/usuarios/:id', authorize(['admin']), administracionController.eliminarUsuario);
router.get('/usuarios/persona/:id', authorize(['admin']), administracionController.getUsuarioPorPersona);
router.get('/usuarios/accesos', authorize(['admin']), administracionController.getAccesosUsuarios);
// Envío/reenvío de credenciales
router.post('/usuarios/enviar-credenciales', authorize(['admin']), administracionController.enviarCredencialesUsuario);
// Recuperación de contraseña
router.post('/usuarios/recuperacion', administracionController.notificarRecuperacionPassword);
router.get('/usuarios/recuperaciones', administracionController.getRecuperacionesPassword);
router.patch('/usuarios/recuperaciones/:id/atender', administracionController.atenderRecuperacionPassword);
router.patch('/usuarios/recuperaciones/:id/completar', administracionController.completarRecuperacionPassword);

// Reset de contraseña con token
router.post('/password-reset/confirm', administracionController.confirmarResetPassword);

// ==================== CONFIGURACIÓN ====================
router.get('/configuracion', administracionController.getConfiguracion);
router.post('/configuracion', authorize(['admin']), administracionController.guardarConfiguracion);

// ==================== MENSAJERÍA ====================
router.post('/mensajes/conversaciones', mensajeController.crearConversacion);
router.post('/mensajes/enviar', mensajeController.enviarMensaje);
router.get('/mensajes/inbox/:idPersona', mensajeController.getInbox);
router.get('/mensajes/conversacion/:id', mensajeController.getConversacion);
router.post('/mensajes/marcar-leido', mensajeController.marcarLeido);
router.get('/mensajes/notificaciones/:idPersona', mensajeController.getNotificaciones);
router.delete('/mensajes/:id', mensajeController.borrarMensaje);
router.delete('/mensajes/conversacion/:id', mensajeController.borrarConversacion);

// ==================== SOPORTE ====================
router.post('/soporte/contacto', soporteController.enviarContacto);
router.get('/soporte/solicitudes', soporteController.listarSolicitudes);
router.patch('/soporte/solicitudes/:id/estado', soporteController.actualizarEstado);

// ==================== LOGS DOCUMENTOS ====================
router.post('/logs/documentos', logController.registrarEventoDocumento);

module.exports = router;
// Bootstrap de rol admin: si no existe ningún admin, permite al usuario actual autoasignarse admin
router.post('/admin/bootstrap', administracionController.bootstrapAdmin);
