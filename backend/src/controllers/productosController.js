/**
 * Controlador de Productos y Recompensas
 * Catálogo público y gestión de recompensas para canjes
 */
const { query } = require('../config/database');

/**
 * GET /api/productos
 * Lista todos los productos activos del catálogo
 */
const listarProductos = async (req, res) => {
  try {
    const { categoria, busqueda, es_servicio } = req.query;

    let sql = `
      SELECT p.id, p.sku, p.nombre, p.descripcion, p.precio, p.stock,
             p.puntos_otorgados, p.compatible_con, p.es_servicio,
             p.url_imagen, cat.nombre AS categoria, cat.icono AS categoria_icono
      FROM productos p
      JOIN categorias cat ON p.categoria_id = cat.id
      WHERE p.activo = TRUE
    `;
    const params = [];
    let idx = 1;

    if (categoria) {
      sql += ` AND cat.nombre ILIKE $${idx++}`;
      params.push(`%${categoria}%`);
    }
    if (busqueda) {
      sql += ` AND (p.nombre ILIKE $${idx} OR p.descripcion ILIKE $${idx})`;
      params.push(`%${busqueda}%`);
      idx++;
    }
    if (es_servicio !== undefined) {
      sql += ` AND p.es_servicio = $${idx++}`;
      params.push(es_servicio === 'true');
    }

    sql += ' ORDER BY p.nombre ASC';

    const result = await query(sql, params);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al listar productos' });
  }
};

/**
 * GET /api/productos/categorias
 * Lista todas las categorías disponibles
 */
const listarCategorias = async (req, res) => {
  try {
    const result = await query(
      `SELECT c.id, c.nombre, c.tipo, c.descripcion, c.icono,
              COUNT(p.id) AS total_productos
       FROM categorias c
       LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = TRUE
       GROUP BY c.id
       ORDER BY c.tipo, c.nombre`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al listar categorías' });
  }
};

/**
 * GET /api/recompensas
 * Lista todas las recompensas activas disponibles para canje
 */
const listarRecompensas = async (req, res) => {
  try {
    const clienteId = req.user?.id;

    let sql = `
      SELECT r.id, r.nombre, r.descripcion, r.puntos_requeridos, r.tipo,
             r.valor_descuento, r.stock_disponible,
             p.nombre AS producto_nombre, p.descripcion AS producto_descripcion
      FROM recompensas r
      LEFT JOIN productos p ON r.producto_id = p.id
      WHERE r.activo = TRUE
        AND (r.stock_disponible = -1 OR r.stock_disponible > 0)
      ORDER BY r.puntos_requeridos ASC
    `;

    const result = await query(sql);

    // Si hay cliente autenticado, marcar cuáles puede canjear
    if (clienteId) {
      const cliente = await query(
        'SELECT puntos_actuales FROM clientes WHERE id = $1',
        [clienteId]
      );
      const puntosCliente = cliente.rows[0].puntos_actuales;
      result.rows = result.rows.map(r => ({
        ...r,
        puede_canjear: r.puntos_requeridos <= puntosCliente,
        puntos_faltantes: Math.max(0, r.puntos_requeridos - puntosCliente)
      }));
    }

    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al listar recompensas' });
  }
};

/**
 * POST /api/recompensas/canjear
 * Canjea puntos por una recompensa
 * Usa una transacción para garantizar consistencia
 */
const canjearRecompensa = async (req, res) => {
  const client = await require('../config/database').pool.connect();
  try {
    await client.query('BEGIN');

    const clienteId = req.user.id;
    const { recompensa_id } = req.body;

    if (!recompensa_id) {
      return res.status(400).json({
        success: false,
        message: 'Debes especificar la recompensa a canjear'
      });
    }

    // Bloquear fila del cliente para evitar race conditions
    const cliente = await client.query(
      'SELECT id, puntos_actuales FROM clientes WHERE id = $1 FOR UPDATE',
      [clienteId]
    );

    if (cliente.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    // Obtener recompensa
    const recompensa = await client.query(
      `SELECT id, nombre, puntos_requeridos, stock_disponible, activo
       FROM recompensas WHERE id = $1 FOR UPDATE`,
      [recompensa_id]
    );

    if (recompensa.rowCount === 0 || !recompensa.rows[0].activo) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Recompensa no disponible' });
    }

    const rec = recompensa.rows[0];
    const puntosActuales = cliente.rows[0].puntos_actuales;

    // Validar puntos suficientes
    if (puntosActuales < rec.puntos_requeridos) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Te faltan ${rec.puntos_requeridos - puntosActuales} puntos para esta recompensa`
      });
    }

    // Validar stock
    if (rec.stock_disponible !== -1 && rec.stock_disponible <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Recompensa agotada' });
    }

    // Generar código único de canje
    const codigoCanje = 'CNJ-' + Date.now().toString(36).toUpperCase() +
                       '-' + Math.random().toString(36).substring(2, 6).toUpperCase();

    // Insertar canje (válido por 30 días)
    const canje = await client.query(
      `INSERT INTO canjes
       (cliente_id, recompensa_id, puntos_usados, codigo_canje,
        estado, fecha_expiracion)
       VALUES ($1, $2, $3, $4, 'pendiente',
               CURRENT_TIMESTAMP + INTERVAL '30 days')
       RETURNING *`,
      [clienteId, recompensa_id, rec.puntos_requeridos, codigoCanje]
    );

    // Registrar movimiento de puntos (el trigger actualiza el saldo del cliente)
    await client.query(
      `INSERT INTO movimientos_puntos
       (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo,
        referencia_id, referencia_tipo, descripcion)
       VALUES ($1, 'canjeados', $2, $3, $4, $5, 'canje', $6)`,
      [clienteId, -rec.puntos_requeridos, puntosActuales,
       puntosActuales - rec.puntos_requeridos, canje.rows[0].id,
       `Canje: ${rec.nombre}`]
    );

    // Reducir stock si aplica
    if (rec.stock_disponible !== -1) {
      await client.query(
        'UPDATE recompensas SET stock_disponible = stock_disponible - 1 WHERE id = $1',
        [recompensa_id]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: `¡Canje realizado! Presenta el código ${codigoCanje} en la tienda`,
      data: {
        canje: canje.rows[0],
        puntos_restantes: puntosActuales - rec.puntos_requeridos
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error en canje:', error);
    res.status(500).json({ success: false, message: 'Error al procesar el canje' });
  } finally {
    client.release();
  }
};

/**
 * GET /api/recompensas/mis-canjes
 * Lista los canjes del cliente autenticado
 */
const misCanjes = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const result = await query(
      `SELECT c.id, c.codigo_canje, c.puntos_usados, c.estado,
              c.fecha_canje, c.fecha_uso, c.fecha_expiracion,
              r.nombre AS recompensa_nombre, r.descripcion AS recompensa_descripcion
       FROM canjes c
       JOIN recompensas r ON c.recompensa_id = r.id
       WHERE c.cliente_id = $1
       ORDER BY c.fecha_canje DESC`,
      [clienteId]
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener canjes' });
  }
};

module.exports = {
  listarProductos,
  listarCategorias,
  listarRecompensas,
  canjearRecompensa,
  misCanjes
};
