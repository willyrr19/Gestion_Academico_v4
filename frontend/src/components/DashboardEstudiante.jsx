import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Badge, Alert, Tabs, Tab, Spinner, Form, ListGroup } from 'react-bootstrap';
import AutoDismissAlert from './common/AutoDismissAlert';
import api from '../services/api';
import CardStat from './ui/CardStat';

const DashboardEstudiante = ({ usuario }) => {
  const [loading, setLoading] = useState(true);
  const [noti, setNoti] = useState({ variant: 'info', message: '', delay: 4000 });
  const notify = (variant, message, delay = 4000) => setNoti({ variant, message, delay });
  const [calificaciones, setCalificaciones] = useState([]);
  const [infoEstudiante, setInfoEstudiante] = useState(null);
  const [responsables, setResponsables] = useState([]);
  const [fotoUrl, setFotoUrl] = useState('');
  const [idPersona, setIdPersona] = useState(null);
  // Progreso y metas
  const [metaPromedio, setMetaPromedio] = useState(() => {
    try { return localStorage.getItem(`metaPromedio-${usuario.id}`) || '4.0'; } catch { return '4.0'; }
  });
  // Agenda local del estudiante
  const [agendaItems, setAgendaItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`agenda-${usuario.id}`) || '[]'); } catch { return []; }
  });
  const [agendaTitulo, setAgendaTitulo] = useState('');
  const [agendaAsignatura, setAgendaAsignatura] = useState('');
  const [agendaFecha, setAgendaFecha] = useState(() => new Date().toISOString().slice(0,10));
  const [agendaPrioridad, setAgendaPrioridad] = useState('media');

  // Mensajes (inbox y conversación)
  const [inbox, setInbox] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [convSel, setConvSel] = useState(null);
  const [convMensajes, setConvMensajes] = useState([]);
  const [msgTexto, setMsgTexto] = useState('');
  const [msgAdjuntoUrl, setMsgAdjuntoUrl] = useState('');
  const [msgEnviando, setMsgEnviando] = useState(false);

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      let idEst = usuario?.id_estudiante || null;
      if (!idEst && usuario?.documento) {
        try {
          const busc = await api.buscarEstudiantePorDocumento(usuario.documento);
          if (busc?.success && busc.estudiante?.id_estudiante) idEst = busc.estudiante.id_estudiante;
        } catch (_) {}
      }
      if (!idEst) { notify('danger', 'No se pudo determinar el estudiante de la sesión'); setLoading(false); return; }
      const info = await api.getEstudianteInfo(idEst);
      setInfoEstudiante(info);

      if (info.id_matricula) {
        const notas = await api.getCalificaciones(info.id_matricula);
        setCalificaciones(notas);
      }


      const resp = await api.getResponsables(usuario.id);
      setResponsables(resp);

      // Cargar foto de perfil desde persona si existe o desde localStorage como respaldo
      if (info?.numero_identificacion) {
        try {
          const result = await api.buscarPersonaPorDocumento(info.numero_identificacion);
          if (result?.success && result.persona) {
            setIdPersona(result.persona.id_persona);
            if (result.persona.foto_url) {
              setFotoUrl(result.persona.foto_url);
            } else {
              const localKey = `foto_${info.numero_identificacion}`;
              const localFoto = localStorage.getItem(localKey);
              if (localFoto) setFotoUrl(localFoto);
            }
          }
        } catch (e) {
          const localKey = `foto_${info.numero_identificacion}`;
          const localFoto = localStorage.getItem(localKey);
          if (localFoto) setFotoUrl(localFoto);
        }
      }
      // Chequeo de discrepancia de documento
      try {
        const docToken = usuario?.documento || '';
        if (docToken && info?.numero_identificacion && String(docToken) !== String(info.numero_identificacion)) {
          notify('warning', `Advertencia: documento mostrado (${info.numero_identificacion}) difiere del asociado a la sesión (${docToken}).`);
        }
      } catch (_) {}
    } catch (error) {
      console.error('Error al cargar datos:', error);
    } finally {
      setLoading(false);
    }
  };

  // Inbox de mensajes
  const cargarInboxMensajes = async () => {
    try {
      setInboxLoading(true);
      const idP = idPersona || usuario.id_persona_est || usuario.id;
      if (!idP) return;
      const data = await api.getInboxMensajes(idP);
      setInbox(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn('Inbox estudiante:', e.message);
    } finally {
      setInboxLoading(false);
    }
  };

  useEffect(() => {
    const t = setInterval(cargarInboxMensajes, 30000);
    return () => clearInterval(t);
  }, [idPersona]);

  const abrirConversacion = async (conv) => {
    try {
      setConvSel(conv);
      const idP = idPersona || usuario.id_persona_est || usuario.id;
      const data = await api.getConversacionMensajes(conv.id_conversacion, idP);
      setConvMensajes(Array.isArray(data) ? data : []);
      // Marcar mensajes como leídos
      for (const m of (Array.isArray(data) ? data : [])) {
        if (m.estado === 'no_leido') {
          try { await api.marcarMensajeLeido(m.id_mensaje, idP); } catch {}
        }
      }
      cargarInboxMensajes();
    } catch (e) {
      console.warn('Conversación estudiante:', e.message);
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
      const idP = idPersona || usuario.id_persona_est || usuario.id;
      const sendRes = await api.enviarMensaje({
        id_conversacion: convSel.id_conversacion,
        remitente_persona_id: idP,
        contenido: msgTexto,
        adjunto_url: msgAdjuntoUrl || null
      });
      setMsgTexto('');
      setMsgAdjuntoUrl('');
      await abrirConversacion(convSel);
      await cargarInboxMensajes();
      if (sendRes && sendRes.previewUrl) {
        notify(
          'success',
          (
            <>
              <i className="bi bi-envelope-paper me-2"></i>
              Respuesta enviada y notificada. Vista de correo (pruebas):{' '}
              <a href={sendRes.previewUrl} target="_blank" rel="noreferrer">abrir</a>
            </>
          ),
          6000
        );
      } else {
        notify('success', 'Respuesta enviada y notificada');
      }
    } catch (e) {
      notify('danger', (e?.message ? e.message : 'No se pudo completar la acción: error enviando respuesta'));
    } finally {
      setMsgEnviando(false);
    }
  };

  // Helpers: Progreso y Agenda
  const guardarMetaPromedio = (valor) => {
    setMetaPromedio(valor);
    try { localStorage.setItem(`metaPromedio-${usuario.id}`, valor); } catch {}
  };

  const guardarAgendaLocal = (items) => {
    setAgendaItems(items);
    try { localStorage.setItem(`agenda-${usuario.id}`, JSON.stringify(items)); } catch {}
  };

  const agregarPendienteAAgenda = (asig) => {
    const nuevo = {
      id: Date.now(),
      titulo: `Refuerzo ${asig}`,
      asignatura: asig,
      fecha: new Date().toISOString().slice(0,10),
      prioridad: 'media',
      completado: false,
    };
    guardarAgendaLocal([nuevo, ...agendaItems]);
  };

  const agregarItemAgenda = () => {
    if (!agendaTitulo.trim() || !agendaAsignatura) {
      notify('warning', 'Ingrese un título y seleccione asignatura');
      return;
    }
    const nuevo = {
      id: Date.now(),
      titulo: agendaTitulo.trim(),
      asignatura: agendaAsignatura,
      fecha: agendaFecha,
      prioridad: agendaPrioridad,
      completado: false,
    };
    guardarAgendaLocal([nuevo, ...agendaItems]);
    setAgendaTitulo('');
  };

  const toggleAgendaItem = (id) => {
    const items = agendaItems.map(i => i.id === id ? { ...i, completado: !i.completado } : i);
    guardarAgendaLocal(items);
  };

  const borrarAgendaItem = (id) => {
    if (!window.confirm('¿Está seguro que desea eliminar esta tarea?')) {
      notify('warning', 'Operación cancelada por el usuario');
      return;
    }
    const items = agendaItems.filter(i => i.id !== id);
    guardarAgendaLocal(items);
    notify('success', 'Tarea eliminada correctamente');
  };

  const exportarAgendaCSV = () => {
    if (!agendaItems.length) { notify('info', 'No hay tareas para exportar'); return; }
    let csv = 'Titulo,Asignatura,Fecha,Prioridad,Completado\n';
    agendaItems.forEach(i => {
      csv += `${i.titulo.replace(/,/g,' ')},${i.asignatura},${i.fecha},${i.prioridad},${i.completado ? 'Sí' : 'No'}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agenda_${usuario.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const calcularPromedio = () => {
    if (calificaciones.length === 0) return '0.00';
    const sum = calificaciones.reduce((acc, c) => acc + parseFloat(c.nota_final || 0), 0);
    return (sum / calificaciones.length).toFixed(2);
  };


  const descargarBoletin = async () => {
    try {
      notify('info', 'Procesando su solicitud...');
      const cfg = await api.getConfiguracion();
      const year = new Date().getFullYear();
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 24px; color: #333; }
          .logo-left, .logo-right { position: fixed; top: 24px; }
          .logo-left { left: 24px; width: 80px; }
          .logo-right { right: 24px; width: 160px; }
          .logo-left img, .logo-right img { display:block; width:100%; height:auto; }
          .logo-left::after { content:''; position:absolute; inset:0; background:#0a56aa; mix-blend-mode:multiply; opacity:0.35; pointer-events:none; }
          .header { text-align: center; margin-bottom: 4px; }
          .header h1 { margin: 0; font-size: 18px; text-transform: uppercase; }
          .subheader { text-align: center; font-size: 11px; color: #555; margin-bottom: 8px; }
          .titulo { text-align: center; margin: 8px 0 12px; font-size: 14px; font-weight: bold; text-transform: uppercase; }
          .info { margin-bottom: 10px; font-size: 12px; }
          .info span { display: inline-block; margin-right: 16px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #777; padding: 6px; }
          thead th { background: #efefef; }
          .small { font-size: 11px; }
          .firma { margin-top: 24px; display: flex; justify-content: space-between; font-size: 12px; }
          .firma .linea { border-top: 1px solid #000; width: 220px; margin-top: 28px; }
          .footer { margin-top: 12px; font-size: 10px; color: #666; }
        </style>
      `;
      const marcaAgua = `
        <style>
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          body::before { content: ''; position: fixed; inset: 0; background: url('/edusav-crest.jpg') no-repeat center; background-size: 60%; opacity: 0.08; z-index: 0; pointer-events: none; }
          .page-content { position: relative; z-index: 1; }
        </style>
      `;
      const lista = calificaciones.filter(c => {
        const e = String(c.estado || '').toLowerCase();
        return e === 'aprobado' || e === 'reprobado';
      });
      const filas = lista.map((cal) => {
        const estadoText = cal.estado || 'Pendiente';
        const estadoClass = cal.estado === 'Aprobado' ? 'aprobado' : (cal.estado === 'Reprobado' ? 'reprobado' : '');
        return `
          <tr>
            <td class="small"><strong>${cal.asignatura}</strong></td>
            <td style="text-align:center">${cal.periodo1 ?? '-'}</td>
            <td style="text-align:center">${cal.periodo2 ?? '-'}</td>
            <td style="text-align:center">${cal.periodo3 ?? '-'}</td>
            <td style="text-align:center">${cal.periodo4 ?? '-'}</td>
            <td style="text-align:center">${cal.nota_final ?? '-'}</td>
            <td style="text-align:center" class="${estadoClass}">${estadoText}</td>
          </tr>
        `;
      }).join('');

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            ${estilos}
            ${marcaAgua}
            <title>Boletín académico</title>
          </head>
          <body>
            <div class="page-content">
            <div class="header"><h1>${nombreInst}</h1></div>
            <div class="subheader">${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</div>
            <div class="titulo">BOLETÍN DE CALIFICACIONES</div>
            <div class="info">
              <span><strong>Año:</strong> ${year}</span>
              <span><strong>Grado/Grupo:</strong> ${infoEstudiante?.grado || ''} ${infoEstudiante?.grupo || ''}</span>
            </div>
            <div class="info">
              <span><strong>Estudiante:</strong> ${infoEstudiante?.nombre_completo || ''}</span>
              <span><strong>Documento:</strong> ${infoEstudiante?.numero_identificacion || ''}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Asignatura</th>
                  <th>Periodo I</th>
                  <th>Periodo II</th>
                  <th>Periodo III</th>
                  <th>Periodo IV</th>
                  <th>Final</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                ${filas || '<tr><td colspan="7" style="text-align:center">Sin calificaciones registradas</td></tr>'}
              </tbody>
            </table>
            <div class="firma">
              <div>
                <div class="linea"></div>
                <div>Vb. Coordinador</div>
              </div>
              <div>
                <div class="linea"></div>
                <div>Director de Grupo</div>
              </div>
            </div>
            <div class="footer">Generado: ${new Date().toLocaleString()}</div>
            </div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando boletín:', e);
      notify('danger', 'No se pudo completar la acción: no fue posible generar el boletín');
    }
  };

  const handleCambiarFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('warning', 'Seleccione una imagen válida');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      setFotoUrl(dataUrl);
      // Notificar al header para actualizar avatar inmediatamente
      try {
        window.dispatchEvent(new CustomEvent('foto_estudiante_actualizada', { detail: dataUrl }));
      } catch (_) {}
      // Intentar persistir en backend si el esquema soporta foto_url
      try {
        if (idPersona) {
          await api.actualizarPersona(idPersona, { foto_url: dataUrl });
        }
      } catch (err) {
        // Respaldo en localStorage si backend no lo acepta
        if (infoEstudiante?.numero_identificacion) {
          localStorage.setItem(`foto_${infoEstudiante.numero_identificacion}`, dataUrl);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const descargarConstancia = async () => {
    try {
      notify('info', 'Procesando su solicitud...');
      const cfg = await api.getConfiguracion();
      const year = new Date().getFullYear();
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #333; }
          .logo-left, .logo-right { position: fixed; top: 24px; }
          .logo-left { left: 24px; width: 80px; }
          .logo-right { right: 24px; width: 160px; }
          .logo-left img, .logo-right img { display:block; width:100%; height:auto; }
          .logo-left::after { content:''; position:absolute; inset:0; background:#0a56aa; mix-blend-mode:multiply; opacity:0.35; pointer-events:none; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; color: #666; }
          .titulo { text-align: center; margin: 20px 0; font-size: 20px; font-weight: bold; }
          .contenido { font-size: 14px; line-height: 1.6; margin-top: 15px; }
          .info { margin-top: 12px; font-size: 13px; }
          .footer { margin-top: 40px; font-size: 12px; color: #666; }
          .firma { margin-top: 60px; text-align: center; }
          .firma .linea { border-top: 1px solid #000; width: 240px; margin: 0 auto; }
        </style>
      `;
      const marcaAgua = `
        <style>
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          body::before { content: ''; position: fixed; inset: 0; background: url('/edusav-crest.jpg') no-repeat center; background-size: 60%; opacity: 0.08; z-index: 0; pointer-events: none; }
          .page-content { position: relative; z-index: 1; }
        </style>
      `;

      const gradoGrupo = `${infoEstudiante?.grado || ''} ${infoEstudiante?.grupo || ''}`.trim();

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            ${estilos}
            ${marcaAgua}
            <title>Constancia de estudio</title>
          </head>
          <body>
            <div class="page-content">
            <div class="header">
              <h1>${nombreInst}</h1>
              <p>${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</p>
            </div>
            <div class="titulo">CONSTANCIA DE ESTUDIO</div>
            <div class="contenido">
              La suscrita dirección certifica que el(la) estudiante <strong>${infoEstudiante?.nombre_completo || ''}</strong>, identificado(a) con documento <strong>${infoEstudiante?.numero_identificacion || ''}</strong>, se encuentra matriculado(a) y cursa el <strong>${gradoGrupo}</strong> durante el año lectivo <strong>${year}</strong>.
            </div>
            <div class="info">
              Se expide la presente a solicitud del interesado, para los fines que considere pertinentes.
            </div>
            <div class="footer">Fecha de emisión: ${new Date().toLocaleDateString()}</div>
            <div class="firma">
              <div class="linea"></div>
              <div>Rector(a) / Director(a)</div>
            </div>
            </div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando constancia:', e);
      notify('danger', 'No se pudo completar la acción: no fue posible generar la constancia');
    }
  };

  const descargarDuplicado = async () => {
    try {
      notify('info', 'Procesando su solicitud...');
      const cfg = await api.getConfiguracion();
      const year = new Date().getFullYear();
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #333; }
          .logo-left, .logo-right { position: fixed; top: 24px; }
          .logo-left { left: 24px; width: 80px; }
          .logo-right { right: 24px; width: 160px; }
          .logo-left img, .logo-right img { display:block; width:100%; height:auto; }
          .logo-left::after { content:''; position:absolute; inset:0; background:#0a56aa; mix-blend-mode:multiply; opacity:0.35; pointer-events:none; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; color: #666; }
          .titulo { text-align: center; margin: 20px 0; font-size: 20px; font-weight: bold; }
          .contenido { font-size: 14px; line-height: 1.6; margin-top: 15px; }
          .tabla { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
          .tabla th, .tabla td { border: 1px solid #ccc; padding: 6px; }
          .tabla th { background: #f5f5f5; }
          .footer { margin-top: 30px; font-size: 12px; color: #666; }
        </style>
      `;
      const marcaAgua = `
        <style>
          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          body::before { content: ''; position: fixed; inset: 0; background: url('/edusav-crest.jpg') no-repeat center; background-size: 60%; opacity: 0.08; z-index: 0; pointer-events: none; }
          .page-content { position: relative; z-index: 1; }
        </style>
      `;

      const gradoGrupo = `${infoEstudiante?.grado || ''} ${infoEstudiante?.grupo || ''}`.trim();

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            ${estilos}
            ${marcaAgua}
            <title>Duplicado de matrícula</title>
          </head>
          <body>
            <div class="page-content">
            <div class="header">
              <h1>${nombreInst}</h1>
              <p>${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</p>
            </div>
            <div class="titulo">DUPLICADO DE MATRÍCULA</div>
            <div class="contenido">
              Se certifica que el(la) estudiante <strong>${infoEstudiante?.nombre_completo || ''}</strong>, identificado(a) con documento <strong>${infoEstudiante?.numero_identificacion || ''}</strong>, se encuentra matriculado(a) en el <strong>${gradoGrupo}</strong> para el año lectivo <strong>${year}</strong>.
            </div>
            <table class="tabla">
              <tbody>
                <tr>
                  <th>ID Matrícula</th>
                  <td>${infoEstudiante?.id_matricula || '-'}</td>
                </tr>
                <tr>
                  <th>Estudiante</th>
                  <td>${infoEstudiante?.nombre_completo || ''}</td>
                </tr>
                <tr>
                  <th>Documento</th>
                  <td>${infoEstudiante?.numero_identificacion || ''}</td>
                </tr>
                <tr>
                  <th>Grado/Grupo</th>
                  <td>${gradoGrupo}</td>
                </tr>
                <tr>
                  <th>Año lectivo</th>
                  <td>${year}</td>
                </tr>
              </tbody>
            </table>
            <div class="footer">Fecha de emisión: ${new Date().toLocaleDateString()}</div>
            </div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando duplicado de matrícula:', e);
      notify('danger', 'No se pudo completar la acción: no fue posible generar el duplicado de matrícula');
    }
  };

  if (loading) {
    return (
      <Container className="mt-5 text-center">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Cargando información...</p>
      </Container>
    );
  }

  // Métricas de resumen para el dashboard
  const promedio = calcularPromedio();
  const totalAsignaturas = calificaciones.length;
  const aprobadas = calificaciones.filter(c => c.estado === 'Aprobado').length;
  const reprobadas = calificaciones.filter(c => c.estado === 'Reprobado').length;
  const pendientes = calificaciones.filter(c => !c.estado || c.estado === 'Pendiente').length;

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
      <div className="hero-banner">
        <Row className="align-items-center">
          <Col md={8} className="d-flex align-items-center gap-3">
            {fotoUrl ? (
              <img src={fotoUrl} alt="Foto de perfil" className="avatar" />
            ) : (
              <div className="avatar" style={{ background: 'rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-person-circle" style={{ fontSize: 28, color: '#fff' }}></i>
              </div>
            )}
            <div>
              <div className="small">Estudiante</div>
              <h4 className="mb-1">{infoEstudiante?.nombre_completo}</h4>
              <div>
                <Badge className="brand-badge me-2" bg="">{infoEstudiante?.grado} {infoEstudiante?.grupo}</Badge>
                <Badge className="brand-badge" bg="">Documento: {infoEstudiante?.numero_identificacion}</Badge>
              </div>
            </div>
          </Col>
          <Col md={4} className="text-md-end mt-3 mt-md-0">
            <div className="small">Promedio general</div>
            <div className="h4 fw-bold">{promedio}</div>
            <div className="mt-2">
              <input type="file" accept="image/*" id="input-foto-estudiante" style={{ display: 'none' }} onChange={handleCambiarFoto} />
              <Button variant="light" size="sm" onClick={() => document.getElementById('input-foto-estudiante').click()}>
                <i className="bi bi-camera me-2"></i>
                Cambiar foto
              </Button>
            </div>
          </Col>
        </Row>
      </div>

      {/* Métricas principales */}
      <Row className="g-3 mt-3">
        <Col md={3} sm={6} xs={12}>
          <CardStat icon="bi-bar-chart" title="Promedio" value={promedio} color="primary" subtitle={totalAsignaturas ? `${totalAsignaturas} asignaturas` : 'Sin registros'} />
        </Col>
        <Col md={3} sm={6} xs={12}>
          <CardStat icon="bi-check-circle" title="Aprobadas" value={aprobadas} color="success" />
        </Col>
        <Col md={3} sm={6} xs={12}>
          <CardStat icon="bi-x-circle" title="Reprobadas" value={reprobadas} color="danger" />
        </Col>
        <Col md={3} sm={6} xs={12}>
          <CardStat icon="bi-hourglass-split" title="Pendientes" value={pendientes} color="secondary" />
        </Col>
      </Row>


      <Tabs defaultActiveKey="notas" className="mb-3">
        <Tab 
          eventKey="notas" 
          title={
            <>
              <i className="bi bi-clipboard-data me-2"></i>
              MIS CALIFICACIONES
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-primary text-white">
              <h5 className="mb-0">
                <i className="bi bi-journal-text me-2"></i>
                CALIFICACIONES POR PERÍODO
              </h5>
            </Card.Header>
            <Card.Body>
              <Table striped bordered hover responsive>
                <thead className="table-dark">
                  <tr>
                    <th>ASIGNATURA</th>
                    <th className="text-center">PERÍODO I</th>
                    <th className="text-center">PERÍODO II</th>
                    <th className="text-center">PERÍODO III</th>
                    <th className="text-center">PERÍODO IV</th>
                    <th className="text-center">FINAL</th>
                    <th className="text-center">ESTADO</th>
                  </tr>
                </thead>
                <tbody>
                  {calificaciones.map((cal, idx) => (
                    <tr key={idx}>
                      <td><strong>{cal.asignatura}</strong></td>
                      <td className="text-center">{cal.periodo1 || '-'}</td>
                      <td className="text-center">{cal.periodo2 || '-'}</td>
                      <td className="text-center">{cal.periodo3 || '-'}</td>
                      <td className="text-center">{cal.periodo4 || '-'}</td>
                      <td className="text-center">
                        <Badge bg={'secondary'}>
                          {cal.nota_final || '-'}
                        </Badge>
                      </td>
                      <td className="text-center">
                        <Badge bg={cal.estado === 'Aprobado' ? 'success' : (cal.estado === 'Reprobado' ? 'danger' : 'secondary')}>
                          {cal.estado || 'PENDIENTE'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              {calificaciones.length === 0 && (
                <Alert variant="warning" className="text-center">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  NO HAY CALIFICACIONES REGISTRADAS
                </Alert>
              )}
            </Card.Body>
          </Card>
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
            <Col md={6} className="mb-3">
              <Card className="shadow-sm h-100">
                <Card.Header className="bg-light">
                  <div className="d-flex align-items-center justify-content-between">
                    <h6 className="mb-0"><i className="bi bi-inbox me-2"></i>Bandeja de entrada</h6>
                    <Button variant="outline-secondary" size="sm" onClick={cargarInboxMensajes} disabled={inboxLoading}>
                      {inboxLoading ? <Spinner animation="border" size="sm" className="me-2" /> : <i className="bi bi-arrow-clockwise me-2"></i>}
                      Actualizar
                    </Button>
                  </div>
                </Card.Header>
                <Card.Body>
                  {inbox.length === 0 && !inboxLoading && (
                    <Alert variant="info">No tienes mensajes aún.</Alert>
                  )}
                  {inbox.length > 0 && (
                    <ListGroup>
                      {inbox.map((c) => (
                        <ListGroup.Item key={c.id_conversacion} action onClick={() => abrirConversacion(c)}>
                          <div className="d-flex justify-content-between align-items-center">
                            <div>
                              <div className="fw-semibold">{c.tipo === 'curso' ? `Curso ${c.id_curso}` : 'Conversación'}</div>
                              <div className="text-muted small text-truncate" style={{maxWidth: '40ch'}}>{c.ultimo_contenido || 'Sin mensajes'}</div>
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
            </Col>
            <Col md={6}>
              <Card className="shadow-sm h-100">
                <Card.Header className="bg-primary text-white">
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="mb-0"><i className="bi bi-chat-left-text me-2"></i>{convSel ? `Conversación #${convSel.id_conversacion}` : 'Conversación'}</h6>
                    {convSel && (
                      <Button variant="outline-light" size="sm" onClick={async()=>{
                        try {
                          const idP = idPersona || usuario.id_persona_est || usuario.id;
                          await api.eliminarConversacion(convSel.id_conversacion, idP);
                          setConvSel(null);
                          setConvMensajes([]);
                          await cargarInboxMensajes();
                          notify('success','Conversación eliminada de tu bandeja');
                        } catch(e){ notify('danger','No se pudo eliminar la conversación'); }
                      }}>
                        <i className="bi bi-trash me-1"></i>Eliminar
                      </Button>
                    )}
                  </div>
                </Card.Header>
                <Card.Body>
                  {!convSel && (
                    <Alert variant="secondary">Selecciona una conversación de tu bandeja.</Alert>
                  )}
                  {convSel && (
                    <>
                      <div className="mb-3" style={{maxHeight: '280px', overflowY: 'auto'}}>
                        {convMensajes.map(m => {
                          const soyYo = Number(m.remitente_persona_id) === Number(idPersona || usuario.id_persona_est || usuario.id);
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
                                  const pid = idPersona || usuario.id_persona_est || usuario.id;
                                  await api.eliminarMensaje(m.id_mensaje, pid);
                                  await abrirConversacion(convSel);
                                  await cargarInboxMensajes();
                                } catch(e){ notify('danger','No se pudo eliminar el mensaje'); }
                              }}>
                                <i className="bi bi-trash"></i>
                              </Button>
                            </div>
                          </div>
                          );})}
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
                    </>
                  )}
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Tab>

        <Tab 
          eventKey="progreso" 
          title={
            <>
              <i className="bi bi-graph-up-arrow me-2"></i>
              PROGRESO
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-success text-white">
              <h5 className="mb-0">
                <i className="bi bi-speedometer2 me-2"></i>
                META Y RESUMEN ACADÉMICO
              </h5>
            </Card.Header>
            <Card.Body>
              <Row className="mb-3">
                <Col md={6}>
                  <div className="small text-muted">Meta de promedio</div>
                  <div className="d-flex align-items-center gap-2">
                    <Form.Control type="number" step="0.1" min="0" max="5" value={metaPromedio} onChange={(e)=>guardarMetaPromedio(e.target.value)} style={{maxWidth:120}} />
                    <Badge bg={parseFloat(promedio) >= parseFloat(metaPromedio) ? 'success' : 'warning'}>
                      {parseFloat(promedio) >= parseFloat(metaPromedio) ? 'Meta alcanzada' : 'Meta en progreso'}
                    </Badge>
                  </div>
                </Col>
                <Col md={6}>
                  <div className="small text-muted">Resumen</div>
                  <div className="d-flex gap-3">
                    <div><strong>Promedio:</strong> {promedio}</div>
                    <div><strong>Aprobadas:</strong> {aprobadas}</div>
                    <div><strong>Reprobadas:</strong> {reprobadas}</div>
                    <div><strong>Pendientes:</strong> {pendientes}</div>
                  </div>
                </Col>
              </Row>

              <h6 className="mt-2"><i className="bi bi-list-check me-2"></i>Asignaturas pendientes</h6>
              {pendientes === 0 && (
                <Alert variant="success">No hay asignaturas pendientes.</Alert>
              )}
              {pendientes > 0 && (
                <Table bordered hover responsive size="sm">
                  <thead className="table-light">
                    <tr>
                      <th>Asignatura</th>
                      <th>Estado</th>
                      <th className="text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calificaciones.filter(c => !c.estado || c.estado === 'Pendiente').map((c,idx) => (
                      <tr key={idx}>
                        <td>{c.asignatura}</td>
                        <td><Badge bg="warning">Pendiente</Badge></td>
                        <td className="text-center">
                          <Button size="sm" variant="outline-primary" onClick={() => agregarPendienteAAgenda(c.asignatura)}>
                            Agregar a Agenda
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="agenda" 
          title={
            <>
              <i className="bi bi-calendar-check me-2"></i>
              AGENDA
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-warning text-dark">
              <h5 className="mb-0">
                <i className="bi bi-clipboard2-check me-2"></i>
                TAREAS PERSONALES (Local)
              </h5>
            </Card.Header>
            <Card.Body>
              <Row className="mb-3">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label>Título</Form.Label>
                    <Form.Control value={agendaTitulo} onChange={(e)=>setAgendaTitulo(e.target.value)} placeholder="Ej: Estudiar capítulo 3" />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Asignatura</Form.Label>
                    <Form.Select value={agendaAsignatura} onChange={(e)=>setAgendaAsignatura(e.target.value)}>
                      <option value="">SELECCIONE</option>
                      {calificaciones.map((c,idx)=> (
                        <option key={idx} value={c.asignatura}>{c.asignatura}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Fecha</Form.Label>
                    <Form.Control type="date" value={agendaFecha} onChange={(e)=>setAgendaFecha(e.target.value)} />
                  </Form.Group>
                </Col>
                <Col md={2}>
                  <Form.Group>
                    <Form.Label>Prioridad</Form.Label>
                    <Form.Select value={agendaPrioridad} onChange={(e)=>setAgendaPrioridad(e.target.value)}>
                      <option value="alta">Alta</option>
                      <option value="media">Media</option>
                      <option value="baja">Baja</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <div className="d-flex gap-2 mb-3">
                <Button variant="warning" onClick={agregarItemAgenda}>
                  <i className="bi bi-plus-circle me-2"></i>
                  Agregar tarea
                </Button>
                <Button variant="outline-secondary" onClick={() => { setAgendaTitulo(''); }}>
                  Limpiar
                </Button>
                <Button variant="outline-primary" onClick={exportarAgendaCSV}>
                  <i className="bi bi-filetype-csv me-2"></i>
                  Exportar CSV
                </Button>
              </div>

              {agendaItems.length === 0 && (
                <Alert variant="info">Aún no hay tareas registradas.</Alert>
              )}
              {agendaItems.length > 0 && (
                <Table bordered hover responsive size="sm">
                  <thead className="table-light">
                    <tr>
                      <th>Título</th>
                      <th>Asignatura</th>
                      <th>Fecha</th>
                      <th>Prioridad</th>
                      <th>Estado</th>
                      <th className="text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agendaItems.map(i => (
                      <tr key={i.id}>
                        <td>{i.titulo}</td>
                        <td>{i.asignatura}</td>
                        <td>{i.fecha}</td>
                        <td>{i.prioridad}</td>
                        <td>
                          <Badge bg={i.completado ? 'success' : 'secondary'}>
                            {i.completado ? 'Completado' : 'Pendiente'}
                          </Badge>
                        </td>
                        <td className="text-center">
                          <Button size="sm" variant="outline-success" className="me-2" onClick={() => toggleAgendaItem(i.id)}>
                            {i.completado ? 'Desmarcar' : 'Completar'}
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => borrarAgendaItem(i.id)}>
                            Eliminar
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="info" 
          title={
            <>
              <i className="bi bi-info-circle me-2"></i>
              INFORMACIÓN PERSONAL
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-info text-white">
              <h5 className="mb-0">
                <i className="bi bi-person-vcard me-2"></i>
                DATOS PERSONALES
              </h5>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={6}>
                  <p><strong>CÓDIGO ESTUDIANTE:</strong> {infoEstudiante?.codigo_estudiante}</p>
                  <p><strong>DOCUMENTO:</strong> {infoEstudiante?.numero_identificacion}</p>
                  <p><strong>TIPO DE DOCUMENTO:</strong> {infoEstudiante?.tipo_identificacion}</p>
                  <p><strong>FECHA DE NACIMIENTO:</strong> {infoEstudiante?.fecha_nacimiento}</p>
                </Col>
                <Col md={6}>
                  <p><strong>TELÉFONO:</strong> {infoEstudiante?.telefono || 'No registrado'}</p>
                  <p><strong>EMAIL:</strong> {infoEstudiante?.email || 'No registrado'}</p>
                  <p><strong>DIRECCIÓN:</strong> {infoEstudiante?.direccion || 'No registrada'}</p>
                  <p><strong>SEXO:</strong> {infoEstudiante?.sexo}</p>
                </Col>
              </Row>

              <hr />

              <h6 className="text-primary">
                <i className="bi bi-people me-2"></i>
                RESPONSABLES
              </h6>
              <Table bordered hover size="sm">
                <thead className="table-light">
                  <tr>
                    <th>NOMBRE</th>
                    <th>PARENTESCO</th>
                    <th>TELÉFONO</th>
                    <th>ACUDIENTE</th>
                  </tr>
                </thead>
                <tbody>
                  {responsables.map((resp, idx) => (
                    <tr key={idx}>
                      <td>{resp.nombre_completo}</td>
                      <td>{resp.parentesco}</td>
                      <td>{resp.telefono}</td>
                      <td>
                        {resp.es_acudiente_principal ? (
                          <Badge bg="primary">PRINCIPAL</Badge>
                        ) : (
                          <Badge bg="secondary">SECUNDARIO</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Tab>

        <Tab 
          eventKey="documentos" 
          title={
            <>
              <i className="bi bi-file-earmark-text me-2"></i>
              DOCUMENTOS
            </>
          }
        >
          <Card className="shadow-sm">
            <Card.Header className="bg-success text-white">
              <h5 className="mb-0">
                <i className="bi bi-download me-2"></i>
                DOCUMENTOS DISPONIBLES
              </h5>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-danger">
                    <Card.Body>
                      <i className="bi bi-file-earmark-pdf display-1 text-danger"></i>
                      <Card.Title className="mt-3">BOLETÍN</Card.Title>
                      <Card.Text className="text-muted">
                        Calificaciones del período actual
                      </Card.Text>
                      <Button variant="danger" onClick={descargarBoletin}>
                        <i className="bi bi-download me-2"></i>
                        DESCARGAR
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-success">
                    <Card.Body>
                      <i className="bi bi-file-earmark-check display-1 text-success"></i>
                      <Card.Title className="mt-3">CONSTANCIA</Card.Title>
                      <Card.Text className="text-muted">
                        Constancia de estudio vigente
                      </Card.Text>
                      <Button variant="success" onClick={descargarConstancia}>
                        <i className="bi bi-download me-2"></i>
                        DESCARGAR
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4} className="mb-3">
                  <Card className="text-center h-100 border-primary">
                    <Card.Body>
                      <i className="bi bi-file-earmark-text display-1 text-primary"></i>
                      <Card.Title className="mt-3">MATRÍCULA</Card.Title>
                      <Card.Text className="text-muted">
                        Duplicado de matrícula
                      </Card.Text>
                      <Button variant="primary" onClick={descargarDuplicado}>
                        <i className="bi bi-download me-2"></i>
                        DESCARGAR
                      </Button>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Tab>
      </Tabs>
    </Container>
  );
};

export default DashboardEstudiante;
