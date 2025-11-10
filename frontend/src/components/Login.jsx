import { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import api from '../services/api';
import AutoDismissAlert from './common/AutoDismissAlert.jsx';

const Login = ({ onLogin, onNavigate, fixedTipo }) => {
  const [documento, setDocumento] = useState('');
  const [password, setPassword] = useState('');
  const [tipoUsuario, setTipoUsuario] = useState(fixedTipo || 'estudiante');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = await api.login(documento, password, tipoUsuario);
      if (data.success) {
        onLogin(data.usuario);
      } else {
        const msgPorRol = {
          estudiante: `No se encontró estudiante activo con documento ${documento}. Verifique el número exacto registrado.`,
          docente: `No se encontró docente activo con documento ${documento}. Verifique estado y documento.`,
          admin: `No se encontró administrador activo con documento/usuario '${documento}'. Verifique rol y estado.`
        };
        setError(data.message || msgPorRol[tipoUsuario] || 'Credenciales incorrectas');
      }
    } catch (err) {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = () => {
    onNavigate?.('recuperar-password');
  };

  return (
    <section className="login-page">
      <Container>
        <Row className="min-vh-100 align-items-center">
          {/* Panel de marca / hero */}
          <Col lg={6} className="d-none d-lg-block">
            <div className="login-hero p-5">
              <div className="d-flex align-items-center mb-4">
                <div className="brand-mark me-3 d-flex align-items-center justify-content-center">
                  <i className="bi bi-mortarboard-fill"></i>
                </div>
                <div>
                  <div className="brand-title">EduAnalytics</div>
                  <div className="brand-subtitle">Sistema de Gestión Educativa</div>
                </div>
              </div>
              <h2 className="hero-title">Tu campus, organizado y a un clic</h2>
              <p className="hero-sub text-muted mb-4">
                Administra matrículas, rendimiento académico y reportes con una experiencia moderna,
                rápida y segura.
              </p>
              <div className="hero-bullets">
                <div className="bullet"><i className="bi bi-shield-check me-2"></i> Seguridad y control de accesos</div>
                <div className="bullet"><i className="bi bi-graph-up-arrow me-2"></i> Analítica y reportes en tiempo real</div>
                <div className="bullet"><i className="bi bi-people me-2"></i> Gestión integrada de estudiantes y docentes</div>
              </div>
            </div>
          </Col>

          {/* Card de acceso */}
          <Col xs={12} lg={6} className="px-4 px-lg-5">
            <div className="login-card-wrapper mx-auto">
              <Card className="login-card shadow-lg border-0">
                <Card.Body className="p-4 p-lg-5">
                  <div className="text-center mb-4">
                    <div className="brand-mark me-2 d-inline-flex align-items-center justify-content-center">
                      <i className="bi bi-mortarboard-fill"></i>
                    </div>
                    <div className="d-inline-block align-middle text-start ms-2">
                      <div className="brand-title">EduAnalytics</div>
                      <div className="brand-subtitle">Acceso a la plataforma</div>
                    </div>
                  </div>

                  {error && (
                    <AutoDismissAlert
                      variant="danger"
                      delay={4000}
                      onClose={() => setError('')}
                    >
                      <i className="bi bi-exclamation-triangle me-2"></i>
                      {error}
                    </AutoDismissAlert>
                  )}

                  {info && (
                    <AutoDismissAlert
                      variant="success"
                      delay={4000}
                      onClose={() => setInfo('')}
                    >
                      <i className="bi bi-check-circle me-2"></i>
                      {info}
                    </AutoDismissAlert>
                  )}

                  <Form onSubmit={handleSubmit}>
                    {!fixedTipo && (
                      <Form.Group className="mb-3">
                        <Form.Label>Tipo de usuario</Form.Label>
                        <Form.Select 
                          value={tipoUsuario}
                          onChange={(e) => setTipoUsuario(e.target.value)}
                          size="lg"
                        >
                          <option value="estudiante">Estudiante</option>
                          <option value="docente">Docente</option>
                          <option value="admin">Administrador</option>
                        </Form.Select>
                      </Form.Group>
                    )}

                    <Form.Group className="mb-3">
                      <Form.Label>Número de documento</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="Ingrese su número de documento"
                        value={documento}
                        onChange={(e) => setDocumento(e.target.value)}
                        required
                        size="lg"
                      />
                    </Form.Group>

                    <Form.Group className="mb-4">
                      <Form.Label>Contraseña</Form.Label>
                      <Form.Control
                        type="password"
                        placeholder="Ingrese su contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        size="lg"
                      />
                    </Form.Group>

                    <Button 
                      variant="primary" 
                      type="submit" 
                      size="lg"
                      className="w-100 btn-gradient"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Spinner animation="border" size="sm" className="me-2" />
                          Ingresando...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-box-arrow-in-right me-2"></i>
                          Ingresar
                        </>
                      )}
                    </Button>
                  </Form>

                  <div className="mt-3 text-center d-flex flex-column gap-1">
                    {!fixedTipo && (
                      <div className="small text-muted">Acceso directo por rol</div>
                    )}
                    {!fixedTipo && (
                      <div className="d-flex justify-content-center gap-2 flex-wrap">
                        <Button variant="outline-primary" size="sm" onClick={() => onNavigate?.('login-estudiante')}>Estudiante</Button>
                        <Button variant="outline-secondary" size="sm" onClick={() => onNavigate?.('login-docente')}>Docente</Button>
                        <Button variant="outline-dark" size="sm" onClick={() => onNavigate?.('login-admin')}>Administrador</Button>
                      </div>
                    )}
                    <Button variant="link" className="text-decoration-none" onClick={handleRecovery}>
                      ¿Olvidaste tu contraseña? Recuperar acceso
                    </Button>
                  </div>
                  <div className="mt-2 text-center text-muted small">
                    © {new Date().getFullYear()} EduAnalytics · Todos los derechos reservados
                  </div>
                </Card.Body>
              </Card>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  );
};

export default Login;