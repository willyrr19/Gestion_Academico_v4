import { useEffect, useState } from 'react';
import { Nav } from 'react-bootstrap';
import api from '../../services/api';

const AdminSidebar = ({ onNavigate }) => {
  const [hasPendingRecup, setHasPendingRecup] = useState(false);

  useEffect(() => {
    let timer = null;
    const cargarPendientes = async () => {
      try {
        const data = await api.getRecuperacionesPassword({ estado: 'pendiente', limit: 1 });
        setHasPendingRecup(Array.isArray(data) && data.length > 0);
      } catch (_) {
        // Si falla, conservar último estado para no parpadear
      }
    };
    cargarPendientes();
    timer = setInterval(cargarPendientes, 30000);
    return () => { if (timer) clearInterval(timer); };
  }, []);

  return (
    <div className="admin-sidebar bg-light border-end">
      <div className="p-3 border-bottom">
        <div className="fw-bold">EduAnalytics</div>
        <small className="text-muted">Panel Administrador</small>
      </div>
      <Nav className="flex-column p-2">
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('dashboard-admin')} className="text-dark">
            <i className="bi bi-speedometer2 me-2"></i> Dashboard Principal
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('matriculas')} className="text-dark">
            <i className="bi bi-file-earmark-text me-2"></i> Matrículas
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('consultas')} className="text-dark">
            <i className="bi bi-search me-2"></i> Consultas
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('admin-usuarios')} className="text-dark">
            <i className="bi bi-people me-2"></i> Usuarios
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('admin-soporte')} className="text-dark">
            <i className="bi bi-life-preserver me-2"></i> Soporte
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('admin-recuperaciones')} className="text-dark">
            <i className="bi bi-key me-2"></i> Recuperaciones
            <span
              className={`status-dot ms-2 ${hasPendingRecup ? 'bg-danger' : 'bg-success'}`}
              aria-label={hasPendingRecup ? 'Hay solicitudes de recuperación pendientes' : 'Sin solicitudes pendientes'}
              title={hasPendingRecup ? 'Hay solicitudes pendientes' : 'Sin pendientes'}
            ></span>
          </Nav.Link>
        </Nav.Item>
        <Nav.Item className="mb-2">
          <Nav.Link onClick={() => onNavigate?.('admin-configuracion')} className="text-dark">
            <i className="bi bi-gear me-2"></i> Configuración
          </Nav.Link>
        </Nav.Item>
      </Nav>
      <div className="mt-auto p-3 small text-muted">
        <div><i className="bi bi-thermometer-half me-2"></i> Temperatura aula: 24°C</div>
      </div>
    </div>
  );
};

export default AdminSidebar;