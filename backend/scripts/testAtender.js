// Prueba flujo de recuperación: notificar → listar → atender
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), override: true });

async function run() {
  const baseUrl = `http://localhost:${process.env.PORT || 3003}/api`;
  console.log('Usando baseUrl:', baseUrl);

  // 1) Registrar solicitud de recuperación
  const payload = {
    tipoUsuario: 'administrador',
    username: process.env.TEST_USERNAME || 'admin',
    motivo: 'Prueba de integración de correo'
  };
  let resp = await fetch(`${baseUrl}/usuarios/recuperacion`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  console.log('POST /usuarios/recuperacion status:', resp.status);
  let data = await resp.json().catch(() => ({}));
  console.log('Respuesta registro:', data);

  // 2) Listar recuperaciones y tomar la más reciente
  resp = await fetch(`${baseUrl}/usuarios/recuperaciones`);
  console.log('GET /usuarios/recuperaciones status:', resp.status);
  const recs = await resp.json();
  const last = recs?.[0] || recs?.slice?.(-1)?.[0];
  if (!last?.id_recuperacion) {
    console.error('No se pudo obtener id_recuperacion');
    process.exit(1);
  }
  console.log('Usando id_recuperacion:', last.id_recuperacion);

  // 3) Atender recuperación → debe enviar correo al usuario
  resp = await fetch(`${baseUrl}/usuarios/recuperaciones/${last.id_recuperacion}/atender`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' }
  });
  console.log('PATCH /usuarios/recuperaciones/:id/atender status:', resp.status);
  data = await resp.json().catch(() => ({}));
  console.log('Resultado atender:', data);
}

run().catch(err => {
  console.error('Error en prueba Atender:', err);
  process.exit(1);
});