import { useState } from 'react';
import { Container, Row, Col, Card, Form, Button } from 'react-bootstrap';
import api from '../../services/api';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';

const RecuperarPassword = ({ onBack }) => {
  const [tipoUsuario, setTipoUsuario] = useState('estudiante');
  const [documento, setDocumento] = useState('');
  const [motivo, setMotivo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const doc = (documento || '').trim();
    if (!doc) {
      setError('Ingrese su número de documento');
      return;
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
      const endpoint = '/api/usuarios/recuperacion';
      const baseMsg = e?.message ? String(e.message) : 'Error al enviar la solicitud';
      // Si es un fallo de red (fetch abort / CORS / proxy), normalmente es TypeError sin status
      if (e && e.name === 'TypeError') {
        setError(`Error de red: no se pudo conectar con el servidor (${endpoint}). Verifique que el backend esté activo en http://localhost:3001.`);
      } else {
        // Mostrar mensaje de backend incluyendo posible "HTTP <status>"
        setError(`${baseMsg} (${endpoint})`);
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
                  <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
                    {error}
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
    </section>
  );
};

export default RecuperarPassword;