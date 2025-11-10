const mysql = require('mysql2/promise');
require('dotenv').config();

let pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3307,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

// Verificar conexión
pool.getConnection()
  .then(connection => {
    console.log('✅ Conexión a la base de datos establecida');
    console.log(`📊 Base de datos: ${process.env.DB_NAME}`);
    console.log(`🔌 Puerto MySQL: ${process.env.DB_PORT || 3307}`);
    connection.release();
  })
  .catch(async (err) => {
    console.error('❌ Error al conectar a la base de datos:', err.message);
    console.error('Verifica:');
    console.error('- MySQL está corriendo en el puerto', process.env.DB_PORT || 3307);
    console.error('- La base de datos', process.env.DB_NAME, 'existe');
    console.error('- El usuario', process.env.DB_USER, 'tiene permisos');
    // Intentar fallback al puerto por defecto (3306)
    if ((process.env.DB_PORT || 3307) !== 3306) {
      console.log('🔁 Intentando conectar en el puerto 3306 como fallback...');
      try {
        pool = mysql.createPool({
          host: process.env.DB_HOST,
          port: 3306,
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD || '',
          database: process.env.DB_NAME,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0,
          charset: 'utf8mb4'
        });
        const connection = await pool.getConnection();
        console.log('✅ Conexión establecida en puerto fallback 3306');
        connection.release();
      } catch (fallbackErr) {
        console.error('❌ Falló también el puerto fallback 3306:', fallbackErr.message);
      }
    }
  });

module.exports = pool;