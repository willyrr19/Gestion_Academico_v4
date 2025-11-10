import { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import api from '../services/api';
import AutoDismissAlert from './common/AutoDismissAlert.jsx';

const Signup = ({ onSuccess, onBack }) => {
  const [documento, setDocumento] = useState('');
  const [primerNombre, setPrimerNombre] = useState('');
  const [primerApellido, setPrimerApellido] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [roles, setRoles] = useState([]);
  const [idRolEstudiante, setIdRolEstudiante] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');

  useEffect(() => {
    const cargarRoles = async () => {
      try {
        const rs = await api.getRoles();
        setRoles(rs || []);
        const estudiante = (rs || []).find(r => String(r.nombre || '').toLowerCase().includes('estud'));
        if (estudiante) setIdRolEstudiante(estudiante.id_rol);
      } catch (e) {}
    };
    cargarRoles();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setOkMsg('');
    if (!documento || !primerNombre || !primerApellido || !username || !password) {
      setError('Por favor, complete todos los campos obligatorios.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!idRolEstudiante) {
      setError('No se encontró el rol Estudiante. Contacte al administrador.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.buscarPersonaPorDocumento(documento);
      if (!res?.success || !res.persona) {
        await api.crearPersona({ numero_identificacion: documento, primer_nombre: primerNombre, primer_apellido: primerApellido });
      }
      await api.crearUsuario({ id_persona: documento, username, password, roles: [idRolEstudiante] });
      setOkMsg('Registro exitoso. Ahora puede iniciar sesión.');
      setTimeout(() => { onSuccess?.(); }, 1500);
    } catch (err) {
      setError(err.message || 'No se pudo completar el registro');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="signup-page">
      <Container>
        <Row className="min-vh-100 align-items-center">
          <Col xs={12} lg={6} className="px-4 px-lg-5 mx-auto">
            <div className="login-card-wrapper mx-auto" style={{ maxWidth: 640 }}>
              <Card className="login-card shadow-lg border-0">
                <Card.Body className="p-4 p-lg-5">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <div className="brand-title">Crear cuenta</div>
                      <div className="brand-subtitle">Registro de Estudiantes</div>
                    </div>
                    <Button variant="outline-secondary" size="sm" onClick={onBack}>
                      <i className="bi bi-arrow-left me-1"></i> Volver
                    </Button>
                  </div>

                  {error && (
                    <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
                      <i className="bi bi-exclamation-triangle me-2"></i>
                      {error}
                    </AutoDismissAlert>
                  )}
                  {okMsg && (
                    <AutoDismissAlert variant="success" delay={4000} onClose={() => setOkMsg('')}>
                      <i className="bi bi-check-circle me-2"></i>
                      {okMsg}
                    </AutoDismissAlert>
                  )}

                  <Form onSubmit={handleSubmit}>
                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Documento *</Form.Label>
                          <Form.Control value={documento} onChange={(e)=>setDocumento(e.target.value)} required />
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Usuario *</Form.Label>
                          <Form.Control value={username} onChange={(e)=>setUsername(e.target.value)} required />
                        </Form.Group>
                      </Col>
                    </Row>
                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Primer Nombre *</Form.Label>
                          <Form.Control value={primerNombre} onChange={(e)=>setPrimerNombre(e.target.value)} required />
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Primer Apellido *</Form.Label>
                          <Form.Control value={primerApellido} onChange={(e)=>setPrimerApellido(e.target.value)} required />
                        </Form.Group>
                      </Col>
                    </Row>
                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Contraseña *</Form.Label>
                          <Form.Control type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required />
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-3">
                          <Form.Label>Confirmar Contraseña *</Form.Label>
                          <Form.Control type="password" value={confirm} onChange={(e)=>setConfirm(e.target.value)} required />
                        </Form.Group>
                      </Col>
                    </Row>
                    <div className="text-muted small mb-3">El registro público crea cuentas con rol Estudiante.</div>
                    <Button className="w-100" variant="primary" type="submit" disabled={loading}>
                      {loading ? (<><Spinner animation="border" size="sm" className="me-2"/> Registrando...</>) : (<><i className="bi bi-person-plus me-2"></i> Registrarme</>)}
                    </Button>
                  </Form>
                </Card.Body>
              </Card>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
};

export default Signup;