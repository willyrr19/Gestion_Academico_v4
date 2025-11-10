import { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Form, Button } from 'react-bootstrap';
import api from '../../services/api';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';

const ResetPassword = ({ onBack }) => {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('token');
      if (t) {
        setToken(t);
      } else {
        setError('Token no encontrado en el enlace');
      }
    } catch (_) {
      setError('No se pudo leer el token del enlace');
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!token) {
      setError('Falta el token de restablecimiento');
      return;
    }
    if (!password || password.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden');
      return;
    }
    try {
      setLoading(true);
      const resp = await api.confirmarResetPassword(token, password);
      if (resp.success) {
        setInfo('Contraseña actualizada. Redirigiendo al login...');
        setTimeout(() => {
          if (onBack) onBack();
        }, 2000);
      } else {
        setError(resp.error || 'No se pudo actualizar la contraseña');
      }
    } catch (e) {
      setError(e.message || 'Error al confirmar el restablecimiento');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="reset-page">
      <Container>
        <Row className="min-vh-100 align-items-center">
          <Col xs={12} md={{ span: 8, offset: 2 }} lg={{ span: 6, offset: 3 }}>
            <Card className="shadow border-0">
              <Card.Body className="p-4 p-lg-5">
                <h5 className="mb-3">Restablecer Contraseña</h5>
                <div className="text-muted small mb-3">Ingrese su nueva contraseña para completar el proceso.</div>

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

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label>Nueva contraseña</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Ingrese su nueva contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label>Confirmar contraseña</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Repita su nueva contraseña"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      required
                    />
                  </Form.Group>

                  <div className="d-flex gap-2">
                    <Button type="submit" variant="primary" disabled={loading || !token}>
                      {loading ? 'Guardando...' : 'Guardar contraseña'}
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

export default ResetPassword;