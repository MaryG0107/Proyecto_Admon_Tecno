const express = require('express');
const router = express.Router();
const prod = require('../controllers/productosController');
const { verificarToken, soloCliente } = require('../middlewares/auth');

// Productos públicos (cualquiera puede ver el catálogo)
router.get('/productos', prod.listarProductos);
router.get('/productos/categorias', prod.listarCategorias);

// Recompensas: lectura pública, canje requiere ser cliente
router.get('/recompensas', prod.listarRecompensas);
router.post('/recompensas/canjear', verificarToken, soloCliente, prod.canjearRecompensa);
router.get('/recompensas/mis-canjes', verificarToken, soloCliente, prod.misCanjes);

module.exports = router;
