import { useEffect, useState } from 'react';
import { Container, Card, Form, Row, Col, Button } from 'react-bootstrap';
import AutoDismissAlert from '../common/AutoDismissAlert.jsx';
import api from '../../services/api';

const RegistrarEstudiante = ({ onBack }) => {
  const [tiposId, setTiposId] = useState([]);
  const [sexos, setSexos] = useState([]);
  const [paises, setPaises] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [exito, setExito] = useState('');

  const [form, setForm] = useState({
    id_tipo_identificacion: '',
    id_sexo: '',
    id_pais_nacimiento: '',
    numero_identificacion: '',
    primer_nombre: '',
    segundo_nombre: '',
    primer_apellido: '',
    segundo_apellido: '',
    fecha_nacimiento: '',
    direccion: '',
    barrio: '',
    telefono: '',
    email: ''
  });

  const cargarCatalogos = async () => {
    setError('');
    setWarning('');
    try {
      const results = await Promise.allSettled([
        api.getTiposIdentificacion(),
        api.getSexos(),
        api.getPaises()
      ]);
      const [rTipos, rSexos, rPaises] = results;
      if (rTipos.status === 'fulfilled') setTiposId(rTipos.value); else setWarning((w) => w || 'No se pudieron cargar Tipos de Identificación');
      if (rSexos.status === 'fulfilled') setSexos(rSexos.value); else setWarning((w) => w || 'No se pudieron cargar Sexos');
      if (rPaises.status === 'fulfilled') setPaises(rPaises.value); else setWarning((w) => w || 'No se pudieron cargar Países');
      if (results.some((r) => r.status === 'rejected')) {
        // No bloquear el formulario; informar y permitir reintentar
        setWarning((w) => w || 'Uno o más catálogos no cargaron. Puede reintentar.');
      }
    } catch (e) {
      setError('Error cargando catálogos');
    }
  };

  useEffect(() => { cargarCatalogos(); }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setExito('');
    setLoading(true);
    try {
      // Validación mínima
      const requeridos = [
        'id_tipo_identificacion', 'id_sexo', 'id_pais_nacimiento',
        'numero_identificacion', 'primer_nombre', 'primer_apellido',
        'fecha_nacimiento'
      ];
      for (const campo of requeridos) {
        if (!form[campo]) {
          throw new Error('Complete los campos obligatorios');
        }
      }
      const res = await api.registrarEstudiante(form);
      setExito(`Estudiante creado: código ${res.codigo_estudiante} (ID ${res.id_estudiante})`);
      setForm({
        id_tipo_identificacion: '', id_sexo: '', id_pais_nacimiento: '',
        numero_identificacion: '', primer_nombre: '', segundo_nombre: '',
        primer_apellido: '', segundo_apellido: '', fecha_nacimiento: '',
        direccion: '', barrio: '', telefono: '', email: ''
      });
    } catch (e) {
      setError(e.message || 'Error al registrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-4">
      {(error || warning || exito) && (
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
            {warning && (
              <AutoDismissAlert variant="warning" delay={4000} onClose={() => setWarning('')}>
                {warning}
              </AutoDismissAlert>
            )}
            {exito && (
              <AutoDismissAlert variant="success" delay={4000} onClose={() => setExito('')}>
                {exito}
              </AutoDismissAlert>
            )}
          </div>
        </div>
      )}
      <Button variant="link" className="mb-2" onClick={onBack}>
        ← Volver
      </Button>
      <Card className="shadow-sm border-0">
        <Card.Header className="bg-white fw-semibold">Registrar Estudiante</Card.Header>
        <Card.Body>
          {/* Mensajes movidos al overlay superior */}
          <Form onSubmit={handleSubmit}>
            <Row className="mb-3">
              <Col md={4}>
                <Form.Label>Tipo identificación *</Form.Label>
                <Form.Select name="id_tipo_identificacion" value={form.id_tipo_identificacion} onChange={handleChange}>
                  <option value="">Seleccione...</option>
                  {tiposId.map((t) => (
                    <option key={t.id_tipo_identificacion} value={t.id_tipo_identificacion}>{t.nombre}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label>Número documento *</Form.Label>
                <Form.Control name="numero_identificacion" value={form.numero_identificacion} onChange={handleChange} />
              </Col>
              <Col md={4}>
                <Form.Label>Sexo *</Form.Label>
                <Form.Select name="id_sexo" value={form.id_sexo} onChange={handleChange}>
                  <option value="">Seleccione...</option>
                  {sexos.map((s) => (
                    <option key={s.id_sexo} value={s.id_sexo}>{s.nombre}</option>
                  ))}
                </Form.Select>
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Label>Primer nombre *</Form.Label>
                <Form.Control name="primer_nombre" value={form.primer_nombre} onChange={handleChange} />
              </Col>
              <Col md={6}>
                <Form.Label>Segundo nombre</Form.Label>
                <Form.Control name="segundo_nombre" value={form.segundo_nombre} onChange={handleChange} />
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Label>Primer apellido *</Form.Label>
                <Form.Control name="primer_apellido" value={form.primer_apellido} onChange={handleChange} />
              </Col>
              <Col md={6}>
                <Form.Label>Segundo apellido</Form.Label>
                <Form.Control name="segundo_apellido" value={form.segundo_apellido} onChange={handleChange} />
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={4}>
                <Form.Label>Fecha nacimiento *</Form.Label>
                <Form.Control type="date" name="fecha_nacimiento" value={form.fecha_nacimiento} onChange={handleChange} />
              </Col>
              <Col md={4}>
                <Form.Label>País de nacimiento *</Form.Label>
                <Form.Select name="id_pais_nacimiento" value={form.id_pais_nacimiento} onChange={handleChange}>
                  <option value="">Seleccione...</option>
                  {paises.map((p) => (
                    <option key={p.id_pais} value={p.id_pais}>{p.nombre}</option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label>Teléfono</Form.Label>
                <Form.Control name="telefono" value={form.telefono} onChange={handleChange} />
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Label>Dirección</Form.Label>
                <Form.Control name="direccion" value={form.direccion} onChange={handleChange} />
              </Col>
              <Col md={6}>
                <Form.Label>Barrio</Form.Label>
                <Form.Control name="barrio" value={form.barrio} onChange={handleChange} />
              </Col>
            </Row>

            <Row className="mb-4">
              <Col md={6}>
                <Form.Label>Email</Form.Label>
                <Form.Control type="email" name="email" value={form.email} onChange={handleChange} />
              </Col>
            </Row>

            <div className="d-flex justify-content-between gap-2">
              <div>
                <Button variant="outline-secondary" onClick={cargarCatalogos} className="me-2">Reintentar catálogos</Button>
              </div>
              <div>
                <Button variant="secondary" onClick={onBack} className="me-2">Cancelar</Button>
                <Button variant="primary" type="submit" disabled={loading || !tiposId.length || !sexos.length || !paises.length}>
                  {loading ? 'Guardando...' : 'Registrar'}
                </Button>
              </div>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default RegistrarEstudiante;