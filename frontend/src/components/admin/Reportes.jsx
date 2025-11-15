import { useEffect, useMemo, useRef, useState } from 'react';
import { Container, Card, Row, Col, Table, Button, Alert, Form } from 'react-bootstrap';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell } from 'recharts';
import * as XLSX from 'xlsx';
import api from '../../services/api';
import GroupedBarChart from './GroupedBarChart';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';

const Reportes = ({ onBack }) => {
  const currentYear = new Date().getFullYear();
  const [anio, setAnio] = useState(currentYear);
  const [matriculados, setMatriculados] = useState([]);
  const [rendimiento, setRendimiento] = useState([]);
  const [error, setError] = useState('');
  const [showChartMatriculados, setShowChartMatriculados] = useState(true);
  const [showChartRendimiento, setShowChartRendimiento] = useState(true);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);
  const inFlightKeyRef = useRef(null);
  const cacheRef = useRef({ matriculados: {}, rendimiento: {}, tendencias: {} });
  const [filtroMatriculados, setFiltroMatriculados] = useState('todos');
  const [filtroRendimiento, setFiltroRendimiento] = useState('todos');
  const [grados, setGrados] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [asignaturas, setAsignaturas] = useState([]);
  const [filtrosDetallados, setFiltrosDetallados] = useState({ grado: '', curso: '', asignatura: '' });
  // Estado de tendencias
  const [tendencias, setTendencias] = useState([]);
  const [tendLoading, setTendLoading] = useState(false);
  const [tendError, setTendError] = useState('');
  const tendAbortRef = useRef(null);

  // Carga de tendencias reutilizable
  const cargarTendencias = async (force = false) => {
    try {
      setTendError('');
      setTendLoading(true);
      if (tendAbortRef.current) tendAbortRef.current.abort();
      const ctrl = new AbortController();
      tendAbortRef.current = ctrl;
      const cachedT = cacheRef.current.tendencias[anio];
      if (!force && cachedT) {
        setTendencias(cachedT);
      } else {
        const data = await api.getTendenciasMatricula(anio, { signal: ctrl.signal });
        setTendencias(data);
        cacheRef.current.tendencias[anio] = data;
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        setTendError(e.message || 'Error cargando tendencias');
      }
    } finally {
      setTendLoading(false);
    }
  };

  const cargar = async (force = false) => {
    setError('');
    setLoading(true);
    // Evitar abortos por doble render en modo estricto: si ya hay una
    // solicitud en curso para el mismo año y no es forzada, no duplicar.
    if (!force && inFlightKeyRef.current === anio) {
      setLoading(false);
      return;
    }

    // Si hay una solicitud en curso de otro año (o es forzada), cancelarla.
    if (abortRef.current && (force || inFlightKeyRef.current !== anio)) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightKeyRef.current = anio;

    const cachedM = cacheRef.current.matriculados[anio];
    const cachedR = cacheRef.current.rendimiento[anio];
    if (cachedM && cachedR) {
      setMatriculados(cachedM);
      setRendimiento(cachedR);
      setLoading(false);
      return;
    }

    try {
      const filtrosR = { anio };
      if (filtrosDetallados.grado) filtrosR.grado = filtrosDetallados.grado;
      if (filtrosDetallados.curso) filtrosR.curso = filtrosDetallados.curso;
      if (filtrosDetallados.asignatura) filtrosR.asignatura = filtrosDetallados.asignatura;
      const [mats, rend] = await Promise.all([
        api.getEstudiantesMatriculados({ anio }, { signal: controller.signal }),
        api.getRendimientoAcademico(filtrosR, { signal: controller.signal })
      ]);
      setMatriculados(mats);
      setRendimiento(rend);
      cacheRef.current.matriculados[anio] = mats;
      cacheRef.current.rendimiento[anio] = rend;
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError('Error cargando reportes');
      }
    } finally {
      setLoading(false);
      // Si la solicitud que termina corresponde al año actual en curso, liberar la marca.
      if (inFlightKeyRef.current === anio) {
        inFlightKeyRef.current = null;
      }
    }
  };

  useEffect(() => {
    cargar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio]);

  useEffect(() => {
    cargarTendencias(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio]);

  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const gs = await api.getGrados();
        setGrados(gs);
      } catch (e) {}
    };
    cargarCatalogos();
  }, []);

  useEffect(() => {
    cargar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrosDetallados.grado, filtrosDetallados.curso, filtrosDetallados.asignatura]);

  const handleGrado = async (idGrado) => {
    setFiltrosDetallados((f) => ({ ...f, grado: idGrado, curso: '', asignatura: '' }));
    setCursos([]);
    setAsignaturas([]);
    if (!idGrado) return;
    try {
      const [cs, asigs] = await Promise.all([
        api.getCursos(idGrado),
        api.getAsignaturas(idGrado),
      ]);
      setCursos(cs);
      setAsignaturas(asigs);
    } catch (e) {}
  };

  const handleCurso = (idCurso) => {
    setFiltrosDetallados((f) => ({ ...f, curso: idCurso }));
  };

  const handleAsignatura = (idAsignatura) => {
    setFiltrosDetallados((f) => ({ ...f, asignatura: idAsignatura }));
  };

  // Filtros de clasificación
  const matriculadosFiltrados = useMemo(() => {
    switch (filtroMatriculados) {
      case 'nuevos':
        return matriculados.filter((r) => Number(r.nuevos || 0) > 0);
      case 'antiguos':
        return matriculados.filter((r) => Number(r.antiguos || 0) > 0);
      case 'activos':
        return matriculados.filter((r) => Number(r.activos || 0) > 0);
      case 'cancelados':
        return matriculados.filter((r) => Number(r.cancelados || 0) > 0);
      default:
        return matriculados;
    }
  }, [matriculados, filtroMatriculados]);

  const rendimientoFiltrado = useMemo(() => {
    switch (filtroRendimiento) {
      case 'aprobados':
        return rendimiento.filter((r) => Number(r.aprobados || 0) > 0);
      case 'reprobados':
        return rendimiento.filter((r) => Number(r.reprobados || 0) > 0);
      default:
        return rendimiento;
    }
  }, [rendimiento, filtroRendimiento]);

  // Datos agregados para gráficas
  const dataMatriculadosGrado = (() => {
    const map = new Map();
    matriculadosFiltrados.forEach((row) => {
      const key = row.grado || 'Sin grado';
      const acc = map.get(key) || {
        grado: key,
        total_estudiantes: 0,
        nuevos: 0,
        antiguos: 0,
        activos: 0,
        cancelados: 0,
      };
      acc.total_estudiantes += Number(row.total_estudiantes || 0);
      acc.nuevos += Number(row.nuevos || 0);
      acc.antiguos += Number(row.antiguos || 0);
      acc.activos += Number(row.activos || 0);
      acc.cancelados += Number(row.cancelados || 0);
      map.set(key, acc);
    });
    return Array.from(map.values());
  })();

  const dataRendimientoAsignatura = rendimientoFiltrado.map((row) => ({
    asignatura: row.asignatura || 'Sin asignatura',
    promedio: Number(row.promedio_general || 0),
  }));

  const kpi = useMemo(() => {
    const total = rendimientoFiltrado.reduce((acc, r) => acc + Number(r.total_estudiantes || 0), 0);
    const aprobados = rendimientoFiltrado.reduce((acc, r) => acc + Number(r.aprobados || 0), 0);
    const reprobados = rendimientoFiltrado.reduce((acc, r) => acc + Number(r.reprobados || 0), 0);
    const sumProm = rendimientoFiltrado.reduce((acc, r) => acc + Number(r.promedio_general || 0) * Number(r.total_estudiantes || 0), 0);
    const promedioPonderado = total > 0 ? (sumProm / total).toFixed(2) : '0.00';
    const aprobacion = total > 0 ? ((aprobados * 100) / total).toFixed(2) : '0.00';
    return { total, aprobados, reprobados, promedioPonderado, aprobacion };
  }, [rendimientoFiltrado]);

  const totalsMatriculas = useMemo(() => {
    const activos = matriculadosFiltrados.reduce((acc, r) => acc + Number(r.activos || 0), 0);
    const cancelados = matriculadosFiltrados.reduce((acc, r) => acc + Number(r.cancelados || 0), 0);
    const nuevos = matriculadosFiltrados.reduce((acc, r) => acc + Number(r.nuevos || 0), 0);
    const antiguos = matriculadosFiltrados.reduce((acc, r) => acc + Number(r.antiguos || 0), 0);
    return { activos, cancelados, nuevos, antiguos };
  }, [matriculadosFiltrados]);

  return (
    <Container className="py-4">
      {error && (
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
            <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
              {error}
            </AutoDismissAlert>
          </div>
        </div>
      )}
      <Button variant="link" className="mb-2" onClick={onBack}>
        ← Volver
      </Button>

      <Row className="mb-3">
        <Col md={3}>
          <Form.Label>Año lectivo</Form.Label>
          <Form.Select value={String(anio)} onChange={(e) => setAnio(Number(e.target.value))}>
            {[currentYear, currentYear - 1, currentYear - 2, currentYear - 3, currentYear - 4, currentYear - 5].map((a) => (
              <option key={a} value={String(a)}>{a}</option>
            ))}
          </Form.Select>
        </Col>
        <Col md={3}>
          <Form.Label>Clasificar matriculados</Form.Label>
          <Form.Select value={filtroMatriculados} onChange={(e) => setFiltroMatriculados(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="nuevos">Nuevos</option>
            <option value="antiguos">Antiguos</option>
            <option value="activos">Activos</option>
            <option value="cancelados">Cancelados</option>
          </Form.Select>
        </Col>
        <Col md={3}>
          <Form.Label>Clasificar rendimiento</Form.Label>
          <Form.Select value={filtroRendimiento} onChange={(e) => setFiltroRendimiento(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="aprobados">Aprobados</option>
            <option value="reprobados">Reprobados</option>
          </Form.Select>
        </Col>
        <Col md={3} className="text-end align-self-end">
          <div className="d-flex gap-2 justify-content-end">
            <Button variant="outline-primary" onClick={async () => { await cargar(true); await cargarTendencias(true); }} disabled={loading || tendLoading}>{(loading || tendLoading) ? 'Actualizando...' : 'Actualizar'}</Button>
            <Button variant="success" onClick={() => {
              const wb = XLSX.utils.book_new();
              const sheetMat = matriculadosFiltrados.map((row) => ({
                Anio: anio,
                Grado: row.grado,
                Grupo: row.grupo,
                Total: row.total_estudiantes,
                Nuevos: row.nuevos,
                Antiguos: row.antiguos,
                Activos: row.activos,
                Cancelados: row.cancelados,
              }));
              const sheetRen = rendimientoFiltrado.map((row) => ({
                Anio: anio,
                Asignatura: row.asignatura,
                Grado: row.grado,
                Grupo: row.grupo,
                Promedio: row.promedio_general,
                Aprobados: row.aprobados,
                Reprobados: row.reprobados,
                '% Aprobación': row.porcentaje_aprobacion,
              }));
              const ws1 = XLSX.utils.json_to_sheet(sheetMat);
              const ws2 = XLSX.utils.json_to_sheet(sheetRen);
              XLSX.utils.book_append_sheet(wb, ws1, 'Matriculados');
              XLSX.utils.book_append_sheet(wb, ws2, 'Rendimiento');
              XLSX.writeFile(wb, `reportes_${anio}.xlsx`);
            }}>Exportar Excel</Button>
          </div>
        </Col>
      </Row>

      <Row className="mb-4">
        <Col lg={6} className="mb-4">
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold">Distribución de aprobación</Card.Header>
            <Card.Body style={{ height: 320 }}>
              {kpi.total === 0 ? (
                <Alert variant="secondary" className="mb-0">Sin datos de rendimiento para el año seleccionado.</Alert>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Aprobados', value: kpi.aprobados },
                        { name: 'Reprobados', value: kpi.reprobados },
                      ]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={110}
                      label
                    >
                      <Cell fill="#198754" />
                      <Cell fill="#dc3545" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6} className="mb-4">
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold">Estado de matrículas</Card.Header>
            <Card.Body style={{ height: 320 }}>
              {(totalsMatriculas.activos + totalsMatriculas.cancelados) === 0 ? (
                <Alert variant="secondary" className="mb-0">Sin datos de matrícula para el año seleccionado.</Alert>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Activos', value: totalsMatriculas.activos },
                        { name: 'Cancelados', value: totalsMatriculas.cancelados },
                      ]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={110}
                      label
                    >
                      <Cell fill="#0d6efd" />
                      <Cell fill="#fd7e14" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Tendencias de matrícula y deserciones */}
      <Row className="mb-4">
        <Col md={12}>
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
              <span>Tendencias de matrícula y deserciones</span>
              <div className="d-flex align-items-center gap-2">
                <Button size="sm" variant="outline-primary" disabled={tendLoading} onClick={() => cargarTendencias(true)}>
                  <i className="bi bi-arrow-repeat me-1"></i>
                  Actualizar
                </Button>
              </div>
            </Card.Header>
            <Card.Body>
              {tendError && (
                <AutoDismissAlert variant="danger" delay={4000} onClose={() => setTendError('')}>
                  {tendError}
                </AutoDismissAlert>
              )}
              {tendLoading ? (
                <div className="text-center my-3"><span className="spinner-border text-primary"></span></div>
              ) : (
                tendencias.length === 0 ? (
                  <Alert variant="secondary" className="mb-0">Sin datos para el año seleccionado.</Alert>
                ) : (
                  <GroupedBarChart
                    labels={tendencias.map(d => d.mes)}
                    series={[
                      { name: 'Matriculados', values: tendencias.map(d => d.matriculados), color: '#0d6efd' },
                      { name: 'Deserciones', values: tendencias.map(d => d.cancelados), color: '#dc3545' }
                    ]}
                  />
                )
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={4}>
          <Form.Label>Grado</Form.Label>
          <Form.Select value={filtrosDetallados.grado} onChange={(e) => handleGrado(e.target.value)}>
            <option value="">Todos</option>
            {grados.map((g) => (
              <option key={g.id_grado} value={g.id_grado}>{g.nombre}</option>
            ))}
          </Form.Select>
        </Col>
        <Col md={4}>
          <Form.Label>Curso</Form.Label>
          <Form.Select value={filtrosDetallados.curso} onChange={(e) => handleCurso(e.target.value)} disabled={!filtrosDetallados.grado}>
            <option value="">Todos</option>
            {cursos.map((c) => (
              <option key={c.id_curso} value={c.id_curso}>{c.grupo}{c.jornada ? ` — ${c.jornada}` : ''}</option>
            ))}
          </Form.Select>
        </Col>
        <Col md={4}>
          <Form.Label>Asignatura</Form.Label>
          <Form.Select value={filtrosDetallados.asignatura} onChange={(e) => handleAsignatura(e.target.value)} disabled={!asignaturas.length}>
            <option value="">Todas</option>
            {asignaturas.map((a) => (
              <option key={a.id_asignatura} value={a.id_asignatura}>{a.nombre}</option>
            ))}
          </Form.Select>
        </Col>
      </Row>

      <Row className="mb-3">
        <Col md={3}>
          <Card className="shadow-sm border-0 text-center">
            <Card.Body>
              <div className="text-muted">Promedio general</div>
              <div className="h3 mb-0">{kpi.promedioPonderado}</div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="shadow-sm border-0 text-center">
            <Card.Body>
              <div className="text-muted">Total estudiantes</div>
              <div className="h3 mb-0">{kpi.total}</div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="shadow-sm border-0 text-center">
            <Card.Body>
              <div className="text-muted">Aprobados</div>
              <div className="h3 mb-0 text-success">{kpi.aprobados}</div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="shadow-sm border-0 text-center">
            <Card.Body>
              <div className="text-muted">% Aprobación</div>
              <div className="h3 mb-0">{kpi.aprobacion}%</div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col lg={6} className="mb-4">
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
              <span>Matriculados por grado/curso</span>
              <Button size="sm" variant="outline-secondary" onClick={() => setShowChartMatriculados((v) => !v)}>
                {showChartMatriculados ? 'Ver tabla' : 'Ver gráfico'}
              </Button>
            </Card.Header>
            <Card.Body>
              {showChartMatriculados ? (
                dataMatriculadosGrado.length === 0 ? (
                  <Alert variant="secondary" className="mb-0">Sin datos para el año seleccionado.</Alert>
                ) : (
                  <div style={{ width: '100%', height: 320 }}>
                    <ResponsiveContainer>
                      <BarChart data={dataMatriculadosGrado} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="grado" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="total_estudiantes" name="Total" fill="#0d6efd" />
                        <Bar dataKey="nuevos" name="Nuevos" fill="#198754" />
                        <Bar dataKey="antiguos" name="Antiguos" fill="#6c757d" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              ) : (
                matriculadosFiltrados.length === 0 ? (
                  <Alert variant="secondary" className="mb-0">Sin datos para el año seleccionado.</Alert>
                ) : (
                  <Table responsive hover className="mb-0">
                    <thead>
                      <tr>
                        <th>Grado</th>
                        <th>Grupo</th>
                        <th>Total</th>
                        <th>Nuevos</th>
                        <th>Antiguos</th>
                        <th>Activos</th>
                        <th>Cancelados</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matriculadosFiltrados.map((row, idx) => (
                        <tr key={`${row.grado}-${row.grupo}-${idx}`}>
                          <td>{row.grado}</td>
                          <td>{row.grupo}</td>
                          <td>{row.total_estudiantes}</td>
                          <td>{row.nuevos}</td>
                          <td>{row.antiguos}</td>
                          <td>{row.activos}</td>
                          <td>{row.cancelados}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={6} className="mb-4">
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
              <span>Rendimiento académico</span>
              <Button size="sm" variant="outline-secondary" onClick={() => setShowChartRendimiento((v) => !v)}>
                {showChartRendimiento ? 'Ver tabla' : 'Ver gráfico'}
              </Button>
            </Card.Header>
            <Card.Body>
              {showChartRendimiento ? (
                dataRendimientoAsignatura.length === 0 ? (
                  <Alert variant="secondary" className="mb-0">Sin datos para el año seleccionado.</Alert>
                ) : (
                  <div style={{ width: '100%', height: 320 }}>
                    <ResponsiveContainer>
                      <BarChart data={dataRendimientoAsignatura} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="asignatura" />
                        <YAxis domain={[0, 5]} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="promedio" name="Promedio (0-5)" fill="#fd7e14" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              ) : (
                rendimientoFiltrado.length === 0 ? (
                  <Alert variant="secondary" className="mb-0">Sin datos para el año seleccionado.</Alert>
                ) : (
                  <Table responsive hover className="mb-0">
                    <thead>
                      <tr>
                        <th>Asignatura</th>
                        <th>Grado</th>
                        <th>Grupo</th>
                        <th>Promedio</th>
                        <th>Aprobados</th>
                        <th>Reprobados</th>
                        <th>% Aprobación</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rendimientoFiltrado.map((row, idx) => (
                        <tr key={`${row.asignatura}-${row.grupo}-${idx}`}>
                          <td>{row.asignatura}</td>
                          <td>{row.grado}</td>
                          <td>{row.grupo}</td>
                          <td>{row.promedio_general}</td>
                          <td>{row.aprobados}</td>
                          <td>{row.reprobados}</td>
                          <td>{row.porcentaje_aprobacion}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default Reportes;