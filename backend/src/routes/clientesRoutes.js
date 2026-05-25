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

module.exports = router;
