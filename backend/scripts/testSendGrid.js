const path = require('path');
// Carga .env desde la raíz del proyecto
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), override: true });

const { sendMail } = require('../services/mailer');

async function main() {
  const to = process.env.TEST_EMAIL_TO || process.env.SMTP_FROM;
  if (!to) {
    console.error('Falta TEST_EMAIL_TO o SMTP_FROM en el .env');
    process.exit(1);
  }

  try {
    const result = await sendMail({
      to,
      subject: 'Prueba SendGrid/SMTP integrada',
      html: '<p>Hola 👋<br/>Este es un correo de prueba del servicio unificado.</p>'
    });

    console.log('Resultado de envío:', result);
  } catch (err) {
    console.error('Error al enviar correo de prueba:', err);
    process.exit(1);
  }
}

main();