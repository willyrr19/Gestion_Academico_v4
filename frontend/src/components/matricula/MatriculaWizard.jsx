import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner, ProgressBar, Badge } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const pasos = [
  { key: 0, titulo: 'Información Personal', sub: 'Datos del estudiante', icon: 'bi-person-circle' },
  { key: 1, titulo: 'Acudientes', sub: 'Información de responsables', icon: 'bi-people' },
  { key: 2, titulo: 'Información Académica', sub: 'Datos de matrícula', icon: 'bi-mortarboard' },
  { key: 3, titulo: 'Documentos', sub: 'Archivos requeridos', icon: 'bi-folder2' },
  { key: 4, titulo: 'Resumen', sub: 'Revisión final', icon: 'bi-check-circle' }
];

const MatriculaWizard = ({ onBack }) => {
  const [paso, setPaso] = useState(0);
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [finalizada, setFinalizada] = useState(false);
  const [usuarioPlataforma, setUsuarioPlataforma] = useState({ creado: false });
  const [credenciales, setCredenciales] = useState({ estado: '', previewUrl: null });
  const [reenviando, setReenviando] = useState(false);

  const [catalogos, setCatalogos] = useState({
    tiposId: [], sexos: [], paises: [], departamentos: [], municipios: [], grados: [], cursos: []
  });

  const [personal, setPersonal] = useState({
    id_tipo_identificacion: '', id_sexo: '', id_pais_nacimiento: '',
    numero_identificacion: '', primer_nombre: '', segundo_nombre: '', primer_apellido: '', segundo_apellido: '',
    fecha_nacimiento: '', direccion: '', barrio: '', telefono: '', email: ''
  });
  const [estudiante, setEstudiante] = useState({ id_estudiante: null, codigo: null, existente: false });

  const [acudientes, setAcudientes] = useState([{ nombre: '', documento: '', parentesco: '', telefono: '', email: '' }]);

  const [academica, setAcademica] = useState({ id_grado: '', id_curso: '', fecha_matricula: '', es_nuevo: 1 });
  const [documentos, setDocumentos] = useState({});

  const progreso = Math.round((paso / (pasos.length - 1)) * 100);

  useEffect(() => {
    const cargar = async () => {
      try {
        const [tiposId, sexos, paises, departamentos, grados] = await Promise.all([
          api.getTiposIdentificacion(),
          api.getSexos(),
          api.getPaises(),
          api.getDepartamentos(),
          api.getGrados()
        ]);
        // Filtrar grados entre 6 y 11
        const gradosFiltrados = (grados || []).filter((g) => {
          const nivel = Number(g.nivel);
          return !Number.isNaN(nivel) && nivel >= 6 && nivel <= 11;
        });

        // Obtener todos los cursos y filtrar entre 6 y 11
        const cursosTodos = await api.getCursos();
        const cursosFiltrados = (cursosTodos || []).filter((c) => {
          const nivel = Number(c.nivel);
          return !Number.isNaN(nivel) && nivel >= 6 && nivel <= 11;
        });

        setCatalogos((c) => ({ ...c, tiposId, sexos, paises, departamentos, grados: gradosFiltrados, cursos: cursosFiltrados }));
      } catch (e) {
        console.error(e);
      }
    };
    cargar();
  }, []);

  const cargarCursos = async (idGrado) => {
    try {
      // Cargar todos los cursos y filtrar por 6–11; si hay grado seleccionado, filtrar además por id_grado
      const cursos = await api.getCursos();
      let filtrados = (cursos || []).filter((c) => {
        const nivel = Number(c.nivel);
        return !Number.isNaN(nivel) && nivel >= 6 && nivel <= 11;
      });
      if (idGrado) {
        filtrados = filtrados.filter((c) => String(c.id_grado) === String(idGrado));
      }
      setCatalogos((c) => ({ ...c, cursos: filtrados }));
    } catch (e) { console.error(e); }
  };

  const agregarAcudiente = () => setAcudientes([...acudientes, { nombre: '', documento: '', parentesco: '', telefono: '', email: '' }]);
  const quitarAcudiente = (i) => setAcudientes(acudientes.filter((_, idx) => idx !== i));

  const guardarBorrador = () => {
    const draft = { personal, acudientes, academica, documentos };
    localStorage.setItem('matriculaDraft', JSON.stringify(draft));
    setMensaje('Borrador guardado');
    setTimeout(() => setMensaje(''), 2500);
  };

  const handleSiguiente = async () => {
    setError('');
    setMensaje('');
    if (paso === 0) {
      // Validar mínimos
      if (!personal.numero_identificacion || !personal.primer_nombre || !personal.primer_apellido || !personal.id_tipo_identificacion) {
        setError('Complete los campos obligatorios de información personal');
        return;
      }
      setLoading(true);
      try {
        const buscado = await api.buscarEstudiantePorDocumento(personal.numero_identificacion);
        if (buscado.success && buscado.estudiante) {
          setEstudiante({ id_estudiante: buscado.estudiante.id_estudiante, codigo: buscado.estudiante.codigo_estudiante, existente: true });
          // Prefill si viene del backend
          setPersonal((p) => ({
            ...p,
            primer_nombre: buscado.estudiante.primer_nombre || p.primer_nombre,
            segundo_nombre: buscado.estudiante.segundo_nombre || p.segundo_nombre,
            primer_apellido: buscado.estudiante.primer_apellido || p.primer_apellido,
            segundo_apellido: buscado.estudiante.segundo_apellido || p.segundo_apellido,
            direccion: buscado.estudiante.direccion || p.direccion,
            barrio: buscado.estudiante.barrio || p.barrio,
            telefono: buscado.estudiante.telefono || p.telefono,
            email: buscado.estudiante.email || p.email,
            id_tipo_identificacion: buscado.estudiante.id_tipo_identificacion || p.id_tipo_identificacion,
            id_sexo: buscado.estudiante.id_sexo || p.id_sexo,
            id_pais_nacimiento: buscado.estudiante.id_pais_nacimiento || p.id_pais_nacimiento,
            fecha_nacimiento: buscado.estudiante.fecha_nacimiento ? buscado.estudiante.fecha_nacimiento.substring(0,10) : p.fecha_nacimiento
          }));
        } else {
          // Registrar estudiante
          const creado = await api.registrarEstudiante(personal);
          if (creado.success) {
            setEstudiante({ id_estudiante: creado.id_estudiante, codigo: creado.codigo_estudiante, existente: false });
          } else {
            setError(creado.error || 'No se pudo registrar el estudiante');
            return;
          }
        }
        setPaso(1);
      } catch (e) {
        setError('Error al validar/registrar estudiante');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (paso === 2) {
      if (!academica.id_grado || !academica.id_curso || !academica.fecha_matricula) {
        setError('Complete los campos académicos requeridos');
        return;
      }
    }
    setPaso(Math.min(paso + 1, pasos.length - 1));
  };

  const handleAnterior = () => setPaso(Math.max(paso - 1, 0));

  const finalizar = async () => {
    setLoading(true);
    setError('');
    setMensaje('');
    try {
      const anio_lectivo = new Date(academica.fecha_matricula).getFullYear();
      const res = await api.registrarMatricula({
        id_estudiante: estudiante.id_estudiante,
        id_curso: academica.id_curso,
        fecha_matricula: academica.fecha_matricula,
        anio_lectivo,
        es_nuevo: academica.es_nuevo
      });
      if (res.success) {
        setMensaje(`Matrícula registrada: Nº ${res.numero_matricula}`);
        setUsuarioPlataforma({ creado: !!res.usuario_creado });
        setCredenciales(res.credenciales || { estado: '', previewUrl: null });
        setFinalizada(true);
      } else {
        setError(res.error || 'Error al registrar la matrícula');
      }
    } catch (e) {
      setError('Error al registrar la matrícula');
    } finally {
      setLoading(false);
    }
  };

  const reiniciarWizard = () => {
    setFinalizada(false);
    setMensaje('');
    setError('');
    setPaso(0);
    setPersonal({
      id_tipo_identificacion: '', id_sexo: '', id_pais_nacimiento: '',
      numero_identificacion: '', primer_nombre: '', segundo_nombre: '', primer_apellido: '', segundo_apellido: '',
      fecha_nacimiento: '', direccion: '', barrio: '', telefono: '', email: ''
    });
    setEstudiante({ id_estudiante: null, codigo: null, existente: false });
    setAcudientes([{ nombre: '', documento: '', parentesco: '', telefono: '', email: '' }]);
    setAcademica({ id_grado: '', id_curso: '', fecha_matricula: '', es_nuevo: 1 });
    setDocumentos({});
  };

  return (
    <Container className="py-3">
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <h4 className="mb-0">Matrícula de Estudiantes</h4>
          <small className="text-muted">Complete el proceso de matrícula paso a paso</small>
        </div>
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            <i className="bi bi-arrow-left me-2"></i>
            Volver
          </Button>
        )}
      </div>

      <Card className="mb-3">
        <Card.Body>
          <Row className="align-items-center">
            {pasos.map((p, idx) => (
              <Col key={p.key} className="text-center">
                <div className={idx === paso ? 'text-primary' : 'text-muted'}>
                  <i className={`bi ${p.icon} me-2`}></i>
                  <strong>{p.titulo}</strong>
                </div>
                <div className="small text-muted">{p.sub}</div>
              </Col>
            ))}
            <Col xs={12} className="mt-3">
              <div className="d-flex justify-content-between">
                <div>Paso {paso + 1} de {pasos.length}</div>
                <div>{progreso}%</div>
              </div>
              <ProgressBar now={progreso} className="mt-2" />
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {error && (
        <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
          <i className="bi bi-exclamation-triangle me-2"></i>{error}
        </AutoDismissAlert>
      )}
      {mensaje && (
        <AutoDismissAlert variant="success" delay={4000} onClose={() => setMensaje('')}>
          <i className="bi bi-check-circle me-2"></i>{mensaje}
        </AutoDismissAlert>
      )}

      {finalizada && (
        <Alert variant="info" className="mt-2" role="status">
          <div className="d-flex flex-column gap-1">
            <div>
              <i className="bi bi-person-badge me-2" aria-hidden="true"></i>
              Usuario de plataforma: {usuarioPlataforma.creado ? 'CREADO' : 'EXISTENTE/NO CREADO'}
            </div>
            {usuarioPlataforma.creado && (
              <div>
                <i className="bi bi-shield-lock me-2" aria-hidden="true"></i>
                Estado de credenciales: {credenciales?.estado || 'desconocido'}
                {credenciales?.previewUrl && (
                  <>
                    {' '}| Vista de correo (pruebas): 
                    <a href={credenciales.previewUrl} target="_blank" rel="noreferrer">abrir</a>
                  </>
                )}
              </div>
            )}
            <div className="mt-2">
              <Button
                variant="outline-primary"
                size="sm"
                aria-label="Reenviar credenciales"
                disabled={reenviando}
                onClick={async () => {
                  setReenviando(true);
                  try {
                    const r = await api.enviarCredencialesUsuario({ documento: personal.numero_identificacion });
                    setCredenciales({ estado: 'enviadas', previewUrl: r.previewUrl || null });
                    setMensaje('Credenciales reenviadas correctamente');
                  } catch (err) {
                    setError(err.message || 'No fue posible reenviar credenciales');
                  } finally {
                    setReenviando(false);
                  }
                }}
              >
                {reenviando ? (<><Spinner animation="border" size="sm" className="me-2"/>Reenviando...</>) : (<><i className="bi bi-envelope-arrow-up me-2"></i>Reenviar credenciales</>)}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {/* Paso 1: Información Personal */}
      {paso === 0 && (
        <Card>
          <Card.Header>
            <strong>Información Personal del Estudiante</strong>
          </Card.Header>
          <Card.Body>
            <Form>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Nombres *</Form.Label>
                    <Form.Control value={personal.primer_nombre} onChange={(e)=>setPersonal({...personal, primer_nombre:e.target.value})} placeholder="Ingrese los nombres" />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Apellidos *</Form.Label>
                    <Form.Control value={personal.primer_apellido} onChange={(e)=>setPersonal({...personal, primer_apellido:e.target.value})} placeholder="Ingrese los apellidos" />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Tipo de Identificación *</Form.Label>
                    <Form.Select value={personal.id_tipo_identificacion} onChange={(e)=>setPersonal({...personal, id_tipo_identificacion:e.target.value})}>
                      <option value="">Seleccione tipo de ID</option>
                      {catalogos.tiposId.map(t => (<option key={t.id_tipo_identificacion} value={t.id_tipo_identificacion}>{t.nombre}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Número de identificación *</Form.Label>
                    <Form.Control value={personal.numero_identificacion} onChange={(e)=>setPersonal({...personal, numero_identificacion:e.target.value})} placeholder="Ingrese número de ID" />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Fecha de Nacimiento *</Form.Label>
                    <Form.Control type="date" value={personal.fecha_nacimiento} onChange={(e)=>setPersonal({...personal, fecha_nacimiento:e.target.value})} />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Género *</Form.Label>
                    <Form.Select value={personal.id_sexo} onChange={(e)=>setPersonal({...personal, id_sexo:e.target.value})}>
                      <option value="">Seleccione género</option>
                      {catalogos.sexos.map(s => (<option key={s.id_sexo} value={s.id_sexo}>{s.nombre}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>País de Origen</Form.Label>
                    <Form.Select value={personal.id_pais_nacimiento} onChange={(e)=>setPersonal({...personal, id_pais_nacimiento:e.target.value})}>
                      <option value="">Seleccione país</option>
                      {catalogos.paises.map(p => (<option key={p.id_pais} value={p.id_pais}>{p.nombre}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Departamento</Form.Label>
                    <Form.Select>
                      <option value="">Seleccione departamento</option>
                      {catalogos.departamentos.map(d => (<option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Dirección de Residencia *</Form.Label>
                    <Form.Control value={personal.direccion} onChange={(e)=>setPersonal({...personal, direccion:e.target.value})} placeholder="Ingrese dirección completa" />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Barrio/Vereda</Form.Label>
                    <Form.Control value={personal.barrio} onChange={(e)=>setPersonal({...personal, barrio:e.target.value})} placeholder="Ingrese barrio o vereda" />
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Teléfono</Form.Label>
                    <Form.Control value={personal.telefono} onChange={(e)=>setPersonal({...personal, telefono:e.target.value})} placeholder="Ingrese número telefónico" />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Correo Electrónico</Form.Label>
                    <Form.Control type="email" value={personal.email} onChange={(e)=>setPersonal({...personal, email:e.target.value})} placeholder="correo@ejemplo.com" />
                  </Form.Group>
                </Col>
              </Row>
            </Form>
          </Card.Body>
        </Card>
      )}

      {/* Paso 2: Acudientes */}
      {paso === 1 && (
        <Card>
          <Card.Header>
            <strong>Información de Responsables</strong>
          </Card.Header>
          <Card.Body>
            {acudientes.map((a, idx) => (
              <Row key={idx} className="align-items-end mb-3">
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Nombre Completo</Form.Label>
                    <Form.Control value={a.nombre} onChange={(e)=>{
                      const arr = [...acudientes]; arr[idx].nombre = e.target.value; setAcudientes(arr);
                    }} />
                  </Form.Group>
                </Col>
                <Col md={2}>
                  <Form.Group>
                    <Form.Label>Documento</Form.Label>
                    <Form.Control value={a.documento} onChange={(e)=>{
                      const arr = [...acudientes]; arr[idx].documento = e.target.value; setAcudientes(arr);
                    }} />
                  </Form.Group>
                </Col>
                <Col md={2}>
                  <Form.Group>
                    <Form.Label>Parentesco</Form.Label>
                    <Form.Control value={a.parentesco} onChange={(e)=>{
                      const arr = [...acudientes]; arr[idx].parentesco = e.target.value; setAcudientes(arr);
                    }} />
                  </Form.Group>
                </Col>
                <Col md={2}>
                  <Form.Group>
                    <Form.Label>Teléfono</Form.Label>
                    <Form.Control value={a.telefono} onChange={(e)=>{
                      const arr = [...acudientes]; arr[idx].telefono = e.target.value; setAcudientes(arr);
                    }} />
                  </Form.Group>
                </Col>
                <Col md={2}>
                  <Form.Group>
                    <Form.Label>Email</Form.Label>
                    <Form.Control type="email" value={a.email} onChange={(e)=>{
                      const arr = [...acudientes]; arr[idx].email = e.target.value; setAcudientes(arr);
                    }} />
                  </Form.Group>
                </Col>
                <Col md={1} className="text-end">
                  <Button variant="outline-danger" size="sm" onClick={()=>quitarAcudiente(idx)}>
                    <i className="bi bi-trash"></i>
                  </Button>
                </Col>
              </Row>
            ))}
            <Button variant="outline-primary" onClick={agregarAcudiente}>
              <i className="bi bi-plus-lg me-2"></i>Agregar responsable
            </Button>
          </Card.Body>
        </Card>
      )}

      {/* Paso 3: Información Académica */}
      {paso === 2 && (
        <Card>
          <Card.Header>
            <strong>Datos de Matrícula</strong>
          </Card.Header>
          <Card.Body>
            <Form>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Grado *</Form.Label>
                    <Form.Select value={academica.id_grado} onChange={(e)=>{ setAcademica({...academica, id_grado:e.target.value}); cargarCursos(e.target.value); }}>
                      <option value="">Seleccione grado</option>
                      {catalogos.grados.map(g => (<option key={g.id_grado} value={g.id_grado}>{g.nombre}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Curso *</Form.Label>
                    <Form.Select value={academica.id_curso} onChange={(e)=>setAcademica({...academica, id_curso:e.target.value})}>
                      <option value="">Seleccione curso</option>
                      {catalogos.cursos.map(c => (<option key={c.id_curso} value={c.id_curso}>{c.nombre_completo}</option>))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Fecha de Matrícula *</Form.Label>
                    <Form.Control type="date" value={academica.fecha_matricula} onChange={(e)=>setAcademica({...academica, fecha_matricula:e.target.value})} />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Tipo de Estudiante *</Form.Label>
                    <Form.Select value={academica.es_nuevo} onChange={(e)=>setAcademica({...academica, es_nuevo: parseInt(e.target.value)})}>
                      <option value={1}>Nuevo</option>
                      <option value={0}>Antiguo</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
            </Form>
          </Card.Body>
        </Card>
      )}

      {/* Paso 4: Documentos */}
      {paso === 3 && (
        <Card>
          <Card.Header>
            <strong>Documentos requeridos</strong>
          </Card.Header>
          <Card.Body>
            <Row>
              {['Documento identidad', 'Certificado notas', 'Carta de residencia'].map((doc) => (
                <Col md={4} key={doc}>
                  <Form.Group className="mb-3">
                    <Form.Label>{doc}</Form.Label>
                    <Form.Control type="file" onChange={(e)=>setDocumentos({...documentos, [doc]: e.target.files?.[0]})} />
                  </Form.Group>
                </Col>
              ))}
            </Row>
            <Alert variant="info">La carga de documentos es demostrativa en esta versión. Se guardan en borrador local.</Alert>
          </Card.Body>
        </Card>
      )}

      {/* Paso 5: Resumen */}
      {paso === 4 && (
        <Card>
          <Card.Header>
            <strong>Resumen final</strong>
          </Card.Header>
          <Card.Body>
            <Row>
              <Col md={6}>
                <h6>Estudiante</h6>
                <div className="mb-2"><Badge bg="secondary">{estudiante.existente ? 'EXISTENTE' : 'NUEVO'}</Badge></div>
                <div><strong>Nombre:</strong> {personal.primer_nombre} {personal.segundo_nombre} {personal.primer_apellido} {personal.segundo_apellido}</div>
                <div><strong>Documento:</strong> {personal.numero_identificacion}</div>
                <div><strong>Dirección:</strong> {personal.direccion}</div>
                <div><strong>Email:</strong> {personal.email}</div>
              </Col>
              <Col md={6}>
                <h6>Matrícula</h6>
                <div><strong>Grado:</strong> {catalogos.grados.find(g=>g.id_grado==academica.id_grado)?.nombre || '-'}</div>
                <div><strong>Curso:</strong> {catalogos.cursos.find(c=>c.id_curso==academica.id_curso)?.nombre_completo || '-'}</div>
                <div><strong>Fecha:</strong> {academica.fecha_matricula || '-'}</div>
                <div><strong>Tipo:</strong> {academica.es_nuevo ? 'Nuevo' : 'Antiguo'}</div>
              </Col>
            </Row>
            <Alert variant="secondary" className="mt-3">Verifique la información antes de finalizar.</Alert>
          </Card.Body>
        </Card>
      )}

      <div className="d-flex justify-content-between mt-3">
        <div>
          <Button variant="outline-secondary" onClick={handleAnterior} disabled={paso===0 || loading || finalizada}>
            <i className="bi bi-arrow-left me-2"></i>Anterior
          </Button>
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-dark" onClick={guardarBorrador} disabled={loading || finalizada}>
            <i className="bi bi-clipboard2-check me-2"></i>Guardar Borrador
          </Button>
          {finalizada ? (
            <Button variant="outline-success" onClick={reiniciarWizard}>
              <i className="bi bi-plus-circle me-2"></i>Generar otra
            </Button>
          ) : paso < pasos.length-1 ? (
            <Button variant="primary" onClick={handleSiguiente} disabled={loading}>
              {loading ? (<><Spinner animation="border" size="sm" className="me-2"/>Procesando...</>) : (<><i className="bi bi-arrow-right me-2"></i>Siguiente</>)}
            </Button>
          ) : (
            <Button variant="success" onClick={finalizar} disabled={loading || !estudiante.id_estudiante}>
              {loading ? (<><Spinner animation="border" size="sm" className="me-2"/>Finalizando...</>) : (<><i className="bi bi-check2-circle me-2"></i>Finalizar</>)}
            </Button>
          )}
        </div>
      </div>
    </Container>
  );
};

export default MatriculaWizard;