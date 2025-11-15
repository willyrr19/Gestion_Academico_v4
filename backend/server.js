const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const path = require('path');
const pool = require('./config/database');

// Configuración
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const app = express();

// Middlewares
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174'
];
app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (/^http:\/\/localhost:\d+$/.test(origin)) return callback(null, true);
    const envOrigin = process.env.FRONTEND_ORIGIN;
    if (envOrigin && origin === envOrigin) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET','POST','PUT','PATCH','DELETE'],
  allowedHeaders: ['Content-Type','Authorization'],
  credentials: true
}));
app.use(helmet());
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
const routes = require('./routes');
app.use('/api', (req, res, next) => {
  if (req.path.toLowerCase() === '/login') return loginLimiter(req, res, next);
  next();
}, routes);

// Ruta de demostración de error (solo en desarrollo)
if ((process.env.NODE_ENV || 'development') !== 'production') {
  app.get('/error-demo', (req, res) => {
    // Forzamos un error para verificar el controlador de errores 500
    throw new Error('Error de demostración (500)');
  });
}

// Bootstrap básico de base de datos (tablas núcleo y usuario admin por defecto)
try {
  const { bootstrap } = require('./config/bootstrap');
  bootstrap().catch(() => {});
} catch (_) {}

// Ruta de prueba
app.get('/', (req, res) => {
  res.json({
    message: 'API Sistema de Gestión Educativa',
    version: '1.0.0',
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    endpoints: {
      auth: '/api/login',
      estudiantes: '/api/estudiante/:id',
      matriculas: '/api/matriculas',
      notas: '/api/calificaciones/:idMatricula',
      reportes: '/api/reportes/*'
    }
  });
});

// Manejo de errores 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Utilidades para el controlador de errores
function isApiRequest(req) {
  const url = (req.originalUrl || req.url || '').toLowerCase();
  return url.startsWith('/api');
}

function generateRequestId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Manejo de errores generales (HTTP 500)
app.use((err, req, res, next) => {
  const requestId = generateRequestId();
  const ref = `[RID:${requestId}]`;

  // Logs técnicos completos para diagnóstico
  console.error(`❌ Error de servidor ${ref}`);
  if (err && err.stack) {
    console.error(err.stack);
  } else {
    console.error(err);
  }

  // Respuesta amigable al usuario, manteniendo código 500
  res.status(500);

  if (isApiRequest(req)) {
    // API: responder JSON estructurado y claro
    return res.json({
      success: false,
      code: 'server_error',
      title: 'Algo no salió como estaba previsto',
      error: 'Tuvimos un inconveniente al procesar su solicitud. Intente nuevamente más tarde.',
      actions: [
        'Intente nuevamente en unos minutos.',
        'Si el problema persiste, contacte a soporte.'
      ],
      requestId,
      timestamp: new Date().toISOString()
    });
  }

  // HTML: página con formato visual mejorado y responsive
  const supportEmail = process.env.SUPPORT_EMAIL || 'soporte@example.com';
  const html = `<!DOCTYPE html>
  <html lang="es">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Algo no salió como estaba previsto</title>
      <style>
        :root { --bg:#0f172a; --card:#111827; --text:#e5e7eb; --muted:#9ca3af; --accent:#3b82f6; }
        * { box-sizing: border-box; }
        body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:linear-gradient(135deg, var(--bg), #1f2937); font-family: system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Arial, "Apple Color Emoji", "Segoe UI Emoji"; color:var(--text); }
        .container { width:100%; max-width:680px; padding:24px; }
        .card { background:rgba(17,24,39,0.85); backdrop-filter: blur(6px); border:1px solid rgba(229,231,235,0.08); border-radius:16px; padding:24px; box-shadow: 0 15px 40px rgba(0,0,0,0.35); }
        h1 { margin:0 0 12px; font-size:clamp(24px, 4vw, 32px); line-height:1.2; }
        p { margin:8px 0; color:var(--muted); font-size:clamp(14px, 2.4vw, 16px); }
        .actions { margin-top:16px; display:flex; gap:12px; flex-wrap:wrap; }
        .btn { display:inline-flex; align-items:center; gap:8px; padding:10px 14px; border-radius:10px; border:1px solid rgba(229,231,235,0.12); color:var(--text); text-decoration:none; font-weight:600; background:rgba(255,255,255,0.03); transition:transform .15s ease, background .2s ease; }
        .btn:hover { transform: translateY(-1px); background:rgba(255,255,255,0.06); }
        .hint { margin-top:16px; font-size:12px; color:var(--muted); }
        .badge { display:inline-block; margin-left:8px; padding:2px 8px; border-radius:999px; font-size:12px; color:#fff; background: #ef4444; }
        .footer { margin-top:18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
        .brand { font-weight:700; letter-spacing:0.2px; color:var(--text); }
      </style>
    </head>
    <body>
      <main class="container">
        <section class="card" role="alert" aria-live="polite">
          <h1>Algo no salió como estaba previsto</h1>
          <p>Estamos teniendo dificultades para procesar su solicitud en este momento.</p>
          <p>Nuestro equipo ya fue notificado. Intente nuevamente más tarde.</p>
          <div class="actions">
            <a class="btn" href="/" aria-label="Volver al inicio">⟲ Volver al inicio</a>
            <a class="btn" href="mailto:${supportEmail}" aria-label="Contactar soporte">✉ Contactar soporte</a>
          </div>
          <div class="footer">
            <small class="hint">Id de referencia: ${requestId}</small>
            <small class="hint">Intente nuevamente en unos minutos.</small>
          </div>
        </section>
      </main>
    </body>
  </html>`;

  res.type('html').send(html);
});

// Iniciar servidor con fallback de puerto si está en uso
function startServer(initialPort) {
  let port = Number(initialPort) || 3001;
  let attempts = 0;

  function tryListen() {
    const server = app.listen(port, () => {
      console.log('='.repeat(50));
      console.log('🚀 SERVIDOR INICIADO');
      console.log('='.repeat(50));
      console.log(`📡 URL: http://localhost:${port}`);
      console.log(`📊 Base de datos: ${process.env.DB_NAME}`);
      console.log(`🔌 Puerto MySQL: ${process.env.DB_PORT || 3307}`);
      console.log(`🔧 Entorno: ${process.env.NODE_ENV || 'development'}`);
      console.log('='.repeat(50));

      // Intentar ejecutar bootstrap nuevamente una vez que la DB esté disponible
      setTimeout(async () => {
        try {
          const connection = await pool.getConnection();
          connection.release();
          const { bootstrap } = require('./config/bootstrap');
          await bootstrap();
          console.log('✅ Bootstrap post-inicio completado');
        } catch (err) {
          console.log('Bootstrap post-inicio falló:', err.message);
        }
      }, 500);
    });

    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && attempts < 5) {
        const old = port;
        port += 1;
        attempts += 1;
        console.warn(`⚠️ Puerto ${old} en uso, intentando en ${port}...`);
        setTimeout(tryListen, 250);
      } else {
        console.error('❌ No se pudo iniciar el servidor:', err.message || err);
        process.exit(1);
      }
    });
  }

  tryListen();
}

startServer(process.env.PORT);

// Manejo de errores no capturados
process.on('unhandledRejection', (error) => {
  console.error('❌ Error no manejado:', error);
  process.exit(1);
});

process.on('SIGINT', () => {
  console.log('\n👋 Cerrando servidor...');
  process.exit(0);
});
