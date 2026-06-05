const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/clientesController');
const { verificarToken, soloCliente } = require('../middlewares/auth');

// Todas las rutas requieren autenticación de cliente
router.use(verificarToken, soloCliente);

router.get('/dashboard', ctrl.obtenerDashboard);
router.get('/historial', ctrl.obtenerHistorial);
router.get('/movimientos', ctrl.obtenerMovimientosPuntos);
router.get('/dispositivos', ctrl.obtenerDispositivos);
router.post('/dispositivos', ctrl.agregarDispositivo);

// Notificaciones
router.get('/notificaciones', ctrl.obtenerNotificaciones);
router.patch('/notificaciones/leer-todas', ctrl.marcarTodasLeidas);
router.patch('/notificaciones/:id/leer', ctrl.marcarNotificacionLeida);

// Beneficios por nivel
router.get('/beneficios-nivel', ctrl.obtenerBeneficiosNivel);

// Avatar y resumen de puntos
router.put('/avatar', ctrl.actualizarAvatar);
router.get('/resumen-puntos', ctrl.obtenerResumenPuntos);

// Chatbot Flory (IA hibrida)
const chatbotCtrl = require('../controllers/chatbotController');
router.post('/chatbot', chatbotCtrl.conversar);

module.exports = router;
