import { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Form, Modal, Badge, Alert, InputGroup, Pagination } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const GestionUsuarios = ({ onBack }) => {
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [reenviandoMap, setReenviandoMap] = useState({});
  const [verificacionPersona, setVerificacionPersona] = useState('');
  const [verifLoading, setVerifLoading] = useState(false);
  const [usuarioAsociado, setUsuarioAsociado] = useState({ existe: null, username: '', checking: false });
  const [personaInfo, setPersonaInfo] = useState({ primer_nombre: '', primer_apellido: '' });
  
  const [formData, setFormData] = useState({
    id_rol: '',
    roles: [],
    id_persona: '',
    username: '',
    password: '',
    activo: 1
  });

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [usuariosData, rolesData] = await Promise.all([
        api.getUsuarios(),
        api.getRoles()
      ]);
      setUsuarios(usuariosData);
      setRoles(rolesData.filter(r => r.activo === 1));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const abrirModalNuevo = () => {
    setModoEdicion(false);
    setFormData({
      id_rol: '',
      roles: [],
      id_persona: '',
      username: '',
      password: '',
      activo: 1
    });
    setShowModal(true);
  };

  const abrirModalEditar = (usuario) => {
    setModoEdicion(true);
    setUsuarioSeleccionado(usuario);
    setFormData({
      id_rol: usuario.id_rol,
      roles: Array.isArray(usuario.roles) && usuario.roles.length 
        ? usuario.roles.map(r => r.id_rol) 
        : (usuario.id_rol ? [usuario.id_rol] : []),
      id_persona: usuario.id_persona,
      username: usuario.username,
      password: '',
      activo: usuario.activo
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Asegurar rol principal por compatibilidad
      const payload = { ...formData };
      if (!payload.id_rol && Array.isArray(payload.roles) && payload.roles.length) {
        payload.id_rol = payload.roles[0];
      }
      if (modoEdicion) {
        await api.actualizarUsuario(usuarioSeleccionado.id_usuario, payload);
        setMensaje({ tipo: 'success', texto: 'Usuario actualizado correctamente' });
      } else {
        await api.crearUsuario(payload);
        setMensaje({ tipo: 'success', texto: 'Usuario creado correctamente' });
      }
      setShowModal(false);
      cargarDatos();
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    }
  };

  const cambiarEstado = async (id, estadoActual) => {
    try {
      await api.cambiarEstadoUsuario(id, !estadoActual);
      setMensaje({ 
        tipo: 'success', 
        texto: `Usuario ${!estadoActual ? 'activado' : 'desactivado'} correctamente` 
      });
      cargarDatos();
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message });
    }
  };

  const eliminarUsuario = async (id) => {
    if (!window.confirm('¿Confirma eliminar este usuario? Esta acción no se puede deshacer.')) return;
    try {
      await api.eliminarUsuario(id);
      setMensaje({ tipo: 'success', texto: 'Usuario eliminado correctamente' });
      cargarDatos();
    } catch (error) {
      setMensaje({ tipo: 'danger', texto: error.message || 'No se pudo eliminar el usuario' });
    }
  };

  const usuariosFiltrados = usuarios.filter(u =>
    u.username?.toLowerCase().includes(busqueda.toLowerCase()) ||
    u.nombre_completo?.toLowerCase().includes(busqueda.toLowerCase()) ||
    u.numero_identificacion?.includes(busqueda)
  );

  const totalPaginas = Math.max(1, Math.ceil(usuariosFiltrados.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * porPagina;
  const usuariosPaginados = usuariosFiltrados.slice(inicio, inicio + porPagina);

  useEffect(() => {
    // Reiniciar a la primera página cuando cambia la búsqueda o el tamaño de página
    setPagina(1);
  }, [busqueda, porPagina]);

  const verificarOCrearPersona = async () => {
    const doc = formData.id_persona?.trim();
    if (!doc) { setMensaje({ tipo: 'warning', texto: 'Ingrese un documento para verificar' }); return; }
    try {
      setVerifLoading(true);
      setVerificacionPersona('');
      setUsuarioAsociado({ existe: null, username: '', checking: true });
      const res = await api.buscarPersonaPorDocumento(doc);
      if (res?.success && res.persona) {
        const nombre = `${res.persona.primer_nombre || ''} ${res.persona.primer_apellido || ''}`.trim();
        const email = res.persona.email ? ` | Email: ${res.persona.email}` : ' | Sin email registrado';
        setVerificacionPersona(`Persona encontrada: ${nombre}${email}`);
        setPersonaInfo({
          primer_nombre: res.persona.primer_nombre || '',
          primer_apellido: res.persona.primer_apellido || ''
        });
        setMensaje({ tipo: 'success', texto: `Persona encontrada: ${nombre}` });
        try {
          const respU = await api.getUsuarioPorPersona(res.persona.id_persona);
          const usuarios = Array.isArray(respU?.usuarios) ? respU.usuarios : [];
          if (usuarios.length > 0) {
            setUsuarioAsociado({ existe: true, username: usuarios[0]?.username || '', checking: false });
          } else {
            setUsuarioAsociado({ existe: false, username: '', checking: false });
          }
        } catch (e) {
          // Si no existe usuario o 404, mostrar "Sin usuario registrado"
          setUsuarioAsociado({ existe: false, username: '', checking: false });
        }
      } else {
        const nombre = window.prompt('No existe. Ingrese PRIMER NOMBRE:');
        if (!nombre) { setVerificacionPersona('Verificación cancelada'); return; }
        const apellido = window.prompt('Ingrese PRIMER APELLIDO:');
        if (!apellido) { setVerificacionPersona('Verificación cancelada'); return; }
        await api.crearPersona({ numero_identificacion: doc, primer_nombre: nombre, primer_apellido: apellido });
        setVerificacionPersona(`Persona creada con documento ${doc}`);
        setPersonaInfo({ primer_nombre: nombre || '', primer_apellido: apellido || '' });
        setMensaje({ tipo: 'success', texto: 'Persona creada con documento ' + doc });
        // Recién creada, no tendrá usuario
        setUsuarioAsociado({ existe: false, username: '', checking: false });
      }
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
      setVerificacionPersona('Error: ' + (err.message || 'Verificación fallida'));
      setUsuarioAsociado({ existe: null, username: '', checking: false });
    } finally {
      setVerifLoading(false);
    }
  };

  // Verificación en tiempo real al cambiar el documento (solo en creación)
  useEffect(() => {
    if (modoEdicion) return;
    const doc = formData.id_persona?.trim();
    if (!doc) { 
      setUsuarioAsociado({ existe: null, username: '', checking: false }); 
      setPersonaInfo({ primer_nombre: '', primer_apellido: '' });
      return; 
    }
    setUsuarioAsociado((s) => ({ ...s, checking: true }));
    const handle = setTimeout(async () => {
      try {
        const res = await api.buscarPersonaPorDocumento(doc);
        if (res?.success && res.persona?.id_persona) {
          setPersonaInfo({
            primer_nombre: res.persona.primer_nombre || '',
            primer_apellido: res.persona.primer_apellido || ''
          });
          try {
            const respU = await api.getUsuarioPorPersona(res.persona.id_persona);
            const usuarios = Array.isArray(respU?.usuarios) ? respU.usuarios : [];
            if (usuarios.length > 0) {
              setUsuarioAsociado({ existe: true, username: usuarios[0]?.username || '', checking: false });
            } else {
              setUsuarioAsociado({ existe: false, username: '', checking: false });
            }
          } catch (e) {
            setUsuarioAsociado({ existe: false, username: '', checking: false });
          }
        } else {
          setUsuarioAsociado({ existe: false, username: '', checking: false });
          setPersonaInfo({ primer_nombre: '', primer_apellido: '' });
        }
      } catch (e) {
        setUsuarioAsociado({ existe: null, username: '', checking: false });
        setPersonaInfo({ primer_nombre: '', primer_apellido: '' });
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [formData.id_persona, modoEdicion]);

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
        <Card.Header className="bg-primary text-white">
          <Row className="align-items-center">
            <Col>
              <h4 className="mb-0">
                <i className="bi bi-people me-2"></i>
                GESTIÓN DE USUARIOS
              </h4>
            </Col>
            <Col xs="auto">
              <Button variant="light" size="sm" onClick={onBack} className="me-2">
                <i className="bi bi-arrow-left me-2"></i>
                VOLVER
              </Button>
              <Button variant="success" size="sm" onClick={abrirModalNuevo}>
                <i className="bi bi-person-plus me-2"></i>
                NUEVO USUARIO
              </Button>
            </Col>
          </Row>
        </Card.Header>
        <Card.Body className="p-4">

          <Row className="mb-3">
            <Col md={6}>
              <InputGroup>
                <InputGroup.Text>
                  <i className="bi bi-search"></i>
                </InputGroup.Text>
                <Form.Control
                  type="text"
                  placeholder="Buscar por usuario, nombre o documento..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </InputGroup>
            </Col>
            <Col md={6} className="text-end">
              <div className="d-flex justify-content-end align-items-center gap-2">
                <Form.Select size="sm" style={{ width: 'auto' }} value={porPagina} onChange={(e) => setPorPagina(Number(e.target.value))}>
                  <option value={5}>5 por página</option>
                  <option value={10}>10 por página</option>
                  <option value={20}>20 por página</option>
                  <option value={50}>50 por página</option>
                </Form.Select>
                <Badge bg="info" className="p-2">
                  TOTAL: {usuariosFiltrados.length}
                </Badge>
              </div>
            </Col>
          </Row>

          <div className="table-responsive">
            <Table striped bordered hover>
              <thead className="table-dark">
                <tr>
                  <th>ID</th>
                  <th>USUARIO</th>
                  <th>NOMBRE COMPLETO</th>
                  <th>DOCUMENTO</th>
                  <th>ROL</th>
                  <th className="text-center">ESTADO</th>
                  <th className="text-center">ÚLTIMO ACCESO</th>
                  <th className="text-center">ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {usuariosPaginados.map((usuario) => (
                  <tr key={usuario.id_usuario}>
                    <td>{usuario.id_usuario}</td>
                    <td>
                      <strong>
                        <i className="bi bi-person-circle me-2"></i>
                        {usuario.username}
                      </strong>
                    </td>
                    <td>{usuario.nombre_completo}</td>
                    <td>{usuario.numero_identificacion}</td>
                    <td>
                      {Array.isArray(usuario.roles) && usuario.roles.length ? (
                        usuario.roles.map((r, idx) => (
                          <Badge key={`${usuario.id_usuario}-rol-${r.id_rol}-${idx}`} bg="secondary" className="me-1">
                            {r.nombre}
                          </Badge>
                        ))
                      ) : (
                        <Badge bg="secondary">{usuario.rol}</Badge>
                      )}
                    </td>
                    <td className="text-center">
                      <Badge bg={usuario.activo ? 'success' : 'danger'}>
                        {usuario.activo ? 'ACTIVO' : 'INACTIVO'}
                      </Badge>
                    </td>
                    <td className="text-center">
                      {usuario.fecha_ultimo_acceso 
                        ? new Date(usuario.fecha_ultimo_acceso).toLocaleString('es-CO')
                        : 'Nunca'
                      }
                    </td>
                    <td className="text-center">
                      <Button 
                        variant="warning" 
                        size="sm" 
                        className="me-1"
                        onClick={() => abrirModalEditar(usuario)}
                      >
                        <i className="bi bi-pencil"></i>
                      </Button>
                      <Button 
                        variant={usuario.activo ? 'danger' : 'success'} 
                        size="sm"
                        onClick={() => cambiarEstado(usuario.id_usuario, usuario.activo)}
                      >
                        <i className={`bi ${usuario.activo ? 'bi-x-circle' : 'bi-check-circle'}`}></i>
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        className="ms-1"
                        title="Eliminar usuario"
                        onClick={() => eliminarUsuario(usuario.id_usuario)}
                      >
                        <i className="bi bi-trash"></i>
                      </Button>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        className="ms-1"
                        title="Reenviar credenciales"
                        disabled={!!reenviandoMap[usuario.id_usuario]}
                        onClick={async () => {
                          setReenviandoMap((m) => ({ ...m, [usuario.id_usuario]: true }));
                          try {
                            const payload = usuario.username 
                              ? { username: usuario.username } 
                              : { documento: usuario.numero_identificacion };
                            const r = await api.enviarCredencialesUsuario(payload);
                            setMensaje({ tipo: 'success', texto: 'Credenciales enviadas. ' + (r.previewUrl ? 'Vista previa disponible.' : '') });
                          } catch (err) {
                            setMensaje({ tipo: 'danger', texto: err.message || 'No fue posible enviar credenciales' });
                          } finally {
                            setReenviandoMap((m) => ({ ...m, [usuario.id_usuario]: false }));
                          }
                        }}
                      >
                        {reenviandoMap[usuario.id_usuario] ? 'Enviando...' : (<><i className="bi bi-envelope-arrow-up me-1"></i>Credenciales</>)}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>

          <div className="d-flex justify-content-between align-items-center">
            <div className="text-muted small">Página {paginaActual} de {totalPaginas}</div>
            <Pagination className="mb-0">
              <Pagination.First disabled={paginaActual === 1} onClick={() => setPagina(1)} />
              <Pagination.Prev disabled={paginaActual === 1} onClick={() => setPagina((p) => Math.max(1, p - 1))} />
              {Array.from({ length: totalPaginas }).slice(Math.max(0, paginaActual - 3), Math.min(totalPaginas, paginaActual + 2)).map((_, idx) => {
                const pageNum = Math.max(1, Math.min(totalPaginas, (paginaActual - 2) + idx));
                return (
                  <Pagination.Item key={pageNum} active={pageNum === paginaActual} onClick={() => setPagina(pageNum)}>
                    {pageNum}
                  </Pagination.Item>
                );
              })}
              <Pagination.Next disabled={paginaActual === totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} />
              <Pagination.Last disabled={paginaActual === totalPaginas} onClick={() => setPagina(totalPaginas)} />
            </Pagination>
          </div>

          {usuariosFiltrados.length === 0 && (
            <Alert variant="warning" className="text-center">
              <i className="bi bi-exclamation-triangle me-2"></i>
              NO SE ENCONTRARON USUARIOS
            </Alert>
          )}
        </Card.Body>
      </Card>

      {/* Modal para crear/editar usuario */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton className="bg-primary text-white">
          <Modal.Title>
            <i className="bi bi-person-badge me-2"></i>
            {modoEdicion ? 'EDITAR USUARIO' : 'NUEVO USUARIO'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>NOMBRE DE USUARIO *</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>
                    CONTRASEÑA {modoEdicion ? '(Dejar vacío para no cambiar)' : '*'}
                  </Form.Label>
                  <Form.Control
                    type="password"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required={!modoEdicion}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>DOCUMENTO DE LA PERSONA *</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Número de documento"
                    value={formData.id_persona}
                    onChange={(e) => setFormData({ ...formData, id_persona: e.target.value })}
                    required
                    disabled={modoEdicion}
                  />
                  <Form.Text className="text-muted">
                    Debe existir en la tabla de personas
                  </Form.Text>
                  <div className="mt-2 text-end">
                    {!modoEdicion && (
                      <>
                        <Button variant="outline-secondary" size="sm" onClick={verificarOCrearPersona} disabled={!!verifLoading}>
                          {verifLoading ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                              Verificando...
                            </>
                          ) : (
                            <>
                              <i className="bi bi-search me-2"></i>
                              Verificar / Crear Persona
                            </>
                          )}
                        </Button>
                        {verificacionPersona && (
                          <div className="mt-2 text-muted small" role="status">
                            <i className="bi bi-info-circle me-1"></i>
                            {verificacionPersona}
                          </div>
                        )}
                        <div className="mt-2" role="status">
                          {usuarioAsociado.checking ? (
                            <Badge bg="secondary">Verificando usuario…</Badge>
                          ) : usuarioAsociado.existe === true ? (
                            <Badge bg="success">Usuario existente: {usuarioAsociado.username || '—'}</Badge>
                          ) : usuarioAsociado.existe === false ? (
                            <Badge bg="danger">Sin usuario registrado</Badge>
                          ) : null}
                        </div>
                        <div className="mt-2 text-muted small" role="status">
                          <i className="bi bi-person me-1"></i>
                          Nombre: {personaInfo.primer_nombre || '—'} | Apellido: {personaInfo.primer_apellido || '—'}
                        </div>
                      </>
                    )}
                  </div>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>ROLES *</Form.Label>
                  <Form.Select
                    multiple
                    value={formData.roles}
                    onChange={(e) => {
                      const selected = Array.from(e.target.selectedOptions).map(o => parseInt(o.value));
                      setFormData({ ...formData, roles: selected, id_rol: selected[0] || '' });
                    }}
                    required
                    size={Math.min(roles.length, 6)}
                  >
                    {roles.map(r => (
                      <option key={r.id_rol} value={r.id_rol}>
                        {r.nombre}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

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

export default GestionUsuarios;