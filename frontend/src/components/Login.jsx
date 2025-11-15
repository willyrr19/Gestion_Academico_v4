import { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner, Modal } from 'react-bootstrap';
import api from '../services/api';
import AutoDismissAlert from './common/AutoDismissAlert.jsx';

const Login = ({ onLogin, onNavigate, fixedTipo }) => {
  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [tipoUsuario, setTipoUsuario] = useState(fixedTipo || 'admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorDetail, setErrorDetail] = useState(null);
  const [info, setInfo] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [supportForm, setSupportForm] = useState({ nombre: '', email: '', telefono: '', documento: '', motivo: '', mensaje: '' });
  const [supportSending, setSupportSending] = useState(false);
  const [supportError, setSupportError] = useState('');
  const [supportInfo, setSupportInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const sanitizeIdentifier = (raw) => {
    const val = String(raw || '').trim();
    // Remover caracteres potencialmente peligrosos
    return val.replace(/[<>"'`]/g, '').slice(0, 100);
  };

  const validarIdentificador = () => {
    const val = sanitizeIdentifier(identificador);
    return !!val;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorDetail(null);
    const docOk = validarIdentificador();
    if (!docOk) {
      setError('Ingrese su usuario o número de documento');
      setLoading(false);
      return;
    }
    if (!(password || '').trim()) {
      setError('Ingrese su contraseña');
      setLoading(false);
      return;
    }

    try {
      const data = await api.login(sanitizeIdentifier(identificador), password);
      if (data.success) {
        if (data.token && typeof api.setToken === 'function') {
          api.setToken(data.token);
        }
        onLogin(data.usuario);
      } else {
        // Preferir estructura detallada si el backend la envía
        if (data.title || data.error || data.solutions) {
          setError('');
          setErrorDetail({
            title: data.title || 'Error de autenticación',
            error: data.error || data.message || 'No se pudo iniciar sesión.',
            solutions: Array.isArray(data.solutions) ? data.solutions : [
              'Verificar credenciales',
              'Contactar al administrador'
            ]
          });
        } else {
          const mensajes = {
            no_existe: 'El usuario no está registrado en nuestro sistema. Por favor verifique sus credenciales o regístrese si es nuevo',
            incorrectas: 'Las credenciales ingresadas son incorrectas.',
            inactivo: 'La cuenta está desactivada.',
            no_registrado: 'Perfil no autorizado. Está intentando acceder a una cuenta que no corresponde a sus credenciales',
            perfil_no_autorizado: 'Perfil no autorizado. Está intentando acceder a una cuenta que no corresponde a sus credenciales'
          };
          setError(data.message || mensajes[data.code] || 'No se pudo iniciar sesión.');
        }
      }
    } catch (err) {
      if (err && (err.name === 'TypeError' || err.name === 'NetworkError')) {
        setError('');
        setErrorDetail({
          title: 'No fue posible iniciar sesión',
          error: 'Estamos teniendo dificultades para procesar su acceso en este momento.',
          solutions: [
            'Intentar nuevamente más tarde',
            'Si el problema persiste, contactar al administrador'
          ],
          variant: 'warning'
        });
      } else {
        setError(err?.message || 'No fue posible iniciar sesión. Intente nuevamente.');
      }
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
        <Row className="min-vh-100 align-items-center justify-content-center">

          {/* Card de acceso */}
          <Col xs={12} className="px-4 px-lg-5">
            <div className="login-card-wrapper mx-auto">
              <Card className="login-card shadow-lg border-0">
                <Card.Body className="p-4 p-lg-5">
                  <div className="text-center mb-4">
                    <img src={'/edusav-crest.jpg'} alt="EDUSAV H&W" className="brand-banner-sm" />
                  </div>

                  {(errorDetail || error) && (
                    <AutoDismissAlert
                      variant={errorDetail?.variant || 'danger'}
                      delay={4000}
                      onClose={() => { setError(''); setErrorDetail(null); }}
                    >
                      <i className="bi bi-exclamation-triangle me-2"></i>
                      {errorDetail ? (
                        <div>
                          <div className="fw-bold mb-1">{errorDetail.title || 'Error'}</div>
                          <div>{errorDetail.error}</div>
                          {Array.isArray(errorDetail.solutions) && errorDetail.solutions.length > 0 && (
                            <ul className="mt-2 mb-0">
                              {errorDetail.solutions.map((s, idx) => (<li key={idx}>{s}</li>))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <span>{error}</span>
                      )}
                      <div className="mt-2">
                        <Button variant="outline-danger" size="sm" onClick={() => setShowHelp(true)}>
                          <i className="bi bi-life-preserver me-1"></i>
                          Ayuda
                        </Button>
                      </div>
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

                    <Form.Group className="mb-3">
                      <Form.Label>Usuario o Número de Documento</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="Ingrese su usuario o número de documento"
                        value={identificador}
                        onChange={(e) => setIdentificador(e.target.value)}
                        required
                        size="lg"
                        autoComplete="username"
                      />
                    </Form.Group>

                    <Form.Group className="mb-4">
                      <Form.Label>Contraseña</Form.Label>
                      <div className="position-relative">
                        <Form.Control
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Ingrese su contraseña"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          size="lg"
                        />
                        <Button
                          type="button"
                          variant="outline-secondary"
                          size="sm"
                          className="position-absolute top-50 end-0 translate-middle-y me-2"
                          onClick={() => setShowPassword(v => !v)}
                          aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        >
                          <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                        </Button>
                      </div>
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
                    <Button variant="link" className="text-decoration-none" onClick={handleRecovery}>
                      ¿Olvidaste tu contraseña? Recuperar acceso
                    </Button>
                  </div>
                  <div className="mt-2 text-center text-muted small">
                    © {new Date().getFullYear()} EDUSAV H&W · Todos los derechos reservados
                  </div>
                </Card.Body>
              </Card>
            </div>
          </Col>
        </Row>
      </Container>

      {/* Modal de ayuda / soporte */}
      <Modal show={showHelp} onHide={() => setShowHelp(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>¿Necesitas ayuda?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-3">
            Si tu documento no está registrado, puedes contactar al soporte
            o verificar tu estado de registro.
          </p>
          <div className="d-flex gap-2 flex-wrap">
            <Button
              variant="secondary"
              onClick={() => {
                setShowHelp(false);
                onNavigate?.('recuperar-password');
              }}
            >
              <i className="bi bi-question-circle me-1"></i>
              Recuperar acceso
            </Button>
            <Button
              variant="outline-dark"
              onClick={() => {
                setShowHelp(false);
                setShowSupport(true);
              }}
            >
              <i className="bi bi-envelope me-1"></i>
              Contactar soporte
            </Button>
          </div>
        </Modal.Body>
      </Modal>

      {/* Modal de contacto soporte */}
      <Modal show={showSupport} onHide={() => setShowSupport(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Contactar soporte técnico</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {supportError && (
            <Alert variant="danger" className="py-2">{supportError}</Alert>
          )}
          {supportInfo && (
            <Alert variant="success" className="py-2">{supportInfo}</Alert>
          )}
          <Form onSubmit={async (e) => {
            e.preventDefault();
            setSupportError('');
            setSupportInfo('');
            const { nombre, email, telefono, documento: documentoSoporte, motivo, mensaje } = supportForm;
            if (!motivo || String(motivo).trim().length === 0) {
              setSupportError('Por favor ingrese el motivo de contacto');
              return;
            }
            setSupportSending(true);
            try {
              const payload = { nombre, email, telefono, documento: documentoSoporte, motivo, mensaje, tipo_usuario: fixedTipo || tipoUsuario };
              const r = await api.enviarContactoSoporte(payload);
              setSupportInfo(r?.message || 'Solicitud enviada correctamente. Nuestro equipo se comunicará contigo.');
              setSupportForm({ nombre: '', email: '', telefono: '', documento: '', motivo: '', mensaje: '' });
            } catch (err) {
              setSupportError(err?.message || 'No fue posible enviar la solicitud');
            } finally {
              setSupportSending(false);
            }
          }}>
            <Form.Group className="mb-2">
              <Form.Label>Nombre</Form.Label>
              <Form.Control value={supportForm.nombre} onChange={(e)=>setSupportForm({...supportForm, nombre:e.target.value})} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={supportForm.email} onChange={(e)=>setSupportForm({...supportForm, email:e.target.value})} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>Teléfono</Form.Label>
              <Form.Control value={supportForm.telefono} onChange={(e)=>setSupportForm({...supportForm, telefono:e.target.value})} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>Número de documento *</Form.Label>
              <Form.Control value={supportForm.documento} onChange={(e)=>setSupportForm({...supportForm, documento:e.target.value})} required />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label>Motivo *</Form.Label>
              <Form.Control as="textarea" rows={2} value={supportForm.motivo} onChange={(e)=>setSupportForm({...supportForm, motivo:e.target.value})} required />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Mensaje</Form.Label>
              <Form.Control as="textarea" rows={3} value={supportForm.mensaje} onChange={(e)=>setSupportForm({...supportForm, mensaje:e.target.value})} />
            </Form.Group>
            <div className="d-flex justify-content-end gap-2">
              <Button variant="secondary" onClick={()=>setShowSupport(false)} disabled={supportSending}>Cancelar</Button>
              <Button variant="primary" type="submit" disabled={supportSending}>
                {supportSending ? (<><Spinner size="sm" animation="border" className="me-2"/>Enviando...</>) : (<><i className="bi bi-send me-1"></i> Enviar</>)}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </section>
  );
};

export default Login;
