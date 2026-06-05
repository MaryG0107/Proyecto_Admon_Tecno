const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

// Todas las rutas requieren ser admin
router.use(verificarToken, soloAdmin);

router.get('/metricas', admin.obtenerMetricas);
router.get('/clientes', admin.listarClientes);
router.get('/clientes/:id', admin.detalleCliente);
router.put('/clientes/:id', admin.actualizarCliente);
router.patch('/clientes/:id/estado', admin.cambiarEstadoCliente);
router.get('/transacciones', admin.listarTransacciones);
router.post('/transacciones', admin.registrarTransaccion);

// Gestion de usuarios administrativos
router.get('/usuarios', admin.listarUsuariosAdmin);
router.post('/usuarios', admin.crearUsuarioAdmin);
router.put('/usuarios/:id', admin.actualizarUsuarioAdmin);
router.patch('/usuarios/:id/estado', admin.cambiarEstadoUsuarioAdmin);

// Gestion de recompensas
router.get('/recompensas', admin.listarRecompensasAdmin);
router.post('/recompensas', admin.crearRecompensa);
router.put('/recompensas/:id', admin.actualizarRecompensa);
router.patch('/recompensas/:id/estado', admin.cambiarEstadoRecompensa);

// Validacion de canjes
router.get('/canjes', admin.listarCanjes);
router.get('/canjes/buscar/:codigo', admin.buscarCanjePorCodigo);
router.patch('/canjes/:id/validar', admin.validarCanje);
router.patch('/canjes/:id/cancelar', admin.cancelarCanje);

// Inactividad y notificacion de clientes
router.get('/clientes-inactividad', admin.listarClientesPorInactividad);
router.post('/clientes/:id/notificar', admin.notificarCliente);

// Reportes (con filtros de fecha)
router.get('/reporte/ventas', admin.reporteVentas);
router.get('/reporte/canjes', admin.reporteCanjes);

// Reparaciones (acceso para tecnicos tambien)
router.get('/reparaciones', admin.listarReparaciones);
router.patch('/reparaciones/:id/estado', admin.actualizarEstadoReparacion);
router.patch('/reparaciones/:id/asignar-tecnico', admin.asignarTecnico);

// Lista de tecnicos
router.get('/tecnicos', admin.listarTecnicos);

// Notificaciones admin/tecnico
router.get('/notificaciones', admin.obtenerNotificacionesAdmin);
router.patch('/notificaciones/leer-todas', admin.marcarTodasNotifAdmin);
router.patch('/notificaciones/:id/leer', admin.marcarNotifAdminLeida);

// Notificar masivamente a inactivos
router.post('/notificar-inactivos', admin.notificarInactivos);

// Dashboard financiero (rol contador)
router.get('/finanzas/dashboard', admin.dashboardFinanciero);
router.get('/finanzas/exportar', admin.exportarFinanzas);
router.get('/finanzas/estado-resultados', admin.estadoResultados);

module.exports = router;
