import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Table, InputGroup, Badge, Nav, Spinner, Modal, Pagination } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const Configuracion = ({ onBack }) => {
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [activeTab, setActiveTab] = useState('geografica');
  const [subTabGeo, setSubTabGeo] = useState('paises');
  const [loadingGeo, setLoadingGeo] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [paginaPersonas, setPaginaPersonas] = useState(1);
  const [porPaginaPersonas, setPorPaginaPersonas] = useState(10);

  // Configuración académica (pestaña Académica)
  const [configuracion, setConfiguracion] = useState({
    nombre_institucion: 'Institución Educativa',
    nit: '',
    direccion: '',
    telefono: '',
    email: '',
    logo: '',
    anio_lectivo_actual: new Date().getFullYear(),
    periodos_activos: 4,
    nota_minima_aprobacion: 3.0,
    escala_valoracion: 5.0
  });

  // Catálogos Geográficos
  const [paises, setPaises] = useState([]);
  const [departamentos, setDepartamentos] = useState([]);
  const [municipios, setMunicipios] = useState([]);
  const [paisFiltro, setPaisFiltro] = useState('');
  const [deptoFiltro, setDeptoFiltro] = useState('');

  // Formularios/Modales CRUD
  const [showPaisModal, setShowPaisModal] = useState(false);
  const [editingPais, setEditingPais] = useState(null);
  const [paisForm, setPaisForm] = useState({ nombre: '', codigo: '', activo: 1 });
  const [paisModalError, setPaisModalError] = useState('');

  const [showDeptoModal, setShowDeptoModal] = useState(false);
  const [editingDepto, setEditingDepto] = useState(null);
  const [deptoForm, setDeptoForm] = useState({ id_pais: '', nombre: '', activo: 1 });
  const [deptoModalError, setDeptoModalError] = useState('');

  const [showMunicipioModal, setShowMunicipioModal] = useState(false);
  const [editingMunicipio, setEditingMunicipio] = useState(null);
  const [municipioForm, setMunicipioForm] = useState({ id_departamento: '', nombre: '', activo: 1 });
  const [municipioModalError, setMunicipioModalError] = useState('');

  // Información del sistema
  const [health, setHealth] = useState(null);

  // Personas (pestaña Datos Personales)
  const [personas, setPersonas] = useState([]);
  const [loadingPersonas, setLoadingPersonas] = useState(false);
  const [tiposIdentificacion, setTiposIdentificacion] = useState([]);
  const [sexos, setSexos] = useState([]);
  const [showPersonaModal, setShowPersonaModal] = useState(false);
  const [editingPersona, setEditingPersona] = useState(null);
  const [personaForm, setPersonaForm] = useState({
    numero_identificacion: '',
    id_tipo_identificacion: '',
    primer_nombre: '',
    segundo_nombre: '',
    primer_apellido: '',
    segundo_apellido: '',
    id_sexo: '',
    id_pais_nacimiento: '',
    fecha_nacimiento: '',
    direccion: '',
    barrio: '',
    telefono: '',
    email: ''
  });
  const [personaModalError, setPersonaModalError] = useState('');

  // Institucional
  const [instituciones, setInstituciones] = useState([]);
  const [loadingInstitucional, setLoadingInstitucional] = useState(false);

  // Académica
  const [grados, setGrados] = useState([]);
  const [periodos, setPeriodos] = useState([]);
  const [jornadas, setJornadas] = useState([]);
  const [estadosMatricula, setEstadosMatricula] = useState([]);
  const [estadosAprobacion, setEstadosAprobacion] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [asignaturas, setAsignaturas] = useState([]);
  const [gradoSeleccionado, setGradoSeleccionado] = useState('');
  const [loadingAcademico, setLoadingAcademico] = useState(false);

  // Modales/Forms Académicos (CRUD)
  const [showPeriodoModal, setShowPeriodoModal] = useState(false);
  const [editingPeriodo, setEditingPeriodo] = useState(null);
  const [periodoForm, setPeriodoForm] = useState({ orden: '', nombre: '', ponderacion: '', activo: 1 });
  const [periodoModalError, setPeriodoModalError] = useState('');

  const [showJornadaModal, setShowJornadaModal] = useState(false);
  const [editingJornada, setEditingJornada] = useState(null);
  const [jornadaForm, setJornadaForm] = useState({ nombre: '', horario: '', activo: 1 });
  const [jornadaModalError, setJornadaModalError] = useState('');

  const [showAsignaturaModal, setShowAsignaturaModal] = useState(false);
  const [editingAsignatura, setEditingAsignatura] = useState(null);
  const [asignaturaForm, setAsignaturaForm] = useState({ id_grado: '', nombre: '', horas_semanales: '', activo: 1 });
  const [asignaturaModalError, setAsignaturaModalError] = useState('');

  const [showCursoModal, setShowCursoModal] = useState(false);
  const [editingCurso, setEditingCurso] = useState(null);
  const [cursoForm, setCursoForm] = useState({ id_grado: '', grupo: '', id_docente: '', activo: 1 });
  const [cursoModalError, setCursoModalError] = useState('');

  useEffect(() => {
    // Cargar configuración base (para pestaña Académica)
    cargarConfiguracion();
    // Cargar geografía inicial
    cargarPaises();
    cargarDepartamentos('');
    // Salud del sistema
    cargarHealth();
  }, []);

  const cargarConfiguracion = async () => {
    try {
      const data = await api.getConfiguracion();
      if (data) setConfiguracion(data);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const cargarHealth = async () => {
    try {
      const r = await fetch('/api/health');
      const d = await r.json();
      setHealth(d);
    } catch (err) {
      setHealth({ api: 'ok', database: 'error', error: err.message });
    }
  };

  useEffect(() => {
    if (activeTab === 'personal') {
      cargarBasePersonas();
    }
    if (activeTab === 'institucional') {
      cargarInstitucional();
    }
    if (activeTab === 'academica') {
      cargarAcademico();
    }
  }, [activeTab]);

  const cargarPaises = async () => {
    setLoadingGeo(true);
    try {
      const data = await api.getPaises();
      setPaises(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGeo(false);
    }
  };

  const cargarDepartamentos = async (idPais = '') => {
    setLoadingGeo(true);
    try {
      const data = await api.getDepartamentos(idPais);
      setDepartamentos(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGeo(false);
    }
  };

  const cargarMunicipios = async (idDepartamento) => {
    if (!idDepartamento) { setMunicipios([]); return; }
    setLoadingGeo(true);
    try {
      const data = await api.getMunicipios(idDepartamento);
      setMunicipios(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGeo(false);
    }
  };

  const exportarCSV = (items, nombreArchivo) => {
    const cols = Object.keys(items[0] || {});
    const encabezado = cols.join(',');
    const filas = items.map((it) => cols.map((c) => JSON.stringify(it[c] ?? '')).join(','));
    const csv = [encabezado, ...filas].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nombreArchivo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.guardarConfiguracion(configuracion);
      setMensaje({ tipo: 'success', texto: 'Configuración guardada correctamente' });
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    }
  };

  const listaFiltrada = (items) => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      Object.values(it).some((v) => String(v ?? '').toLowerCase().includes(q))
    );
  };

  const personasFiltradas = listaFiltrada(personas);
  const totalPaginasPersonas = Math.max(1, Math.ceil(personasFiltradas.length / porPaginaPersonas));
  const paginaActualPersonas = Math.min(paginaPersonas, totalPaginasPersonas);
  const inicioPersonas = (paginaActualPersonas - 1) * porPaginaPersonas;
  const personasPaginadas = personasFiltradas.slice(inicioPersonas, inicioPersonas + porPaginaPersonas);

  useEffect(() => { setPaginaPersonas(1); }, [busqueda, porPaginaPersonas]);

  const cargarPersonas = async () => {
    setLoadingPersonas(true);
    try {
      const data = await api.getPersonas();
      setPersonas(data || []);
    } catch (err) {
      console.error('Error cargando personas:', err);
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setLoadingPersonas(false);
    }
  };

  const cargarBasePersonas = async () => {
    try {
      const [tids, sx] = await Promise.all([api.getTiposIdentificacion(), api.getSexos()]);
      setTiposIdentificacion(tids || []);
      setSexos(sx || []);
    } catch (err) {
      console.error('Error cargando catálogos personales:', err);
    }
    await cargarPersonas();
  };

  // Helpers de visualización para Personas: convierten IDs a nombres
  const nombreTipoIdentificacion = (id) => {
    if (id === null || id === undefined || id === '') return '-';
    const match = tiposIdentificacion.find((t) => String(t.id_tipo_identificacion) === String(id));
    return match ? (match.tipo_identificacion || match.nombre || String(id)) : String(id);
  };

  const nombreSexo = (id) => {
    if (id === null || id === undefined || id === '') return '-';
    const match = sexos.find((s) => String(s.id_sexo) === String(id));
    return match ? (match.sexo || match.nombre || String(id)) : String(id);
  };

  const nombrePais = (id) => {
    if (id === null || id === undefined || id === '') return '-';
    const match = paises.find((p) => String(p.id_pais) === String(id));
    return match ? (match.nombre || String(id)) : String(id);
  };

  const cargarInstitucional = async () => {
    setLoadingInstitucional(true);
    try {
      const data = await api.getInstituciones();
      setInstituciones(data || []);
    } catch (err) {
      console.error('Error cargando instituciones:', err);
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setLoadingInstitucional(false);
    }
  };

  const cargarAcademico = async () => {
    setLoadingAcademico(true);
    try {
      const [gr, pr, jo, em, ea] = await Promise.all([
        api.getGrados(),
        api.getPeriodos(),
        api.getJornadas(),
        fetch('/api/estados-matricula').then(r=>r.json()).catch(()=>[]),
        fetch('/api/estados-aprobacion').then(r=>r.json()).catch(()=>[])
      ]);
      setGrados(gr || []);
      setPeriodos(pr || []);
      setJornadas(jo || []);
      setEstadosMatricula(Array.isArray(em) ? em : []);
      setEstadosAprobacion(Array.isArray(ea) ? ea : []);
      // seleccionar primer grado por defecto si no hay
      if (!gradoSeleccionado && (gr || []).length > 0) {
        setGradoSeleccionado(gr[0].id_grado);
      }
    } catch (err) {
      console.error('Error cargando catálogos académicos:', err);
      setMensaje({ tipo: 'danger', texto: 'Error cargando catálogos académicos' });
    } finally {
      setLoadingAcademico(false);
    }
  };

  useEffect(() => {
    const cargarCursosYAsignaturas = async () => {
      if (!gradoSeleccionado) { setCursos([]); setAsignaturas([]); return; }
      try {
        const [cu, as] = await Promise.all([
          api.getCursos(gradoSeleccionado),
          api.getAsignaturas(gradoSeleccionado)
        ]);
        setCursos(cu || []);
        setAsignaturas(as || []);
      } catch (err) {
        console.error('Error cargando cursos/asignaturas:', err);
      }
    };
    cargarCursosYAsignaturas();
  }, [gradoSeleccionado]);

  const abrirModalNuevaPersona = () => {
    setEditingPersona(null);
    setPersonaForm({
      numero_identificacion: '', id_tipo_identificacion: '', primer_nombre: '', segundo_nombre: '',
      primer_apellido: '', segundo_apellido: '', id_sexo: '', id_pais_nacimiento: '', fecha_nacimiento: '',
      direccion: '', barrio: '', telefono: '', email: ''
    });
    setPersonaModalError('');
    setShowPersonaModal(true);
  };

  const abrirModalEditarPersona = (p) => {
    setEditingPersona(p);
    setPersonaForm({
      numero_identificacion: p.numero_identificacion || '',
      id_tipo_identificacion: p.id_tipo_identificacion || '',
      primer_nombre: p.primer_nombre || '',
      segundo_nombre: p.segundo_nombre || '',
      primer_apellido: p.primer_apellido || '',
      segundo_apellido: p.segundo_apellido || '',
      id_sexo: p.id_sexo || '',
      id_pais_nacimiento: p.id_pais_nacimiento || '',
      fecha_nacimiento: (p.fecha_nacimiento || '').split('T')[0] || '',
      direccion: p.direccion || '',
      barrio: p.barrio || '',
      telefono: p.telefono || '',
      email: p.email || ''
    });
    setPersonaModalError('');
    setShowPersonaModal(true);
  };

  const toIntOrNull = (v) => {
    const n = parseInt(v);
    return Number.isNaN(n) ? null : n;
  };

  // ====== Acciones CRUD Académicas ======
  const abrirModalNuevoPeriodo = () => {
    setEditingPeriodo(null);
    setPeriodoForm({ orden: '', nombre: '', ponderacion: '', activo: 1 });
    setPeriodoModalError('');
    setShowPeriodoModal(true);
  };
  const abrirModalEditarPeriodo = (p) => {
    setEditingPeriodo(p);
    setPeriodoForm({ orden: p.orden ?? '', nombre: p.nombre ?? '', ponderacion: p.ponderacion ?? '', activo: Number(p.activo) === 1 ? 1 : 0 });
    setPeriodoModalError('');
    setShowPeriodoModal(true);
  };
  const guardarPeriodo = async (e) => {
    e?.preventDefault?.();
    setPeriodoModalError('');
    try {
      const payload = {
        orden: toIntOrNull(periodoForm.orden),
        nombre: periodoForm.nombre,
        ponderacion: periodoForm.ponderacion === '' ? null : parseFloat(periodoForm.ponderacion),
        activo: Number(periodoForm.activo) === 1
      };
      if (!payload.nombre || payload.orden === null) {
        throw new Error('Nombre y orden son obligatorios');
      }
      if (editingPeriodo) {
        await api.actualizarPeriodo(editingPeriodo.id_periodo, payload);
        setMensaje({ tipo: 'success', texto: 'Período actualizado correctamente' });
      } else {
        const res = await api.crearPeriodo(payload);
        if (res?.success) setMensaje({ tipo: 'success', texto: 'Período creado correctamente' });
      }
      setShowPeriodoModal(false);
      const pr = await api.getPeriodos();
      setPeriodos(pr || []);
    } catch (err) {
      setPeriodoModalError(err.message);
    }
  };
  const eliminarPeriodo = async (p) => {
    if (!window.confirm('¿Eliminar este período?')) return;
    try {
      await api.eliminarPeriodo(p.id_periodo);
      setMensaje({ tipo: 'success', texto: 'Período eliminado' });
      const pr = await api.getPeriodos();
      setPeriodos(pr || []);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const abrirModalNuevaJornada = () => {
    setEditingJornada(null);
    setJornadaForm({ nombre: '', horario: '', activo: 1 });
    setJornadaModalError('');
    setShowJornadaModal(true);
  };
  const abrirModalEditarJornada = (j) => {
    setEditingJornada(j);
    setJornadaForm({ nombre: j.nombre ?? '', horario: j.horario ?? '', activo: Number(j.activo) === 1 ? 1 : 0 });
    setJornadaModalError('');
    setShowJornadaModal(true);
  };
  const guardarJornada = async (e) => {
    e?.preventDefault?.();
    setJornadaModalError('');
    try {
      const payload = { nombre: jornadaForm.nombre, horario: jornadaForm.horario || null, activo: Number(jornadaForm.activo) === 1 };
      if (!payload.nombre) throw new Error('El nombre es obligatorio');
      if (editingJornada) {
        await api.actualizarJornada(editingJornada.id_jornada, payload);
        setMensaje({ tipo: 'success', texto: 'Jornada actualizada' });
      } else {
        const res = await api.crearJornada(payload);
        if (res?.success) setMensaje({ tipo: 'success', texto: 'Jornada creada' });
      }
      setShowJornadaModal(false);
      const jo = await api.getJornadas();
      setJornadas(jo || []);
    } catch (err) {
      setJornadaModalError(err.message);
    }
  };
  const eliminarJornada = async (j) => {
    if (!window.confirm('¿Eliminar esta jornada?')) return;
    try {
      await api.eliminarJornada(j.id_jornada);
      setMensaje({ tipo: 'success', texto: 'Jornada eliminada' });
      const jo = await api.getJornadas();
      setJornadas(jo || []);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const abrirModalNuevaAsignatura = () => {
    setEditingAsignatura(null);
    setAsignaturaForm({ id_grado: gradoSeleccionado || '', nombre: '', horas_semanales: '', activo: 1 });
    setAsignaturaModalError('');
    setShowAsignaturaModal(true);
  };
  const abrirModalEditarAsignatura = (a) => {
    setEditingAsignatura(a);
    setAsignaturaForm({ id_grado: a.id_grado ?? (gradoSeleccionado || ''), nombre: a.nombre ?? '', horas_semanales: a.horas_semanales ?? '', activo: Number(a.activo) === 1 ? 1 : 0 });
    setAsignaturaModalError('');
    setShowAsignaturaModal(true);
  };
  const guardarAsignatura = async (e) => {
    e?.preventDefault?.();
    setAsignaturaModalError('');
    try {
      const payload = {
        id_grado: toIntOrNull(asignaturaForm.id_grado ?? gradoSeleccionado),
        nombre: asignaturaForm.nombre,
        horas_semanales: asignaturaForm.horas_semanales === '' ? null : parseInt(asignaturaForm.horas_semanales),
        activo: Number(asignaturaForm.activo) === 1
      };
      if (!payload.id_grado || !payload.nombre) throw new Error('Grado y nombre son obligatorios');
      if (editingAsignatura) {
        await api.actualizarAsignatura(editingAsignatura.id_asignatura, payload);
        setMensaje({ tipo: 'success', texto: 'Asignatura actualizada' });
      } else {
        const res = await api.crearAsignatura(payload);
        if (res?.success) setMensaje({ tipo: 'success', texto: 'Asignatura creada' });
      }
      setShowAsignaturaModal(false);
      const as = await api.getAsignaturas(payload.id_grado);
      setAsignaturas(as || []);
    } catch (err) {
      setAsignaturaModalError(err.message);
    }
  };
  const eliminarAsignatura = async (a) => {
    if (!window.confirm('¿Eliminar esta asignatura?')) return;
    try {
      await api.eliminarAsignatura(a.id_asignatura);
      setMensaje({ tipo: 'success', texto: 'Asignatura eliminada' });
      const as = await api.getAsignaturas(gradoSeleccionado);
      setAsignaturas(as || []);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const abrirModalNuevoCurso = () => {
    setEditingCurso(null);
    setCursoForm({ id_grado: gradoSeleccionado || '', grupo: '', id_docente: '', activo: 1 });
    setCursoModalError('');
    setShowCursoModal(true);
  };
  const abrirModalEditarCurso = (c) => {
    setEditingCurso(c);
    setCursoForm({ id_grado: c.id_grado ?? (gradoSeleccionado || ''), grupo: c.grupo ?? '', id_docente: c.id_docente ?? '', activo: Number(c.activo) === 1 ? 1 : 0 });
    setCursoModalError('');
    setShowCursoModal(true);
  };
  const guardarCurso = async (e) => {
    e?.preventDefault?.();
    setCursoModalError('');
    try {
      const payload = {
        id_grado: toIntOrNull(cursoForm.id_grado ?? gradoSeleccionado),
        grupo: cursoForm.grupo,
        id_docente: toIntOrNull(cursoForm.id_docente),
        activo: Number(cursoForm.activo) === 1
      };
      if (!payload.id_grado || !payload.grupo) throw new Error('Grado y grupo son obligatorios');
      if (editingCurso) {
        await api.actualizarCurso(editingCurso.id_curso, payload);
        setMensaje({ tipo: 'success', texto: 'Curso actualizado' });
      } else {
        const res = await api.crearCurso(payload);
        if (res?.success) setMensaje({ tipo: 'success', texto: 'Curso creado' });
      }
      setShowCursoModal(false);
      const cu = await api.getCursos(payload.id_grado);
      setCursos(cu || []);
    } catch (err) {
      setCursoModalError(err.message);
    }
  };
  const eliminarCurso = async (c) => {
    if (!window.confirm('¿Eliminar este curso?')) return;
    try {
      await api.eliminarCurso(c.id_curso);
      setMensaje({ tipo: 'success', texto: 'Curso eliminado' });
      const cu = await api.getCursos(gradoSeleccionado);
      setCursos(cu || []);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const guardarPersona = async (e) => {
    e?.preventDefault?.();
    setPersonaModalError('');
    try {
      const payload = {
        ...personaForm,
        id_tipo_identificacion: toIntOrNull(personaForm.id_tipo_identificacion),
        id_sexo: toIntOrNull(personaForm.id_sexo),
        id_pais_nacimiento: toIntOrNull(personaForm.id_pais_nacimiento)
      };
      if (editingPersona) {
        await api.actualizarPersona(editingPersona.id_persona, payload);
        setMensaje({ tipo: 'success', texto: 'Persona actualizada correctamente' });
      } else {
        const res = await api.crearPersona(payload);
        if (res?.success) setMensaje({ tipo: 'success', texto: 'Persona creada correctamente' });
      }
      setShowPersonaModal(false);
      await cargarPersonas();
    } catch (err) {
      setPersonaModalError(err.message);
    }
  };

  const eliminarPersona = async (p) => {
    try {
      const dep = await api.getDependenciasPersona(p.id_persona);
      const d = dep?.dependencias || {};
      if ((d.estudiante || 0) > 0 || (d.docente || 0) > 0) {
        setMensaje({
          tipo: 'danger',
          texto: `No se puede eliminar: tiene ${d.estudiante || 0} vínculo(s) de estudiante y ${d.docente || 0} de docente.`
        });
        return;
      }

      const extra = (d.usuario || 0) > 0 ? ' También se eliminará el acceso de usuario asociado.' : '';
      if (!window.confirm(`¿Eliminar esta persona? Esta acción no se puede deshacer.${extra}`)) return;

      await api.eliminarPersona(p.id_persona);
      setMensaje({ tipo: 'success', texto: 'Persona eliminada' });
      await cargarPersonas();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  return (
    <Container className="mt-4 fade-in">
      {mensaje.texto && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            left: 0,
            right: 0,
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none'
          }}
        >
          <div style={{ maxWidth: 640, width: '100%', pointerEvents: 'auto' }}>
            <AutoDismissAlert
              variant={mensaje.tipo || 'info'}
              delay={4000}
              onClose={() => setMensaje({ tipo: '', texto: '' })}
            >
              {mensaje.texto}
            </AutoDismissAlert>
          </div>
        </div>
      )}
      <Card className="shadow-lg border-0">
        <Card.Header className="bg-white">
          <Row className="align-items-center">
            <Col>
              <h4 className="mb-0">
                <i className="bi bi-gear me-2"></i>
                Configuración Básica
              </h4>
            </Col>
            <Col xs="auto">
              <Button variant="outline-secondary" size="sm" onClick={onBack}>
                <i className="bi bi-arrow-left me-2"></i>
                Volver
              </Button>
            </Col>
          </Row>
        </Card.Header>
        <Card.Body className="p-4">
          {mensaje.texto && (
            <Alert variant={mensaje.tipo} dismissible onClose={() => setMensaje({ tipo: '', texto: '' })}>
              {mensaje.texto}
            </Alert>
          )}

          <Nav variant="tabs" activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'geografica')} className="mb-3">
            <Nav.Item>
              <Nav.Link eventKey="geografica"><i className="bi bi-globe-americas me-2"></i> Geográfica</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="personal"><i className="bi bi-person-badge me-2"></i> Datos Personales</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="academica"><i className="bi bi-mortarboard me-2"></i> Académica</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="institucional"><i className="bi bi-building me-2"></i> Institucional</Nav.Link>
            </Nav.Item>
          </Nav>

          {activeTab === 'geografica' && (
            <Card className="mb-4 shadow-sm border-0">
              <Card.Header className="bg-white d-flex justify-content-between align-items-center">
                <div className="d-flex gap-2">
                  <Button variant={subTabGeo==='paises'?'primary':'outline-primary'} size="sm" onClick={() => setSubTabGeo('paises')}>
                    Países
                  </Button>
                  <Button variant={subTabGeo==='departamentos'?'primary':'outline-primary'} size="sm" onClick={() => setSubTabGeo('departamentos')}>
                    Departamentos
                  </Button>
                  <Button variant={subTabGeo==='municipios'?'primary':'outline-primary'} size="sm" onClick={() => setSubTabGeo('municipios')}>
                    Municipios
                  </Button>
                </div>
                <div className="d-flex gap-2 align-items-center">
                  <Button variant="outline-secondary" size="sm" onClick={() => {
                    const items = subTabGeo==='paises' ? listaFiltrada(paises)
                      : subTabGeo==='departamentos' ? listaFiltrada(departamentos)
                      : listaFiltrada(municipios);
                    exportarCSV(items, subTabGeo);
                  }}>
                    <i className="bi bi-download me-2"></i> Exportar
                  </Button>
                  {subTabGeo === 'paises' && (
                    <Button variant="primary" size="sm" onClick={() => { setEditingPais(null); setPaisForm({ nombre: '', codigo: '', activo: 1 }); setPaisModalError(''); setShowPaisModal(true); }}>
                      <i className="bi bi-plus-circle me-2"></i> Agregar País
                    </Button>
                  )}
                  {subTabGeo === 'departamentos' && (
                    <Button variant="primary" size="sm" onClick={() => { setEditingDepto(null); setDeptoForm({ id_pais: paisFiltro || (paises[0]?.id_pais || ''), nombre: '', activo: 1 }); setDeptoModalError(''); setShowDeptoModal(true); }}>
                      <i className="bi bi-plus-circle me-2"></i> Agregar Departamento
                    </Button>
                  )}
                  {subTabGeo === 'municipios' && (
                    <Button variant="primary" size="sm" disabled={!deptoFiltro && !departamentos.length} onClick={() => { setEditingMunicipio(null); setMunicipioForm({ id_departamento: deptoFiltro || (departamentos[0]?.id_departamento || ''), nombre: '', activo: 1 }); setMunicipioModalError(''); setShowMunicipioModal(true); }}>
                      <i className="bi bi-plus-circle me-2"></i> Agregar Municipio
                    </Button>
                  )}
                </div>
              </Card.Header>
              <Card.Body>
                <Row className="mb-3">
                  <Col md={6}>
                    <InputGroup>
                      <InputGroup.Text><i className="bi bi-search"></i></InputGroup.Text>
                      <Form.Control placeholder="Buscar por nombre o código..." value={busqueda} onChange={(e)=>setBusqueda(e.target.value)} />
                    </InputGroup>
                  </Col>
                  <Col md={6} className="text-end">
                    <Badge bg="info" className="p-2">
                      {subTabGeo==='paises' && `Países: ${paises.length}`}
                      {subTabGeo==='departamentos' && `Departamentos: ${departamentos.length}`}
                      {subTabGeo==='municipios' && `Municipios: ${municipios.length}`}
                    </Badge>
                  </Col>
                </Row>

                {subTabGeo === 'paises' && (
                  <div>
                    {loadingGeo ? <div className="text-center"><Spinner animation="border" /></div> : (
                      <Table hover responsive className="mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Nombre</th>
                            <th>Código</th>
                            <th>Estado</th>
                            <th>Fecha creación</th>
                            <th className="text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {listaFiltrada(paises).map((p) => (
                            <tr key={p.id_pais}>
                              <td>{p.nombre}</td>
                              <td>{p.codigo ?? '-'}</td>
                              <td><span className={`text-${p.activo ? 'success':'danger'}`}>{p.activo ? 'Activo' : 'Inactivo'}</span></td>
                              <td>{p.fecha_creacion ? new Date(p.fecha_creacion).toLocaleDateString('es-CO') : '-'}</td>
                              <td className="text-center">
                                <Button size="sm" variant="outline-secondary" className="me-2" onClick={() => { setEditingPais(p.id_pais); setPaisForm({ nombre: p.nombre, codigo: p.codigo ?? '', activo: p.activo ? 1 : 0 }); setShowPaisModal(true); }}><i className="bi bi-pencil"></i> Editar</Button>
                                <Button size="sm" variant={p.activo ? 'outline-warning' : 'outline-success'} className="me-2" onClick={async () => { try { await api.cambiarEstadoPais(p.id_pais, p.activo ? 0 : 1); await cargarPaises(); setMensaje({ tipo: 'success', texto: p.activo ? 'País desactivado' : 'País activado' }); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } }}>
                                  <i className="bi bi-toggle2-on"></i> {p.activo ? 'Desactivar' : 'Activar'}
                                </Button>
                                <Button size="sm" variant="outline-danger" onClick={async () => { if (confirm('¿Eliminar país?')) { try { await api.eliminarPais(p.id_pais); await cargarPaises(); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } } }}><i className="bi bi-trash"></i> Eliminar</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </div>
                )}

                {subTabGeo === 'departamentos' && (
                  <div>
                    <Row className="mb-3">
                      <Col md={4}>
                        <Form.Label>Filtrar por país</Form.Label>
                        <Form.Select value={paisFiltro} onChange={(e)=>{const v=e.target.value; setPaisFiltro(v); cargarDepartamentos(v || '');}}>
                          <option value="">Todos</option>
                          {paises.map((p)=>(<option key={p.id_pais} value={p.id_pais}>{p.nombre}</option>))}
                        </Form.Select>
                      </Col>
                    </Row>
                    {loadingGeo ? <div className="text-center"><Spinner animation="border" /></div> : (
                      <Table hover responsive className="mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Nombre</th>
                            <th>País</th>
                            <th>Estado</th>
                            <th>Fecha creación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {listaFiltrada(departamentos).map((d) => (
                            <tr key={d.id_departamento}>
                              <td>{d.nombre}</td>
                              <td>{paises.find((p)=>p.id_pais===d.id_pais)?.nombre || '-'}</td>
                              <td><span className={`text-${d.activo ? 'success':'danger'}`}>{d.activo ? 'Activo' : 'Inactivo'}</span></td>
                              <td>{d.fecha_creacion ? new Date(d.fecha_creacion).toLocaleDateString('es-CO') : '-'}</td>
                              <td className="text-center">
                                <Button size="sm" variant="outline-secondary" className="me-2" onClick={() => { setEditingDepto(d.id_departamento); setDeptoForm({ id_pais: d.id_pais, nombre: d.nombre, activo: d.activo ? 1 : 0 }); setShowDeptoModal(true); }}><i className="bi bi-pencil"></i> Editar</Button>
                                <Button size="sm" variant={d.activo ? 'outline-warning' : 'outline-success'} className="me-2" onClick={async () => { try { await api.cambiarEstadoDepartamento(d.id_departamento, d.activo ? 0 : 1); await cargarDepartamentos(paisFiltro || ''); setMensaje({ tipo: 'success', texto: d.activo ? 'Departamento desactivado' : 'Departamento activado' }); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } }}>
                                  <i className="bi bi-toggle2-on"></i> {d.activo ? 'Desactivar' : 'Activar'}
                                </Button>
                                <Button size="sm" variant="outline-danger" onClick={async () => { if (confirm('¿Eliminar departamento?')) { try { await api.eliminarDepartamento(d.id_departamento); await cargarDepartamentos(paisFiltro || ''); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } } }}><i className="bi bi-trash"></i> Eliminar</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </div>
                )}

                {subTabGeo === 'municipios' && (
                  <div>
                    <Row className="mb-3">
                      <Col md={4}>
                        <Form.Label>Seleccione departamento</Form.Label>
                        <Form.Select value={deptoFiltro} onChange={(e)=>{const v=e.target.value; setDeptoFiltro(v); cargarMunicipios(v);}}>
                          <option value="">Seleccione...</option>
                          {departamentos.map((d)=>(<option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>))}
                        </Form.Select>
                      </Col>
                    </Row>
                    {loadingGeo ? <div className="text-center"><Spinner animation="border" /></div> : (
                      <Table hover responsive className="mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Nombre</th>
                            <th>Departamento</th>
                            <th>Estado</th>
                            <th>Fecha creación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {listaFiltrada(municipios).map((m) => (
                            <tr key={m.id_municipio}>
                              <td>{m.nombre}</td>
                              <td>{departamentos.find((d)=>d.id_departamento===m.id_departamento)?.nombre || '-'}</td>
                              <td><span className={`text-${m.activo ? 'success':'danger'}`}>{m.activo ? 'Activo' : 'Inactivo'}</span></td>
                              <td>{m.fecha_creacion ? new Date(m.fecha_creacion).toLocaleDateString('es-CO') : '-'}</td>
                              <td className="text-center">
                                <Button size="sm" variant="outline-secondary" className="me-2" onClick={() => { setEditingMunicipio(m.id_municipio); setMunicipioForm({ id_departamento: m.id_departamento, nombre: m.nombre, activo: m.activo ? 1 : 0 }); setShowMunicipioModal(true); }}><i className="bi bi-pencil"></i> Editar</Button>
                                <Button size="sm" variant={m.activo ? 'outline-warning' : 'outline-success'} className="me-2" onClick={async () => { try { await api.cambiarEstadoMunicipio(m.id_municipio, m.activo ? 0 : 1); await cargarMunicipios(deptoFiltro); setMensaje({ tipo: 'success', texto: m.activo ? 'Municipio desactivado' : 'Municipio activado' }); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } }}>
                                  <i className="bi bi-toggle2-on"></i> {m.activo ? 'Desactivar' : 'Activar'}
                                </Button>
                                <Button size="sm" variant="outline-danger" onClick={async () => { if (confirm('¿Eliminar municipio?')) { try { await api.eliminarMunicipio(m.id_municipio); await cargarMunicipios(deptoFiltro); } catch (err) { setMensaje({ tipo: 'danger', texto: err.message }); } } }}><i className="bi bi-trash"></i> Eliminar</Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </div>
                )}
              </Card.Body>
            </Card>
          )}

          {activeTab === 'academica' && (
            <Form onSubmit={handleSubmit}>
              <Card className="mb-4">
                <Card.Header className="bg-primary text-white">
                  <h5 className="mb-0"><i className="bi bi-building me-2"></i> Datos de la institución</h5>
                </Card.Header>
                <Card.Body>
                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Nombre de la institución</Form.Label>
                        <Form.Control type="text" value={configuracion.nombre_institucion} onChange={(e)=>setConfiguracion({...configuracion, nombre_institucion:e.target.value})} />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>NIT</Form.Label>
                        <Form.Control type="text" value={configuracion.nit} onChange={(e)=>setConfiguracion({...configuracion, nit:e.target.value})} />
                      </Form.Group>
                    </Col>
                  </Row>
                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-3">
                        <Form.Label>Dirección</Form.Label>
                        <Form.Control type="text" value={configuracion.direccion} onChange={(e)=>setConfiguracion({...configuracion, direccion:e.target.value})} />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Teléfono</Form.Label>
                        <Form.Control type="text" value={configuracion.telefono} onChange={(e)=>setConfiguracion({...configuracion, telefono:e.target.value})} />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Email</Form.Label>
                        <Form.Control type="email" value={configuracion.email} onChange={(e)=>setConfiguracion({...configuracion, email:e.target.value})} />
                      </Form.Group>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              <Card className="mb-4">
                <Card.Header className="bg-success text-white">
                  <h5 className="mb-0"><i className="bi bi-calendar-check me-2"></i> Configuración académica</h5>
                </Card.Header>
                <Card.Body>
                  <Row>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Año lectivo actual</Form.Label>
                        <Form.Control type="number" value={configuracion.anio_lectivo_actual} onChange={(e)=>setConfiguracion({...configuracion, anio_lectivo_actual:parseInt(e.target.value)})} />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Períodos activos</Form.Label>
                        <Form.Select value={configuracion.periodos_activos} onChange={(e)=>setConfiguracion({...configuracion, periodos_activos:parseInt(e.target.value)})}>
                          <option value={2}>2 períodos</option>
                          <option value={3}>3 períodos</option>
                          <option value={4}>4 períodos</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Nota mínima aprobación</Form.Label>
                        <Form.Control type="number" step="0.1" min="0" max="5" value={configuracion.nota_minima_aprobacion} onChange={(e)=>setConfiguracion({...configuracion, nota_minima_aprobacion:parseFloat(e.target.value)})} />
                      </Form.Group>
                    </Col>
                    <Col md={3}>
                      <Form.Group className="mb-3">
                        <Form.Label>Escala de valoración</Form.Label>
                        <Form.Select value={configuracion.escala_valoracion} onChange={(e)=>setConfiguracion({...configuracion, escala_valoracion:parseFloat(e.target.value)})}>
                          <option value={5.0}>0.0 - 5.0</option>
                          <option value={10.0}>0.0 - 10.0</option>
                          <option value={100.0}>0 - 100</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              <Card className="mb-4">
                <Card.Header className="bg-info text-white">
                  <h5 className="mb-0"><i className="bi bi-list-ol me-2"></i> Escala cualitativa</h5>
                </Card.Header>
                <Card.Body>
                  <Table bordered>
                    <thead className="table-light">
                      <tr>
                        <th>Rango</th>
                        <th>Valoración</th>
                        <th>Descripción</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><strong>4.6 - 5.0</strong></td>
                        <td><span className="badge bg-success">SUPERIOR</span></td>
                        <td>Desempeño excelente</td>
                      </tr>
                      <tr>
                        <td><strong>4.0 - 4.5</strong></td>
                        <td><span className="badge bg-primary">ALTO</span></td>
                        <td>Desempeño notable</td>
                      </tr>
                      <tr>
                        <td><strong>3.0 - 3.9</strong></td>
                        <td><span className="badge bg-warning text-dark">BÁSICO</span></td>
                        <td>Desempeño satisfactorio</td>
                      </tr>
                      <tr>
                        <td><strong>0.0 - 2.9</strong></td>
                        <td><span className="badge bg-danger">BAJO</span></td>
                        <td>Desempeño insuficiente</td>
                      </tr>
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>

              {/* Catálogos académicos */}
              <Card className="mb-4">
                <Card.Header className="bg-white fw-semibold d-flex justify-content-between align-items-center">
                  <div>
                    <i className="bi bi-journal-text me-2"></i>
                    Catálogos Académicos
                  </div>
                  <div className="small text-muted">
                    {loadingAcademico ? 'Cargando…' : `Grados: ${grados.length} · Jornadas: ${jornadas.length} · Períodos: ${periodos.length}`}
                  </div>
                </Card.Header>
                <Card.Body>
                  <Row className="mb-3">
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label>Grado</Form.Label>
                        <Form.Select value={gradoSeleccionado} onChange={(e)=>setGradoSeleccionado(e.target.value)}>
                          <option value="">Seleccione un grado…</option>
                          {grados.map(g => (
                            <option key={g.id_grado} value={g.id_grado}>{g.nombre} (Nivel {g.nivel})</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6} className="text-end">
                      <div className="d-inline-flex gap-2">
                        {grados.length>0 && (
                          <Button variant="outline-secondary" size="sm" onClick={()=>exportarCSV(grados, 'grados')}>
                            <i className="bi bi-download me-2"></i> Exportar grados
                          </Button>
                        )}
                        {periodos.length>0 && (
                          <Button variant="outline-secondary" size="sm" onClick={()=>exportarCSV(periodos, 'periodos')}>
                            <i className="bi bi-download me-2"></i> Exportar períodos
                          </Button>
                        )}
                        {jornadas.length>0 && (
                          <Button variant="outline-secondary" size="sm" onClick={()=>exportarCSV(jornadas, 'jornadas')}>
                            <i className="bi bi-download me-2"></i> Exportar jornadas
                          </Button>
                        )}
                      </div>
                    </Col>
                  </Row>

                  <Row>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light d-flex justify-content-between align-items-center">
                          <strong>Cursos del grado</strong>
                          <div>
                            <Button size="sm" variant="primary" onClick={abrirModalNuevoCurso} disabled={!gradoSeleccionado}>
                              <i className="bi bi-plus-circle me-1"></i> Nuevo Curso
                            </Button>
                          </div>
                        </Card.Header>
                        <Card.Body>
                          {gradoSeleccionado === '' ? (
                            <div className="text-muted small">Seleccione un grado para ver sus cursos.</div>
                          ) : (
                            <Table hover responsive className="mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th>Curso</th>
                                  <th>Docente</th>
                                  <th>Estado</th>
                                  <th className="text-center">Acciones</th>
                                </tr>
                              </thead>
                              <tbody>
                                {cursos.map(c => (
                                  <tr key={c.id_curso}>
                                    <td>{c.nombre_completo || `${c.grado} ${c.grupo}`}</td>
                                    <td>{c.nombre_docente || 'Sin asignar'}</td>
                                    <td><Badge bg={Number(c.activo)===1?'success':'danger'}>{Number(c.activo)===1?'ACTIVO':'INACTIVO'}</Badge></td>
                                    <td className="text-center">
                                      <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => abrirModalEditarCurso(c)}><i className="bi bi-pencil"></i></Button>
                                      <Button variant="outline-danger" size="sm" onClick={() => eliminarCurso(c)}><i className="bi bi-trash"></i></Button>
                                    </td>
                                  </tr>
                                ))}
                                {cursos.length === 0 && (
                                  <tr><td colSpan="4" className="text-center text-muted small">No hay cursos registrados para este grado</td></tr>
                                )}
                              </tbody>
                            </Table>
                          )}
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light d-flex justify-content-between align-items-center">
                          <strong>Asignaturas del grado</strong>
                          <div>
                            <Button size="sm" variant="primary" onClick={abrirModalNuevaAsignatura} disabled={!gradoSeleccionado}>
                              <i className="bi bi-plus-circle me-1"></i> Nueva Asignatura
                            </Button>
                          </div>
                        </Card.Header>
                        <Card.Body>
                          {gradoSeleccionado === '' ? (
                            <div className="text-muted small">Seleccione un grado para ver sus asignaturas.</div>
                          ) : (
                            <Table hover responsive className="mb-0">
                              <thead className="table-light">
                                <tr>
                                  <th>Asignatura</th>
                                  <th>Horas semanales</th>
                                  <th>Estado</th>
                                  <th className="text-center">Acciones</th>
                                </tr>
                              </thead>
                              <tbody>
                                {asignaturas.map(a => (
                                  <tr key={a.id_asignatura}>
                                    <td>{a.nombre}</td>
                                    <td>{a.horas_semanales ?? '-'}</td>
                                    <td><Badge bg={Number(a.activo)===1?'success':'danger'}>{Number(a.activo)===1?'ACTIVO':'INACTIVO'}</Badge></td>
                                    <td className="text-center">
                                      <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => abrirModalEditarAsignatura(a)}><i className="bi bi-pencil"></i></Button>
                                      <Button variant="outline-danger" size="sm" onClick={() => eliminarAsignatura(a)}><i className="bi bi-trash"></i></Button>
                                    </td>
                                  </tr>
                                ))}
                                {asignaturas.length === 0 && (
                                  <tr><td colSpan="4" className="text-center text-muted small">No hay asignaturas para este grado</td></tr>
                                )}
                              </tbody>
                            </Table>
                          )}
                        </Card.Body>
                      </Card>
                    </Col>
                  </Row>

                  <Row>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light d-flex justify-content-between align-items-center">
                          <strong>Jornadas</strong>
                          <div>
                            <Button size="sm" variant="primary" onClick={abrirModalNuevaJornada}>
                              <i className="bi bi-plus-circle me-1"></i> Nueva Jornada
                            </Button>
                          </div>
                        </Card.Header>
                        <Card.Body>
                          <Table hover responsive className="mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>Nombre</th>
                                <th>Horario</th>
                                <th>Estado</th>
                                <th className="text-center">Acciones</th>
                              </tr>
                            </thead>
                            <tbody>
                              {jornadas.map(j => (
                                <tr key={j.id_jornada}>
                                  <td>{j.nombre}</td>
                                  <td>{j.horario ?? '-'}</td>
                                  <td><Badge bg={Number(j.activo)===1?'success':'danger'}>{Number(j.activo)===1?'ACTIVO':'INACTIVO'}</Badge></td>
                                  <td className="text-center">
                                    <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => abrirModalEditarJornada(j)}><i className="bi bi-pencil"></i></Button>
                                    <Button variant="outline-danger" size="sm" onClick={() => eliminarJornada(j)}><i className="bi bi-trash"></i></Button>
                                  </td>
                                </tr>
                              ))}
                              {jornadas.length === 0 && (
                                <tr><td colSpan="4" className="text-center text-muted small">No hay jornadas registradas</td></tr>
                              )}
                            </tbody>
                          </Table>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light d-flex justify-content-between align-items-center">
                          <strong>Períodos</strong>
                          <div>
                            <Button size="sm" variant="primary" onClick={abrirModalNuevoPeriodo}>
                              <i className="bi bi-plus-circle me-1"></i> Nuevo Período
                            </Button>
                          </div>
                        </Card.Header>
                        <Card.Body>
                          <Table hover responsive className="mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>Orden</th>
                                <th>Nombre</th>
                                <th>Ponderación</th>
                                <th>Estado</th>
                                <th className="text-center">Acciones</th>
                              </tr>
                            </thead>
                            <tbody>
                              {periodos.map(p => (
                                <tr key={p.id_periodo}>
                                  <td>{p.orden}</td>
                                  <td>{p.nombre}</td>
                                  <td>{p.ponderacion ?? '-'}</td>
                                  <td><Badge bg={Number(p.activo)===1?'success':'danger'}>{Number(p.activo)===1?'ACTIVO':'INACTIVO'}</Badge></td>
                                  <td className="text-center">
                                    <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => abrirModalEditarPeriodo(p)}><i className="bi bi-pencil"></i></Button>
                                    <Button variant="outline-danger" size="sm" onClick={() => eliminarPeriodo(p)}><i className="bi bi-trash"></i></Button>
                                  </td>
                                </tr>
                              ))}
                              {periodos.length === 0 && (
                                <tr><td colSpan="5" className="text-center text-muted small">No hay períodos activos</td></tr>
                              )}
                            </tbody>
                          </Table>
                        </Card.Body>
                      </Card>
                    </Col>
                  </Row>

                  <Row>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light"><strong>Estados de matrícula</strong></Card.Header>
                        <Card.Body>
                          <Table hover responsive className="mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>ID</th>
                                <th>Nombre</th>
                              </tr>
                            </thead>
                            <tbody>
                              {estadosMatricula.map(e => (
                                <tr key={e.id_estado_matricula}>
                                  <td>{e.id_estado_matricula}</td>
                                  <td>{e.nombre}</td>
                                </tr>
                              ))}
                              {estadosMatricula.length === 0 && (
                                <tr><td colSpan="2" className="text-center text-muted small">Sin estados</td></tr>
                              )}
                            </tbody>
                          </Table>
                        </Card.Body>
                      </Card>
                    </Col>
                    <Col md={6} className="mb-3">
                      <Card className="h-100 border-0 shadow-sm">
                        <Card.Header className="bg-light"><strong>Estados de aprobación</strong></Card.Header>
                        <Card.Body>
                          <Table hover responsive className="mb-0">
                            <thead className="table-light">
                              <tr>
                                <th>ID</th>
                                <th>Nombre</th>
                              </tr>
                            </thead>
                            <tbody>
                              {estadosAprobacion.map(e => (
                                <tr key={e.id_estado_aprobacion}>
                                  <td>{e.id_estado_aprobacion}</td>
                                  <td>{e.nombre}</td>
                                </tr>
                              ))}
                              {estadosAprobacion.length === 0 && (
                                <tr><td colSpan="2" className="text-center text-muted small">Sin estados</td></tr>
                              )}
                            </tbody>
                          </Table>
                        </Card.Body>
                      </Card>
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              <div className="d-grid">
                <Button variant="success" type="submit" size="lg"><i className="bi bi-save me-2"></i> Guardar configuración</Button>
              </div>
            </Form>
          )}

          {activeTab === 'personal' && (
            <Card className="shadow-sm border-0">
              <Card.Header className="bg-white fw-semibold">
                <Row className="align-items-center">
                  <Col>
                    <i className="bi bi-person-badge me-2"></i>
                    Gestión de Personas
                  </Col>
                  <Col xs="auto" className="text-end">
                    <Button variant="primary" size="sm" onClick={abrirModalNuevaPersona}>
                      <i className="bi bi-plus-circle me-2"></i> Nueva Persona
                    </Button>
                    {' '}
                    {personas.length > 0 && (
                      <Button variant="outline-secondary" size="sm" onClick={() => exportarCSV(personas, 'personas')}>
                        <i className="bi bi-file-earmark-spreadsheet me-2"></i> Exportar CSV
                      </Button>
                    )}
                  </Col>
                </Row>
              </Card.Header>
              <Card.Body>
                <Row className="mb-3">
                  <Col md={6}>
                    <InputGroup>
                      <InputGroup.Text><i className="bi bi-search"></i></InputGroup.Text>
                      <Form.Control placeholder="Buscar por nombre, documento, email..." value={busqueda} onChange={(e)=>setBusqueda(e.target.value)} />
                    </InputGroup>
                  </Col>
                  <Col md={6} className="text-end">
                    <div className="d-flex justify-content-end align-items-center gap-2">
                      <Form.Select size="sm" style={{ width: 'auto' }} value={porPaginaPersonas} onChange={(e) => setPorPaginaPersonas(Number(e.target.value))}>
                        <option value={5}>5 por página</option>
                        <option value={10}>10 por página</option>
                        <option value={20}>20 por página</option>
                        <option value={50}>50 por página</option>
                      </Form.Select>
                      <Badge bg="info" className="p-2">Filtradas: {personasFiltradas.length}</Badge>
                    </div>
                  </Col>
                </Row>

                {loadingPersonas ? (
                  <div className="text-center p-4"><Spinner animation="border" /></div>
                ) : (
                  <>
                  <div className="table-responsive">
                    <Table striped bordered hover>
                      <thead className="table-light">
                        <tr>
                          <th>ID</th>
                          <th>Documento</th>
                          <th>Nombre</th>
                          <th>Apellido</th>
                          <th>Tipo ID</th>
                          <th>Sexo</th>
                          <th>País Nac.</th>
                          <th>Teléfono</th>
                          <th>Email</th>
                          <th className="text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {personasPaginadas.map((p) => (
                          <tr key={p.id_persona}>
                            <td>{p.id_persona}</td>
                            <td>{p.numero_identificacion || '-'}</td>
                            <td>{[p.primer_nombre, p.segundo_nombre].filter(Boolean).join(' ') || '-'}</td>
                            <td>{[p.primer_apellido, p.segundo_apellido].filter(Boolean).join(' ') || '-'}</td>
                            <td>{nombreTipoIdentificacion(p.id_tipo_identificacion)}</td>
                            <td>{nombreSexo(p.id_sexo)}</td>
                            <td>{nombrePais(p.id_pais_nacimiento)}</td>
                            <td>{p.telefono || '-'}</td>
                            <td>{p.email || '-'}</td>
                            <td className="text-center">
                              <Button variant="outline-primary" size="sm" className="me-2" onClick={() => abrirModalEditarPersona(p)}>
                                <i className="bi bi-pencil"></i>
                              </Button>
                              <Button variant="outline-danger" size="sm" onClick={() => eliminarPersona(p)}>
                                <i className="bi bi-trash"></i>
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {personasFiltradas.length === 0 && (
                          <tr><td colSpan="10" className="text-center text-muted">No hay personas para mostrar</td></tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="text-muted small">Página {paginaActualPersonas} de {totalPaginasPersonas}</div>
                    <Pagination className="mb-0">
                      <Pagination.First disabled={paginaActualPersonas === 1} onClick={() => setPaginaPersonas(1)} />
                      <Pagination.Prev disabled={paginaActualPersonas === 1} onClick={() => setPaginaPersonas((p) => Math.max(1, p - 1))} />
                      {(() => {
                        const start = Math.max(1, paginaActualPersonas - 2);
                        const end = Math.min(totalPaginasPersonas, paginaActualPersonas + 2);
                        const pages = [];
                        for (let n = start; n <= end; n++) pages.push(n);
                        return pages.map((pageNum) => (
                          <Pagination.Item key={`page-${pageNum}`} active={pageNum === paginaActualPersonas} onClick={() => setPaginaPersonas(pageNum)}>
                            {pageNum}
                          </Pagination.Item>
                        ));
                      })()}
                      <Pagination.Next disabled={paginaActualPersonas === totalPaginasPersonas} onClick={() => setPaginaPersonas((p) => Math.min(totalPaginasPersonas, p + 1))} />
                      <Pagination.Last disabled={paginaActualPersonas === totalPaginasPersonas} onClick={() => setPaginaPersonas(totalPaginasPersonas)} />
                    </Pagination>
                  </div>
                  </>
                )}
              </Card.Body>
            </Card>
          )}

          {activeTab === 'institucional' && (
            <Card className="shadow-sm border-0">
              <Card.Header className="bg-white fw-semibold">
                <Row className="align-items-center">
                  <Col>
                    <i className="bi bi-building me-2"></i>
                    Instituciones
                  </Col>
                  <Col xs="auto" className="text-end">
                    {instituciones.length > 0 && (
                      <Button variant="outline-secondary" size="sm" onClick={() => exportarCSV(instituciones, 'instituciones')}>
                        <i className="bi bi-file-earmark-spreadsheet me-2"></i> Exportar CSV
                      </Button>
                    )}
                  </Col>
                </Row>
              </Card.Header>
              <Card.Body>
                <Row className="mb-3">
                  <Col md={6}>
                    <InputGroup>
                      <InputGroup.Text><i className="bi bi-search"></i></InputGroup.Text>
                      <Form.Control placeholder="Buscar por nombre, NIT, código..." value={busqueda} onChange={(e)=>setBusqueda(e.target.value)} />
                    </InputGroup>
                  </Col>
                  <Col md={6} className="text-end">
                    <Badge bg="info" className="p-2">Instituciones: {instituciones.length}</Badge>
                  </Col>
                </Row>

                {loadingInstitucional ? (
                  <div className="text-center p-4"><Spinner animation="border" /></div>
                ) : (
                  <div className="table-responsive">
                    <Table striped bordered hover>
                      <thead className="table-light">
                        <tr>
                          <th>ID</th>
                          <th>Nombre</th>
                          <th>NIT</th>
                          <th>Código DANE</th>
                          <th>Teléfono</th>
                          <th>Email</th>
                          <th>Activo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listaFiltrada(instituciones).map((it) => (
                          <tr key={it.id_institucion}>
                            <td>{it.id_institucion}</td>
                            <td>{it.nombre}</td>
                            <td>{it.nit || '-'}</td>
                            <td>{it.codigo_dane || '-'}</td>
                            <td>{it.telefono || '-'}</td>
                            <td>{it.email || '-'}</td>
                            <td>
                              <Badge bg={Number(it.activo) === 1 ? 'success' : 'danger'}>
                                {Number(it.activo) === 1 ? 'ACTIVO' : 'INACTIVO'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {listaFiltrada(instituciones).length === 0 && (
                          <tr><td colSpan="7" className="text-center text-muted">No hay instituciones registradas</td></tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                )}
              </Card.Body>
            </Card>
          )}

          <Card className="mt-4 shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold">Información del Sistema</Card.Header>
            <Card.Body>
              <Row>
                <Col md={4} className="mb-3">
                  <Card className="h-100 border-0 shadow-sm">
                    <Card.Body>
                      <div className="d-flex align-items-center mb-2">
                        <i className="bi bi-database-fill text-primary me-2"></i>
                        <strong>Base de Datos</strong>
                      </div>
                      <div className="small text-muted">Última verificación: {new Date().toLocaleString('es-CO')}</div>
                      <div className="mt-2">Estado: {health?.database === 'ok' ? <span className="text-success">OK</span> : <span className="text-danger">Error</span>}</div>
                      <div className="small mt-1">{health?.config ? `Host ${health.config.host}, BD ${health.config.name}` : ''}</div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={4} className="mb-3">
                  <Card className="h-100 border-0 shadow-sm">
                    <Card.Body>
                      <div className="d-flex align-items-center mb-2">
                        <i className="bi bi-people-fill text-success me-2"></i>
                        <strong>Usuarios Activos</strong>
                      </div>
                      <div className="display-6">-</div>
                      <div className="small text-muted">Información disponible próximamente</div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={4} className="mb-3">
                  <Card className="h-100 border-0 shadow-sm">
                    <Card.Body>
                      <div className="d-flex align-items-center mb-2">
                        <i className="bi bi-shield-lock-fill text-warning me-2"></i>
                        <strong>Seguridad</strong>
                      </div>
                      <div>Respaldo automático habilitado</div>
                      <div className="small text-muted">Revisión periódica de integridad</div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </Card.Body>
          </Card>
          {/* Modales CRUD */}
          <Modal show={showPersonaModal} onHide={() => setShowPersonaModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingPersona ? 'Editar Persona' : 'Agregar Persona'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={guardarPersona}>
                {personaModalError && (<Alert variant="danger" className="py-2">{personaModalError}</Alert>)}
                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Documento *</Form.Label>
                      <Form.Control type="text" value={personaForm.numero_identificacion} onChange={(e)=>setPersonaForm({...personaForm, numero_identificacion:e.target.value})} required />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Tipo de Identificación</Form.Label>
                      <Form.Select value={personaForm.id_tipo_identificacion} onChange={(e)=>setPersonaForm({...personaForm, id_tipo_identificacion:e.target.value})}>
                        <option value="">Seleccione...</option>
                        {tiposIdentificacion.map(t => (
                          <option key={t.id_tipo_identificacion} value={t.id_tipo_identificacion}>{t.tipo_identificacion || t.nombre}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Primer Nombre *</Form.Label>
                      <Form.Control type="text" value={personaForm.primer_nombre} onChange={(e)=>setPersonaForm({...personaForm, primer_nombre:e.target.value})} required />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Segundo Nombre</Form.Label>
                      <Form.Control type="text" value={personaForm.segundo_nombre} onChange={(e)=>setPersonaForm({...personaForm, segundo_nombre:e.target.value})} />
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Primer Apellido *</Form.Label>
                      <Form.Control type="text" value={personaForm.primer_apellido} onChange={(e)=>setPersonaForm({...personaForm, primer_apellido:e.target.value})} required />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Segundo Apellido</Form.Label>
                      <Form.Control type="text" value={personaForm.segundo_apellido} onChange={(e)=>setPersonaForm({...personaForm, segundo_apellido:e.target.value})} />
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Sexo</Form.Label>
                      <Form.Select value={personaForm.id_sexo} onChange={(e)=>setPersonaForm({...personaForm, id_sexo:e.target.value})}>
                        <option value="">Seleccione...</option>
                        {sexos.map(s => (
                          <option key={s.id_sexo} value={s.id_sexo}>{s.sexo || s.nombre}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>País de Nacimiento</Form.Label>
                      <Form.Select value={personaForm.id_pais_nacimiento} onChange={(e)=>setPersonaForm({...personaForm, id_pais_nacimiento:e.target.value})}>
                        <option value="">Seleccione...</option>
                        {paises.map(p => (
                          <option key={p.id_pais} value={p.id_pais}>{p.nombre}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Fecha de Nacimiento</Form.Label>
                      <Form.Control type="date" value={personaForm.fecha_nacimiento} onChange={(e)=>setPersonaForm({...personaForm, fecha_nacimiento:e.target.value})} />
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Dirección</Form.Label>
                      <Form.Control type="text" value={personaForm.direccion} onChange={(e)=>setPersonaForm({...personaForm, direccion:e.target.value})} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Barrio</Form.Label>
                      <Form.Control type="text" value={personaForm.barrio} onChange={(e)=>setPersonaForm({...personaForm, barrio:e.target.value})} />
                    </Form.Group>
                  </Col>
                </Row>

                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Teléfono</Form.Label>
                      <Form.Control type="text" value={personaForm.telefono} onChange={(e)=>setPersonaForm({...personaForm, telefono:e.target.value})} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Email</Form.Label>
                      <Form.Control type="email" value={personaForm.email} onChange={(e)=>setPersonaForm({...personaForm, email:e.target.value})} />
                    </Form.Group>
                  </Col>
                </Row>

                <div className="d-grid">
                  <Button type="submit" variant="success"><i className="bi bi-save me-2"></i> Guardar</Button>
                </div>
              </Form>
            </Modal.Body>
          </Modal>
          <Modal show={showPaisModal} onHide={() => setShowPaisModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingPais ? 'Editar País' : 'Agregar País'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form>
                {paisModalError && (<Alert variant="danger" className="py-2">{paisModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control value={paisForm.nombre} onChange={(e)=>setPaisForm({...paisForm, nombre:e.target.value})} />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Código</Form.Label>
                  <Form.Control value={paisForm.codigo} onChange={(e)=>setPaisForm({...paisForm, codigo:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="pais-activo" label="Activo" checked={!!paisForm.activo} onChange={(e)=>setPaisForm({...paisForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowPaisModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={async ()=>{ 
                setPaisModalError('');
                if (!paisForm.nombre?.trim()) { setPaisModalError('El nombre es obligatorio'); return; }
                try { 
                  const payload = { ...paisForm };
                  if (payload.codigo && !/^[0-9A-Za-z-_.]+$/.test(payload.codigo)) { setPaisModalError('El código contiene caracteres inválidos'); return; }
                  if (editingPais) { await api.actualizarPais(editingPais, payload); } 
                  else { await api.crearPais(payload); } 
                  setShowPaisModal(false); 
                  await cargarPaises(); 
                } catch (err) { setPaisModalError(err.message || 'Error de servidor'); }
              }}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          <Modal show={showDeptoModal} onHide={() => setShowDeptoModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingDepto ? 'Editar Departamento' : 'Agregar Departamento'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form>
                {deptoModalError && (<Alert variant="danger" className="py-2">{deptoModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>País</Form.Label>
                  <Form.Select value={deptoForm.id_pais} onChange={(e)=>setDeptoForm({...deptoForm, id_pais:e.target.value})}>
                    <option value="">Seleccione...</option>
                    {paises.map((p)=>(<option key={p.id_pais} value={p.id_pais}>{p.nombre}</option>))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control value={deptoForm.nombre} onChange={(e)=>setDeptoForm({...deptoForm, nombre:e.target.value})} />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Código (opcional)</Form.Label>
                  <Form.Control value={deptoForm.codigo || ''} onChange={(e)=>setDeptoForm({...deptoForm, codigo:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="depto-activo" label="Activo" checked={!!deptoForm.activo} onChange={(e)=>setDeptoForm({...deptoForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowDeptoModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={async ()=>{ 
                setDeptoModalError('');
                if (!deptoForm.id_pais) { setDeptoModalError('Debe seleccionar un país'); return; }
                if (!deptoForm.nombre?.trim()) { setDeptoModalError('El nombre es obligatorio'); return; }
                if (deptoForm.codigo && !/^[0-9A-Za-z-_.]+$/.test(deptoForm.codigo)) { setDeptoModalError('El código contiene caracteres inválidos'); return; }
                try { 
                  const payload = { ...deptoForm };
                  if (editingDepto) { await api.actualizarDepartamento(editingDepto, payload); } 
                  else { await api.crearDepartamento(payload); } 
                  setShowDeptoModal(false); 
                  await cargarDepartamentos(paisFiltro || ''); 
                } catch (err) { setDeptoModalError(err.message || 'Error de servidor'); }
              }}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          <Modal show={showMunicipioModal} onHide={() => setShowMunicipioModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingMunicipio ? 'Editar Municipio' : 'Agregar Municipio'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form>
                {municipioModalError && (<Alert variant="danger" className="py-2">{municipioModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>Departamento</Form.Label>
                  <Form.Select value={municipioForm.id_departamento} onChange={(e)=>setMunicipioForm({...municipioForm, id_departamento:e.target.value})}>
                    <option value="">Seleccione...</option>
                    {departamentos.map((d)=>(<option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre</Form.Label>
                  <Form.Control value={municipioForm.nombre} onChange={(e)=>setMunicipioForm({...municipioForm, nombre:e.target.value})} />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Código / Código DANE (opcional)</Form.Label>
                  <Form.Control value={municipioForm.codigo || ''} onChange={(e)=>setMunicipioForm({...municipioForm, codigo:e.target.value})} placeholder="Ej. 11001" />
                </Form.Group>
                <Form.Check type="switch" id="municipio-activo" label="Activo" checked={!!municipioForm.activo} onChange={(e)=>setMunicipioForm({...municipioForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowMunicipioModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={async ()=>{ 
                setMunicipioModalError('');
                if (!municipioForm.id_departamento) { setMunicipioModalError('Debe seleccionar un departamento'); return; }
                if (!municipioForm.nombre?.trim()) { setMunicipioModalError('El nombre es obligatorio'); return; }
                try { 
                  const payload = { ...municipioForm };
                  if (payload.codigo && !/^[0-9A-Za-z-_.]+$/.test(payload.codigo)) { setMunicipioModalError('El código contiene caracteres inválidos'); return; }
                  if (editingMunicipio) { await api.actualizarMunicipio(editingMunicipio, payload); } 
                  else { await api.crearMunicipio(payload); } 
                  setShowMunicipioModal(false); 
                  await cargarMunicipios(deptoFiltro); 
                } catch (err) { setMunicipioModalError(err.message || 'Error de servidor'); }
              }}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          {/* Modales Académicos */}
          <Modal show={showPeriodoModal} onHide={() => setShowPeriodoModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingPeriodo ? 'Editar Período' : 'Nuevo Período'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={guardarPeriodo}>
                {periodoModalError && (<Alert variant="danger" className="py-2">{periodoModalError}</Alert>)}
                <Row>
                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Orden *</Form.Label>
                      <Form.Control type="number" value={periodoForm.orden} onChange={(e)=>setPeriodoForm({...periodoForm, orden:e.target.value})} required />
                    </Form.Group>
                  </Col>
                  <Col md={8}>
                    <Form.Group className="mb-3">
                      <Form.Label>Nombre *</Form.Label>
                      <Form.Control value={periodoForm.nombre} onChange={(e)=>setPeriodoForm({...periodoForm, nombre:e.target.value})} required />
                    </Form.Group>
                  </Col>
                </Row>
                <Form.Group className="mb-3">
                  <Form.Label>Ponderación</Form.Label>
                  <Form.Control type="number" step="0.01" value={periodoForm.ponderacion} onChange={(e)=>setPeriodoForm({...periodoForm, ponderacion:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="periodo-activo" label="Activo" checked={!!periodoForm.activo} onChange={(e)=>setPeriodoForm({...periodoForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowPeriodoModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={guardarPeriodo}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          <Modal show={showJornadaModal} onHide={() => setShowJornadaModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingJornada ? 'Editar Jornada' : 'Nueva Jornada'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={guardarJornada}>
                {jornadaModalError && (<Alert variant="danger" className="py-2">{jornadaModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>Nombre *</Form.Label>
                  <Form.Control value={jornadaForm.nombre} onChange={(e)=>setJornadaForm({...jornadaForm, nombre:e.target.value})} required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Horario</Form.Label>
                  <Form.Control value={jornadaForm.horario} onChange={(e)=>setJornadaForm({...jornadaForm, horario:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="jornada-activo" label="Activo" checked={!!jornadaForm.activo} onChange={(e)=>setJornadaForm({...jornadaForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowJornadaModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={guardarJornada}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          <Modal show={showAsignaturaModal} onHide={() => setShowAsignaturaModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingAsignatura ? 'Editar Asignatura' : 'Nueva Asignatura'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={guardarAsignatura}>
                {asignaturaModalError && (<Alert variant="danger" className="py-2">{asignaturaModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>Grado *</Form.Label>
                  <Form.Select value={asignaturaForm.id_grado} onChange={(e)=>setAsignaturaForm({...asignaturaForm, id_grado:e.target.value})} required>
                    <option value="">Seleccione...</option>
                    {grados.map((g)=>(<option key={g.id_grado} value={g.id_grado}>{g.nombre}</option>))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Nombre *</Form.Label>
                  <Form.Control value={asignaturaForm.nombre} onChange={(e)=>setAsignaturaForm({...asignaturaForm, nombre:e.target.value})} required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Horas semanales</Form.Label>
                  <Form.Control type="number" value={asignaturaForm.horas_semanales} onChange={(e)=>setAsignaturaForm({...asignaturaForm, horas_semanales:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="asignatura-activo" label="Activo" checked={!!asignaturaForm.activo} onChange={(e)=>setAsignaturaForm({...asignaturaForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowAsignaturaModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={guardarAsignatura}>Guardar</Button>
            </Modal.Footer>
          </Modal>

          <Modal show={showCursoModal} onHide={() => setShowCursoModal(false)}>
            <Modal.Header closeButton>
              <Modal.Title>{editingCurso ? 'Editar Curso' : 'Nuevo Curso'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form onSubmit={guardarCurso}>
                {cursoModalError && (<Alert variant="danger" className="py-2">{cursoModalError}</Alert>)}
                <Form.Group className="mb-3">
                  <Form.Label>Grado *</Form.Label>
                  <Form.Select value={cursoForm.id_grado} onChange={(e)=>setCursoForm({...cursoForm, id_grado:e.target.value})} required>
                    <option value="">Seleccione...</option>
                    {grados.map((g)=>(<option key={g.id_grado} value={g.id_grado}>{g.nombre}</option>))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Grupo *</Form.Label>
                  <Form.Control value={cursoForm.grupo} onChange={(e)=>setCursoForm({...cursoForm, grupo:e.target.value})} required />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>ID Docente</Form.Label>
                  <Form.Control type="number" value={cursoForm.id_docente} onChange={(e)=>setCursoForm({...cursoForm, id_docente:e.target.value})} />
                </Form.Group>
                <Form.Check type="switch" id="curso-activo" label="Activo" checked={!!cursoForm.activo} onChange={(e)=>setCursoForm({...cursoForm, activo:e.target.checked ? 1 : 0})} />
              </Form>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowCursoModal(false)}>Cancelar</Button>
              <Button variant="primary" onClick={guardarCurso}>Guardar</Button>
            </Modal.Footer>
          </Modal>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default Configuracion;
