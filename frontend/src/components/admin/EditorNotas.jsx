import { useEffect, useMemo, useState } from 'react';
import { Container, Card, Row, Col, Form, Button, Alert, Table, Badge } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const EditorNotas = ({ onBack }) => {
  const currentYear = new Date().getFullYear();
  const [anio, setAnio] = useState(currentYear);
  const [grados, setGrados] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [asignaturas, setAsignaturas] = useState([]);
  const [periodos, setPeriodos] = useState([]);
  const [matriculas, setMatriculas] = useState([]);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [loading, setLoading] = useState(false);

  const [filtros, setFiltros] = useState({
    id_grado: '',
    id_curso: '',
    id_asignatura: '',
    id_periodo: ''
  });

  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const [gradosData, periodosData] = await Promise.all([
          api.getGrados(),
          api.getPeriodos()
        ]);
        setGrados(gradosData);
        setPeriodos(periodosData);
      } catch (e) {
        setError('Error cargando catálogos');
      }
    };
    cargarCatalogos();
  }, []);

  const handleGrado = async (idGrado) => {
    setFiltros((f) => ({ ...f, id_grado: idGrado, id_curso: '', id_asignatura: '' }));
    setCursos([]);
    setAsignaturas([]);
    setMatriculas([]);
    if (!idGrado) return;
    try {
      const [cursosData, asignaturasData] = await Promise.all([
        api.getCursos(idGrado),
        api.getAsignaturas(idGrado)
      ]);
      setCursos(cursosData);
      setAsignaturas(asignaturasData);
    } catch (e) {
      setError('No fue posible cargar cursos/asignaturas');
    }
  };

  const handleCurso = async (idCurso) => {
    setFiltros((f) => ({ ...f, id_curso: idCurso }));
    setMatriculas([]);
    if (!idCurso) return;
    try {
      const mats = await api.getMatriculas({ curso: idCurso, anio });
      setMatriculas(mats);
    } catch (e) {
      setError('Error cargando matrículas del curso');
    }
  };

  const handleAsignatura = (idAsignatura) => {
    setFiltros((f) => ({ ...f, id_asignatura: idAsignatura }));
  };

  const handlePeriodo = (idPeriodo) => {
    setFiltros((f) => ({ ...f, id_periodo: idPeriodo }));
  };

  const puedeEditar = useMemo(() => {
    return filtros.id_curso && filtros.id_asignatura && filtros.id_periodo;
  }, [filtros]);

  const guardarNota = async (idMatricula, valor) => {
    try {
      setError('');
      setExito('');
      const notaNum = parseFloat(valor);
      if (isNaN(notaNum) || notaNum < 0 || notaNum > 5) {
        throw new Error('La calificación debe estar entre 0 y 5');
      }
      setLoading(true);
      const res = await api.registrarNota({
        id_matricula: Number(idMatricula),
        id_asignatura: Number(filtros.id_asignatura),
        id_periodo: Number(filtros.id_periodo),
        calificacion: notaNum
      });
      setExito(`${res.message} • Estado: ${res.estado}`);
    } catch (e) {
      setError(e.message || 'Error al registrar nota');
    } finally {
      setLoading(false);
    }
  };

  const descargarBoletin = async (matricula) => {
    try {
      const cfg = await api.getConfiguracion();
      const year = anio;
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const calificaciones = await api.getCalificaciones(matricula.id_matricula);

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #333; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; color: #666; }
          .titulo { text-align: center; margin: 10px 0 20px; font-size: 18px; font-weight: bold; }
          .info { margin-bottom: 12px; font-size: 13px; }
          .info span { display: inline-block; margin-right: 20px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #ccc; padding: 6px; }
          th { background: #f5f5f5; }
          .aprobado { color: #198754; font-weight: bold; }
          .reprobado { color: #dc3545; font-weight: bold; }
          .footer { margin-top: 30px; font-size: 11px; color: #666; text-align: right; }
        </style>
      `;

      const filas = calificaciones.map((cal) => {
        const estadoText = cal.estado || 'Pendiente';
        const estadoClass = cal.estado === 'Aprobado' 
          ? 'aprobado' 
          : (cal.estado === 'Reprobado' ? 'reprobado' : '');
        return `
          <tr>
            <td><strong>${cal.asignatura}</strong></td>
            <td style=\"text-align:center\">${cal.periodo1 ?? '-'}</td>
            <td style=\"text-align:center\">${cal.periodo2 ?? '-'}</td>
            <td style=\"text-align:center\">${cal.periodo3 ?? '-'}</td>
            <td style=\"text-align:center\">${cal.periodo4 ?? '-'}</td>
            <td style=\"text-align:center\">${cal.nota_final ?? '-'}</td>
            <td style=\"text-align:center\" class=\"${estadoClass}\">${estadoText}</td>
          </tr>
        `;
      }).join('');

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset=\"utf-8\" />
            ${estilos}
            <title>Boletín académico</title>
          </head>
          <body>
            <div class=\"header\">
              <h1>${nombreInst}</h1>
              <p>${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</p>
            </div>
            <div class=\"titulo\">BOLETÍN ACADÉMICO — Año lectivo ${year}</div>
            <div class=\"info\">
              <span><strong>Estudiante:</strong> ${matricula.nombre_estudiante}</span>
              <span><strong>Documento:</strong> ${matricula.numero_identificacion}</span>
              <span><strong>Curso:</strong> ${cursos.find(c => c.id_curso == filtros.id_curso)?.nombre_completo || ''}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Asignatura</th>
                  <th>Periodo I</th>
                  <th>Periodo II</th>
                  <th>Periodo III</th>
                  <th>Periodo IV</th>
                  <th>Final</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                ${filas || '<tr><td colspan=\"7\" style=\"text-align:center\">Sin calificaciones registradas</td></tr>'}
              </tbody>
            </table>
            <div class=\"footer\">Generado: ${new Date().toLocaleString()}</div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando boletín:', e);
      setError('No se pudo generar el boletín. Intente nuevamente.');
    }
  };

  const descargarConstancia = async (matricula) => {
    try {
      const cfg = await api.getConfiguracion();
      const year = anio;
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const cursoNombre = cursos.find(c => c.id_curso == filtros.id_curso)?.nombre_completo || '';

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #333; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; color: #666; }
          .titulo { text-align: center; margin: 20px 0; font-size: 20px; font-weight: bold; }
          .contenido { font-size: 14px; line-height: 1.6; margin-top: 15px; }
          .info { margin-top: 12px; font-size: 13px; }
          .footer { margin-top: 40px; font-size: 12px; color: #666; }
          .firma { margin-top: 60px; text-align: center; }
          .firma .linea { border-top: 1px solid #000; width: 240px; margin: 0 auto; }
        </style>
      `;

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            ${estilos}
            <title>Constancia de estudio</title>
          </head>
          <body>
            <div class="header">
              <h1>${nombreInst}</h1>
              <p>${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</p>
            </div>
            <div class="titulo">CONSTANCIA DE ESTUDIO</div>
            <div class="contenido">
              La suscrita dirección certifica que el(la) estudiante <strong>${matricula.nombre_estudiante}</strong>, identificado(a) con documento <strong>${matricula.numero_identificacion}</strong>, se encuentra matriculado(a) y cursa el <strong>${cursoNombre}</strong> durante el año lectivo <strong>${year}</strong>.
            </div>
            <div class="info">
              Se expide la presente a solicitud del interesado, para los fines que considere pertinentes.
            </div>
            <div class="footer">Fecha de emisión: ${new Date().toLocaleDateString()}</div>
            <div class="firma">
              <div class="linea"></div>
              <div>Rector(a) / Director(a)</div>
            </div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando constancia:', e);
      setError('No se pudo generar la constancia. Intente nuevamente.');
    }
  };

  const descargarDuplicado = async (matricula) => {
    try {
      const cfg = await api.getConfiguracion();
      const year = anio;
      const nombreInst = cfg?.nombre_institucion || 'Institución Educativa';
      const direccionInst = cfg?.direccion || '';
      const telefonoInst = cfg?.telefono || '';

      const cursoNombre = cursos.find(c => c.id_curso == filtros.id_curso)?.nombre_completo || '';

      const estilos = `
        <style>
          body { font-family: Arial, sans-serif; margin: 30px; color: #333; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { margin: 0; font-size: 22px; }
          .header p { margin: 2px 0; font-size: 12px; color: #666; }
          .titulo { text-align: center; margin: 20px 0; font-size: 20px; font-weight: bold; }
          .contenido { font-size: 14px; line-height: 1.6; margin-top: 15px; }
          .tabla { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
          .tabla th, .tabla td { border: 1px solid #ccc; padding: 6px; }
          .tabla th { background: #f5f5f5; }
          .footer { margin-top: 30px; font-size: 12px; color: #666; }
        </style>
      `;

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            ${estilos}
            <title>Duplicado de matrícula</title>
          </head>
          <body>
            <div class="header">
              <h1>${nombreInst}</h1>
              <p>${direccionInst}${telefonoInst ? ' • ' + telefonoInst : ''}</p>
            </div>
            <div class="titulo">DUPLICADO DE MATRÍCULA</div>
            <div class="contenido">
              Se certifica que el(la) estudiante <strong>${matricula.nombre_estudiante}</strong>, identificado(a) con documento <strong>${matricula.numero_identificacion}</strong>, se encuentra matriculado(a) en el <strong>${cursoNombre}</strong> para el año lectivo <strong>${year}</strong>.
            </div>
            <table class="tabla">
              <tbody>
                <tr>
                  <th>ID Matrícula</th>
                  <td>${matricula.id_matricula}</td>
                </tr>
                <tr>
                  <th>Estudiante</th>
                  <td>${matricula.nombre_estudiante}</td>
                </tr>
                <tr>
                  <th>Documento</th>
                  <td>${matricula.numero_identificacion}</td>
                </tr>
                <tr>
                  <th>Curso</th>
                  <td>${cursoNombre}</td>
                </tr>
                <tr>
                  <th>Año lectivo</th>
                  <td>${year}</td>
                </tr>
              </tbody>
            </table>
            <div class="footer">Fecha de emisión: ${new Date().toLocaleDateString()}</div>
            <script>
              window.onload = function() { window.print(); };
            </script>
          </body>
        </html>
      `;

      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(html);
      w.document.close();
    } catch (e) {
      console.error('Error generando duplicado de matrícula:', e);
      setError('No se pudo generar el duplicado de matrícula. Intente nuevamente.');
    }
  };

  return (
    <Container className="py-4">
      <Button variant="link" className="mb-2" onClick={onBack}>← Volver</Button>
      <Card className="shadow-sm border-0">
        <Card.Header className="bg-white fw-semibold d-flex align-items-center justify-content-between">
          <span>Notas por Estudiante</span>
          <Badge bg="light" text="dark">Año {anio}</Badge>
        </Card.Header>
        <Card.Body>
          {error && (
            <AutoDismissAlert variant="danger" delay={4000} onClose={() => setError('')}>
              {error}
            </AutoDismissAlert>
          )}
          {exito && (
            <AutoDismissAlert variant="success" delay={4000} onClose={() => setExito('')}>
              {exito}
            </AutoDismissAlert>
          )}

          <Row className="mb-3">
            <Col md={3}>
              <Form.Label>Año lectivo</Form.Label>
              <Form.Select value={String(anio)} onChange={(e) => setAnio(Number(e.target.value))}>
                {[currentYear, currentYear - 1, currentYear - 2].map((a) => (
                  <option key={a} value={String(a)}>{a}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label>Grado</Form.Label>
              <Form.Select value={filtros.id_grado} onChange={(e) => handleGrado(e.target.value)}>
                <option value="">Seleccione...</option>
                {grados.map((g) => (
                  <option key={g.id_grado} value={g.id_grado}>{g.nombre}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label>Curso</Form.Label>
              <Form.Select value={filtros.id_curso} onChange={(e) => handleCurso(e.target.value)} disabled={!filtros.id_grado}>
                <option value="">Seleccione...</option>
                {cursos.map((c) => (
                  <option key={c.id_curso} value={c.id_curso}>{c.grupo} — {c.jornada || ''}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label>Asignatura</Form.Label>
              <Form.Select value={filtros.id_asignatura} onChange={(e) => handleAsignatura(e.target.value)} disabled={!asignaturas.length}>
                <option value="">Seleccione...</option>
                {asignaturas.map((a) => (
                  <option key={a.id_asignatura} value={a.id_asignatura}>{a.nombre}</option>
                ))}
              </Form.Select>
            </Col>
          </Row>

          <Row className="mb-3">
            <Col md={3}>
              <Form.Label>Período</Form.Label>
              <Form.Select value={filtros.id_periodo} onChange={(e) => handlePeriodo(e.target.value)}>
                <option value="">Seleccione...</option>
                {periodos.map((p) => (
                  <option key={p.id_periodo} value={p.id_periodo}>{p.nombre}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={9} className="d-flex align-items-end justify-content-end">
              <Badge bg={puedeEditar ? 'success' : 'secondary'} className="p-2">
                {puedeEditar ? 'Listo para editar' : 'Complete filtros'}
              </Badge>
            </Col>
          </Row>

          {matriculas.length === 0 && filtros.id_curso && (
            <Alert variant="secondary">No hay estudiantes matriculados en el curso seleccionado para el año {anio}.</Alert>
          )}

          {matriculas.length > 0 && (
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Estudiante</th>
                  <th>Nota (0-5)</th>
                  <th className="text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {matriculas.map((m) => (
                  <tr key={m.id_matricula}>
                    <td>{m.numero_identificacion}</td>
                    <td>{m.nombre_estudiante}</td>
                    <td style={{maxWidth: 120}}>
                      <Form.Control type="number" step="0.01" min="0" max="5" placeholder="0.00" id={`nota-${m.id_matricula}`} disabled={!puedeEditar} />
                    </td>
                    <td className="text-center" style={{width: 420}}>
                      <div className="d-flex flex-wrap gap-2 justify-content-center">
                        <Button variant="primary" size="sm" disabled={!puedeEditar || loading} onClick={() => {
                          const valor = document.getElementById(`nota-${m.id_matricula}`).value;
                          if (!valor) { setError('Ingrese una calificación'); return; }
                          guardarNota(m.id_matricula, valor);
                        }}>
                          <i className="bi bi-save me-2"></i>
                          Guardar
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => descargarBoletin(m)}>
                          <i className="bi bi-file-earmark-pdf me-2"></i>
                          Boletín
                        </Button>
                        <Button variant="success" size="sm" onClick={() => descargarConstancia(m)}>
                          <i className="bi bi-file-earmark-check me-2"></i>
                          Constancia
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => descargarDuplicado(m)}>
                          <i className="bi bi-file-earmark-text me-2"></i>
                          Duplicado
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
};

export default EditorNotas;