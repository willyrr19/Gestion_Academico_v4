const API_URL = '/api';
let authToken = null;
try { authToken = localStorage.getItem('token') || null; } catch (_) {}

const setToken = (t) => { authToken = t || null; try { if (t) localStorage.setItem('token', t); else localStorage.removeItem('token'); } catch (_) {} };
const clearToken = () => { setToken(null); };
const authHeaders = () => (authToken ? { Authorization: `Bearer ${authToken}` } : {});

const _origFetch = (typeof window !== 'undefined' && window.fetch) ? window.fetch.bind(window) : fetch;
const fetch = (url, options = {}) => {
  const headers = { ...(options.headers || {}), ...authHeaders() };
  return _origFetch(url, { ...options, headers });
};

const handleResponse = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  let payload = null;
  try {
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      const text = await response.text();
      payload = text ? { message: text } : null;
    }
  } catch (_) {
    // Si el cuerpo está vacío o malformado, dejamos payload en null
    payload = null;
  }

  if (!response.ok) {
    // Si la respuesta no es JSON (p.ej. error del proxy) o es un 5xx,
    // evitar mostrar detalles técnicos y devolver un mensaje amigable.
    const isJson = contentType.includes('application/json');
    const isServerError = response.status >= 500;
    if (!isJson || isServerError) {
      const err = new Error('No fue posible procesar la solicitud en este momento. Intente nuevamente más tarde o contacte al administrador.');
      err.name = 'NetworkError';
      throw err;
    }

    const msg = (payload && (payload.error || payload.message))
      || 'Ocurrió un problema al procesar su solicitud. Intente nuevamente más tarde.';
    const err = new Error(msg);
    // Marcar como ApplicationError para distinguir de fallos de red
    err.name = 'ApplicationError';
    throw err;
  }

  // Evitar "Unexpected end of JSON" devolviendo objeto vacío cuando no hay cuerpo
  return payload ?? {};
};

