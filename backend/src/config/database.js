/**
 * Configuración de conexión a PostgreSQL usando pool
 * Pool maneja múltiples conexiones simultáneas de forma eficiente
 */
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'florycell_loyal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20,                      // máximo de conexiones simultáneas
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Verificar conexión al iniciar
pool.on('connect', () => {
  console.log('✅ Conectado a PostgreSQL: ' + process.env.DB_NAME);
});

pool.on('error', (err) => {
  console.error('❌ Error en pool de PostgreSQL:', err);
  process.exit(-1);
});

/**
 * Helper para ejecutar queries con logging automático en desarrollo
 */
const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Query ejecutada en ${duration}ms - filas: ${res.rowCount}`);
    }
    return res;
  } catch (error) {
    console.error('❌ Error en query SQL:', error.message);
    throw error;
  }
};

module.exports = { pool, query };
