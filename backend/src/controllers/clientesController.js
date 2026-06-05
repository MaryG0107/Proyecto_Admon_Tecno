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

    // Actualizar ultima actividad del cliente
    await query(
      'UPDATE clientes SET ultima_actividad = CURRENT_TIMESTAMP WHERE id = $1',
      [clienteId]
    ).catch(() => {}); // No fallar si la columna no existe aun

    // ===== BONUS DE CUMPLEANOS =====
    // Si el cliente cumple anos este mes y no ha recibido bonus este ano, otorgar 100 pts
    const bonusCumple = await query(
      `SELECT id, nombre, fecha_nacimiento, puntos_actuales,
              bonus_cumple_otorgado_anio
       FROM clientes
       WHERE id = $1
         AND fecha_nacimiento IS NOT NULL
         AND EXTRACT(MONTH FROM fecha_nacimiento) = EXTRACT(MONTH FROM CURRENT_DATE)
         AND (bonus_cumple_otorgado_anio IS NULL
              OR bonus_cumple_otorgado_anio != EXTRACT(YEAR FROM CURRENT_DATE))`,
      [clienteId]
    );

    let mensajeCumple = null;
    if (bonusCumple.rowCount > 0) {
      const cli = bonusCumple.rows[0];
      const anio = new Date().getFullYear();
      const saldoAnterior = cli.puntos_actuales;
      // Otorgar 100 puntos de cumpleanos
      await query(
        `UPDATE clientes
         SET puntos_actuales = puntos_actuales + 100,
             puntos_totales_historicos = puntos_totales_historicos + 100,
             bonus_cumple_otorgado_anio = $1
         WHERE id = $2`,
        [anio, clienteId]
      );
      await query(
        `INSERT INTO movimientos_puntos
         (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, descripcion)
         VALUES ($1, 'bonificacion', 100, $2, $3, $4)`,
        [clienteId, saldoAnterior, saldoAnterior + 100,
         `Bonus por tu mes de cumpleanos`]
      );
      mensajeCumple = `Feliz mes de cumpleanos ${cli.nombre}! Te regalamos 100 puntos de bonus`;
    }

    // 1. Datos del cliente con estadísticas
    const cliente = await query(
      `SELECT id, nombre, apellido, email, puntos_actuales,
              puntos_totales_historicos, nivel_lealtad, codigo_referido,
              avatar_icono, avatar_color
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
    let recomendaciones = await query(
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

    // AUTO-GENERACION: Si no hay recomendaciones vigentes, intentar generarlas
    // llamando al microservicio de IA. Esto cubre 3 casos:
    //   1. Cliente nuevo sin recomendaciones precargadas
    //   2. Recomendaciones expiradas
    //   3. Cliente con nuevas transacciones desde la ultima generacion
    if (recomendaciones.rowCount === 0) {
      try {
        await generarRecomendacionesParaCliente(clienteId);
        // Reintentar consulta despues de generar
        recomendaciones = await query(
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
      } catch (err) {
        // Si la IA falla, no rompe el dashboard, solo no muestra recomendaciones
        console.warn('No se pudieron generar recomendaciones IA:', err.message);
      }
    }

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
        recompensas_disponibles: recompensasDisponibles.rows,
        mensaje_cumple: mensajeCumple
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

    // V9: Regenerar recomendaciones IA con el nuevo dispositivo
    // (asincrono, no bloquea la respuesta al usuario)
    let recomendacionesGeneradas = 0;
    try {
      recomendacionesGeneradas = await generarRecomendacionesParaCliente(clienteId);
    } catch (recError) {
      console.error('Error generando recomendaciones tras agregar dispositivo:', recError.message);
      // No bloqueamos la respuesta si falla la IA
    }

    // Notificar al cliente
    try {
      await query(
        `INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
         VALUES ($1, 'dispositivo_agregado', $2, $3, 'phone-fill', 'success', '/dashboard')`,
        [clienteId,
         '¡Recomendaciones actualizadas!',
         `Agregaste tu ${marca} ${modelo}. Hemos preparado ${recomendacionesGeneradas} recomendaciones especificas para tu dispositivo.`]
      );
    } catch (e) {}

    res.status(201).json({
      success: true,
      message: 'Dispositivo agregado correctamente' +
               (recomendacionesGeneradas > 0
                 ? `. Generamos ${recomendacionesGeneradas} recomendaciones para tu ${marca} ${modelo}`
                 : ''),
      data: result.rows[0],
      recomendaciones_generadas: recomendacionesGeneradas
    });
  } catch (error) {
    console.error('Error agregar dispositivo:', error);
    res.status(500).json({ success: false, message: 'Error al agregar dispositivo: ' + error.message });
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

/**
 * Helper: Llama al microservicio de IA para generar recomendaciones
 * Esta funcion se llama automaticamente cuando un cliente entra al
 * dashboard y no tiene recomendaciones vigentes en la BD.
 */
async function generarRecomendacionesParaCliente(clienteId) {
  const axios = require('axios');
  const IA_URL = process.env.IA_SERVICE_URL || 'http://localhost:5001';

  // 1. Obtener datos del cliente y sus dispositivos
  const datos = await query(
    `SELECT c.id, c.nivel_lealtad,
            json_agg(DISTINCT jsonb_build_object(
                'marca', dc.marca,
                'modelo', dc.modelo,
                'fecha_compra', dc.fecha_compra
            )) FILTER (WHERE dc.id IS NOT NULL) AS dispositivos
     FROM clientes c
     LEFT JOIN dispositivos_cliente dc ON c.id = dc.cliente_id
     WHERE c.id = $1
     GROUP BY c.id`,
    [clienteId]
  );

  if (datos.rowCount === 0) {
    throw new Error('Cliente no encontrado');
  }

  const cliente = datos.rows[0];
  const dispositivos = (cliente.dispositivos || []).filter(d => d && d.marca);

  // 2. Llamar al microservicio de IA (timeout corto para no colgar el dashboard)
  const respuesta = await axios.post(
    `${IA_URL}/recomendar`,
    {
      cliente: {
        id: clienteId,
        nivel_lealtad: cliente.nivel_lealtad,
        dispositivos
      },
      top_n: 8
    },
    { timeout: 5000 }
  );

  if (!respuesta.data.success || !respuesta.data.recomendaciones) {
    return 0;
  }

  // 3. Borrar recomendaciones expiradas/anteriores del cliente
  await query(
    'DELETE FROM recomendaciones WHERE cliente_id = $1',
    [clienteId]
  );

  // 4. Insertar nuevas recomendaciones con expiracion 30 dias
  let insertadas = 0;
  for (const rec of respuesta.data.recomendaciones) {
    try {
      await query(
        `INSERT INTO recomendaciones
         (cliente_id, producto_id, score, razon, tipo_recomendacion,
          fecha_generacion, fecha_expiracion, mostrada)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP,
                 CURRENT_TIMESTAMP + INTERVAL '30 days', FALSE)`,
        [clienteId, rec.producto_id, rec.score, rec.razon, rec.tipo_recomendacion]
      );
      insertadas++;
    } catch (err) {
      // Saltar duplicados o errores individuales
    }
  }

  console.log(`IA: Generadas ${insertadas} recomendaciones para cliente ${clienteId}`);
  return insertadas;
}

/**
 * GET /api/clientes/notificaciones
 * Lista notificaciones del cliente
 */
const obtenerNotificaciones = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const result = await query(
      `SELECT id, tipo, titulo, mensaje, icono, color, enlace, leida, fecha_creacion
       FROM notificaciones
       WHERE cliente_id = $1
       ORDER BY leida ASC, fecha_creacion DESC
       LIMIT 50`,
      [clienteId]
    );

    const noLeidas = result.rows.filter(n => !n.leida).length;

    res.json({
      success: true,
      total: result.rowCount,
      no_leidas: noLeidas,
      data: result.rows
    });
  } catch (error) {
    console.error('Error notificaciones:', error);
    res.status(500).json({ success: false, message: 'Error al obtener notificaciones' });
  }
};

/**
 * PATCH /api/clientes/notificaciones/:id/leer
 */
const marcarNotificacionLeida = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { id } = req.params;

    const result = await query(
      `UPDATE notificaciones SET leida = TRUE
       WHERE id = $1 AND cliente_id = $2
       RETURNING *`,
      [id, clienteId]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al marcar leida' });
  }
};

/**
 * PATCH /api/clientes/notificaciones/leer-todas
 */
const marcarTodasLeidas = async (req, res) => {
  try {
    const clienteId = req.user.id;
    await query(
      `UPDATE notificaciones SET leida = TRUE
       WHERE cliente_id = $1 AND leida = FALSE`,
      [clienteId]
    );
    res.json({ success: true, message: 'Todas las notificaciones marcadas como leidas' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

/**
 * GET /api/clientes/beneficios-nivel
 * Obtiene los beneficios del nivel del cliente
 */
const obtenerBeneficiosNivel = async (req, res) => {
  try {
    const clienteId = req.user.id;

    const cliente = await query(
      `SELECT nivel_lealtad FROM clientes WHERE id = $1`,
      [clienteId]
    );

    if (cliente.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    const nivelActual = cliente.rows[0].nivel_lealtad;

    // Obtener TODOS los beneficios agrupados por nivel
    const beneficios = await query(
      `SELECT nivel, icono, titulo, descripcion, orden
       FROM beneficios_nivel
       ORDER BY
         CASE nivel
           WHEN 'Bronce' THEN 1 WHEN 'Plata' THEN 2
           WHEN 'Oro' THEN 3 WHEN 'Platino' THEN 4
         END, orden`
    );

    res.json({
      success: true,
      nivel_actual: nivelActual,
      data: beneficios.rows
    });
  } catch (error) {
    console.error('Error beneficios:', error);
    res.status(500).json({ success: false, message: 'Error al obtener beneficios' });
  }
};

/**
 * PUT /api/clientes/avatar
 * Actualiza el avatar del cliente (icono + color)
 */
const actualizarAvatar = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { avatar_icono, avatar_color } = req.body;

    if (!avatar_icono || !avatar_color) {
      return res.status(400).json({
        success: false,
        message: 'Debes proporcionar icono y color'
      });
    }

    const iconosValidos = [
      'person-circle', 'person-fill', 'person-hearts',
      'emoji-smile', 'emoji-sunglasses', 'emoji-heart-eyes',
      'star-fill', 'lightning-fill', 'gem', 'phone-fill'
    ];
    const coloresValidos = [
      'primary', 'success', 'warning', 'danger',
      'info', 'secondary', 'dark', 'florycell'
    ];

    if (!iconosValidos.includes(avatar_icono)) {
      return res.status(400).json({ success: false, message: 'Icono invalido' });
    }
    if (!coloresValidos.includes(avatar_color)) {
      return res.status(400).json({ success: false, message: 'Color invalido' });
    }

    const result = await query(
      `UPDATE clientes
       SET avatar_icono = $1, avatar_color = $2
       WHERE id = $3
       RETURNING id, avatar_icono, avatar_color`,
      [avatar_icono, avatar_color, clienteId]
    );

    res.json({ success: true, message: 'Avatar actualizado', data: result.rows[0] });
  } catch (error) {
    console.error('Error actualizar avatar:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar avatar' });
  }
};

/**
 * GET /api/clientes/resumen-puntos
 * Resumen completo de puntos (ganados, canjeados, actuales, por mes)
 */
const obtenerResumenPuntos = async (req, res) => {
  try {
    const clienteId = req.user.id;

    // Resumen general (incluyendo stats de referidos)
    const resumen = await query(`
      SELECT
        c.puntos_actuales,
        c.puntos_totales_historicos AS puntos_ganados_total,
        c.puntos_totales_historicos - c.puntos_actuales AS puntos_usados_total,
        COALESCE(c.puntos_por_referidos, 0) AS puntos_por_referidos,
        COALESCE(c.cantidad_referidos, 0) AS cantidad_referidos,
        (SELECT COUNT(*) FROM canjes WHERE cliente_id = $1 AND estado != 'cancelado') AS total_canjes,
        (SELECT COALESCE(SUM(puntos_usados), 0) FROM canjes
         WHERE cliente_id = $1 AND estado != 'cancelado') AS puntos_canjeados,
        (SELECT COUNT(*) FROM transacciones WHERE cliente_id = $1 AND estado = 'completada') AS total_compras,
        (SELECT COALESCE(SUM(total), 0) FROM transacciones
         WHERE cliente_id = $1 AND estado = 'completada') AS gasto_total
      FROM clientes c
      WHERE c.id = $1
    `, [clienteId]);

    // Lista de referidos (clientes que se registraron con tu codigo)
    const referidos = await query(`
      SELECT id, nombre || ' ' || apellido AS nombre, fecha_registro
      FROM clientes
      WHERE referido_por = $1
      ORDER BY fecha_registro DESC
      LIMIT 10
    `, [clienteId]);

    // Evolucion de puntos por mes (ultimos 6 meses)
    const evolucionMes = await query(`
      SELECT
        TO_CHAR(fecha, 'YYYY-MM') AS mes,
        SUM(CASE WHEN puntos > 0 THEN puntos ELSE 0 END) AS ganados,
        SUM(CASE WHEN puntos < 0 THEN ABS(puntos) ELSE 0 END) AS usados
      FROM movimientos_puntos
      WHERE cliente_id = $1
        AND fecha >= CURRENT_DATE - INTERVAL '6 months'
      GROUP BY TO_CHAR(fecha, 'YYYY-MM')
      ORDER BY mes ASC
    `, [clienteId]);

    res.json({
      success: true,
      data: {
        ...resumen.rows[0],
        evolucion_mes: evolucionMes.rows,
        referidos: referidos.rows
      }
    });
  } catch (error) {
    console.error('Error resumen puntos:', error);
    res.status(500).json({ success: false, message: 'Error al obtener resumen' });
  }
};

module.exports = {
  obtenerDashboard,
  obtenerHistorial,
  obtenerDispositivos,
  agregarDispositivo,
  obtenerMovimientosPuntos,
  generarRecomendacionesParaCliente,
  obtenerNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas,
  obtenerBeneficiosNivel,
  actualizarAvatar,
  obtenerResumenPuntos
};
