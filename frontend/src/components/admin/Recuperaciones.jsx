import { useEffect, useState, useRef } from 'react';
import { Container, Row, Col, Card, Table, Spinner, Alert, Button, Form, Modal, ProgressBar } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const Recuperaciones = ({ onBack }) => {
  const [pendientes, setPendientes] = useState([]);
  const [completadas, setCompletadas] = useState([]);
  const [loadingPend, setLoadingPend] = useState(false);
  const [loadingComp, setLoadingComp] = useState(false);
  const [error, setError] = useState('');
  const [pageInfo, setPageInfo] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [searchDoc, setSearchDoc] = useState('');
  const abortRef = useRef(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalInfo, setModalInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [policy, setPolicy] = useState(null);
  const [adminActor, setAdminActor] = useState(null);

  const validarPassword = (pw) => {
    const errors = [];
    const rules = {
      min_length: policy?.password_policy?.min_length ?? policy?.min_length ?? 8,
      require_upper: policy?.password_policy?.require_upper ?? policy?.require_upper ?? true,
      require_lower: policy?.password_policy?.require_lower ?? policy?.require_lower ?? true,
      require_digit: policy?.password_policy?.require_digit ?? policy?.require_digit ?? true,
      require_symbol: policy?.password_policy?.require_symbol ?? policy?.require_symbol ?? true,
    };
    if ((pw || '').length < Number(rules.min_length)) errors.push(`Mínimo ${rules.min_length} caracteres`);
    if (rules.require_upper && !/[A-Z]/.test(pw)) errors.push('Incluya al menos una mayúscula');
    if (rules.require_lower && !/[a-z]/.test(pw)) errors.push('Incluya al menos una minúscula');
    if (rules.require_digit && !/[0-9]/.test(pw)) errors.push('Incluya al menos un número');
    if (rules.require_symbol && !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) errors.push('Incluya al menos un símbolo');
    return errors;
  };

  const scorePassword = (pw) => {
    let score = 0;
    if ((pw || '').length >= 8) score += 1;
    if (/[A-Z]/.test(pw)) score += 1;
    if (/[a-z]/.test(pw)) score += 1;
    if (/[0-9]/.test(pw)) score += 1;
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) score += 1;
    return score; // 0-5
  };

  const cargarPendientes = async (tipo = '') => {
    try {
      setLoadingPend(true);
      setError('');
      setPageInfo('');
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const data = await api.getRecuperacionesPassword({ estado: 'pendiente', tipo: tipo || undefined, limit: 200 });
      setPendientes(Array.isArray(data) ? data : []);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || 'Error cargando pendientes');
    } finally {
      setLoadingPend(false);
    }
  };

  const cargarCompletadas = async (tipo = '') => {
    try {
      setLoadingComp(true);
      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const data = await api.getRecuperacionesPassword({ estado: 'completado', tipo: tipo || undefined, limit: 200 });
      setCompletadas(Array.isArray(data) ? data : []);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || 'Error cargando completadas');
    } finally {
      setLoadingComp(false);
    }
  };

  const cargar = async (tipo = '') => {
    await Promise.all([cargarPendientes(tipo), cargarCompletadas(tipo)]);
  };

  const abrirModalCambio = (item) => {
    setSelectedItem(item);
    setNuevaPassword('');
    setConfirmPassword('');
    setMensaje('Cambio inmediato por administrador');
    setModalError('');
    setModalInfo('');
    setShowModal(true);
  };

  const cerrarModal = () => {
    setShowModal(false);
    setSelectedItem(null);
    setNuevaPassword('');
    setConfirmPassword('');
    setMensaje('');
    setModalLoading(false);
    setModalError('');
    setModalInfo('');
  };

  const confirmarCambioPassword = async () => {
    try {
      setModalLoading(true);
      setModalError('');
      setModalInfo('');
      const pass = (nuevaPassword || '').trim();
      if (!pass) {
        setModalError('Ingrese la nueva contraseña');
        setModalLoading(false);
        return;
      }
      const errs = validarPassword(pass);
      if (errs.length) {
        setModalError('La contraseña no cumple la política.');
        setModalLoading(false);
        return;
      }
      if (confirmPassword.trim() !== pass) {
        setModalError('La confirmación de contraseña no coincide');
        setModalLoading(false);
        return;
      }
      const confirmar = window.confirm(`Confirmar cambio de contraseña para el usuario ${selectedItem?.documento || ''}?`);
      if (!confirmar) { setModalLoading(false); return; }
      const resp = await api.completarRecuperacionPassword(selectedItem.id_recuperacion, pass, (mensaje || '').trim() || undefined, adminActor || null);
      if (resp?.success) {
        // mover de pendientes a completadas
        const remaining = pendientes.filter((x) => x.id_recuperacion !== selectedItem.id_recuperacion);
        const nuevo = { ...selectedItem, estado: 'completado' };
        setPendientes(remaining);
        setCompletadas([nuevo, ...completadas]);
        if (resp.previewUrl) {
          setModalInfo(`Correo de prueba enviado (Ethereal). Abra el enlace para ver: ${resp.previewUrl}`);
        }
      } else {
        setModalError(resp?.error || 'No se pudo completar la solicitud');
      }
    } catch (e) {
      setModalError(e?.message || 'Error al cambiar la contraseña');
    } finally {
      setModalLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    // Cargar política de contraseñas
    api.getConfiguracion().then((cfg) => {
      setPolicy(cfg || null);
    }).catch(() => {});
    // Derivar actor admin del localStorage
    try {
      const u = JSON.parse(localStorage.getItem('usuario'));
      setAdminActor(u?.documento || u?.username || u?.id_usuario || null);
    } catch (_) {}
  }, []);

  return (
    <Container className="py-4">
      {(error || pageInfo) && (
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
            {error && (
              <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
                {error}
              </AutoDismissAlert>
            )}
            {pageInfo && (
              <AutoDismissAlert variant="info" delay={4000} onClose={() => setPageInfo('')}>
                {pageInfo}
              </AutoDismissAlert>
            )}
          </div>
        </div>
      )}
      <Row className="mb-3 align-items-center">
        <Col>
          <h5 className="mb-1">Solicitudes de Recuperación de Contraseña</h5>
          <small className="text-muted">Registro de solicitudes enviadas desde el login</small>
        </Col>
        <Col className="text-end">
          <div className="d-inline-flex gap-2 align-items-center">
            <Form.Select size="sm" value={filtroTipo} onChange={(e) => { const v = e.target.value; setFiltroTipo(v); cargar(v); }} style={{ maxWidth: 180 }}>
              <option value="">Todos los tipos</option>
              <option value="estudiante">Estudiante</option>
              <option value="docente">Docente</option>
              <option value="admin">Administrador</option>
            </Form.Select>
            <Form.Control size="sm" type="text" placeholder="Buscar por documento" value={searchDoc} onChange={(e) => setSearchDoc(e.target.value)} style={{ maxWidth: 180 }} />
            <Button size="sm" variant="outline-primary" onClick={() => cargar(filtroTipo)} disabled={loadingPend || loadingComp}>
              <i className="bi bi-arrow-repeat me-1"></i> Actualizar
            </Button>
            {onBack && (
              <Button size="sm" variant="secondary" onClick={onBack}>
                <i className="bi bi-arrow-left me-1"></i> Volver
              </Button>
            )}
          </div>
        </Col>
      </Row>

      {/* Mensajes movidos al overlay superior */}

      <Card className="shadow-sm border-0 mb-4">
        <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
          <span>Solicitudes pendientes</span>
          <div className="d-flex align-items-center gap-2">
            <Button size="sm" variant="outline-primary" disabled={loadingPend} onClick={() => cargarPendientes(filtroTipo)}>
              <i className="bi bi-arrow-repeat me-1"></i>
              Actualizar
            </Button>
          </div>
        </Card.Header>
        <Card.Body className="p-0">
          {loadingPend ? (
            <div className="text-center py-4"><Spinner animation="border" variant="primary" /></div>
          ) : (
            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Fecha Solicitud</th>
                    <th>Tipo Usuario</th>
                    <th>Documento</th>
                    <th>Usuario</th>
                    <th>Motivo</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pendientes.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-muted">No hay pendientes</td></tr>
                  ) : pendientes.filter((x) => !searchDoc || String(x.documento || '').includes(searchDoc)).map((it, idx) => (
                    <tr key={idx}>
                      <td>{new Date(it.fecha_solicitud).toLocaleString('es-CO')}</td>
                      <td className="text-capitalize">{it.tipo_usuario || '-'}</td>
                      <td>{it.documento || '-'}</td>
                      <td>{it.username || '-'}</td>
                      <td className="text-truncate" style={{ maxWidth: 320 }}>{it.motivo || '-'}</td>
                      <td className="d-flex gap-2">
                        <Button size="sm" variant="success" onClick={async () => {
                          try {
                            const msg = window.prompt('Mensaje para el usuario (opcional):', 'Su solicitud ha sido atendida. Revise su correo.');
                            const resp = await api.atenderRecuperacionPassword(it.id_recuperacion, msg || undefined, adminActor || null);
                            if (resp.success) {
                              // marcar como atendido localmente
                              // no lo movemos de pendientes, este botón sólo envía correo
                              if (resp.previewUrl) {
                                setPageInfo(
                                  <>
                                    <i className="bi bi-envelope-paper me-2"></i>
                                    Correo de prueba enviado (Ethereal). Enlace:{' '}
                                    <a href={resp.previewUrl} target="_blank" rel="noreferrer">abrir</a>
                                  </>
                                );
                              } else {
                                const statusTxt = resp.emailStatus ? ` • Estado: ${resp.emailStatus}` : '';
                                setPageInfo(`Solicitud atendida correctamente${statusTxt}.`);
                              }
                              // refrescar listas para que desaparezca de pendientes (backend cambia a 'atendido')
                              await cargar(filtroTipo);
                            } else {
                              setError(resp.error || 'No se pudo atender la solicitud');
                            }
                          } catch (e) {
                            const baseMsg = e?.message ? String(e.message) : 'Error al atender la solicitud';
                            setError(`${baseMsg} (PATCH /api/usuarios/recuperaciones/${it.id_recuperacion}/atender)`);
                          }
                        }}>
                          <i className="bi bi-check2-circle me-1"></i>
                          Atender y enviar correo
                        </Button>
                        <Button size="sm" variant="warning" onClick={() => abrirModalCambio(it)}>
                          <i className="bi bi-key me-1"></i>
                          Cambiar contraseña
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      <Card className="shadow-sm border-0">
        <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
          <span>Solicitudes completadas</span>
          <div className="d-flex align-items-center gap-2">
            <Button size="sm" variant="outline-primary" disabled={loadingComp} onClick={() => cargarCompletadas(filtroTipo)}>
              <i className="bi bi-arrow-repeat me-1"></i>
              Actualizar
            </Button>
          </div>
        </Card.Header>
        <Card.Body className="p-0">
          {loadingComp ? (
            <div className="text-center py-4"><Spinner animation="border" variant="primary" /></div>
          ) : (
            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Fecha Solicitud</th>
                    <th>Tipo Usuario</th>
                    <th>Documento</th>
                    <th>Usuario</th>
                    <th>Estado</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {completadas.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-muted">No hay completadas</td></tr>
                  ) : completadas.filter((x) => !searchDoc || String(x.documento || '').includes(searchDoc)).map((it, idx) => (
                    <tr key={idx}>
                      <td>{new Date(it.fecha_solicitud).toLocaleString('es-CO')}</td>
                      <td className="text-capitalize">{it.tipo_usuario || '-'}</td>
                      <td>{it.documento || '-'}</td>
                      <td>{it.username || '-'}</td>
                      <td>
                        <span className="badge bg-success">completado</span>
                      </td>
                      <td className="text-truncate" style={{ maxWidth: 320 }}>{it.motivo || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      <Modal show={showModal} onHide={cerrarModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Cambiar contraseña</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {modalError && (
            <Alert variant="danger" onClose={() => setModalError('')} dismissible>
              {modalError}
            </Alert>
          )}
          {modalInfo && (
            <Alert variant="info" onClose={() => setModalInfo('')} dismissible>
              {modalInfo}
            </Alert>
          )}
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Nueva contraseña</Form.Label>
              <div className="d-flex gap-2">
                <Form.Control type={showPassword ? 'text' : 'password'} value={nuevaPassword} onChange={(e) => setNuevaPassword(e.target.value)} placeholder="Ingrese la nueva contraseña" />
                <Button variant="outline-secondary" size="sm" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </Button>
              </div>
              <div className="mt-2">
                <ProgressBar now={scorePassword(nuevaPassword) * 20} variant={scorePassword(nuevaPassword) < 3 ? 'danger' : scorePassword(nuevaPassword) < 4 ? 'warning' : 'success'} />
                <div className="small text-muted mt-1">Fortaleza: {['Muy débil','Débil','Aceptable','Buena','Fuerte'][Math.max(0, scorePassword(nuevaPassword)-1)] || 'Muy débil'}</div>
                {validarPassword(nuevaPassword).length > 0 && (
                  <ul className="small text-muted mb-0 mt-1">
                    {validarPassword(nuevaPassword).map((e, i) => (<li key={i}>{e}</li>))}
                  </ul>
                )}
              </div>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Confirmar contraseña</Form.Label>
              <Form.Control type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repita la nueva contraseña" />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Mensaje para el usuario (opcional)</Form.Label>
              <Form.Control as="textarea" rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Ej. Se realizó cambio de contraseña por administración" />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={cerrarModal} disabled={modalLoading}>Cancelar</Button>
          <Button variant="warning" onClick={confirmarCambioPassword} disabled={modalLoading || validarPassword(nuevaPassword).length > 0 || (confirmPassword && confirmPassword !== nuevaPassword)}>
            {modalLoading ? 'Aplicando...' : 'Cambiar contraseña'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default Recuperaciones;