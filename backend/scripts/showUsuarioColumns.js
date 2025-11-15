const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), override: true });

const pool = require('../config/database');

async function main() {
  try {
    const [rows] = await pool.execute('SHOW COLUMNS FROM usuario');
    console.log('COLUMNAS EN usuario:');
    for (const r of rows) {
      console.log(`- ${r.Field} (${r.Type})`);
    }
  } catch (e) {
    console.error('Error al listar columnas:', e);
  } finally {
    process.exit(0);
  }
}

main();