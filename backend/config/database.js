const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const envPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: envPath, override: true });
const parsedEnv = (() => {
  try {
    const raw = fs.readFileSync(envPath);
    return dotenv.parse(raw);
  } catch (_) {
    return {};
  }
})();

const DB_HOST = parsedEnv.DB_HOST || process.env.DB_HOST;
const DB_PORT = Number((parsedEnv.DB_PORT || process.env.DB_PORT || 3307));
const DB_USER = parsedEnv.DB_USER || process.env.DB_USER;
const DB_PASSWORD = (parsedEnv.DB_PASSWORD || process.env.DB_PASSWORD || '');
const DB_NAME = parsedEnv.DB_NAME || process.env.DB_NAME;

let pool = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

async function createDatabaseIfMissing(port) {
  try {
    const conn = await mysql.createConnection({
      host: DB_HOST,
      port,
      user: DB_USER,
      password: DB_PASSWORD
    });
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    await conn.end();
    console.log(`🛠️  Base de datos '${DB_NAME}' creada/verificada en puerto ${port}`);
    // Re-crear pool apuntando a la BD recién creada
    pool = mysql.createPool({
      host: DB_HOST,
      port,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4'
    });
    const connection = await pool.getConnection();
    console.log('✅ Conexión a la base de datos establecida');
    console.log(`📊 Base de datos: ${DB_NAME}`);
    console.log(`🔌 Puerto MySQL: ${port}`);
    connection.release();
  } catch (dbCreateErr) {
    console.error('❌ No se pudo crear/verificar la base de datos:', dbCreateErr.message);
    throw dbCreateErr;
  }
}

// Verificar conexión
pool.getConnection()
  .then(connection => {
    console.log('✅ Conexión a la base de datos establecida');
    console.log(`📊 Base de datos: ${DB_NAME}`);
    console.log(`🔌 Puerto MySQL: ${DB_PORT}`);
    connection.release();
  })
  .catch(async (err) => {
    console.error('❌ Error al conectar a la base de datos:', err.message);
    console.error('Verifica:');
    console.error('- MySQL está corriendo en el puerto', DB_PORT);
    console.error('- La base de datos', DB_NAME, 'existe');
    console.error('- El usuario', DB_USER, 'tiene permisos');

    // Intentar crear la base si el error es "Unknown database"
    if (err.code === 'ER_BAD_DB_ERROR' || /Unknown database/i.test(err.message)) {
      try {
        await createDatabaseIfMissing(DB_PORT);
        return; // conexión ya validada dentro de createDatabaseIfMissing
      } catch (dbCreateErr) {
        // Si falla la creación en el puerto actual, intentamos fallback
      }
    }
    // Intentar fallback al puerto por defecto (3306)
    if (DB_PORT !== 3306) {
      console.log('🔁 Intentando conectar en el puerto 3306 como fallback...');
      try {
        pool = mysql.createPool({
          host: DB_HOST,
          port: 3306,
          user: DB_USER,
          password: DB_PASSWORD,
          database: DB_NAME,
          waitForConnections: true,
          connectionLimit: 10,
          queueLimit: 0,
          charset: 'utf8mb4'
        });
        try {
          const connection = await pool.getConnection();
          console.log('✅ Conexión establecida en puerto fallback 3306');
          connection.release();
        } catch (fallbackConnErr) {
          if (fallbackConnErr.code === 'ER_BAD_DB_ERROR' || /Unknown database/i.test(fallbackConnErr.message)) {
            await createDatabaseIfMissing(3306);
          } else {
            throw fallbackConnErr;
          }
        }
      } catch (fallbackErr) {
        console.error('❌ Falló también el puerto fallback 3306:', fallbackErr.message);
      }
    }
  });

module.exports = pool;