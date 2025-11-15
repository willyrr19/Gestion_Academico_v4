import { useEffect, useState } from 'react';
import { Container, Card, Table, Button, Spinner, Form, Alert } from 'react-bootstrap';
import api from '../../services/api';

const EstadoBadge = ({ estado }) => {
  const map = {
    nuevo: 'secondary',
    en_proceso: 'warning',
    resuelto: 'success'
  };
  const variant = map[estado] || 'secondary';
  return <span className={`badge bg-${variant}`}>{estado || 'nuevo'}</span>;
};

const SoporteSolicitudes = ({ onBack }) => {
  const [solicitudes, setSolicitudes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargar = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filtroEstado) params.estado = filtroEstado;
      const rows = await api.getSolicitudesSoporte(params);
      setSolicitudes(rows || []);
    } catch (err) {
      setError(err?.message || 'No fue posible obtener solicitudes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const actualizarEstado = async (id, estado) => {
    try {
      await api.actualizarEstadoSoporte(id, estado);
      setMensaje('Estado actualizado');
      await cargar();
    } catch (err) {
      setError(err?.message || 'No fue posible actualizar el estado');
    }
  };

  return (
    <Container className="p-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h5 className="mb-0">Solicitudes de soporte</h5>
          <small className="text-muted">Contactos enviados por los usuarios</small>
        </div>
        <div>
          <Button variant="outline-secondary" size="sm" onClick={onBack}><i className="bi bi-arrow-left me-1"></i> Volver</Button>
        </div>
      </div>

      <Card className="shadow-sm border-0">
        <Card.Header className="bg-white d-flex justify-content-between align-items-center">
          <div className="d-flex align-items-center gap-2">
            <Form.Select
              value={filtroEstado}
              onChange={(e)=>setFiltroEstado(e.target.value)}
              className="form-select form-select-sm"
              style={{ maxWidth: 220 }}
            >
              <option value="">Todos los estados</option>
              <option value="nuevo">Nuevo</option>
              <option value="en_proceso">En proceso</option>
              <option value="resuelto">Resuelto</option>
            </Form.Select>
            <Button variant="outline-primary" size="sm" onClick={cargar} disabled={loading}><i className="bi bi-arrow-repeat me-1"></i> Actualizar</Button>
          </div>
        </Card.Header>
        <Card.Body>
          {error && (<Alert variant="danger" className="py-2" onClose={()=>setError('')} dismissible>{error}</Alert>)}
          {mensaje && (<Alert variant="success" className="py-2" onClose={()=>setMensaje('')} dismissible>{mensaje}</Alert>)}
          {loading ? (
            <div className="text-center p-3"><Spinner animation="border" /></div>
          ) : (
            <Table responsive hover className="mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Fecha</th>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Teléfono</th>
                  <th>Documento</th>
                  <th>Tipo</th>
                  <th>Motivo</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {solicitudes.map((s) => (
                  <tr key={s.id_soporte}>
                    <td>{s.id_soporte}</td>
                    <td>{new Date(s.fecha_creacion).toLocaleString()}</td>
                    <td>{s.nombre || '-'}</td>
                    <td>{s.email || '-'}</td>
                    <td>{s.telefono || '-'}</td>
                    <td>{s.documento || '-'}</td>
                    <td>{s.tipo_usuario || '-'}</td>
                    <td style={{ maxWidth: 280 }}>{s.motivo}</td>
                    <td><EstadoBadge estado={s.estado} /></td>
                    <td className="text-nowrap">
                      <div className="btn-group btn-group-sm" role="group">
                        <Button variant="outline-secondary" onClick={()=>actualizarEstado(s.id_soporte, 'nuevo')}>Nuevo</Button>
                        <Button variant="outline-warning" onClick={()=>actualizarEstado(s.id_soporte, 'en_proceso')}>En proceso</Button>
                        <Button variant="outline-success" onClick={()=>actualizarEstado(s.id_soporte, 'resuelto')}>Resuelto</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!solicitudes.length && (
                  <tr><td colSpan={10} className="text-center text-muted py-3">No hay solicitudes</td></tr>
                )}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
};

export default SoporteSolicitudes;