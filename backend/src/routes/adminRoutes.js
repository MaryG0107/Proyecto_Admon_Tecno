const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

// Todas las rutas requieren ser admin
router.use(verificarToken, soloAdmin);

router.get('/metricas', admin.obtenerMetricas);
router.get('/clientes', admin.listarClientes);
router.get('/clientes/:id', admin.detalleCliente);
router.get('/transacciones', admin.listarTransacciones);
router.post('/transacciones', admin.registrarTransaccion);

// Gestion de usuarios administrativos
router.get('/usuarios', admin.listarUsuariosAdmin);
router.post('/usuarios', admin.crearUsuarioAdmin);
router.put('/usuarios/:id', admin.actualizarUsuarioAdmin);
router.patch('/usuarios/:id/estado', admin.cambiarEstadoUsuarioAdmin);

module.exports = router;
