/**
 * Controlador de Recomendaciones IA
 * Se comunica con el microservicio Python (Flask + Scikit-learn)
 * para obtener recomendaciones personalizadas
 */
const axios = require('axios');
const { query } = require('../config/database');

const IA_SERVICE_URL = process.env.IA_SERVICE_URL || 'http://localhost:5001';

/**
 * GET /api/recomendaciones
 * Obtiene las recomendaciones vigentes del cliente (desde el cache de BD)
 */
const obtenerRecomendaciones = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const limite = parseInt(req.query.limite) || 10;

    const result = await query(
      `SELECT r.id, r.score, r.razon, r.tipo_recomendacion,
              r.mostrada, r.clickeada,
              p.id AS producto_id, p.sku, p.nombre, p.descripcion,
              p.precio, p.puntos_otorgados, p.compatible_con, p.es_servicio,
              cat.nombre AS categoria
       FROM recomendaciones r
       JOIN productos p ON r.producto_id = p.id
       JOIN categorias cat ON p.categoria_id = cat.id
       WHERE r.cliente_id = $1
         AND p.activo = TRUE
         AND r.fecha_expiracion > CURRENT_TIMESTAMP
       ORDER BY r.score DESC
       LIMIT $2`,
      [clienteId, limite]
    );

    res.json({
      success: true,
      total: result.rowCount,
      data: result.rows
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener recomendaciones' });
  }
};

/**
 * POST /api/recomendaciones/generar
 * Llama al microservicio Python para generar nuevas recomendaciones
 * Las guarda en BD para uso posterior (cache)
 */
const generarRecomendaciones = async (req, res) => {
  try {
    const clienteId = req.user.id;

    // 1. Obtener datos del cliente para enviar a la IA
    const datosCliente = await query(
      `SELECT
        c.id, c.nivel_lealtad,
        json_agg(DISTINCT jsonb_build_object(
          'marca', dc.marca,
          'modelo', dc.modelo,
          'fecha_compra', dc.fecha_compra
        )) AS dispositivos,
        json_agg(DISTINCT jsonb_build_object(
          'producto_id', d.producto_id,
          'fecha', t.fecha,
          'cantidad', d.cantidad
        )) FILTER (WHERE d.producto_id IS NOT NULL) AS compras
       FROM clientes c
       LEFT JOIN dispositivos_cliente dc ON c.id = dc.cliente_id
       LEFT JOIN transacciones t ON c.id = t.cliente_id AND t.estado = 'completada'
       LEFT JOIN detalle_transaccion d ON t.id = d.transaccion_id
       WHERE c.id = $1
       GROUP BY c.id`,
      [clienteId]
    );

    if (datosCliente.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    // 2. Llamar al microservicio Python
    let recomendacionesIA;
    try {
      const respuesta = await axios.post(
        `${IA_SERVICE_URL}/recomendar`,
        { cliente: datosCliente.rows[0] },
        { timeout: 5000 }
      );
      recomendacionesIA = respuesta.data.recomendaciones || [];
    } catch (iaError) {
      console.warn('⚠️ Microservicio IA no disponible, usando fallback');
      // Fallback: recomendar productos populares si la IA falla
      const populares = await query(
        `SELECT p.id, 0.5 AS score, 'Producto popular en Florycell' AS razon
         FROM productos p
         LEFT JOIN detalle_transaccion d ON p.id = d.producto_id
         WHERE p.activo = TRUE
         GROUP BY p.id
         ORDER BY COUNT(d.id) DESC
         LIMIT 5`
      );
      recomendacionesIA = populares.rows.map(p => ({
        producto_id: p.id,
        score: p.score,
        razon: p.razon,
        tipo_recomendacion: 'cross_sell'
      }));
    }

    // 3. Limpiar recomendaciones anteriores y guardar las nuevas
    await query(
      'DELETE FROM recomendaciones WHERE cliente_id = $1 AND fecha_expiracion < CURRENT_TIMESTAMP',
      [clienteId]
    );

    const guardadas = [];
    for (const rec of recomendacionesIA) {
      try {
        const r = await query(
          `INSERT INTO recomendaciones
           (cliente_id, producto_id, score, razon, tipo_recomendacion)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [clienteId, rec.producto_id, rec.score,
           rec.razon || 'Recomendado para ti',
           rec.tipo_recomendacion || 'historial']
        );
        guardadas.push(r.rows[0].id);
      } catch (e) {
        // Continuar si una falla (ej: producto inexistente)
        console.warn('Recomendación no insertada:', e.message);
      }
    }

    res.json({
      success: true,
      message: `Se generaron ${guardadas.length} recomendaciones nuevas`,
      data: { total_generadas: guardadas.length }
    });

  } catch (error) {
    console.error('Error al generar recomendaciones:', error);
    res.status(500).json({ success: false, message: 'Error al generar recomendaciones' });
  }
};

/**
 * POST /api/recomendaciones/:id/click
 * Registra que el cliente hizo click en una recomendación (métrica de la IA)
 */
const registrarClick = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { id } = req.params;

    const result = await query(
      `UPDATE recomendaciones
       SET clickeada = TRUE
       WHERE id = $1 AND cliente_id = $2
       RETURNING id`,
      [id, clienteId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Recomendación no encontrada' });
    }

    res.json({ success: true, message: 'Click registrado' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al registrar click' });
  }
};

module.exports = {
  obtenerRecomendaciones,
  generarRecomendaciones,
  registrarClick
};
