import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Form, Badge } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const GestionPermisos = ({ onBack }) => {
  const [roles, setRoles] = useState([]);
  const [rolSeleccionado, setRolSeleccionado] = useState('');
  const [permisos, setPermisos] = useState([]);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const modulos = [
    { id: 'MOD_PAIS', nombre: 'Países' },
    { id: 'MOD_DEPTO', nombre: 'Departamentos' },
    { id: 'MOD_MUNI', nombre: 'Municipios' },
    { id: 'MOD_PERSONA', nombre: 'Personas' },
    { id: 'MOD_ESTUDIANTE', nombre: 'Estudiantes' },
    { id: 'MOD_DOCENTE', nombre: 'Docentes' },
    { id: 'MOD_MATRICULA', nombre: 'Matrículas' },
    { id: 'MOD_NOTA', nombre: 'Calificaciones' },
    { id: 'MOD_REPORTE', nombre: 'Reportes' },
    { id: 'MOD_USUARIO', nombre: 'Usuarios' },
    { id: 'MOD_ROL', nombre: 'Roles' },
    { id: 'MOD_CONFIG', nombre: 'Configuración' }
  ];

  useEffect(() => {
    cargarRoles();
  }, []);

  useEffect(() => {
    if (rolSeleccionado) {
      cargarPermisos();
    }
  }, [rolSeleccionado]);

  const cargarRoles = async () => {
    try {
      const data = await api.getRoles();
      setRoles(data.filter(r => r.activo === 1));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const cargarPermisos = async () => {
    try {
      const data = await api.getPermisosPorRol(rolSeleccionado);
      setPermisos(data);
    } catch (error) {
      console.error('Error:', error);
      // Inicializar permisos vacíos
      setPermisos(modulos.map(m => ({
        modulo: m.id,
        crear: 0,
        consultar: 0,
        actualizar: 0,
        eliminar: 0,
        retornar: 0
      })));
    }
  };

  const handlePermisoChange = (modulo, permiso) => {
    const nuevosPermisos = [...permisos];
    const index = nuevosPermisos.findIndex(p => p.modulo === modulo);
    
    if (index >= 0) {
      nuevosPermisos[index] = {
        ...nuevosPermisos[index],
        [permiso]: nuevosPermisos[index][permiso] ? 0 : 1
      };
    } else {
      nuevosPermisos.push({
        modulo,
        crear: 0,
        consultar: 0,
        actualizar: 0,
        eliminar: 0,
        retornar: 0,
        [permiso]: 1
      });
    }
    
    setPermisos(nuevosPermisos);
  };

  const getPermisoValue = (modulo, permiso) => {
    const permisoObj = permisos.find(p => p.modulo === modulo);
    return permisoObj ? permisoObj[permiso] : 0;
  };

  const guardarPermisos = async () => {
    if (!rolSeleccionado) {
      setMensaje({ tipo: 'warning', texto: 'Seleccione un rol' });
      return;
    }

    try {
      for (const permiso of permisos) {
        await api.guardarPermiso({
          id_rol: rolSeleccionado,
          ...permiso
        });
      }
      setMensaje({ tipo: 'success', texto: 'Permisos guardados correctamente' });
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    }
  };

  const seleccionarTodos = (permiso) => {
    const nuevosPermisos = modulos.map(m => {
      const permisoExistente = permisos.find(p => p.modulo === m.id) || {
        modulo: m.id,
        crear: 0,
        consultar: 0,
        actualizar: 0,
        eliminar: 0,
        retornar: 0
      };
      
      return {
        ...permisoExistente,
        [permiso]: 1
      };
    });
    
    setPermisos(nuevosPermisos);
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
        <Card.Header className="bg-warning text-dark">
          <Row className="align-items-center">
            <Col>
              <h4 className="mb-0">
                <i className="bi bi-key me-2"></i>
                GESTIÓN DE PERMISOS
              </h4>
            </Col>
            <Col xs="auto">
              <Button variant="dark" size="sm" onClick={onBack}>
                <i className="bi bi-arrow-left me-2"></i>
                VOLVER
              </Button>
            </Col>
          </Row>
        </Card.Header>
        <Card.Body className="p-4">

          <Row className="mb-4">
            <Col md={6}>
              <Form.Group>
                <Form.Label><strong>SELECCIONE ROL</strong></Form.Label>
                <Form.Select
                  size="lg"
                  value={rolSeleccionado}
                  onChange={(e) => setRolSeleccionado(e.target.value)}
                >
                  <option value="">SELECCIONE UN ROL</option>
                  {roles.map(r => (
                    <option key={r.id_rol} value={r.id_rol}>
                      {r.nombre}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6} className="d-flex align-items-end">
              <Button 
                variant="success" 
                className="w-100"
                onClick={guardarPermisos}
                disabled={!rolSeleccionado}
              >
                <i className="bi bi-save me-2"></i>
                GUARDAR PERMISOS
              </Button>
            </Col>
          </Row>

          {rolSeleccionado && (
            <>
              <div className="mb-3 d-flex gap-2">
                <Button 
                  variant="outline-primary" 
                  size="sm"
                  onClick={() => seleccionarTodos('consultar')}
                >
                  <i className="bi bi-check-all me-2"></i>
                  TODOS CONSULTAR
                </Button>
                <Button 
                  variant="outline-success" 
                  size="sm"
                  onClick={() => seleccionarTodos('crear')}
                >
                  <i className="bi bi-check-all me-2"></i>
                  TODOS CREAR
                </Button>
                <Button 
                  variant="outline-warning" 
                  size="sm"
                  onClick={() => seleccionarTodos('actualizar')}
                >
                  <i className="bi bi-check-all me-2"></i>
                  TODOS ACTUALIZAR
                </Button>
                <Button 
                  variant="outline-danger" 
                  size="sm"
                  onClick={() => seleccionarTodos('eliminar')}
                >
                  <i className="bi bi-check-all me-2"></i>
                  TODOS ELIMINAR
                </Button>
              </div>

              <div className="table-responsive">
                <Table bordered hover>
                  <thead className="table-dark">
                    <tr>
                      <th>MÓDULO</th>
                      <th className="text-center">
                        <i className="bi bi-plus-circle me-1"></i>
                        CREAR
                      </th>
                      <th className="text-center">
                        <i className="bi bi-eye me-1"></i>
                        CONSULTAR
                      </th>
                      <th className="text-center">
                        <i className="bi bi-pencil me-1"></i>
                        ACTUALIZAR
                      </th>
                      <th className="text-center">
                        <i className="bi bi-trash me-1"></i>
                        ELIMINAR
                      </th>
                      <th className="text-center">
                        <i className="bi bi-arrow-return-left me-1"></i>
                        RETORNAR
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {modulos.map((modulo) => (
                      <tr key={modulo.id}>
                        <td><strong>{modulo.nombre}</strong></td>
                        <td className="text-center">
                          <Form.Check
                            type="checkbox"
                            checked={getPermisoValue(modulo.id, 'crear') === 1}
                            onChange={() => handlePermisoChange(modulo.id, 'crear')}
                          />
                        </td>
                        <td className="text-center">
                          <Form.Check
                            type="checkbox"
                            checked={getPermisoValue(modulo.id, 'consultar') === 1}
                            onChange={() => handlePermisoChange(modulo.id, 'consultar')}
                          />
                        </td>
                        <td className="text-center">
                          <Form.Check
                            type="checkbox"
                            checked={getPermisoValue(modulo.id, 'actualizar') === 1}
                            onChange={() => handlePermisoChange(modulo.id, 'actualizar')}
                          />
                        </td>
                        <td className="text-center">
                          <Form.Check
                            type="checkbox"
                            checked={getPermisoValue(modulo.id, 'eliminar') === 1}
                            onChange={() => handlePermisoChange(modulo.id, 'eliminar')}
                          />
                        </td>
                        <td className="text-center">
                          <Form.Check
                            type="checkbox"
                            checked={getPermisoValue(modulo.id, 'retornar') === 1}
                            onChange={() => handlePermisoChange(modulo.id, 'retornar')}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}

          {!rolSeleccionado && (
            <Alert variant="info" className="text-center">
              <i className="bi bi-info-circle me-2"></i>
              SELECCIONE UN ROL PARA GESTIONAR SUS PERMISOS
            </Alert>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
};

export default GestionPermisos;