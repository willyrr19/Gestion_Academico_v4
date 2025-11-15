import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Form, Button, Badge, Alert, Tabs, Tab, Spinner, ProgressBar, ListGroup } from 'react-bootstrap';
import AutoDismissAlert from './common/AutoDismissAlert';
import api from '../services/api';

const DashboardDocente = ({ usuario }) => {
  const [activeTab, setActiveTab] = useState('gestion');
  const [periodoSel, setPeriodoSel] = useState('1');
  const [cursoSel, setCursoSel] = useState('');
  const [asignaturaSel, setAsignaturaSel] = useState('');
  const [estudiantes, setEstudiantes] = useState([]); // respaldo crudo
  const [pendientes, setPendientes] = useState([]);
  const [calificados, setCalificados] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [asignaturas, setAsignaturas] = useState([]);
  const [periodos, setPeriodos] = useState([]);
  const [repLoading, setRepLoading] = useState(false);
  const [repError, setRepError] = useState('');
  const [reporteAsignatura, setReporteAsignatura] = useState(null);
  const [vistaLista, setVistaLista] = useState('todos'); // todos | aprobados | reprobados | pendientes
  const [noti, setNoti] = useState({ variant: 'info', message: '', delay: 4000 });
  const notify = (variant, message, delay = 4000) => setNoti({ variant, message, delay });

  // Asistencia local
  const [asistenciaCursoSel, setAsistenciaCursoSel] = useState('');
  const [asistenciaFecha, setAsistenciaFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [asistencia, setAsistencia] = useState({}); // { id_matricula: true/false }
  const [asistLoading, setAsistLoading] = useState(false);

  // Notas rápidas
  const [notasRapidas, setNotasRapidas] = useState([]); // [{id, curso, estudiante, texto, fecha}]
  const [notaCursoSel, setNotaCursoSel] = useState('');
  const [notaEstSel, setNotaEstSel] = useState('');
  const [notaTexto, setNotaTexto] = useState('');

  // Mensajería rápida
  const [mensajeCurso, setMensajeCurso] = useState('');
  const [mensajeCopiado, setMensajeCopiado] = useState(false);

  // Mensajes (conversaciones)
  const [msgCursoSel, setMsgCursoSel] = useState('');
  const [msgDestinatarios, setMsgDestinatarios] = useState([]); // ids de persona
  const [msgTexto, setMsgTexto] = useState('');
  const [msgAdjuntoUrl, setMsgAdjuntoUrl] = useState('');
  const [msgEnviando, setMsgEnviando] = useState(false);
  const [inbox, setInbox] = useState([]);
  const [convMensajes, setConvMensajes] = useState([]);
  const [convSel, setConvSel] = useState(null);
  const [inboxLoading, setInboxLoading] = useState(false);

  useEffect(() => {
    cargarCatalogos();
  }, []);

  const cargarCatalogos = async () => {
    try {
      const [cursosData, periodosData] = await Promise.all([
        api.getCursosDocente(usuario.id),
        api.getPeriodos()
      ]);
      setCursos(cursosData);
      setPeriodos(periodosData);
      // cargar notas rápidas desde localStorage
      try {
        const guardadas = JSON.parse(localStorage.getItem(`notasRapidas-${usuario.id}`) || '[]');
        setNotasRapidas(Array.isArray(guardadas) ? guardadas : []);
      } catch {}
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const buscarEstudiantes = async () => {
    if (!cursoSel) {
      notify('warning', 'Por favor seleccione un curso');
      return;
    }
    if (!asignaturaSel) {
      notify('warning', 'Por favor seleccione una asignatura');
      return;
    }

    try {
      const data = await api.getMatriculas({ curso: cursoSel });
      setEstudiantes(data);
      // Cargar calificaciones por estudiante y separar en pendientes / calificados
      const detalles = await Promise.all(
        data.map(async (est) => {
          try {
            const califs = await api.getCalificaciones(est.id_matricula);
            const fila = (califs || []).find((r) => Number(r.id_asignatura) === Number(asignaturaSel));
            const periodosMap = {
              1: fila?.periodo1 ?? 0,
              2: fila?.periodo2 ?? 0,
              3: fila?.periodo3 ?? 0,
              4: fila?.periodo4 ?? 0,
            };
            return {
              id_matricula: est.id_matricula,
              numero_identificacion: est.numero_identificacion,
              nombre_estudiante: est.nombre_estudiante,
              periodos: periodosMap,
              nota_final: fila?.nota_final ?? null,
              estado: fila?.estado || null,
            };
          } catch (_) {
            return {
              id_matricula: est.id_matricula,
              numero_identificacion: est.numero_identificacion,
              nombre_estudiante: est.nombre_estudiante,
              periodos: { 1: 0, 2: 0, 3: 0, 4: 0 },
              nota_final: null,
              estado: null,
            };
          }
        })
      );
      const pen = detalles.filter((d) => d.estado !== 'Aprobado' && d.estado !== 'Reprobado');
      const cal = detalles.filter((d) => d.estado === 'Aprobado' || d.estado === 'Reprobado');
      setPendientes(pen);
      setCalificados(cal);
    } catch (error) {
      console.error('Error:', error);
      notify('danger', 'Error al buscar estudiantes');
    }
  };

  // Cargar inbox
  const cargarInbox = async () => {
    try {
      setInboxLoading(true);
      const data = await api.getInboxMensajes(usuario.id_persona || usuario.id_persona_est || usuario.id);
      setInbox(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn('Inbox mensajes:', e.message);
    } finally {
      setInboxLoading(false);
    }
  };

  useEffect(() => {
    cargarInbox();
    const t = setInterval(cargarInbox, 30000);
    return () => clearInterval(t);
  }, []);

  const cargarDestinatariosCurso = async (idCurso) => {
    try {
      const mats = await api.getMatriculas({ curso: idCurso, estado: 1 });
      const personas = mats.map(m => ({ id_persona: m.id_persona, nombre: m.nombre_estudiante }))
        .filter(p => p.id_persona);
      return personas;
    } catch (e) {
      return [];
    }
  };

  const enviarMensaje = async () => {
    try {
      if (!msgTexto.trim()) {
        notify('warning', 'Escriba un mensaje antes de enviar');
        return;
      }
      notify('info', 'Procesando su solicitud...');
      setMsgEnviando(true);
      let destinatarios = msgDestinatarios.slice();
      if (msgCursoSel && destinatarios.length === 0) {
        const personas = await cargarDestinatariosCurso(msgCursoSel);
        destinatarios = personas.map(p => p.id_persona);
      }
      // Crear conversación si no existe
      const respConv = await api.crearConversacion({
        tipo: msgCursoSel ? 'curso' : (destinatarios.length > 1 ? 'grupo' : 'directo'),
        creador_persona_id: usuario.id_persona || usuario.id_persona_est || usuario.id,
        id_curso: msgCursoSel || null,
        destinatarios
      });
      const id_conversacion = respConv.id_conversacion;
      const sendRes = await api.enviarMensaje({
        id_conversacion,
        remitente_persona_id: usuario.id_persona || usuario.id_persona_est || usuario.id,
        contenido: msgTexto,
        adjunto_url: msgAdjuntoUrl || null
      });
      setMsgTexto('');
      setMsgAdjuntoUrl('');
      setMsgDestinatarios([]);
      cargarInbox();
      if (sendRes && sendRes.previewUrl) {
        notify(
          'success',
          (
            <>
              <i className="bi bi-envelope-paper me-2"></i>
              Mensaje enviado. Vista de correo (pruebas):{' '}
              <a href={sendRes.previewUrl} target="_blank" rel="noreferrer">abrir</a>
            </>
          ),
          6000
        );
      } else {
        notify('success', 'Mensaje enviado correctamente');
      }
    } catch (e) {
      notify('danger', (e?.message ? e.message : 'No se pudo completar la acción: error enviando mensaje'));
    } finally {
      setMsgEnviando(false);
    }
  };

  const abrirConversacion = async (conv) => {
    try {
      setConvSel(conv);
      const data = await api.getConversacionMensajes(conv.id_conversacion, usuario.id_persona || usuario.id_persona_est || usuario.id);
      setConvMensajes(Array.isArray(data) ? data : []);
      // Marcar como leídos los mensajes no leídos
      const meId = usuario.id_persona || usuario.id_persona_est || usuario.id;
      for (const m of (Array.isArray(data) ? data : [])) {
        if (m.estado === 'no_leido') {
          try {
            await api.marcarMensajeLeido(m.id_mensaje, meId);
          } catch {}
        }
      }
      // Refrescar inbox para actualizar contadores
      cargarInbox();
    } catch (e) {
      console.warn('Conversación:', e.message);
    }
  };

  const responderMensaje = async () => {
    try {
      if (!convSel || !msgTexto.trim()) {
        notify('warning', 'Escriba un mensaje antes de enviar');
        return;
      }
      notify('info', 'Procesando su solicitud...');
      setMsgEnviando(true);
      const sendRes = await api.enviarMensaje({
        id_conversacion: convSel.id_conversacion,
        remitente_persona_id: usuario.id_persona || usuario.id_persona_est || usuario.id,
        contenido: msgTexto,
        adjunto_url: msgAdjuntoUrl || null
      });
      setMsgTexto('');
      setMsgAdjuntoUrl('');
      // Recargar conversación e inbox
      await abrirConversacion(convSel);
      await cargarInbox();
      if (sendRes && sendRes.previewUrl) {
        notify(
          'success',
          (
            <>
              <i className="bi bi-envelope-paper me-2"></i>
              Respuesta enviada. Vista de correo (pruebas):{' '}
              <a href={sendRes.previewUrl} target="_blank" rel="noreferrer">abrir</a>
            </>
          ),
          6000
        );
      } else {
        notify('success', 'Mensaje enviado correctamente');
      }
    } catch (e) {
      notify('danger', (e?.message ? e.message : 'No se pudo completar la acción: error enviando respuesta'));
    } finally {
      setMsgEnviando(false);
    }
  };

  // Utilidades de asistencia local
  const asistenciaKey = (uid, cursoId, fecha) => `asistencia-${uid}-${cursoId}-${fecha}`;

  const cargarEstudiantesCurso = async (cursoId) => {
    try {
      setAsistLoading(true);
      const data = await api.getMatriculas({ curso: cursoId });
      setEstudiantes(data);
      // Inicializar asistencia desde localStorage o marcar presentes por defecto
      try {
        const guardada = JSON.parse(localStorage.getItem(asistenciaKey(usuario.id, cursoId, asistenciaFecha)) || '{}');
        if (guardada && Object.keys(guardada).length) {
          setAsistencia(guardada);
        } else {
          const init = {};
          data.forEach((e) => { init[e.id_matricula] = true; });
          setAsistencia(init);
        }
      } catch {
        const init = {};
        data.forEach((e) => { init[e.id_matricula] = true; });
        setAsistencia(init);
      }
    } catch (error) {
      console.error('Error:', error);
      notify('danger', 'No se pudo cargar los estudiantes: conexión o servidor');
    } finally {
      setAsistLoading(false);
    }
  };

  const guardarAsistenciaLocal = () => {
    if (!asistenciaCursoSel) {
      notify('warning', 'Seleccione un curso');
      return;
    }
    localStorage.setItem(asistenciaKey(usuario.id, asistenciaCursoSel, asistenciaFecha), JSON.stringify(asistencia));
    notify('success', 'Asistencia guardada correctamente');
  };

  const exportarAsistenciaCSV = () => {
    if (!asistenciaCursoSel || !estudiantes.length) {
      notify('warning', 'Seleccione curso y cargue estudiantes');
      return;
    }
    let csv = 'Documento,Estudiante,Presente\n';
    estudiantes.forEach((e) => {
      const presente = asistencia[e.id_matricula] ? 'Sí' : 'No';
      csv += `${e.numero_identificacion},${e.nombre_estudiante},${presente}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asistencia_${asistenciaCursoSel}_${asistenciaFecha}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Notas rápidas
  const guardarNotasLocal = (lista) => {
    setNotasRapidas(lista);
    localStorage.setItem(`notasRapidas-${usuario.id}`, JSON.stringify(lista));
  };

  const guardarNotaRapida = () => {
    if (!notaCursoSel || !notaEstSel || !notaTexto.trim()) {
      notify('warning', 'Seleccione curso, estudiante y escriba la nota');
      return;
    }
    const curso = cursos.find(c => String(c.id_curso) === String(notaCursoSel));
    const est = estudiantes.find(e => String(e.id_matricula) === String(notaEstSel));
    const nueva = {
      id: Date.now(),
      cursoId: notaCursoSel,
      cursoNombre: curso?.nombre_completo || '',
      estudianteId: notaEstSel,
      estudianteNombre: est?.nombre_estudiante || '',
      texto: notaTexto.trim(),
      fecha: new Date().toLocaleString()
    };
    const lista = [nueva, ...notasRapidas];
    guardarNotasLocal(lista);
    setNotaTexto('');
  };

  const borrarNotaRapida = (id) => {
    if (!window.confirm('¿Está seguro que desea eliminar esta nota rápida?')) {
      notify('warning', 'Operación cancelada por el usuario');
      return;
    }
    const lista = notasRapidas.filter(n => n.id !== id);
    guardarNotasLocal(lista);
    notify('success', 'Nota rápida eliminada correctamente');
  };

  // Mensajería rápida
  const prepararMensajeCurso = (cursoId) => {
    const curso = cursos.find(c => String(c.id_curso) === String(cursoId));
    const nombre = curso?.nombre_completo || 'curso';
    const plantilla = `Estimados estudiantes del ${nombre}:
 - Recordatorio: revisar plataforma y completar actividades.
 - Próxima clase: traer material correspondiente.
 Saludos, ${usuario.nombre}`;
    setMensajeCurso(plantilla);
    setMensajeCopiado(false);
  };

  const copiarMensajeCurso = async () => {
    try {
      await navigator.clipboard.writeText(mensajeCurso);
      setMensajeCopiado(true);
      notify('success', 'Mensaje copiado al portapapeles');
    } catch (e) {
      notify('danger', 'No se pudo copiar el mensaje');
    }
  };

  const guardarNota = async (idMatricula, calificacion) => {
    if (!asignaturaSel) {
      notify('warning', 'Por favor seleccione una asignatura');
      return;
    }

  if (!calificacion || calificacion.trim() === '') {
    notify('warning', 'Por favor ingrese una calificación');
    return;
  }

  const notaNum = parseFloat(calificacion);
  if (isNaN(notaNum) || notaNum < 0 || notaNum > 5) {
    notify('warning', 'La calificación debe estar entre 0 y 5');
    return;
  }

  try {
    notify('info', 'Procesando su solicitud...');
    const resultado = await api.registrarNota({
      id_matricula: idMatricula,
      id_asignatura: asignaturaSel,
      id_periodo: periodoSel,
      calificacion: notaNum
    });
    
    if (resultado.success) {
      notify('success', `Cambios guardados correctamente. Calificación: ${resultado.calificacion} • Estado: ${resultado.estado}`);
      // Limpiar el input
      document.getElementById(`nota-${idMatricula}`).value = '';
      // Re-cargar calificaciones del estudiante y actualizar listas
      try {
        const califs = await api.getCalificaciones(idMatricula);
        const fila = (califs || []).find((r) => Number(r.id_asignatura) === Number(asignaturaSel));
        const actualizado = {
          id_matricula: idMatricula,
          numero_identificacion: pendientes.find(p => p.id_matricula === idMatricula)?.numero_identificacion
            || calificados.find(c => c.id_matricula === idMatricula)?.numero_identificacion
            || '',
          nombre_estudiante: pendientes.find(p => p.id_matricula === idMatricula)?.nombre_estudiante
            || calificados.find(c => c.id_matricula === idMatricula)?.nombre_estudiante
            || '',
          periodos: {
            1: fila?.periodo1 ?? 0,
            2: fila?.periodo2 ?? 0,
            3: fila?.periodo3 ?? 0,
            4: fila?.periodo4 ?? 0,
          },
          nota_final: fila?.nota_final ?? null,
          estado: fila?.estado || null,
        };
        // Quitar de pendientes si ahora está completo, o actualizar en su grupo
        const esCompleto = actualizado.estado === 'Aprobado' || actualizado.estado === 'Reprobado';
        if (esCompleto) {
          setPendientes((prev) => prev.filter((p) => p.id_matricula !== idMatricula));
          setCalificados((prev) => {
            const otros = prev.filter((c) => c.id_matricula !== idMatricula);
            return [...otros, actualizado];
          });
        } else {
          setPendientes((prev) => {
            const otros = prev.filter((p) => p.id_matricula !== idMatricula);
            return [...otros, actualizado];
          });
          setCalificados((prev) => prev.filter((c) => c.id_matricula !== idMatricula));
        }
      } catch (_) {}
    } else {
      notify('danger', `No se pudo completar la acción: ${resultado.error}`);
    }
  } catch (error) {
    console.error('Error:', error);
    notify('danger', 'No se pudo completar la acción: ' + (error?.message || 'Error al guardar nota'));
  }
  // Utilidades de resumen y exportación
  const exportarCSVVista = (tipo, lista) => {
    let csv = 'Documento,Estudiante,Período1,Período2,Período3,Período4,Nota Final,Estado\n';
    lista.forEach((est) => {
      csv += `${est.numero_identificacion},${est.nombre_estudiante},${Number(est.periodos[1]).toFixed(2)},${Number(est.periodos[2]).toFixed(2)},${Number(est.periodos[3]).toFixed(2)},${Number(est.periodos[4]).toFixed(2)},${est.nota_final ?? ''},${est.estado ?? ''}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lista_${tipo}_curso_${cursoSel}_asig_${asignaturaSel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
};
  // Derivados para resumen
  const aprobadosList = calificados.filter((c) => c.estado === 'Aprobado');
  const reprobadosList = calificados.filter((c) => c.estado === 'Reprobado');
  const notasFinales = calificados.map((c) => Number(c.nota_final)).filter((n) => !isNaN(n));
  const promedioAsignSel = notasFinales.length ? (notasFinales.reduce((a,b)=>a+b,0)/notasFinales.length).toFixed(2) : '0.00';

  return (
    <Container className="mt-4 fade-in">
      <div style={{ position: 'fixed', top: 16, right: 16, width: 360, zIndex: 2000 }}>
        <AutoDismissAlert
          variant={noti.variant}
          message={noti.message}
          delay={noti.delay}
          onClose={() => setNoti(n => ({ ...n, message: '' }))}
        />
      </div>
      <Alert variant="success" className="shadow-sm">
        <Row className="align-items-center">
          <Col>
            <h4 className="mb-0">
              <i className="bi bi-person-workspace me-2"></i>
              BIENVENIDO, {usuario.nombre}
            </h4>
            <small className="text-muted">Panel del Docente</small>
          </Col>
        </Row>
      </Alert>

      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-3">
        <Tab 
          eventKey="cursos" 
          title={
            <>
              <i className="bi bi-journal-bookmark me-2"></i>
              MIS CURSOS
            </>
          }
        >
          <Row>
            {cursos.length === 0 && (
              <Col>
                <Alert variant="info" className="mt-2">No tiene cursos asignados.</Alert>
              </Col>
            )}
            {cursos.map((c) => (
              <Col md={6} lg={4} key={c.id_curso} className="mb-3">
                <Card className="shadow-sm h-100">
                  <Card.Body>
                    <h5 className="fw-semibold">
                      <i className="bi bi-collection me-2"></i>
                      {c.nombre_completo}
                    </h5>
                    <div className="d-grid gap-2 mt-3">
                      <Button 
                        variant="outline-primary" 
                        onClick={async () => {
                          setCursoSel(String(c.id_curso));
                          const curso = cursos.find(x => x.id_curso == c.id_curso);
                          if (curso) {
                            api.getAsignaturas(curso.id_grado).then(setAsignaturas);
                          }
                          await cargarEstudiantesCurso(String(c.id_curso));
                          setActiveTab('gestion');
                        }}
                      >
                        <i className="bi bi-people me-2"></i>
                        Ver estudiantes y calificar
                      </Button>
                      <Button 
                        variant="outline-success"
                        onClick={async () => {
                          setAsistenciaCursoSel(String(c.id_curso));
                          await cargarEstudiantesCurso(String(c.id_curso));
                          prepararMensajeCurso(String(c.id_curso));
                          setActiveTab('asistencia');
                        }}
                      >
                        <i className="bi bi-check2-square me-2"></i>
                        Tomar asistencia rápida
                      </Button>
                      <Button 
                        variant="outline-secondary"
                        onClick={() => {
                          prepararMensajeCurso(String(c.id_curso));
                          setActiveTab('mensajes');
                        }}
                      >
                        <i className="bi bi-chat-left-text me-2"></i>
                        Mensaje rápido al curso
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Tab>
        <Tab 
          eventKey="mensajes" 
          title={
            <>
              <i className="bi bi-chat-dots me-2"></i>
              MENSAJES
            </>
          }
        >
          <Row>
            <Col md={5} className="mb-3">
              <Card className="shadow-sm h-100">
                <Card.Header className="bg-secondary text-white">
                  <h6 className="mb-0"><i className="bi bi-send me-2"></i>Redactar mensaje</h6>
                </Card.Header>
                <Card.Body>
                  <Form.Group className="mb-2">
                    <Form.Label>Curso (opcional)</Form.Label>
                    <Form.Select value={msgCursoSel} onChange={(e) => setMsgCursoSel(e.target.value)}>
                      <option value="">Seleccione curso para enviar al grupo</option>
                      {cursos.map(c => (
                        <option key={c.id_curso} value={c.id_curso}>{c.nombre_completo}</option>
                      ))}
                    </Form.Select>
                    <div className="form-text">Si selecciona curso, se enviará a todos los estudiantes matriculados.</div>
                  </Form.Group>
                  <Form.Group className="mb-2">
                    <Form.Label>Mensaje</Form.Label>
                    <Form.Control as="textarea" rows={4} value={msgTexto} onChange={(e) => setMsgTexto(e.target.value)} />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>Adjunto (URL opcional)</Form.Label>
                    <Form.Control type="url" placeholder="https://..." value={msgAdjuntoUrl} onChange={(e) => setMsgAdjuntoUrl(e.target.value)} />
                  </Form.Group>
                  <div className="d-grid">
                    <Button variant="primary" onClick={enviarMensaje} disabled={msgEnviando}>
                      {msgEnviando ? <Spinner animation="border" size="sm" className="me-2" /> : <i className="bi bi-send me-2"></i>}
                      Enviar
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={7}>
              <Card className="shadow-sm mb-3">
                <Card.Header className="bg-light">
                  <div className="d-flex align-items-center justify-content-between">
                    <h6 className="mb-0"><i className="bi bi-inbox me-2"></i>Bandeja de entrada</h6>
                    <Button variant="outline-secondary" size="sm" onClick={cargarInbox} disabled={inboxLoading}>
                      {inboxLoading ? <Spinner animation="border" size="sm" className="me-2" /> : <i className="bi bi-arrow-clockwise me-2"></i>}
                      Actualizar
                    </Button>
                  </div>
                </Card.Header>
                <Card.Body>
                  {inbox.length === 0 && !inboxLoading && (
                    <Alert variant="info">No hay conversaciones aún.</Alert>
                  )}
                  {inbox.length > 0 && (
                    <ListGroup>
                      {inbox.map((c) => (
                        <ListGroup.Item key={c.id_conversacion} action onClick={() => abrirConversacion(c)}>
                          <div className="d-flex justify-content-between align-items-center">
                            <div>
                              <div className="fw-semibold">{c.tipo === 'curso' ? `Curso ${c.id_curso}` : 'Conversación'}</div>
                              <div className="text-muted small text-truncate" style={{maxWidth: '46ch'}}>{c.ultimo_contenido || 'Sin mensajes'}</div>
                            </div>
                            <div className="text-end">
                              {!!c.no_leidos && <Badge bg="warning" text="dark">{c.no_leidos} sin leer</Badge>}
                              <div className="small text-muted">{c.ultima_fecha ? new Date(c.ultima_fecha).toLocaleString() : ''}</div>
                            </div>
                          </div>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  )}
                </Card.Body>
              </Card>

              {convSel && (
                <Card className="shadow-sm">
                <Card.Header className="bg-primary text-white">
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="mb-0"><i className="bi bi-chat-left-text me-2"></i>Conversación #{convSel.id_conversacion}</h6>
                    <Button variant="outline-light" size="sm" onClick={async()=>{
                      try {
                        const pid = usuario.id_persona || usuario.id_persona_est || usuario.id;
                        await api.eliminarConversacion(convSel.id_conversacion, pid);
                        setConvSel(null);
                        setConvMensajes([]);
                        await cargarInbox();
                      } catch(e){/* noop */}
                    }}>
                      <i className="bi bi-trash me-1"></i>Eliminar
                    </Button>
                  </div>
                </Card.Header>
                  <Card.Body>
                    <div className="mb-3" style={{maxHeight: '280px', overflowY: 'auto'}}>
                      {convMensajes.map(m => {
                        const soyYo = Number(m.remitente_persona_id) === Number(usuario.id_persona || usuario.id_persona_est || usuario.id);
                        return (
                          <div key={m.id_mensaje} className={`mb-2 ${soyYo ? 'text-end' : ''}`}>
                            <div className="small text-muted">{new Date(m.fecha_envio).toLocaleString()} {soyYo ? '· Tú' : ''}</div>
                            <div className={`p-2 rounded ${soyYo ? 'bg-primary text-white d-inline-block' : 'bg-light d-inline-block'}`}>{m.contenido}</div>
                            <div className="mt-1 d-inline-flex gap-2 align-items-center">
                              {m.adjunto_url && (
                                <a href={m.adjunto_url} target="_blank" rel="noreferrer">Adjunto</a>
                              )}
                              <Button variant="outline-danger" size="sm" onClick={async()=>{
                                try {
                                  const pid = usuario.id_persona || usuario.id_persona_est || usuario.id;
                                  await api.eliminarMensaje(m.id_mensaje, pid);
                                  await abrirConversacion(convSel);
                                  await cargarInbox();
                                } catch(e){ /* noop */ }
                              }}>
                                <i className="bi bi-trash"></i>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <Form.Group className="mb-2">
                      <Form.Control as="textarea" rows={3} placeholder="Escribe una respuesta..." value={msgTexto} onChange={(e) => setMsgTexto(e.target.value)} />
                    </Form.Group>
                    <Form.Group className="mb-3">
                      <Form.Control type="url" placeholder="Adjunto (URL opcional)" value={msgAdjuntoUrl} onChange={(e) => setMsgAdjuntoUrl(e.target.value)} />
                    </Form.Group>
                    <div className="d-grid">
                      <Button variant="success" onClick={responderMensaje} disabled={msgEnviando}>
                        {msgEnviando ? <Spinner animation="border" size="sm" className="me-2" /> : <i className="bi bi-reply me-2"></i>}
                        Responder
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              )}
            </Col>
          </Row>
        </Tab>
        <Tab 
          eventKey="gestion" 
          title={
            <>
              <i className="bi bi-pencil-square me-2"></i>
              GESTIÓN DE NOTAS
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-primary text-white">
              <h5 className="mb-0">
                <i className="bi bi-clipboard-check me-2"></i>
                REGISTRAR / MODIFICAR CALIFICACIONES
              </h5>
            </Card.Header>
            <Card.Body>
              <Form>
                <Row>
                  <Col md={3}>
                    <Form.Group className="mb-3">
                      <Form.Label>PERÍODO</Form.Label>
                      <Form.Select 
                        value={periodoSel}
                        onChange={(e) => setPeriodoSel(e.target.value)}
                      >
                        {periodos.map(p => (
                          <option key={p.id_periodo} value={p.id_periodo}>
                            PERÍODO {p.nombre}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>

                  <Col md={3}>
                    <Form.Group className="mb-3">
                      <Form.Label>CURSO</Form.Label>
                      <Form.Select 
                        value={cursoSel}
                        onChange={(e) => {
                          setCursoSel(e.target.value);
                          const curso = cursos.find(c => c.id_curso == e.target.value);
                          if (curso) {
                            api.getAsignaturas(curso.id_grado).then(setAsignaturas);
                          }
                        }}
                      >
                        <option value="">SELECCIONE CURSO</option>
                        {cursos.map(c => (
                          <option key={c.id_curso} value={c.id_curso}>
                            {c.nombre_completo}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>

                  <Col md={3}>
                    <Form.Group className="mb-3">
                      <Form.Label>ASIGNATURA</Form.Label>
                      <Form.Select 
                        value={asignaturaSel}
                        onChange={(e) => setAsignaturaSel(e.target.value)}
                      >
                        <option value="">SELECCIONE ASIGNATURA</option>
                        {asignaturas.map(a => (
                          <option key={a.id_asignatura} value={a.id_asignatura}>
                            {a.nombre}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>

                  <Col md={3}>
                    <Form.Group className="mb-3">
                      <Form.Label>&nbsp;</Form.Label>
                      <Button 
                        variant="primary" 
                        className="w-100"
                        onClick={buscarEstudiantes}
                      >
                        <i className="bi bi-search me-2"></i>
                        BUSCAR
                      </Button>
                    </Form.Group>
                  </Col>
                </Row>
              </Form>

              {/* Resumen y filtros */}
              {(cursoSel && asignaturaSel) && (
                <>
                  <Row className="align-items-center mb-2">
                    <Col md={8} className="mb-2 mb-md-0">
                      <div className="d-flex flex-wrap gap-2">
                        <Badge bg="success">Aprobados: {aprobadosList.length}</Badge>
                        <Badge bg="danger">Reprobados: {reprobadosList.length}</Badge>
                        <Badge bg="warning" text="dark">Pendientes: {pendientes.length}</Badge>
                        <Badge bg="primary">Promedio: {promedioAsignSel}</Badge>
                      </div>
                    </Col>
                    <Col md={4} className="text-md-end">
                      <div className="btn-group" role="group">
                        <Button size="sm" variant={vistaLista==='todos'?'primary':'outline-primary'} onClick={()=>setVistaLista('todos')}>Todos</Button>
                        <Button size="sm" variant={vistaLista==='aprobados'?'success':'outline-success'} onClick={()=>setVistaLista('aprobados')}>Aprobados</Button>
                        <Button size="sm" variant={vistaLista==='reprobados'?'danger':'outline-danger'} onClick={()=>setVistaLista('reprobados')}>Reprobados</Button>
                        <Button size="sm" variant={vistaLista==='pendientes'?'warning':'outline-warning'} onClick={()=>setVistaLista('pendientes')}>Pendientes</Button>
                      </div>
                      <Button 
                        size="sm" className="ms-2" 
                        variant="outline-secondary"
                        onClick={() => {
                          const tipo = vistaLista;
                          const lista = vistaLista==='aprobados' ? aprobadosList 
                            : vistaLista==='reprobados' ? reprobadosList 
                            : vistaLista==='pendientes' ? pendientes 
                            : [...pendientes, ...calificados];
                          exportarCSVVista(tipo, lista);
                        }}
                      >
                        <i className="bi bi-filetype-csv me-1"></i> Exportar CSV
                      </Button>
                    </Col>
                  </Row>
                  <hr />
                </>
              )}

              {/* Lista de pendientes */}
              {(vistaLista === 'pendientes' || vistaLista === 'todos') && pendientes.length > 0 && (
                <>
                  <h6 className="mt-3">Pendientes por calificar (Asignatura seleccionada)</h6>
                  <Table striped bordered hover responsive className="mt-2">
                    <thead className="table-dark">
                      <tr>
                        <th>DOCUMENTO</th>
                        <th>ESTUDIANTE</th>
                        <th>Períodos</th>
                        <th>Calificación (P{periodoSel})</th>
                        <th className="text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendientes.map((est) => (
                        <tr key={est.id_matricula}>
                          <td>{est.numero_identificacion}</td>
                          <td>{est.nombre_estudiante}</td>
                          <td className="small">
                            <Badge bg="secondary" className="me-1">P1: {Number(est.periodos[1]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P2: {Number(est.periodos[2]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P3: {Number(est.periodos[3]).toFixed(2)}</Badge>
                            <Badge bg="secondary">P4: {Number(est.periodos[4]).toFixed(2)}</Badge>
                          </td>
                          <td>
                            <Form.Control
                              type="number"
                              step="0.01"
                              min="0"
                              max="5"
                              placeholder="0.00"
                              id={`nota-${est.id_matricula}`}
                            />
                          </td>
                          <td className="text-center">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => {
                                const nota = document.getElementById(`nota-${est.id_matricula}`).value;
                                if (nota) {
                                  guardarNota(est.id_matricula, nota);
                                } else {
                                  notify('warning', 'Ingrese una calificación');
                                }
                              }}
                            >
                              <i className="bi bi-save me-2"></i>
                              GUARDAR
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              )}

              {/* Lista de calificados (todos) */}
              {vistaLista === 'todos' && calificados.length > 0 && (
                <>
                  <h6 className="mt-4">Ya calificados (Asignatura seleccionada)</h6>
                  <Table striped bordered hover responsive className="mt-2">
                    <thead className="table-success">
                      <tr>
                        <th>DOCUMENTO</th>
                        <th>ESTUDIANTE</th>
                        <th>Períodos</th>
                        <th>Nota Final</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calificados.map((est) => (
                        <tr key={est.id_matricula}>
                          <td>{est.numero_identificacion}</td>
                          <td>{est.nombre_estudiante}</td>
                          <td className="small">
                            <Badge bg="secondary" className="me-1">P1: {Number(est.periodos[1]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P2: {Number(est.periodos[2]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P3: {Number(est.periodos[3]).toFixed(2)}</Badge>
                            <Badge bg="secondary">P4: {Number(est.periodos[4]).toFixed(2)}</Badge>
                          </td>
                          <td className="fw-bold">{est.nota_final ?? '-'}</td>
                          <td>
                            <Badge bg={est.estado === 'Aprobado' ? 'success' : (est.estado === 'Reprobado' ? 'danger' : 'warning')}>
                              {est.estado || 'Pendiente'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              )}

              {/* Aprobados */}
              {vistaLista === 'aprobados' && aprobadosList.length > 0 && (
                <>
                  <h6 className="mt-4">Aprobados (Asignatura seleccionada)</h6>
                  <Table striped bordered hover responsive className="mt-2">
                    <thead className="table-success">
                      <tr>
                        <th>DOCUMENTO</th>
                        <th>ESTUDIANTE</th>
                        <th>Períodos</th>
                        <th>Nota Final</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aprobadosList.map((est) => (
                        <tr key={est.id_matricula}>
                          <td>{est.numero_identificacion}</td>
                          <td>{est.nombre_estudiante}</td>
                          <td className="small">
                            <Badge bg="secondary" className="me-1">P1: {Number(est.periodos[1]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P2: {Number(est.periodos[2]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P3: {Number(est.periodos[3]).toFixed(2)}</Badge>
                            <Badge bg="secondary">P4: {Number(est.periodos[4]).toFixed(2)}</Badge>
                          </td>
                          <td className="fw-bold">{est.nota_final ?? '-'}</td>
                          <td><Badge bg="success">Aprobado</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              )}

              {/* Reprobados */}
              {vistaLista === 'reprobados' && reprobadosList.length > 0 && (
                <>
                  <h6 className="mt-4">Reprobados (Asignatura seleccionada)</h6>
                  <Table striped bordered hover responsive className="mt-2">
                    <thead className="table-danger">
                      <tr>
                        <th>DOCUMENTO</th>
                        <th>ESTUDIANTE</th>
                        <th>Períodos</th>
                        <th>Nota Final</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reprobadosList.map((est) => (
                        <tr key={est.id_matricula}>
                          <td>{est.numero_identificacion}</td>
                          <td>{est.nombre_estudiante}</td>
                          <td className="small">
                            <Badge bg="secondary" className="me-1">P1: {Number(est.periodos[1]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P2: {Number(est.periodos[2]).toFixed(2)}</Badge>
                            <Badge bg="secondary" className="me-1">P3: {Number(est.periodos[3]).toFixed(2)}</Badge>
                            <Badge bg="secondary">P4: {Number(est.periodos[4]).toFixed(2)}</Badge>
                          </td>
                          <td className="fw-bold">{est.nota_final ?? '-'}</td>
                          <td><Badge bg="danger">Reprobado</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              )}

              {pendientes.length === 0 && calificados.length === 0 && cursoSel && (
                <Alert variant="info" className="text-center mt-3">
                  <i className="bi bi-info-circle me-2"></i>
                  NO SE ENCONTRARON ESTUDIANTES
                </Alert>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="asistencia" 
          title={
            <>
              <i className="bi bi-person-check me-2"></i>
              ASISTENCIA
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-success text-white">
              <h5 className="mb-0">
                <i className="bi bi-clipboard-check me-2"></i>
                REGISTRO RÁPIDO DE ASISTENCIA (Local)
              </h5>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>CURSO</Form.Label>
                    <Form.Select 
                      value={asistenciaCursoSel}
                      onChange={async (e) => {
                        const val = e.target.value;
                        setAsistenciaCursoSel(val);
                        await cargarEstudiantesCurso(val);
                      }}
                    >
                      <option value="">SELECCIONE CURSO</option>
                      {cursos.map(c => (
                        <option key={c.id_curso} value={c.id_curso}>{c.nombre_completo}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>FECHA</Form.Label>
                    <Form.Control 
                      type="date" 
                      value={asistenciaFecha}
                      onChange={(e) => setAsistenciaFecha(e.target.value)}
                    />
                  </Form.Group>
                </Col>
                <Col md={4} className="d-flex align-items-end">
                  <div className="d-grid w-100">
                    <Button variant="outline-success" onClick={guardarAsistenciaLocal} disabled={!asistenciaCursoSel}>
                      <i className="bi bi-save me-2"></i>
                      Guardar localmente
                    </Button>
                  </div>
                </Col>
              </Row>

              {asistLoading && (
                <div className="text-center my-3">
                  <Spinner animation="border" variant="success" />
                </div>
              )}

              {asistenciaCursoSel && estudiantes.length > 0 && (
                <>
                  <div className="d-flex gap-2 mb-2">
                    <Button size="sm" variant="outline-secondary" onClick={() => {
                      const all = {}; estudiantes.forEach(e => { all[e.id_matricula] = true; }); setAsistencia(all);
                    }}>
                      Marcar todos presentes
                    </Button>
                    <Button size="sm" variant="outline-secondary" onClick={() => {
                      const all = {}; estudiantes.forEach(e => { all[e.id_matricula] = false; }); setAsistencia(all);
                    }}>
                      Marcar todos ausentes
                    </Button>
                    <Button size="sm" variant="outline-primary" onClick={exportarAsistenciaCSV}>
                      <i className="bi bi-filetype-csv me-2"></i>
                      Exportar CSV
                    </Button>
                  </div>
                  <Table bordered hover responsive>
                    <thead className="table-light">
                      <tr>
                        <th>Documento</th>
                        <th>Estudiante</th>
                        <th className="text-center">Presente</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estudiantes.map((e) => (
                        <tr key={e.id_matricula}>
                          <td>{e.numero_identificacion}</td>
                          <td>{e.nombre_estudiante}</td>
                          <td className="text-center">
                            <Form.Check
                              type="switch"
                              checked={!!asistencia[e.id_matricula]}
                              onChange={(ev) => {
                                const valor = ev.target.checked;
                                setAsistencia((prev) => ({ ...prev, [e.id_matricula]: valor }));
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="notas" 
          title={
            <>
              <i className="bi bi-stickies me-2"></i>
              NOTAS RÁPIDAS
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-warning text-dark">
              <h5 className="mb-0">
                <i className="bi bi-journal-text me-2"></i>
                NOTAS PERSONALES DEL DOCENTE (Local)
              </h5>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>CURSO</Form.Label>
                    <Form.Select 
                      value={notaCursoSel}
                      onChange={async (e) => {
                        const val = e.target.value;
                        setNotaCursoSel(val);
                        await cargarEstudiantesCurso(val);
                        setNotaEstSel('');
                      }}
                    >
                      <option value="">SELECCIONE CURSO</option>
                      {cursos.map(c => (
                        <option key={c.id_curso} value={c.id_curso}>{c.nombre_completo}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>ESTUDIANTE</Form.Label>
                    <Form.Select 
                      value={notaEstSel}
                      onChange={(e) => setNotaEstSel(e.target.value)}
                      disabled={!notaCursoSel}
                    >
                      <option value="">SELECCIONE ESTUDIANTE</option>
                      {estudiantes.map(e => (
                        <option key={e.id_matricula} value={e.id_matricula}>{e.nombre_estudiante}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>NOTA</Form.Label>
                <Form.Control 
                  as="textarea" rows={4}
                  value={notaTexto}
                  onChange={(e) => setNotaTexto(e.target.value)}
                  placeholder="Escriba una nota personal sobre el estudiante"
                />
              </Form.Group>
              <div className="d-flex gap-2">
                <Button variant="warning" onClick={guardarNotaRapida}>
                  <i className="bi bi-save me-2"></i>
                  Guardar nota
                </Button>
                <Button variant="outline-secondary" onClick={() => { setNotaTexto(''); }}>
                  Limpiar
                </Button>
              </div>

              <hr />
              <h6 className="mb-2"><i className="bi bi-list-ul me-2"></i>Notas guardadas</h6>
              {notasRapidas.length === 0 && (
                <Alert variant="info">Aún no hay notas guardadas.</Alert>
              )}
              {notasRapidas.length > 0 && (
                <Table bordered hover responsive size="sm">
                  <thead className="table-light">
                    <tr>
                      <th>Fecha</th>
                      <th>Curso</th>
                      <th>Estudiante</th>
                      <th>Nota</th>
                      <th className="text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notasRapidas.map((n) => (
                      <tr key={n.id}>
                        <td className="small">{n.fecha}</td>
                        <td>{n.cursoNombre}</td>
                        <td>{n.estudianteNombre}</td>
                        <td>{n.texto}</td>
                        <td className="text-center">
                          <Button size="sm" variant="outline-primary" className="me-2" onClick={async () => {
                            try { await navigator.clipboard.writeText(n.texto); } catch {}
                          }}>
                            Copiar
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => borrarNotaRapida(n.id)}>
                            Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}

              <hr />
              <h6 className="mb-2"><i className="bi bi-chat-left-text me-2"></i>Mensajería rápida al curso</h6>
              <Alert variant={mensajeCopiado ? 'success' : 'secondary'} className="py-2">
                {mensajeCopiado ? 'Mensaje copiado al portapapeles' : 'Prepare un mensaje para enviar por su canal preferido'}
              </Alert>
              <Row>
                <Col md={6}>
                  <Form.Select className="mb-2" onChange={(e) => prepararMensajeCurso(e.target.value)} defaultValue="">
                    <option value="" disabled>SELECCIONE CURSO</option>
                    {cursos.map(c => (
                      <option key={c.id_curso} value={c.id_curso}>{c.nombre_completo}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={6} className="text-end">
                  <Button variant="outline-primary" onClick={copiarMensajeCurso} disabled={!mensajeCurso}>
                    <i className="bi bi-clipboard me-2"></i>
                    Copiar mensaje
                  </Button>
                </Col>
              </Row>
              <Form.Control as="textarea" rows={3} className="mt-2" value={mensajeCurso} onChange={(e) => setMensajeCurso(e.target.value)} />
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="reportes" 
          title={
            <>
              <i className="bi bi-graph-up me-2"></i>
              REPORTES
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-info text-white">
              <h5 className="mb-0">
                <i className="bi bi-bar-chart-line me-2"></i>
                REPORTES DE RENDIMIENTO
              </h5>
            </Card.Header>
            <Card.Body>
              <Row className="mb-3">
                <Col md={9}>
                  <div className="small text-muted">
                    Seleccione curso y asignatura en la pestaña Gestión para ver métricas reales.
                  </div>
                </Col>
                <Col md={3} className="text-end">
                  <Button 
                    variant="outline-info" 
                    size="sm"
                    onClick={async () => {
                      if (!cursoSel || !asignaturaSel) {
                        notify('warning', 'Seleccione curso y asignatura');
                        return;
                      }
                      try {
                        setRepError('');
                        setRepLoading(true);
                        const data = await api.getPromedioAsignatura(Number(asignaturaSel), Number(cursoSel));
                        setReporteAsignatura(data);
                      } catch (e) {
                        setRepError(e.message || 'Error cargando métricas');
                      } finally {
                        setRepLoading(false);
                      }
                    }}
                  >
                    <i className="bi bi-arrow-repeat me-2"></i>
                    ACTUALIZAR MÉTRICAS
                  </Button>
                </Col>
              </Row>
              {/* Resumen local inmediato basado en selección actual */}
              {(cursoSel && asignaturaSel) && (
                <Card className="mb-3 border-0 shadow-sm">
                  <Card.Body>
                    <h6 className="mb-3"><i className="bi bi-speedometer2 me-2"></i>Resumen rápido (local)</h6>
                    {(() => {
                      const total = (calificados.length + pendientes.length) || 1;
                      const pctAprob = Math.round((aprobadosList.length * 100) / total);
                      const pctReprob = Math.round((reprobadosList.length * 100) / total);
                      const pctPend = Math.round((pendientes.length * 100) / total);
                      return (
                        <>
                          <Row className="align-items-center mb-2">
                            <Col md={3} className="fw-semibold">Promedio</Col>
                            <Col md={9}>
                              <Badge bg="primary" className="me-2">{promedioAsignSel}</Badge>
                              <span className="text-muted small">sobre estudiantes calificados</span>
                            </Col>
                          </Row>
                          <Row className="align-items-center mb-2">
                            <Col md={3} className="fw-semibold">Aprobados</Col>
                            <Col md={9}>
                              <ProgressBar now={pctAprob} label={`${pctAprob}%`} variant="success" />
                            </Col>
                          </Row>
                          <Row className="align-items-center mb-2">
                            <Col md={3} className="fw-semibold">Reprobados</Col>
                            <Col md={9}>
                              <ProgressBar now={pctReprob} label={`${pctReprob}%`} variant="danger" />
                            </Col>
                          </Row>
                          <Row className="align-items-center">
                            <Col md={3} className="fw-semibold">Pendientes</Col>
                            <Col md={9}>
                              <ProgressBar now={pctPend} label={`${pctPend}%`} variant="warning" />
                            </Col>
                          </Row>
                        </>
                      );
                    })()}
                  </Card.Body>
                </Card>
              )}
              {repError && (
                <Alert variant="danger" className="mb-3">{repError}</Alert>
              )}
              {repLoading && (
                <div className="text-center my-3">
                  <Spinner animation="border" variant="info" />
                </div>
              )}
              <Row>
                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-primary">
                    <Card.Body>
                      <i className="bi bi-calculator display-4 text-primary"></i>
                      <Card.Title className="mt-3">PROMEDIO GENERAL</Card.Title>
                      <h2 className="text-primary">{reporteAsignatura?.promedio ?? 0}</h2>
                      <Button variant="outline-primary" size="sm">
                        <i className="bi bi-eye me-2"></i>
                        VER DETALLE
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-success">
                    <Card.Body>
                      <i className="bi bi-check-circle display-4 text-success"></i>
                      <Card.Title className="mt-3">APROBADOS</Card.Title>
                      <h2 className="text-success">{reporteAsignatura ? `${Math.round(((reporteAsignatura.aprobados || 0) * 100) / (reporteAsignatura.total_estudiantes || 1))}%` : '0%'}</h2>
                      <Button variant="outline-success" size="sm">
                        <i className="bi bi-list-ul me-2"></i>
                        VER LISTA
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-danger">
                    <Card.Body>
                      <i className="bi bi-exclamation-triangle display-4 text-danger"></i>
                      <Card.Title className="mt-3">REPROBADOS</Card.Title>
                      <h2 className="text-danger">{reporteAsignatura ? `${Math.round(((reporteAsignatura.reprobados || 0) * 100) / (reporteAsignatura.total_estudiantes || 1))}%` : '0%'}</h2>
                      <Button variant="outline-danger" size="sm">
                        <i className="bi bi-list-ul me-2"></i>
                        VER LISTA
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
              {reporteAsignatura && (
                <Row>
                  <Col md={12}>
                    <Card className="border-0 shadow-sm">
                      <Card.Body className="d-flex justify-content-around text-center">
                        <div>
                          <div className="text-muted small">Total estudiantes</div>
                          <div className="fw-bold">{reporteAsignatura.total_estudiantes ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-muted small">Aprobados</div>
                          <div className="fw-bold text-success">{reporteAsignatura.aprobados ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-muted small">Reprobados</div>
                          <div className="fw-bold text-danger">{reporteAsignatura.reprobados ?? 0}</div>
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              )}
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>
    </Container>
  );
};

export default DashboardDocente;
