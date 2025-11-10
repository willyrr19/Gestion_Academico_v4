const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Configuración
dotenv.config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
const routes = require('./routes');
app.use('/api', routes);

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

// Manejo de errores generales
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

// Iniciar servidor
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀 SERVIDOR INICIADO');
  console.log('='.repeat(50));
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`📊 Base de datos: ${process.env.DB_NAME}`);
  console.log(`🔌 Puerto MySQL: ${process.env.DB_PORT || 3307}`);
  console.log(`🔧 Entorno: ${process.env.NODE_ENV || 'development'}`);
  console.log('='.repeat(50));
});

// Manejo de errores no capturados
process.on('unhandledRejection', (error) => {
  console.error('❌ Error no manejado:', error);
  process.exit(1);
});

process.on('SIGINT', () => {
  console.log('\n👋 Cerrando servidor...');
  process.exit(0);
});