import { useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Modal } from 'react-bootstrap';
import api from '../../services/api';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';

const RecuperarPassword = ({ onBack }) => {
  const [tipoUsuario, setTipoUsuario] = useState('estudiante');
  const [documento, setDocumento] = useState('');
  const [motivo, setMotivo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const validarDocumentoExistente = async () => {
    const doc = (documento || '').trim();
    if (!doc) return;
    try {
      const res = await api.buscarPersonaPorDocumento(doc);
      if (!res?.success || !res?.persona) {
        setError('El número de documento ingresado no está registrado en nuestro sistema. Por favor verifique los datos e intente nuevamente');
      }
    } catch (_) {
      // Ignorar: la verificación final se hace al enviar
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // No limpiar error antes de validar; asegurar que se muestre
    setInfo('');
    const doc = (documento || '').trim();
    if (!doc) {
      setError('Ingrese su número de documento');
      return;
    }
    // Validación previa: documento debe existir
    try {
      const res = await api.buscarPersonaPorDocumento(doc);
      if (!res?.success || !res?.persona) {
        setError('El número de documento ingresado no está registrado en nuestro sistema. Por favor verifique los datos e intente nuevamente');
        return;
      }
    } catch (_) {
      // Ignorar error de red; mostrar mensaje al enviar si falla
    }
    try {
      setLoading(true);
      const data = await api.solicitarRecuperacionPassword({ tipoUsuario, documento: doc, motivo: (motivo || '').trim() || undefined });
      if (data.success) {
        setInfo('Solicitud enviada. Se notificó al administrador.');
        // Regresar al login automáticamente tras mostrar el mensaje
        setTimeout(() => {
          if (onBack) onBack();
        }, 2000);
      } else {
        setError(data.error || 'No se pudo registrar la solicitud');
      }
    } catch (e) {
      // Mensaje amigable y no técnico para fallos de envío/ conexión
      if (e && e.name === 'TypeError') {
        setError('No fue posible procesar la solicitud en este momento. Intente nuevamente más tarde o contacte al administrador.');
      } else {
        setError('No fue posible procesar la solicitud. Intente nuevamente o contacte al administrador.');
      }
      // Log detallado para diagnósticos
      // eslint-disable-next-line no-console
      console.error('Recuperación de contraseña - error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="recovery-page">
      <Container>
        <Row className="min-vh-100 align-items-center">
          <Col xs={12} md={{ span: 8, offset: 2 }} lg={{ span: 6, offset: 3 }}>
            <Card className="shadow border-0">
              <Card.Body className="p-4 p-lg-5">
                <h5 className="mb-3">Recuperación de Contraseña</h5>
                <div className="text-muted small mb-3">Ingrese su número de documento para notificar al administrador.</div>

                {error && (
                  <AutoDismissAlert variant="warning" delay={4000} onClose={() => setError('')}>
                    {error}
                    <div className="mt-2">
                      <Button variant="outline-warning" size="sm" onClick={() => setShowHelp(true)}>
                        <i className="bi bi-life-preserver me-1"></i>
                        Ayuda
                      </Button>
                    </div>
                  </AutoDismissAlert>
                )}

                {info && (
                  <AutoDismissAlert variant="success" delay={4000} onClose={() => setInfo('')}>
                    {info}
                  </AutoDismissAlert>
                )}

                <Form onSubmit={handleSubmit} noValidate action="#" method="post">
                  <Form.Group className="mb-3">
                    <Form.Label>Tipo de usuario</Form.Label>
                    <Form.Select value={tipoUsuario} onChange={(e) => setTipoUsuario(e.target.value)}>
                      <option value="estudiante">Estudiante</option>
                      <option value="docente">Docente</option>
                      <option value="admin">Administrador</option>
                    </Form.Select>
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label>Número de documento</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Ingrese su número de documento"
                      value={documento}
                      onChange={(e) => setDocumento(e.target.value)}
                      onBlur={validarDocumentoExistente}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label>Motivo (opcional)</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      placeholder="Describa brevemente el motivo"
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                    />
                  </Form.Group>

                  <div className="d-flex gap-2">
                    <Button type="button" onClick={handleSubmit} variant="primary" disabled={loading}>
                      {loading ? 'Enviando...' : 'Enviar solicitud'}
                    </Button>
                    {onBack && (
                      <Button type="button" variant="secondary" onClick={onBack}>Volver</Button>
                    )}
                  </div>
                </Form>
              </Card.Body>
            </Card>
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
            Si tu documento no está registrado, puedes contactar soporte o
            verificar tu estado de registro.
          </p>
          <div className="d-flex gap-2 flex-wrap">
            <Button
              variant="secondary"
              onClick={() => {
                setShowHelp(false);
                // Mantenerse en recuperación y mostrar guía
              }}
            >
              <i className="bi bi-question-circle me-1"></i>
              Guía de recuperación
            </Button>
            <Button
              variant="outline-dark"
              onClick={() => {
                setShowHelp(false);
                window.open('mailto:soporte@sistema.local?subject=Verificaci%C3%B3n%20de%20registro&body=Hola%2C%20necesito%20verificar%20mi%20estado%20de%20registro.', '_blank');
              }}
            >
              <i className="bi bi-envelope me-1"></i>
              Contactar soporte
            </Button>
          </div>
        </Modal.Body>
      </Modal>
    </section>
  );
};

export default RecuperarPassword;