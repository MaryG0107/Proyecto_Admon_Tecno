const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const { verificarToken } = require('../middlewares/auth');

router.post('/registro', auth.registrarCliente);
router.post('/login', auth.loginCliente);
router.post('/admin/login', auth.loginAdmin);
router.get('/me', verificarToken, auth.obtenerPerfil);
router.put('/cambiar-password', verificarToken, auth.cambiarPassword);
router.put('/actualizar-perfil', verificarToken, auth.actualizarPerfil);

module.exports = router;
