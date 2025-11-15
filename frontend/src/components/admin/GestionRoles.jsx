import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Form, Modal, Badge, Alert } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const GestionRoles = ({ onBack }) => {
  const [roles, setRoles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [rolSeleccionado, setRolSeleccionado] = useState(null);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  
  const [formData, setFormData] = useState({
    nombre: '',
    activo: 1
  });

  useEffect(() => {
    cargarRoles();
  }, []);

  const cargarRoles = async () => {
    try {
      const data = await api.getRoles();
      setRoles(data);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const abrirModalNuevo = () => {
    setModoEdicion(false);
    setFormData({ nombre: '', activo: 1 });
    setShowModal(true);
  };

  const abrirModalEditar = (rol) => {
    setModoEdicion(true);
    setRolSeleccionado(rol);
    setFormData({
      nombre: rol.nombre,
      activo: rol.activo
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modoEdicion) {
        await api.actualizarRol(rolSeleccionado.id_rol, formData);
        setMensaje({ tipo: 'success', texto: 'Rol actualizado correctamente' });
      } else {
        await api.crearRol(formData);
        setMensaje({ tipo: 'success', texto: 'Rol creado correctamente' });
      }
      setShowModal(false);
      cargarRoles();
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    }
  };

  const eliminarRol = async (id) => {
    if (window.confirm('¿Está seguro de eliminar este rol?')) {
      try {
        await api.eliminarRol(id);
        setMensaje({ tipo: 'success', texto: 'Rol eliminado correctamente' });
        cargarRoles();
      } catch (error) {
        setMensaje({ tipo: 'danger', texto: error.message });
      }
    }
  };

  return (
    <Container className="mt-4 fade-in">
      {mensaje.texto && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            left: 0,
            right: 0,
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none'
          }}
        >
          <div style={{ maxWidth: 640, width: '100%', pointerEvents: 'auto' }}>
            <AutoDismissAlert
              variant={mensaje.tipo || 'info'}
              delay={4000}
              onClose={() => setMensaje({ tipo: '', texto: '' })}
            >
              {mensaje.texto}
            </AutoDismissAlert>
          </div>
        </div>
      )}
      <Card className="shadow-lg border-0">
        <Card.Header className="bg-secondary text-white">
          <Row className="align-items-center">
            <Col>
              <h4 className="mb-0">
                <i className="bi bi-shield-lock me-2"></i>
                GESTIÓN DE ROLES
              </h4>
            </Col>
            <Col xs="auto">
              <Button variant="light" size="sm" onClick={onBack} className="me-2">
                <i className="bi bi-arrow-left me-2"></i>
                VOLVER
              </Button>
              <Button variant="success" size="sm" onClick={abrirModalNuevo}>
                <i className="bi bi-plus-circle me-2"></i>
                NUEVO ROL
              </Button>
            </Col>
          </Row>
        </Card.Header>
        <Card.Body className="p-4">

          <Table striped bordered hover responsive>
            <thead className="table-dark">
              <tr>
                <th>ID</th>
                <th>NOMBRE DEL ROL</th>
                <th className="text-center">ESTADO</th>
                <th className="text-center">FECHA CREACIÓN</th>
                <th className="text-center">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((rol) => (
                <tr key={rol.id_rol}>
                  <td>{rol.id_rol}</td>
                  <td><strong>{rol.nombre}</strong></td>
                  <td className="text-center">
                    <Badge bg={rol.activo ? 'success' : 'danger'}>
                      {rol.activo ? 'ACTIVO' : 'INACTIVO'}
                    </Badge>
                  </td>
                  <td className="text-center">
                    {new Date(rol.fecha_creacion).toLocaleDateString('es-CO')}
                  </td>
                  <td className="text-center">
                    <Button 
                      variant="warning" 
                      size="sm" 
                      className="me-1"
                      onClick={() => abrirModalEditar(rol)}
                    >
                      <i className="bi bi-pencil"></i>
                    </Button>
                    <Button 
                      variant="danger" 
                      size="sm"
                      onClick={() => eliminarRol(rol.id_rol)}
                    >
                      <i className="bi bi-trash"></i>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      {/* Modal para crear/editar rol */}
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton className="bg-secondary text-white">
          <Modal.Title>
            <i className="bi bi-shield-plus me-2"></i>
            {modoEdicion ? 'EDITAR ROL' : 'NUEVO ROL'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>NOMBRE DEL ROL *</Form.Label>
              <Form.Control
                type="text"
                placeholder="Ej: Coordinador, Secretaria, etc."
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>ESTADO</Form.Label>
              <Form.Select
                value={formData.activo}
                onChange={(e) => setFormData({ ...formData, activo: parseInt(e.target.value) })}
              >
                <option value={1}>ACTIVO</option>
                <option value={0}>INACTIVO</option>
              </Form.Select>
            </Form.Group>

            <div className="d-grid gap-2 d-md-flex justify-content-md-end">
              <Button variant="secondary" onClick={() => setShowModal(false)}>
                <i className="bi bi-x-circle me-2"></i>
                CANCELAR
              </Button>
              <Button variant="success" type="submit">
                <i className="bi bi-save me-2"></i>
                {modoEdicion ? 'ACTUALIZAR' : 'GUARDAR'}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default GestionRoles;