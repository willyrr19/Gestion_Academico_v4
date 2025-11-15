const nodemailer = require('nodemailer');
let sgMail = null;
try {
  sgMail = require('@sendgrid/mail');
} catch (_) {}

function getEnv() {
  const {
    SENDGRID_API_KEY,
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_FROM
  } = process.env;
  return { SENDGRID_API_KEY, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM };
}

async function sendMail({ to, subject, text, html, from }) {
  const env = getEnv();
  const fromAddr = from || env.SMTP_FROM || 'Sistema <no-reply@sistema.local>';

  // Modo prueba forzado: siempre usar Ethereal
  const forceTest = String(process.env.FORCE_TEST_EMAILS || '').toLowerCase();
  if (forceTest === 'true' || forceTest === '1' || forceTest === 'yes') {
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass }
    });
    const info = await transporter.sendMail({ from: 'Sistema <no-reply@sistema.local>', to: testAccount.user, subject, text, html });
    const previewUrl = nodemailer.getTestMessageUrl(info);
    console.log(`📧 [ETHEREAL(FORCED)] Vista previa: ${previewUrl}`);
    return { status: 'enviada_test', previewUrl, provider: 'ethereal_forced' };
  }

  // Preferir SendGrid API si está disponible
  if (env.SENDGRID_API_KEY && sgMail) {
    try {
      sgMail.setApiKey(env.SENDGRID_API_KEY);
      await sgMail.send({ to, from: fromAddr, subject, text, html });
      return { status: 'enviada', previewUrl: null, provider: 'sendgrid' };
    } catch (e) {
      const reason = e?.response?.body?.errors || e.message;
      console.warn('SendGrid envío falló:', reason);
      // Continuar a fallbacks
    }
  }

  // Fallback a SMTP clásico si está configurado
  if (env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS && env.SMTP_FROM) {
    try {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT),
        secure: Number(env.SMTP_PORT) === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
      });
      await transporter.sendMail({ from: fromAddr, to, subject, text, html });
      return { status: 'enviada', previewUrl: null, provider: 'smtp' };
    } catch (e) {
      console.warn('SMTP envío falló:', e?.message || e);
      // Continuar a Ethereal
    }
  }

  // Último fallback: Ethereal (modo prueba)
  const testAccount = await nodemailer.createTestAccount();
  const transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: { user: testAccount.user, pass: testAccount.pass }
  });
  const info = await transporter.sendMail({ from: 'Sistema <no-reply@sistema.local>', to: testAccount.user, subject, text, html });
  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log(`📧 [ETHEREAL] Vista previa: ${previewUrl}`);
  return { status: 'enviada_test', previewUrl, provider: 'ethereal' };
}

module.exports = { sendMail };