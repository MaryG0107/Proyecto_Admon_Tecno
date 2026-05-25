const express = require('express');
const router = express.Router();
const ia = require('../controllers/recomendacionesController');
const { verificarToken, soloCliente } = require('../middlewares/auth');

router.use(verificarToken, soloCliente);

router.get('/', ia.obtenerRecomendaciones);
router.post('/generar', ia.generarRecomendaciones);
router.post('/:id/click', ia.registrarClick);

module.exports = router;
