/**
 * Controlador de Clientes
 * Maneja el dashboard, historial, dispositivos y datos personales del cliente
 */
const { query } = require('../config/database');

/**
 * GET /api/clientes/dashboard
 * Devuelve toda la info del dashboard principal del cliente
 */
const obtenerDashboard = async (req, res) => {
  try {
    const clienteId = req.user.id;

    // 1. Datos del cliente con estadísticas
    const cliente = await query(
      `SELECT id, nombre, apellido, email, puntos_actuales,
              puntos_totales_historicos, nivel_lealtad
       FROM clientes WHERE id = $1`,
      [clienteId]
    );

    // 2. Calcular puntos para el siguiente nivel
    const niveles = {
      'Bronce': { siguiente: 'Plata', umbral: 1500 },
      'Plata': { siguiente: 'Oro', umbral: 5000 },
      'Oro': { siguiente: 'Platino', umbral: 10000 },
      'Platino': { siguiente: null, umbral: null }
    };
    const nivelActual = cliente.rows[0].nivel_lealtad;
    const puntosHist = cliente.rows[0].puntos_totales_historicos;
    const infoNivel = niveles[nivelActual];
    const puntosParaSiguiente = infoNivel.umbral
      ? Math.max(0, infoNivel.umbral - puntosHist)
      : 0;

    // 3. Últimas 5 transacciones
    const transacciones = await query(
      `SELECT t.id, t.codigo_factura, t.tipo, t.total, t.puntos_ganados, t.fecha,
              COUNT(d.id) AS items
       FROM transacciones t
       LEFT JOIN detalle_transaccion d ON t.id = d.transaccion_id
       WHERE t.cliente_id = $1 AND t.estado = 'completada'
       GROUP BY t.id
       ORDER BY t.fecha DESC
       LIMIT 5`,
      [clienteId]
    );

    // 4. Recomendaciones IA top 3 (con datos del producto)
    const recomendaciones = await query(
      `SELECT r.id, r.score, r.razon, r.tipo_recomendacion,
              p.id AS producto_id, p.nombre, p.descripcion, p.precio,
              p.puntos_otorgados, cat.nombre AS categoria
       FROM recomendaciones r
       JOIN productos p ON r.producto_id = p.id
       JOIN categorias cat ON p.categoria_id = cat.id
       WHERE r.cliente_id = $1
         AND p.activo = TRUE
         AND r.fecha_expiracion > CURRENT_TIMESTAMP
       ORDER BY r.score DESC
       LIMIT 3`,
      [clienteId]
    );

    // Marcar recomendaciones como mostradas
    if (recomendaciones.rowCount > 0) {
      const ids = recomendaciones.rows.map(r => r.id);
      await query(
        'UPDATE recomendaciones SET mostrada = TRUE WHERE id = ANY($1)',
        [ids]
      );
    }

    // 5. Recompensas que puede canjear con sus puntos actuales
    const recompensasDisponibles = await query(
      `SELECT id, nombre, descripcion, puntos_requeridos, tipo, valor_descuento
       FROM recompensas
       WHERE activo = TRUE AND puntos_requeridos <= $1
       ORDER BY puntos_requeridos ASC
       LIMIT 3`,
      [cliente.rows[0].puntos_actuales]
    );

    res.json({
      success: true,
      data: {
        cliente: cliente.rows[0],
        progreso_nivel: {
          nivel_actual: nivelActual,
          siguiente_nivel: infoNivel.siguiente,
          puntos_actuales_historico: puntosHist,
          umbral_siguiente: infoNivel.umbral,
          puntos_para_siguiente: puntosParaSiguiente
        },
        ultimas_transacciones: transacciones.rows,
        recomendaciones_ia: recomendaciones.rows,
        recompensas_disponibles: recompensasDisponibles.rows
      }
    });

  } catch (error) {
    console.error('Error en dashboard:', error);
    res.status(500).json({ success: false, message: 'Error al cargar dashboard' });
  }
};

/**
 * GET /api/clientes/historial
 * Historial completo de transacciones del cliente con filtros opcionales
 */
const obtenerHistorial = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { tipo, desde, hasta, limite = 50 } = req.query;

    let sql = `
      SELECT t.id, t.codigo_factura, t.tipo, t.subtotal, t.descuento, t.total,
             t.puntos_ganados, t.metodo_pago, t.estado, t.fecha, t.observaciones,
             json_agg(
               json_build_object(
                 'producto_id', p.id,
                 'nombre', p.nombre,
                 'cantidad', d.cantidad,
                 'precio_unitario', d.precio_unitario,
                 'subtotal', d.subtotal_linea,
                 'es_servicio', p.es_servicio
               )
             ) AS items
      FROM transacciones t
      LEFT JOIN detalle_transaccion d ON t.id = d.transaccion_id
      LEFT JOIN productos p ON d.producto_id = p.id
      WHERE t.cliente_id = $1
    `;
    const params = [clienteId];
    let idx = 2;

    if (tipo) {
      sql += ` AND t.tipo = $${idx++}`;
      params.push(tipo);
    }
    if (desde) {
      sql += ` AND t.fecha >= $${idx++}`;
      params.push(desde);
    }
    if (hasta) {
      sql += ` AND t.fecha <= $${idx++}`;
      params.push(hasta);
    }

    sql += ` GROUP BY t.id ORDER BY t.fecha DESC LIMIT $${idx}`;
    params.push(parseInt(limite));

    const result = await query(sql, params);

    res.json({
      success: true,
      total: result.rowCount,
      data: result.rows
    });

  } catch (error) {
    console.error('Error en historial:', error);
    res.status(500).json({ success: false, message: 'Error al obtener historial' });
  }
};

/**
 * GET /api/clientes/dispositivos
 * Lista los dispositivos registrados del cliente
 */
const obtenerDispositivos = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const result = await query(
      `SELECT id, marca, modelo, color, imei, fecha_compra, notas, fecha_registro
       FROM dispositivos_cliente
       WHERE cliente_id = $1
       ORDER BY fecha_registro DESC`,
      [clienteId]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener dispositivos' });
  }
};

/**
 * POST /api/clientes/dispositivos
 * Agrega un nuevo dispositivo al perfil del cliente
 */
const agregarDispositivo = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { marca, modelo, color, imei, fecha_compra, notas } = req.body;

    if (!marca || !modelo) {
      return res.status(400).json({
        success: false,
        message: 'Marca y modelo son obligatorios'
      });
    }

    const result = await query(
      `INSERT INTO dispositivos_cliente
       (cliente_id, marca, modelo, color, imei, fecha_compra, notas)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [clienteId, marca, modelo, color || null, imei || null,
       fecha_compra || null, notas || null]
    );

    res.status(201).json({
      success: true,
      message: 'Dispositivo agregado correctamente',
      data: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al agregar dispositivo' });
  }
};

/**
 * GET /api/clientes/movimientos
 * Historial completo de movimientos de puntos
 */
const obtenerMovimientosPuntos = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const result = await query(
      `SELECT id, tipo, puntos, saldo_anterior, saldo_nuevo,
              descripcion, fecha, referencia_tipo, referencia_id
       FROM movimientos_puntos
       WHERE cliente_id = $1
       ORDER BY fecha DESC
       LIMIT 100`,
      [clienteId]
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener movimientos' });
  }
};

module.exports = {
  obtenerDashboard,
  obtenerHistorial,
  obtenerDispositivos,
  agregarDispositivo,
  obtenerMovimientosPuntos
};
