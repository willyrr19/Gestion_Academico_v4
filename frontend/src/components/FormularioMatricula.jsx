import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import api from '../services/api';

const FormularioMatricula = ({ onBack }) => {
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [usuarioPlataforma, setUsuarioPlataforma] = useState({ creado: false });
  const [credenciales, setCredenciales] = useState({ estado: '', previewUrl: null });
  const [reenviando, setReenviando] = useState(false);
  const [grados, setGrados] = useState([]);
  const [cursos, setCursos] = useState([]);

  const [formData, setFormData] = useState({
    id_estudiante: '',
    id_curso: '',
    fecha_matricula: new Date().toISOString().split('T')[0],
    anio_lectivo: new Date().getFullYear(),
    es_nuevo: 1
  });

  useEffect(() => {
    cargarCatalogos();
  }, []);

  const cargarCatalogos = async () => {
    try {
      const gradosData = await api.getGrados();
      setGrados(gradosData);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleGradoChange = async (idGrado) => {
    try {
      const cursosData = await api.getCursos(idGrado);
      setCursos(cursosData);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMensaje({ tipo: '', texto: '' });

    try {
      const resultado = await api.registrarMatricula(formData);
      if (resultado.success) {
        setMensaje({
          tipo: 'success',
          texto: `Matrícula registrada exitosamente. Número: ${resultado.numero_matricula}`
        });
        setUsuarioPlataforma({ creado: !!resultado.usuario_creado });
        setCredenciales(resultado.credenciales || { estado: '', previewUrl: null });
        // Limpiar formulario
        setFormData({
          id_estudiante: '',
          id_curso: '',
          fecha_matricula: new Date().toISOString().split('T')[0],
          anio_lectivo: new Date().getFullYear(),
          es_nuevo: 1
        });
      } else {
        setMensaje({ tipo: 'danger', texto: resultado.error || 'Error al registrar' });
      }
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="mt-4 fade-in">
      <Card className="shadow-lg border-0">
        <Card.Header className="bg-success text-white">
          <Row className="align-items-center">
            <Col>
              <h4 className="mb-0">
                <i className="bi bi-file-earmark-plus me-2"></i>
                REGISTRAR NUEVA MATRÍCULA
              </h4>
            </Col>
            <Col xs="auto">
              {onBack && (
                <Button variant="light" size="sm" onClick={onBack}>
                  <i className="bi bi-arrow-left me-2"></i>
                  VOLVER
                </Button>
              )}
            </Col>
          </Row>
        </Card.Header>
        <Card.Body className="p-4">
          {mensaje.texto && (
            <Alert 
              variant={mensaje.tipo} 
              dismissible 
              onClose={() => setMensaje({ tipo: '', texto: '' })}
            >
              <i className={`bi ${mensaje.tipo === 'success' ? 'bi-check-circle' : 'bi-exclamation-triangle'} me-2`}></i>
              {mensaje.texto}
            </Alert>
          )}

          {mensaje.tipo === 'success' && (
            <Alert variant="info" role="status">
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
                        // Intentar resolver documento del estudiante
                        if (!formData.id_estudiante) throw new Error('Seleccione un estudiante para reenviar');
                        const info = await api.getEstudianteInfo(formData.id_estudiante);
                        const doc = info?.numero_identificacion || info?.persona?.numero_identificacion;
                        if (!doc) throw new Error('No se pudo obtener el documento del estudiante');
                        const r = await api.enviarCredencialesUsuario({ documento: doc });
                        setCredenciales({ estado: 'enviadas', previewUrl: r.previewUrl || null });
                        setMensaje({ tipo: 'success', texto: 'Credenciales reenviadas correctamente' });
                      } catch (err) {
                        setMensaje({ tipo: 'danger', texto: err.message || 'No fue posible reenviar credenciales' });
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

          <Form onSubmit={handleSubmit}>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>
                    ESTUDIANTE *
                    <i className="bi bi-info-circle ms-1 text-muted" title="Seleccione el estudiante"></i>
                  </Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Buscar por documento o nombre"
                    value={formData.id_estudiante}
                    onChange={(e) => setFormData({ ...formData, id_estudiante: e.target.value })}
                    required
                  />
                  <Form.Text className="text-muted">
                    Ingrese el número de documento del estudiante
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>AÑO LECTIVO *</Form.Label>
                  <Form.Control
                    type="number"
                    value={formData.anio_lectivo}
                    onChange={(e) => setFormData({ ...formData, anio_lectivo: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>GRADO *</Form.Label>
                  <Form.Select
                    onChange={(e) => handleGradoChange(e.target.value)}
                    required
                  >
                    <option value="">SELECCIONE GRADO</option>
                    {grados.map(grado => (
                      <option key={grado.id_grado} value={grado.id_grado}>
                        {grado.nombre}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>CURSO *</Form.Label>
                  <Form.Select
                    value={formData.id_curso}
                    onChange={(e) => setFormData({ ...formData, id_curso: e.target.value })}
                    required
                  >
                    <option value="">SELECCIONE CURSO</option>
                    {cursos.map(curso => (
                      <option key={curso.id_curso} value={curso.id_curso}>
                        {curso.nombre_completo}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>FECHA DE MATRÍCULA *</Form.Label>
                  <Form.Control
                    type="date"
                    value={formData.fecha_matricula}
                    onChange={(e) => setFormData({ ...formData, fecha_matricula: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>TIPO DE ESTUDIANTE *</Form.Label>
                  <Form.Select
                    value={formData.es_nuevo}
                    onChange={(e) => setFormData({ ...formData, es_nuevo: parseInt(e.target.value) })}
                    required
                  >
                    <option value={1}>NUEVO</option>
                    <option value={0}>ANTIGUO</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <hr className="my-4" />

            <div className="d-grid gap-2 d-md-flex justify-content-md-end">
              <Button variant="secondary" type="button" onClick={onBack}>
                <i className="bi bi-x-circle me-2"></i>
                CANCELAR
              </Button>
              <Button variant="success" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    GUARDANDO...
                  </>
                ) : (
                  <>
                    <i className="bi bi-save me-2"></i>
                    REGISTRAR MATRÍCULA
                  </>
                )}
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default FormularioMatricula;