const api = {
  // AUTENTICACIÓN
  login: async (documento, password, tipoUsuario) => {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documento, password, tipoUsuario })
    });
    return handleResponse(response);
  },

  solicitarRecuperacionPassword: async ({ tipoUsuario, documento, username, motivo }) => {
    const response = await fetch(`${API_URL}/usuarios/recuperacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipoUsuario, documento, username, motivo })
    });
    return handleResponse(response);
  },

  getRecuperacionesPassword: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const url = query ? `${API_URL}/usuarios/recuperaciones?${query}` : `${API_URL}/usuarios/recuperaciones`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  atenderRecuperacionPassword: async (id, mensaje, actor = null) => {
    const response = await fetch(`${API_URL}/usuarios/recuperaciones/${id}/atender`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensaje, actor })
    });
    return handleResponse(response);
  },

  completarRecuperacionPassword: async (id, nuevaPassword, mensaje, actor = null) => {
    const response = await fetch(`${API_URL}/usuarios/recuperaciones/${id}/completar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nuevaPassword, mensaje, actor })
    });
    return handleResponse(response);
  },

  confirmarResetPassword: async (token, nuevaPassword) => {
    const response = await fetch(`${API_URL}/password-reset/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, nuevaPassword })
    });
    return handleResponse(response);
  },

  // LOGS DOCUMENTOS
  logDocumentoEvento: async ({ tipo, id_matricula, detalle }) => {
    const response = await fetch(`${API_URL}/logs/documentos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, id_matricula, detalle })
    });
    return handleResponse(response);
  },

  // SOPORTE
  enviarContactoSoporte: async ({ nombre, email, telefono, tipo_usuario, documento, motivo, mensaje, id_persona = null }) => {
    const response = await fetch(`${API_URL}/soporte/contacto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, email, telefono, tipo_usuario, documento, motivo, mensaje, id_persona })
    });
    return handleResponse(response);
  },

  getSolicitudesSoporte: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const url = query ? `${API_URL}/soporte/solicitudes?${query}` : `${API_URL}/soporte/solicitudes`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  actualizarEstadoSoporte: async (id, estado) => {
    const response = await fetch(`${API_URL}/soporte/solicitudes/${id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado })
    });
    return handleResponse(response);
  },

  // ESTUDIANTES
  buscarEstudiantePorDocumento: async (documento) => {
    const response = await fetch(`${API_URL}/estudiante/documento/${encodeURIComponent(documento)}`);
    return handleResponse(response);
  },
  getEstudianteInfo: async (id) => {
    const response = await fetch(`${API_URL}/estudiante/${id}`);
    return handleResponse(response);
  },

  getResponsables: async (idEstudiante) => {
    const response = await fetch(`${API_URL}/estudiante/${idEstudiante}/responsables`);
    return handleResponse(response);
  },

  getAsignaturasEstudiante: async (idEstudiante) => {
    const response = await fetch(`${API_URL}/estudiante/${idEstudiante}/asignaturas`);
    return handleResponse(response);
  },

  registrarEstudiante: async (datos) => {
    const response = await fetch(`${API_URL}/estudiante`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  // CALIFICACIONES
  getCalificaciones: async (idMatricula) => {
    const response = await fetch(`${API_URL}/calificaciones/${idMatricula}`);
    return handleResponse(response);
  },

  registrarNota: async (datos) => {
    const response = await fetch(`${API_URL}/notas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  // MATRÍCULAS
  getMatriculas: async (filtros = {}) => {
    const query = new URLSearchParams(filtros).toString();
    const response = await fetch(`${API_URL}/matriculas?${query}`);
    return handleResponse(response);
  },

  getDetalleMatricula: async (id) => {
    const response = await fetch(`${API_URL}/matriculas/${id}`);
    return handleResponse(response);
  },

  registrarMatricula: async (datos) => {
    const response = await fetch(`${API_URL}/matriculas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  cancelarMatricula: async (id) => {
    const response = await fetch(`${API_URL}/matriculas/${id}/cancelar`, {
      method: 'PUT'
    });
    return handleResponse(response);
  },

  // CATÁLOGOS
  getPaises: async () => {
    const response = await fetch(`${API_URL}/paises`);
    return handleResponse(response);
  },

  crearPais: async (datos) => {
    const response = await fetch(`${API_URL}/paises`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  actualizarPais: async (id, datos) => {
    const response = await fetch(`${API_URL}/paises/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  eliminarPais: async (id) => {
    const response = await fetch(`${API_URL}/paises/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  getDepartamentos: async (idPais = '') => {
    const url = idPais ? `${API_URL}/departamentos/${idPais}` : `${API_URL}/departamentos`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  crearDepartamento: async (datos) => {
    const response = await fetch(`${API_URL}/departamentos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  actualizarDepartamento: async (id, datos) => {
    const response = await fetch(`${API_URL}/departamentos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  eliminarDepartamento: async (id) => {
    const response = await fetch(`${API_URL}/departamentos/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  getMunicipios: async (idDepartamento) => {
    const response = await fetch(`${API_URL}/municipios/${idDepartamento}`);
    return handleResponse(response);
  },

  crearMunicipio: async (datos) => {
    const response = await fetch(`${API_URL}/municipios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  actualizarMunicipio: async (id, datos) => {
    const response = await fetch(`${API_URL}/municipios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  eliminarMunicipio: async (id) => {
    const response = await fetch(`${API_URL}/municipios/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  cambiarEstadoPais: async (id, activo) => {
    const response = await fetch(`${API_URL}/paises/${id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo })
    });
    return handleResponse(response);
  },

  cambiarEstadoDepartamento: async (id, activo) => {
    const response = await fetch(`${API_URL}/departamentos/${id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo })
    });
    return handleResponse(response);
  },

  cambiarEstadoMunicipio: async (id, activo) => {
    const response = await fetch(`${API_URL}/municipios/${id}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo })
    });
    return handleResponse(response);
  },

  getTiposIdentificacion: async () => {
    const response = await fetch(`${API_URL}/tipos-identificacion`);
    return handleResponse(response);
  },

  getSexos: async () => {
    const response = await fetch(`${API_URL}/sexos`);
    return handleResponse(response);
  },

  getGrados: async () => {
    const response = await fetch(`${API_URL}/grados`);
    return handleResponse(response);
  },

  getCursos: async (idGrado = '') => {
    const url = idGrado ? `${API_URL}/cursos?idGrado=${idGrado}` : `${API_URL}/cursos`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  // DOCENTES
  getCursosDocente: async (idDocente) => {
    const response = await fetch(`${API_URL}/docente/${idDocente}/cursos`);
    return handleResponse(response);
  },

  getAsignaturas: async (idGrado) => {
    const response = await fetch(`${API_URL}/asignaturas/${idGrado}`);
    return handleResponse(response);
  },

  getPeriodos: async () => {
    const response = await fetch(`${API_URL}/periodos`);
    return handleResponse(response);
  },

  // INSTITUCIONAL
  getJornadas: async () => {
    const response = await fetch(`${API_URL}/jornadas`);
    return handleResponse(response);
  },

  getInstituciones: async () => {
    const response = await fetch(`${API_URL}/instituciones`);
    return handleResponse(response);
  },

  // ===== CRUD Académico =====
  crearPeriodo: async (datos) => {
    const response = await fetch(`${API_URL}/periodos`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  actualizarPeriodo: async (id, datos) => {
    const response = await fetch(`${API_URL}/periodos/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  eliminarPeriodo: async (id) => {
    const response = await fetch(`${API_URL}/periodos/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  crearJornada: async (datos) => {
    const response = await fetch(`${API_URL}/jornadas`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  actualizarJornada: async (id, datos) => {
    const response = await fetch(`${API_URL}/jornadas/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  eliminarJornada: async (id) => {
    const response = await fetch(`${API_URL}/jornadas/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  crearAsignatura: async (datos) => {
    const response = await fetch(`${API_URL}/asignaturas`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  actualizarAsignatura: async (id, datos) => {
    const response = await fetch(`${API_URL}/asignaturas/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  eliminarAsignatura: async (id) => {
    const response = await fetch(`${API_URL}/asignaturas/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  crearCurso: async (datos) => {
    const response = await fetch(`${API_URL}/cursos`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  actualizarCurso: async (id, datos) => {
    const response = await fetch(`${API_URL}/cursos/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },
  eliminarCurso: async (id) => {
    const response = await fetch(`${API_URL}/cursos/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  // REPORTES
  getEstudiantesMatriculados: async (filtros = {}, options = {}) => {
    const query = new URLSearchParams(filtros).toString();
    const response = await fetch(`${API_URL}/reportes/matriculados?${query}`, { signal: options.signal });
    return handleResponse(response);
  },

  getRendimientoAcademico: async (filtros = {}, options = {}) => {
    const query = new URLSearchParams(filtros).toString();
    const response = await fetch(`${API_URL}/reportes/rendimiento?${query}`, { signal: options.signal });
    return handleResponse(response);
  },

  getHistorialEstudiante: async (idEstudiante) => {
    const response = await fetch(`${API_URL}/reportes/historial/${idEstudiante}`);
    return handleResponse(response);
  },

  getEstadisticasGenerales: async () => {
    const response = await fetch(`${API_URL}/reportes/estadisticas`);
    return handleResponse(response);
  },

  // Tendencias de matrícula y deserciones (por mes)
  getTendenciasMatricula: async (anio = new Date().getFullYear(), options = {}) => {
    const params = new URLSearchParams({ anio }).toString();
    const response = await fetch(`${API_URL}/reportes/tendencias-matricula?${params}`, { signal: options.signal });
    return handleResponse(response);
  },

  // ... código existente ...

  // PROMEDIOS (DOCENTE)
  getPromedioAsignatura: async (idAsignatura, idCurso) => {
    const params = new URLSearchParams({ idAsignatura, idCurso }).toString();
    const response = await fetch(`${API_URL}/reportes/promedio-asignatura?${params}`);
    return handleResponse(response);
  },

  // PERSONAS
  getPersonas: async () => {
    const response = await fetch(`${API_URL}/personas`);
    return handleResponse(response);
  },

  buscarPersonaPorDocumento: async (documento) => {
    const response = await fetch(`${API_URL}/persona/documento/${encodeURIComponent(documento)}`);
    return handleResponse(response);
  },

  crearPersona: async (datos) => {
    const response = await fetch(`${API_URL}/personas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  actualizarPersona: async (id, datos) => {
    const response = await fetch(`${API_URL}/personas/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  getDependenciasPersona: async (id) => {
    const response = await fetch(`${API_URL}/personas/${id}/dependencias`);
    return handleResponse(response);
  },

  eliminarPersona: async (id) => {
    const response = await fetch(`${API_URL}/personas/${id}`, { method: 'DELETE' });
    return handleResponse(response);
  },

  // MENSAJERÍA
  crearConversacion: async ({ tipo = 'directo', creador_persona_id, id_curso = null, destinatarios = [] }) => {
    const response = await fetch(`${API_URL}/mensajes/conversaciones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, creador_persona_id, id_curso, destinatarios })
    });
    return handleResponse(response);
  },

  enviarMensaje: async ({ id_conversacion, remitente_persona_id, contenido, adjunto_url = null }) => {
    const response = await fetch(`${API_URL}/mensajes/enviar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_conversacion, remitente_persona_id, contenido, adjunto_url })
    });
    return handleResponse(response);
  },

  getInboxMensajes: async (idPersona) => {
    const response = await fetch(`${API_URL}/mensajes/inbox/${idPersona}`);
    return handleResponse(response);
  },

  getConversacionMensajes: async (idConversacion, idPersona) => {
    const url = idPersona ? `${API_URL}/mensajes/conversacion/${idConversacion}?idPersona=${idPersona}` : `${API_URL}/mensajes/conversacion/${idConversacion}`;
    const response = await fetch(url);
    return handleResponse(response);
  },

  marcarMensajeLeido: async (id_mensaje, id_persona) => {
    const response = await fetch(`${API_URL}/mensajes/marcar-leido`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id_mensaje, id_persona })
    });
    return handleResponse(response);
  },

  eliminarConversacion: async (idConversacion, idPersona) => {
    const response = await fetch(`${API_URL}/mensajes/conversacion/${idConversacion}?idPersona=${idPersona}`, {
      method: 'DELETE'
    });
    return handleResponse(response);
  },

  eliminarMensaje: async (idMensaje, idPersona) => {
    const response = await fetch(`${API_URL}/mensajes/${idMensaje}?idPersona=${idPersona}`, {
      method: 'DELETE'
    });
    return handleResponse(response);
  },

  // Admin bootstrap
  bootstrapAdmin: async () => {
    const response = await fetch(`${API_URL}/admin/bootstrap`, {
      method: 'POST'
    });
    return handleResponse(response);
  },

  getNotificacionesMensajes: async (idPersona) => {
    const response = await fetch(`${API_URL}/mensajes/notificaciones/${idPersona}`);
    return handleResponse(response);
  },

// ROLES
getRoles: async () => {
  const response = await fetch(`${API_URL}/roles`);
  return handleResponse(response);
},

crearRol: async (datos) => {
  const response = await fetch(`${API_URL}/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  });
  return handleResponse(response);
},

actualizarRol: async (id, datos) => {
  const response = await fetch(`${API_URL}/roles/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  });
  return handleResponse(response);
},

eliminarRol: async (id) => {
  const response = await fetch(`${API_URL}/roles/${id}`, {
    method: 'DELETE'
  });
  return handleResponse(response);
},

// PERMISOS
getPermisosPorRol: async (idRol) => {
  const response = await fetch(`${API_URL}/roles/${idRol}/permisos`);
  return handleResponse(response);
},

guardarPermiso: async (datos) => {
  const response = await fetch(`${API_URL}/permisos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  });
  return handleResponse(response);
},

// USUARIOS
getUsuarios: async () => {
  const response = await fetch(`${API_URL}/usuarios`);
  return handleResponse(response);
},

crearUsuario: async (datos) => {
  const response = await fetch(`${API_URL}/usuarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  });
  return handleResponse(response);
},

actualizarUsuario: async (id, datos) => {
  const response = await fetch(`${API_URL}/usuarios/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos)
  });
  return handleResponse(response);
},

cambiarEstadoUsuario: async (id, activo) => {
  const response = await fetch(`${API_URL}/usuarios/${id}/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activo })
  });
  return handleResponse(response);
},

eliminarUsuario: async (id) => {
  const response = await fetch(`${API_URL}/usuarios/${id}`, { method: 'DELETE' });
  return handleResponse(response);
},

getUsuarioPorPersona: async (idPersona) => {
  const response = await fetch(`${API_URL}/usuarios/persona/${idPersona}`);
  return handleResponse(response);
},

// ACCESOS DE USUARIOS
getAccesosUsuarios: async (tipo, limit = 100, options = {}) => {
  const params = new URLSearchParams();
  if (tipo) params.append('tipo', tipo);
  if (limit) params.append('limit', String(limit));
  const url = params.toString() ? `${API_URL}/usuarios/accesos?${params.toString()}` : `${API_URL}/usuarios/accesos`;
  const response = await fetch(url, { signal: options.signal });
  return handleResponse(response);
},

// CONFIGURACIÓN
getConfiguracion: async () => {
  const response = await fetch(`${API_URL}/configuracion`);
  return handleResponse(response);
},

  guardarConfiguracion: async (datos) => {
    const response = await fetch(`${API_URL}/configuracion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    return handleResponse(response);
  },

  // CREDENCIALES
  enviarCredencialesUsuario: async ({ documento, id_persona, username, mensaje }) => {
    const response = await fetch(`${API_URL}/usuarios/enviar-credenciales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documento, id_persona, username, mensaje })
    });
    return handleResponse(response);
  },
};

api.setToken = setToken;
api.clearToken = clearToken;

export default api;
