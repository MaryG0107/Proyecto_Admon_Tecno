/**
 * =====================================================
 * FLORYCELL LOYAL - Backend API
 * Servidor Express principal
 * =====================================================
 * Universidad Mariano Gálvez de Guatemala
 * Administración de Tecnologías de Información
 * Autor: Carlos Morales
 * =====================================================
 */
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
require('dotenv').config();

// Importar rutas
const authRoutes = require('./routes/authRoutes');
const clientesRoutes = require('./routes/clientesRoutes');
const productosRoutes = require('./routes/productosRoutes');
const recomendacionesRoutes = require('./routes/recomendacionesRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================
// MIDDLEWARES GLOBALES
// ============================================
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logger HTTP en desarrollo
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ============================================
// RUTAS
// ============================================
// Ruta de health check / información
app.get('/', (req, res) => {
  res.json({
    nombre: 'Florycell Loyal API',
    version: '1.0.0',
    descripcion: 'Sistema de lealtad con IA para Florycell y Más',
    institucion: 'Universidad Mariano Gálvez de Guatemala',
    endpoints: {
      auth: '/api/auth',
      clientes: '/api/clientes',
      catalogo: '/api/catalogo',
      recomendaciones: '/api/recomendaciones',
      admin: '/api/admin'
    },
    estado: 'activo'
  });
});

app.get('/health', async (req, res) => {
  try {
    const { query } = require('./config/database');
    await query('SELECT 1');
    res.json({ status: 'OK', database: 'connected' });
  } catch (error) {
    res.status(503).json({ status: 'ERROR', database: 'disconnected' });
  }
});

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/catalogo', productosRoutes);
app.use('/api/recomendaciones', recomendacionesRoutes);
app.use('/api/admin', adminRoutes);

// ============================================
// MANEJO DE ERRORES
// ============================================
// Ruta no encontrada
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
});

// Manejador global de errores
app.use((err, req, res, next) => {
  console.error('❌ Error no controlado:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Error interno del servidor',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// ============================================
// INICIAR SERVIDOR
// ============================================
const { ejecutarMigraciones } = require('./config/migrations');

app.listen(PORT, async () => {
  console.log('');
  console.log('🌸 ========================================');
  console.log('   FLORYCELL LOYAL - API Backend');
  console.log('========================================');
  console.log(`✅ Servidor corriendo en puerto ${PORT}`);
  console.log(`📍 URL local: http://localhost:${PORT}`);
  console.log(`🔧 Modo: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🤖 IA Service: ${process.env.IA_SERVICE_URL || 'http://localhost:5001'}`);
  console.log('========================================');
  console.log('');

  // Ejecutar migraciones automaticas (idempotentes)
  try {
    await ejecutarMigraciones();
  } catch (err) {
    console.error('Error en migraciones (continuando):', err.message);
  }
});

module.exports = app;
