import { useState, useEffect, useRef } from 'react';
import { Container, Row, Col, Card, Button, Badge, Table, Spinner, Alert, Form, ProgressBar } from 'react-bootstrap';
import api from '../services/api';
import AdminSidebar from './admin/AdminSidebar';
import StatCard from './admin/StatCard';
import SimpleBarChart from './admin/SimpleBarChart';
import GroupedBarChart from './admin/GroupedBarChart';
import AutoDismissAlert from './common/AutoDismissAlert.jsx';

const DashboardAdmin = ({ usuario, onChangeView }) => {
  const [estadisticas, setEstadisticas] = useState(null);
  const [accesos, setAccesos] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('');
  const [accesosLoading, setAccesosLoading] = useState(false);
  const [accesosError, setAccesosError] = useState('');
  const abortCtrlRef = useRef(null);
  const [tendencias, setTendencias] = useState([]);
  const [tendLoading, setTendLoading] = useState(false);
  const [tendError, setTendError] = useState('');
  const tendAbortRef = useRef(null);
  const [anioTend, setAnioTend] = useState(new Date().getFullYear());

  // Evitar doble ejecución de efectos en modo desarrollo (React.StrictMode)
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    cargarEstadisticas();
    cargarAccesos();
    cargarTendencias();
  }, []);

  const cargarEstadisticas = async () => {
    try {
      const data = await api.getEstadisticasGenerales();
      setEstadisticas(data);
    } catch (error) {
      console.warn('No se pudieron cargar estadísticas. Usando valores demo.', error);
    }
  };

  const cargarAccesos = async (tipo = '') => {
    try {
      setAccesosLoading(true);
      setAccesosError('');
      if (abortCtrlRef.current) abortCtrlRef.current.abort();
      abortCtrlRef.current = new AbortController();
      const data = await api.getAccesosUsuarios(tipo || undefined, 100, { signal: abortCtrlRef.current.signal });
      setAccesos(data);
    } catch (error) {
      if (error.name !== 'AbortError') {
        setAccesosError(error.message || 'Error al cargar accesos');
        console.warn('No se pudieron cargar accesos de usuarios.', error);
      }
    } finally {
      setAccesosLoading(false);
    }
  };

  const cargarTendencias = async (anio = anioTend) => {
    try {
      setTendError('');
      setTendLoading(true);
      if (tendAbortRef.current) tendAbortRef.current.abort();
      const ctrl = new AbortController();
      tendAbortRef.current = ctrl;
      const data = await api.getTendenciasMatricula(anio, { signal: ctrl.signal });
      setTendencias(data);
    } catch (e) {
      if (e.name !== 'AbortError') {
        setTendError(e.message || 'Error cargando tendencias');
      }
    } finally {
      setTendLoading(false);
    }
  };

  // Utilidad: formatea tiempo relativo en español (e.g., "hace 5m", "hace 2h")
  const formatoTiempoRelativo = (fechaISO) => {
    if (!fechaISO) return '-';
    const ahora = Date.now();
    const t = new Date(fechaISO).getTime();
    const diffMs = Math.max(0, ahora - t);
    const minutos = Math.floor(diffMs / (60 * 1000));
    const horas = Math.floor(diffMs / (60 * 60 * 1000));
    const dias = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    if (minutos < 1) return 'hace instantes';
    if (minutos < 60) return `hace ${minutos}m`;
    if (horas < 24) return `hace ${horas}h`;
    if (dias === 1) return 'ayer';
    return new Date(fechaISO).toLocaleString('es-CO');
  };

  return (
    <div className="admin-dashboard d-flex">
      <AdminSidebar onNavigate={onChangeView} />
      <div className="flex-grow-1">
        <Container fluid className="p-4 fade-in">
          <Row className="mb-3 align-items-center">
            <Col>
              <h5 className="mb-1">Buenas {new Date().getHours() < 12 ? 'días' : new Date().getHours() < 19 ? 'tardes' : 'noches'}, Administrador</h5>
              <small className="text-muted">Panel de Administración · SchoolManager</small>
            </Col>
            <Col className="text-end small text-muted">
              <i className="bi bi-calendar3 me-1"></i>
              {new Date().toLocaleDateString('es-CO', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}
            </Col>
          </Row>

          {/* KPIs */}
          <Row className="mb-3">
            <Col md={3} className="mb-3">
              <StatCard icon="bi-people-fill" title="Matrícula Total" color="primary" value={estadisticas?.totalEstudiantes ?? 7410} subtitle="Todas las sedes" />
            </Col>
            <Col md={3} className="mb-3">
              <StatCard icon="bi-bar-chart" title="Promedio General" color="success" value={estadisticas?.promedioGeneral ?? 88.2} subtitle="Último período" />
            </Col>
            <Col md={3} className="mb-3">
              <StatCard icon="bi-shield-check" title="Asistencia" color="warning" value={estadisticas?.asistencia ?? 87.4} subtitle="Mensual" />
            </Col>
            <Col md={3} className="mb-3">
              <StatCard icon="bi-graph-up" title="Eficiencia Académica" color="info" value={estadisticas?.eficiencia ?? 94.7} subtitle="Global" />
            </Col>
          </Row>

          {/* Acciones rápidas */}
          <Row className="mb-4">
            <Col md={3} className="mb-3">
              <Card className="shadow-sm quick-action-card" role="button" onClick={() => onChangeView('matriculas')}>
                <Card.Body className="d-flex align-items-center gap-3">
                  <div className="icon-wrap bg-primary bg-opacity-10 text-primary"><i className="bi bi-clipboard-plus"></i></div>
                  <div>
                    <div className="fw-semibold">Matricular Estudiante</div>
                    <div className="text-muted small">Registrar nueva matrícula</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3} className="mb-3">
              <Card className="shadow-sm quick-action-card" role="button" onClick={() => onChangeView('modificar-notas')}>
                <Card.Body className="d-flex align-items-center gap-3">
                  <div className="icon-wrap bg-success bg-opacity-10 text-success"><i className="bi bi-pencil-square"></i></div>
                  <div>
                    <div className="fw-semibold">Gestión de Calificaciones</div>
                    <div className="text-muted small">Actualizar notas y estados</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3} className="mb-3">
              <Card className="shadow-sm quick-action-card" role="button" onClick={() => onChangeView('reportes')}>
                <Card.Body className="d-flex align-items-center gap-3">
                  <div className="icon-wrap bg-info bg-opacity-10 text-info"><i className="bi bi-graph-up"></i></div>
                  <div>
                    <div className="fw-semibold">Generar Reportes</div>
                    <div className="text-muted small">Analítica y tendencias</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3} className="mb-3">
              <Card className="shadow-sm quick-action-card" role="button" onClick={() => onChangeView('configuracion')}>
                <Card.Body className="d-flex align-items-center gap-3">
                  <div className="icon-wrap bg-secondary bg-opacity-10 text-secondary"><i className="bi bi-gear"></i></div>
                  <div>
                    <div className="fw-semibold">Configuración</div>
                    <div className="text-muted small">Preferencias del sistema</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Actividad reciente y resumen de campus */}
          <Row className="mb-4">
            <Col lg={8} className="mb-3">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
                  <span>Actividad Reciente</span>
                  <Button size="sm" variant="link" className="text-decoration-none">Ver todas las actividades</Button>
                </Card.Header>
                <Card.Body className="p-0">
                  {accesosLoading ? (
                    <div className="text-center py-3"><Spinner animation="border" variant="primary" /></div>
                  ) : accesosError ? (
                    <div className="p-3">
                      <AutoDismissAlert variant="danger" delay={4000} onClose={() => setAccesosError('')}>
                        {accesosError}
                      </AutoDismissAlert>
                    </div>
                  ) : (
                    <ul className="list-group list-group-flush">
                      {accesos.slice(0, 5).map((acc, idx) => (
                        <li key={idx} className="list-group-item d-flex justify-content-between align-items-center">
                          <span>
                            <i className="bi bi-person-check me-2"></i>
                            <strong>{acc.nombre_completo}</strong> · <span className="text-muted">{acc.tipo_usuario}</span>
                          </span>
                          <span className="text-muted small">{formatoTiempoRelativo(acc.ultimo_acceso)}</span>
                        </li>
                      ))}
                      {accesos.length === 0 && (
                        <li className="list-group-item text-center text-muted">Sin actividad reciente</li>
                      )}
                    </ul>
                  )}
                </Card.Body>
              </Card>
            </Col>
            <Col lg={4} className="mb-3">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Resumen de Campus</Card.Header>
                <Card.Body>
                  {[{ nombre:'Campus Central', total:372, aprob:78 },{ nombre:'Campus Norte', total:321, aprob:70 },{ nombre:'Campus Sur', total:186, aprob:62 }].map((c)=> (
                    <div key={c.nombre} className="mb-3">
                      <div className="d-flex justify-content-between">
                        <strong className="small">{c.nombre}</strong>
                        <span className="text-muted small">{c.total} estudiantes</span>
                      </div>
                      <ProgressBar now={c.aprob} label={`${c.aprob}%`} className="progress-thin mt-1" />
                    </div>
                  ))}
                  <div className="text-muted small">Total 879 estudiantes · Actualizado {new Date().toLocaleDateString('es-CO')}</div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Row>
            <Col lg={8} className="mb-4">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Tendencias de matrícula y deserciones</Card.Header>
                <Card.Body>
                  <Row className="mb-2">
                    <Col md={8} className="small text-muted">
                      Evolución mensual de matrículas activas y cancelaciones.
                    </Col>
                    <Col md={4} className="text-end">
                      <div className="d-flex justify-content-end align-items-center gap-2">
                        <Form.Select
                          size="sm"
                          value={anioTend}
                          onChange={(e) => {
                            const y = Number(e.target.value);
                            setAnioTend(y);
                            cargarTendencias(y);
                          }}
                          style={{ maxWidth: 120 }}
                        >
                          {Array.from({ length: 6 }).map((_, i) => {
                            const year = new Date().getFullYear() - i;
                            return (
                              <option key={year} value={year}>{year}</option>
                            );
                          })}
                        </Form.Select>
                        <Button
                          variant="outline-primary"
                          size="sm"
                          disabled={tendLoading}
                          onClick={() => cargarTendencias(anioTend)}
                        >
                          <i className="bi bi-arrow-repeat me-1"></i>
                          Actualizar
                        </Button>
                      </div>
                    </Col>
                  </Row>
              {tendError && (
                <AutoDismissAlert variant="danger" delay={4000} onClose={() => setTendError('')}>
                  {tendError}
                </AutoDismissAlert>
              )}
                  {tendLoading ? (
                    <div className="text-center my-3"><Spinner animation="border" variant="primary" /></div>
                  ) : (
                    tendencias.length > 0 ? (
                      <GroupedBarChart
                        labels={tendencias.map(d => d.mes)}
                        series={[
                          { name: 'Matriculados', values: tendencias.map(d => d.matriculados), color: '#0d6efd' },
                          { name: 'Deserciones', values: tendencias.map(d => d.cancelados), color: '#dc3545' }
                        ]}
                      />
                    ) : (
                      <div className="text-center text-muted">Sin datos para el período seleccionado</div>
                    )
                  )}
                </Card.Body>
              </Card>
            </Col>

            <Col lg={4} className="mb-4">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Acciones en Tiempo Real</Card.Header>
                <Card.Body>
                  <div className="d-grid gap-2">
                    <Button variant="outline-primary" size="sm" onClick={() => onChangeView('matriculas')}><i className="bi bi-clipboard-plus me-2"></i> Registrar Matrícula</Button>
                    <Button variant="outline-success" size="sm" onClick={() => onChangeView('registrar-estudiante')}><i className="bi bi-person-plus me-2"></i> Añadir Estudiante</Button>
                    <Button variant="outline-warning" size="sm" onClick={() => onChangeView('modificar-notas')}><i className="bi bi-pencil-square me-2"></i> Modificar Notas</Button>
                    <Button variant="outline-info" size="sm" onClick={() => onChangeView('reportes')}><i className="bi bi-graph-up me-2"></i> Ver Reportes</Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Distribución por Grado y Progreso Académico */}
          <Row className="mb-4">
            <Col lg={7} className="mb-4">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Distribución por Grado</Card.Header>
                <Card.Body>
                  {(() => {
                    const labels = ['6°','7°','8°','9°','10°','11°'];
                    const values = [520, 640, 610, 580, 540, 500];
                    return <SimpleBarChart labels={labels} values={values} />;
                  })()}
                </Card.Body>
              </Card>
            </Col>
            <Col lg={5} className="mb-4">
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Progreso Académico</Card.Header>
                <Card.Body>
                  <div className="mb-2 d-flex justify-content-between align-items-center">
                    <span className="small text-muted">Progreso del Período</span>
                    <span className="small">80%</span>
                  </div>
                  <ProgressBar now={80} className="progress-thin mb-3" />
                  <ul className="list-group list-group-flush">
                    <li className="list-group-item small"><i className="bi bi-check-circle text-success me-2"></i> Inicio de clases — 20 Ene</li>
                    <li className="list-group-item small"><i className="bi bi-check-circle text-success me-2"></i> Primer corte — 20 Feb</li>
                    <li className="list-group-item small"><i className="bi bi-check-circle text-success me-2"></i> Segundo corte — 20 Mar</li>
                    <li className="list-group-item small"><i className="bi bi-dot text-warning me-2"></i> Evaluación final — 14 Dic</li>
                  </ul>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Row>
            <Col>
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white fw-semibold">Resultados por Sede</Card.Header>
                <Card.Body>
                  <Table responsive hover className="mb-0">
                    <thead>
                      <tr>
                        <th>Sede</th>
                        <th>Matrícula</th>
                        <th>Promedio</th>
                        <th>Asistencia</th>
                        <th>Riesgo</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {['Sede Norte','Sede Sur','Sede Central'].map((sede, i) => (
                        <tr key={sede}>
                          <td>{sede}</td>
                          <td>{(2000 + i*450).toLocaleString()}</td>
                          <td>{(82 + i).toFixed(1)}%</td>
                          <td>{(88 - i*2).toFixed(1)}%</td>
                          <td>{i === 2 ? '3.1%' : i === 1 ? '6.2%' : '4.1%'}</td>
                          <td>
                            <Badge bg={i === 1 ? 'warning' : 'success'}>{i === 1 ? 'Atención' : 'Estable'}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Row className="mt-4">
            <Col>
              <Card className="shadow-sm border-0">
                <Card.Header className="bg-white d-flex align-items-center justify-content-between">
                  <span className="fw-semibold">Accesos de Usuarios (Últimos ingresos)</span>
                  <div className="d-flex align-items-center">
                    <select
                      className="form-select form-select-sm me-2"
                      style={{ width: '180px' }}
                      value={filtroTipo}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFiltroTipo(v);
                        cargarAccesos(v);
                      }}
                    >
                      <option value="">Todos</option>
                      <option value="admin">Administradores</option>
                      <option value="docente">Docentes</option>
                      <option value="estudiante">Estudiantes</option>
                    </select>
                    <Button variant="outline-secondary" size="sm" onClick={() => cargarAccesos(filtroTipo)} disabled={accesosLoading}>
                      <i className="bi bi-arrow-clockwise me-1"></i> Actualizar
                    </Button>
                  </div>
                </Card.Header>
                <Card.Body>
                  {accesosLoading && (
                    <div className="text-center p-3"><Spinner animation="border" /></div>
                  )}
                  {accesosError && (
                    <AutoDismissAlert variant="danger" delay={4000} onClose={() => setAccesosError('')}>
                      {accesosError}
                    </AutoDismissAlert>
                  )}
                  <Table responsive hover className="mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>USUARIO</th>
                        <th>DOCUMENTO</th>
                        <th>TIPO</th>
                        <th>ÚLTIMO ACCESO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accesos.map((acc, idx) => (
                        <tr key={idx}>
                          <td>{acc.nombre_completo}</td>
                          <td>{acc.numero_identificacion}</td>
                          <td>
                            <Badge bg={acc.tipo_usuario === 'admin' ? 'primary' : acc.tipo_usuario === 'docente' ? 'success' : 'secondary'}>
                              {acc.tipo_usuario.toUpperCase()}
                            </Badge>
                          </td>
                          <td>{acc.ultimo_acceso ? new Date(acc.ultimo_acceso).toLocaleString('es-CO') : '-'}</td>
                        </tr>
                      ))}
                      {accesos.length === 0 && !accesosLoading && !accesosError && (
                        <tr>
                          <td colSpan="4" className="text-center text-muted">Sin registros</td>
                        </tr>
                      )}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </div>
    </div>
  );
};

export default DashboardAdmin;