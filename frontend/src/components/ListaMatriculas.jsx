import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  Table,
  Button,
  Form,
  Badge,
  Alert,
  Spinner,
  Modal
} from 'react-bootstrap';
import AutoDismissAlert from './common/AutoDismissAlert.jsx';
import api from '../services/api';

const ListaMatriculas = ({ onBack }) => {
  const [matriculas, setMatriculas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filtros, setFiltros] = useState({
    curso: '',
    grado: '',
    anio: new Date().getFullYear(),
    estado: '1'
  });
  const [grados, setGrados] = useState([]);
  const [cursos, setCursos] = useState([]);

  // Estado para detalle de matrícula
  const [showDetalle, setShowDetalle] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [detalleLoading, setDetalleLoading] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const buscarMatriculas = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getMatriculas(filtros);
      setMatriculas(data);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  useEffect(() => {
    cargarCatalogos();
    buscarMatriculas();
  }, [buscarMatriculas]);

  const cargarCatalogos = async () => {
    try {
      const [gradosData, cursosData] = await Promise.all([
        api.getGrados(),
        api.getCursos()
      ]);
      setGrados(gradosData);
      setCursos(cursosData);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const cancelarMatricula = async (id) => {
    if (window.confirm('¿Está seguro de cancelar esta matrícula?')) {
      try {
        await api.cancelarMatricula(id);
        setMensaje({ tipo: 'success', texto: 'Matrícula cancelada correctamente' });
        buscarMatriculas();
      } catch (error) {
        console.error('Error al cancelar matrícula:', error);
        setMensaje({ tipo: 'danger', texto: 'Error al cancelar matrícula' });
      }
    }
  };

  const verDetalle = async (id) => {
    try {
      setDetalleLoading(true);
      setShowDetalle(true);
      const data = await api.getDetalleMatricula(id);
      setDetalle(data);
    } catch (error) {
      console.error('Error al obtener detalle:', error);
      setMensaje({ tipo: 'danger', texto: 'Error al obtener detalle de la matrícula' });
      setShowDetalle(false);
    } finally {
      setDetalleLoading(false);
    }
  };

  const cerrarDetalle = () => {
    setShowDetalle(false);
    setDetalle(null);
  };

  const imprimirMatricula = async (id) => {
    try {
      const data = await api.getDetalleMatricula(id);
      const fecha = new Date().toLocaleString('es-CO');
      const html = `
        <!doctype html>
        <html lang="es">
          <head>
            <meta charset="utf-8" />
            <title>Comprobante de Matrícula</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 24px; }
              h2 { margin: 0 0 4px; }
              .sub { color: #555; margin-bottom: 16px; }
              .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; }
              .row { margin: 6px 0; }
              .label { color: #333; font-weight: bold; }
              .value { color: #111; }
              .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; background: #eee; }
              .hr { border-top: 1px solid #ddd; margin: 16px 0; }
              .footer { margin-top: 24px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <h2>Comprobante de Matrícula</h2>
            <div class="sub">Generado: ${fecha}</div>

            <div class="hr"></div>

            <div class="grid">
              <div class="row"><span class="label">Número:</span> <span class="value">${data.numero_matricula}</span></div>
              <div class="row"><span class="label">Estado:</span> <span class="badge">${data.estado}</span></div>

              <div class="row"><span class="label">Documento:</span> <span class="value">${data.numero_identificacion}</span></div>
              <div class="row"><span class="label">Estudiante:</span> <span class="value">${data.nombre_estudiante}</span></div>

              <div class="row"><span class="label">Código estudiante:</span> <span class="value">${data.codigo_estudiante ?? ''}</span></div>
              <div class="row"><span class="label">Fecha matrícula:</span> <span class="value">${new Date(data.fecha_matricula).toLocaleDateString('es-CO')}</span></div>

              <div class="row"><span class="label">Año lectivo:</span> <span class="value">${data.anio_lectivo}</span></div>
              <div class="row"><span class="label">Curso:</span> <span class="value">${data.grado} ${data.grupo}</span></div>

              <div class="row"><span class="label">Docente:</span> <span class="value">${data.nombre_docente}</span></div>
              <div class="row"><span class="label">Jornada:</span> <span class="value">${data.id_jornada ?? ''}</span></div>
            </div>

            <div class="hr"></div>
            <div class="footer">Sistema de Gestión Académica - Comprobante de Matrícula</div>
            <script>window.onload = () => { window.print(); setTimeout(() => window.close(), 300); };</script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
      } else {
        setMensaje({ tipo: 'warning', texto: 'Bloqueo de ventanas emergentes: permita pop-ups para imprimir.' });
      }
    } catch (error) {
      console.error('Error al preparar impresión:', error);
      setMensaje({ tipo: 'danger', texto: 'No fue posible imprimir la matrícula' });
    }
  };

  // Exportación simple a CSV (puedo cambiarlo a XLSX si lo prefieres)
  const exportarCSV = () => {
    if (!matriculas?.length) return;

    const headers = [
      'Nº Matrícula',
      'Estudiante',
      'Documento',
      'Curso',
      'Fecha',
      'Estado'
    ];

    const rows = matriculas.map((m) => [
      m.numero_matricula,
      m.nombre_estudiante,
      m.numero_identificacion,
      m.curso_completo,
      new Date(m.fecha_matricula).toLocaleDateString('es-CO'),
      m.estado
    ]);

    const csv = [headers, ...rows]
      .map((r) =>
        r
          .map((cell) => {
            const s = String(cell ?? '');
            // Escapar comillas y separar por coma
            const escaped = `"${s.replaceAll('"', '""')}"`;
            return escaped;
          })
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matriculas_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Container className="py-3">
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
      {/* Encabezado */}
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h4 className="mb-0">Consultar Matrículas</h4>
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            <i className="bi bi-arrow-left me-2"></i>
            Volver
          </Button>
        )}
      </div>

      {/* Card: Filtros */}
      <Card className="mb-3">
        <Card.Header>
          <strong>Filtros</strong>
        </Card.Header>
        <Card.Body>
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              buscarMatriculas();
            }}
          >
            <Row>
              <Col md={3}>
                <Form.Group className="mb-3 mb-md-0">
                  <Form.Label>GRADO</Form.Label>
                  <Form.Select
                    value={filtros.grado}
                    onChange={(e) =>
                      setFiltros({ ...filtros, grado: e.target.value })
                    }
                  >
                    <option value="">TODOS</option>
                    {grados.map((g) => (
                      <option key={g.id_grado} value={g.id_grado}>
                        {g.nombre}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={3}>
                <Form.Group className="mb-3 mb-md-0">
                  <Form.Label>CURSO</Form.Label>
                  <Form.Select
                    value={filtros.curso}
                    onChange={(e) =>
                      setFiltros({ ...filtros, curso: e.target.value })
                    }
                  >
                    <option value="">TODOS</option>
                    {cursos.map((c) => (
                      <option key={c.id_curso} value={c.id_curso}>
                        {c.nombre_completo}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={2}>
                <Form.Group className="mb-3 mb-md-0">
                  <Form.Label>AÑO</Form.Label>
                  <Form.Control
                    type="number"
                    value={filtros.anio}
                    onChange={(e) =>
                      setFiltros({ ...filtros, anio: e.target.value })
                    }
                  />
                </Form.Group>
              </Col>

              <Col md={2}>
                <Form.Group className="mb-3 mb-md-0">
                  <Form.Label>ESTADO</Form.Label>
                  <Form.Select
                    value={filtros.estado}
                    onChange={(e) =>
                      setFiltros({ ...filtros, estado: e.target.value })
                    }
                  >
                    <option value="">TODOS</option>
                    <option value="1">ACTIVAS</option>
                    <option value="2">CANCELADAS</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={2}>
                <Form.Label> </Form.Label>
                <Button
                  type="submit"
                  variant="primary"
                  className="w-100"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      BUSCANDO...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-search me-2"></i>
                      BUSCAR
                    </>
                  )}
                </Button>
              </Col>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      {/* Card: Resultados */}
      <Card>
        <Card.Header className="d-flex justify-content-between align-items-center">
          <Badge bg="info" className="py-2 px-3">
            <i className="bi bi-list-ol me-2"></i>
            TOTAL: {matriculas.length} MATRÍCULA(S)
          </Badge>
          <Button variant="success" size="sm" onClick={exportarCSV}>
            <i className="bi bi-file-earmark-excel me-2"></i>
            EXPORTAR A CSV
          </Button>
        </Card.Header>

        <Card.Body>
          <div className="table-responsive">
            <Table striped bordered hover className="mb-0">
              <thead className="table-dark">
                <tr>
                  <th>Nº MATRÍCULA</th>
                  <th>ESTUDIANTE</th>
                  <th>DOCUMENTO</th>
                  <th>CURSO</th>
                  <th>FECHA</th>
                  <th className="text-center">ESTADO</th>
                  <th className="text-center">ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {matriculas.map((mat) => (
                  <tr key={mat.id_matricula}>
                    <td>
                      <strong>{mat.numero_matricula}</strong>
                    </td>
                    <td>{mat.nombre_estudiante}</td>
                    <td>{mat.numero_identificacion}</td>
                    <td>
                      <Badge bg="secondary">{mat.curso_completo}</Badge>
                    </td>
                    <td>
                      {new Date(mat.fecha_matricula).toLocaleDateString('es-CO')}
                    </td>
                    <td className="text-center">
                      <Badge bg={mat.estado === 'Activa' ? 'success' : 'danger'}>
                        {mat.estado}
                      </Badge>
                    </td>
                    <td className="text-center">
                      <Button
                        variant="info"
                        size="sm"
                        className="me-1"
                        title="Ver detalle"
                        onClick={() => verDetalle(mat.id_matricula)}
                      >
                        <i className="bi bi-eye"></i>
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        className="me-1"
                        title="Imprimir"
                        onClick={() => imprimirMatricula(mat.id_matricula)}
                      >
                        <i className="bi bi-printer"></i>
                      </Button>
                      {mat.estado === 'Activa' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => cancelarMatricula(mat.id_matricula)}
                          title="Cancelar matrícula"
                        >
                          <i className="bi bi-x-circle"></i>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>

          {matriculas.length === 0 && !loading && (
            <Alert variant="warning" className="text-center mt-3">
              <i className="bi bi-exclamation-triangle me-2"></i>
              NO SE ENCONTRARON MATRÍCULAS CON LOS FILTROS SELECCIONADOS
            </Alert>
          )}

          {loading && (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <p className="mt-3 text-muted">Cargando matrículas...</p>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Modal: Detalle de matrícula */}
      <Modal show={showDetalle} onHide={cerrarDetalle} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="bi bi-info-circle me-2"></i>
            Detalle de Matrícula
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detalleLoading && (
            <div className="text-center py-4">
              <Spinner animation="border" variant="primary" />
              <p className="mt-3 text-muted">Cargando detalle...</p>
            </div>
          )}

          {!detalleLoading && detalle && (
            <div className="container-fluid">
              <Row className="mb-3">
                <Col md={6}>
                  <strong>Nº Matrícula:</strong> {detalle.numero_matricula}
                </Col>
                <Col md={6} className="text-md-end">
                  <Badge bg={detalle.estado === 'Activa' ? 'success' : 'danger'}>
                    {detalle.estado}
                  </Badge>
                </Col>
              </Row>
              <Row>
                <Col md={6} className="mb-2">
                  <div><strong>Estudiante:</strong> {detalle.nombre_estudiante}</div>
                  <div><strong>Documento:</strong> {detalle.numero_identificacion}</div>
                  <div>
                    <strong>Fecha matrícula:</strong>{' '}
                    {new Date(detalle.fecha_matricula).toLocaleDateString('es-CO')}
                  </div>
                  <div><strong>Año lectivo:</strong> {detalle.anio_lectivo}</div>
                </Col>
                <Col md={6} className="mb-2">
                  <div><strong>Curso:</strong> {detalle.grado} {detalle.grupo}</div>
                  <div><strong>Docente:</strong> {detalle.nombre_docente}</div>
                  <div><strong>Código estudiante:</strong> {detalle.codigo_estudiante}</div>
                  <div><strong>Estado:</strong> {detalle.estado}</div>
                </Col>
              </Row>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={cerrarDetalle}>Cerrar</Button>
          {detalle && (
            <Button variant="primary" onClick={() => imprimirMatricula(detalle.id_matricula)}>
              <i className="bi bi-printer me-2"></i>
              Imprimir
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default ListaMatriculas;