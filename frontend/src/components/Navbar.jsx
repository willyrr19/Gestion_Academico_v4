import { useEffect, useState } from 'react';
import { Navbar, Nav, Container, NavDropdown, Button } from 'react-bootstrap';
import api from '../services/api';

const NavigationBar = ({ usuario, onLogout, onNavigate }) => {
  // Los hooks deben ejecutarse siempre en el mismo orden, sin early return previo
  const [fotoUrl, setFotoUrl] = useState('');

  useEffect(() => {
    const cargarFoto = async () => {
      if (!usuario?.documento) return;
      try {
        const res = await api.buscarPersonaPorDocumento(usuario.documento);
        if (res?.success && res.persona?.foto_url) {
          setFotoUrl(res.persona.foto_url);
        } else {
          const local = localStorage.getItem(`foto_${usuario.documento}`);
          if (local) setFotoUrl(local);
        }
      } catch (_) {
        const local = localStorage.getItem(`foto_${usuario.documento}`);
        if (local) setFotoUrl(local);
      }
    };
    cargarFoto();

    const onFotoActualizada = (e) => {
      const nueva = e?.detail;
      if (nueva) setFotoUrl(nueva);
    };
    window.addEventListener('foto_estudiante_actualizada', onFotoActualizada);
    return () => window.removeEventListener('foto_estudiante_actualizada', onFotoActualizada);
  }, [usuario?.documento]);

  // Evitar cambiar el orden de hooks entre renders
  if (!usuario) return null;

  return (
    <Navbar expand="lg" className="app-header shadow-sm sticky-top">
      <Container>
        <Navbar.Brand className="brand d-flex align-items-center">
          <div className="brand-mark me-2 d-flex align-items-center justify-content-center">
            <img src="/edusav-crest.jpg" alt="EDUSAV H&W" className="brand-logo" />
          </div>
          <div className="brand-text">
            <div className="brand-title">EDUSAV</div>
            <div className="brand-subtitle">H&amp;W</div>
          </div>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-navbar" />
        <Navbar.Collapse id="main-navbar">
          <Nav className="ms-auto align-items-center">
            {usuario.tipo === 'admin' && (
              <>
                <NavDropdown title="INICIO BÁSICO" id="inicio-dropdown" className="nav-dd">
                  <NavDropdown.Item onClick={() => onNavigate?.('admin-configuracion')}>
                    <i className="bi bi-globe me-2"></i>PAÍSES
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('admin-configuracion')}>
                    <i className="bi bi-map me-2"></i>DEPARTAMENTOS
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('admin-configuracion')}>
                    <i className="bi bi-geo-alt me-2"></i>MUNICIPIOS
                  </NavDropdown.Item>
                  <NavDropdown.Divider />
                  <NavDropdown.Item onClick={() => onNavigate?.('admin-configuracion')}>
                    <i className="bi bi-person-plus me-2"></i>REGISTRAR PERSONAS
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('admin-configuracion')}>
                    <i className="bi bi-building me-2"></i>INSTITUCIONES
                  </NavDropdown.Item>
                </NavDropdown>

                <NavDropdown title="MATRÍCULAS" id="matriculas-dropdown" className="nav-dd">
                  <NavDropdown.Item onClick={() => onNavigate?.('matriculas')}>
                    <i className="bi bi-file-earmark-plus me-2"></i>REGISTRAR MATRÍCULA
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('registrar-estudiante')}>
                    <i className="bi bi-person-badge me-2"></i>REGISTRAR ESTUDIANTE
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('consultas')}>
                    <i className="bi bi-x-circle me-2"></i>CANCELAR MATRÍCULA
                  </NavDropdown.Item>
                </NavDropdown>

                <NavDropdown title="CONSULTAS" id="consultas-dropdown" className="nav-dd">
                  <NavDropdown.Item onClick={() => onNavigate?.('consultas')}>
                    <i className="bi bi-list-check me-2"></i>MATRÍCULAS
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('modificar-notas')}>
                    <i className="bi bi-journal-text me-2"></i>NOTAS POR ESTUDIANTE
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('reportes')}>
                    <i className="bi bi-bar-chart me-2"></i>NOTAS POR GRADO
                  </NavDropdown.Item>
                </NavDropdown>

                <NavDropdown title="REPORTES" id="reportes-dropdown" className="nav-dd">
                  <NavDropdown.Item onClick={() => onNavigate?.('reportes')}>
                    <i className="bi bi-people me-2"></i>ESTUDIANTES MATRICULADOS
                  </NavDropdown.Item>
                  <NavDropdown.Item onClick={() => onNavigate?.('reportes')}>
                    <i className="bi bi-graph-up me-2"></i>RENDIMIENTO ACADÉMICO
                  </NavDropdown.Item>
                </NavDropdown>
              </>
            )}

            <div className="vr mx-3 d-none d-lg-block" style={{height: '28px'}}></div>

            <Nav.Link className="user-chip d-flex align-items-center">
              {fotoUrl ? (
                <img src={fotoUrl} alt="Avatar" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', marginRight: 8, border: '1px solid #adb5bd' }} />
              ) : (
                <i className="bi bi-person-circle me-2"></i>
              )}
              {usuario.nombre}
            </Nav.Link>

            <Button 
              variant="primary"
              size="sm"
              onClick={onLogout}
              className="ms-2 btn-gradient"
            >
              <i className="bi bi-box-arrow-right me-2"></i>
              Cerrar sesión
            </Button>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default NavigationBar;
