/**
 * Controlador de Administración
 * Funcionalidades exclusivas para personal de Florycell:
 * - Registrar ventas y reparaciones
 * - Gestionar inventario
 * - Ver métricas del negocio
 */
const { query, pool } = require('../config/database');

/**
 * POST /api/admin/transacciones
 * Registra una nueva venta o reparación
 * Calcula puntos automáticamente y actualiza saldo del cliente
 */
const registrarTransaccion = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const {
      cliente_id,
      tipo,           // 'compra', 'reparacion', 'mixta'
      items,          // [{ producto_id, cantidad, dispositivo_id?, notas? }]
      descuento = 0,
      metodo_pago = 'efectivo',
      observaciones
    } = req.body;
    const adminId = req.user.id;

    // Validaciones
    if (!cliente_id || !tipo || !items || items.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'cliente_id, tipo e items son obligatorios'
      });
    }

    if (!['compra', 'reparacion', 'mixta'].includes(tipo)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'tipo debe ser: compra, reparacion o mixta'
      });
    }

    // Verificar que el cliente existe
    const cliente = await client.query(
      'SELECT id, puntos_actuales FROM clientes WHERE id = $1 FOR UPDATE',
      [cliente_id]
    );
    if (cliente.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    // Calcular totales validando cada producto
    let subtotal = 0;
    let puntosGanados = 0;
    const itemsValidados = [];

    for (const item of items) {
      const prod = await client.query(
        `SELECT id, precio, puntos_otorgados, stock, es_servicio, nombre
         FROM productos WHERE id = $1 AND activo = TRUE`,
        [item.producto_id]
      );

      if (prod.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: `Producto ${item.producto_id} no encontrado`
        });
      }

      const producto = prod.rows[0];

      // Validar stock para productos físicos
      if (!producto.es_servicio && producto.stock < item.cantidad) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Stock insuficiente para ${producto.nombre} (disponible: ${producto.stock})`
        });
      }

      const subtotalLinea = parseFloat(producto.precio) * item.cantidad;
      subtotal += subtotalLinea;
      puntosGanados += producto.puntos_otorgados * item.cantidad;

      itemsValidados.push({
        producto_id: producto.id,
        cantidad: item.cantidad,
        precio_unitario: producto.precio,
        subtotal_linea: subtotalLinea,
        dispositivo_id: item.dispositivo_id || null,
        notas_servicio: item.notas || null,
        es_servicio: producto.es_servicio
      });
    }

    const total = subtotal - parseFloat(descuento);
    const codigoFactura = 'FLR-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') +
                         '-' + Math.floor(Math.random() * 100000).toString().padStart(5, '0');

    // Insertar transacción
    const trxResult = await client.query(
      `INSERT INTO transacciones
       (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal,
        descuento, total, puntos_ganados, metodo_pago, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, codigo_factura, fecha`,
      [codigoFactura, cliente_id, adminId, tipo, subtotal, descuento,
       total, puntosGanados, metodo_pago, observaciones || null]
    );

    const transaccionId = trxResult.rows[0].id;

    // Insertar detalle y reducir stock
    for (const item of itemsValidados) {
      await client.query(
        `INSERT INTO detalle_transaccion
         (transaccion_id, producto_id, cantidad, precio_unitario,
          subtotal_linea, dispositivo_id, notas_servicio)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [transaccionId, item.producto_id, item.cantidad, item.precio_unitario,
         item.subtotal_linea, item.dispositivo_id, item.notas_servicio]
      );

      if (!item.es_servicio) {
        await client.query(
          'UPDATE productos SET stock = stock - $1 WHERE id = $2',
          [item.cantidad, item.producto_id]
        );
      }
    }

    // Registrar movimiento de puntos (el trigger actualiza saldo del cliente)
    const puntosActuales = cliente.rows[0].puntos_actuales;
    await client.query(
      `INSERT INTO movimientos_puntos
       (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo,
        referencia_id, referencia_tipo, descripcion)
       VALUES ($1, 'ganados', $2, $3, $4, $5, 'transaccion', $6)`,
      [cliente_id, puntosGanados, puntosActuales, puntosActuales + puntosGanados,
       transaccionId, `Compra ${codigoFactura}`]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: `Transacción registrada. Cliente ganó ${puntosGanados} puntos`,
      data: {
        transaccion_id: transaccionId,
        codigo_factura: codigoFactura,
        subtotal, descuento, total,
        puntos_ganados: puntosGanados,
        fecha: trxResult.rows[0].fecha
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al registrar transacción:', error);
    res.status(500).json({ success: false, message: 'Error al registrar transacción' });
  } finally {
    client.release();
  }
};

/**
 * GET /api/admin/clientes
 * Lista todos los clientes con estadísticas resumidas
 */
const listarClientes = async (req, res) => {
  try {
    const { busqueda, nivel } = req.query;

    let sql = 'SELECT * FROM v_resumen_clientes WHERE 1=1';
    const params = [];
    let idx = 1;

    if (busqueda) {
      sql += ` AND (nombre_completo ILIKE $${idx} OR email ILIKE $${idx} OR telefono ILIKE $${idx})`;
      params.push(`%${busqueda}%`);
      idx++;
    }
    if (nivel) {
      sql += ` AND nivel_lealtad = $${idx++}`;
      params.push(nivel);
    }

    sql += ' ORDER BY puntos_totales_historicos DESC LIMIT 100';

    const result = await query(sql, params);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al listar clientes' });
  }
};

/**
 * GET /api/admin/clientes/:id
 * Detalle completo de un cliente con historial
 */
const detalleCliente = async (req, res) => {
  try {
    const { id } = req.params;

    const cliente = await query(
      `SELECT c.*, COUNT(DISTINCT t.id) AS total_transacciones,
              COALESCE(SUM(t.total), 0) AS gasto_total
       FROM clientes c
       LEFT JOIN transacciones t ON c.id = t.cliente_id AND t.estado = 'completada'
       WHERE c.id = $1
       GROUP BY c.id`,
      [id]
    );

    if (cliente.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    delete cliente.rows[0].password_hash;

    const dispositivos = await query(
      'SELECT * FROM dispositivos_cliente WHERE cliente_id = $1',
      [id]
    );

    const ultimasCompras = await query(
      `SELECT id, codigo_factura, tipo, total, puntos_ganados, fecha
       FROM transacciones WHERE cliente_id = $1
       ORDER BY fecha DESC LIMIT 10`,
      [id]
    );

    res.json({
      success: true,
      data: {
        cliente: cliente.rows[0],
        dispositivos: dispositivos.rows,
        ultimas_compras: ultimasCompras.rows
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener detalle' });
  }
};

/**
 * GET /api/admin/metricas
 * KPIs principales del negocio para el dashboard administrativo
 */
const obtenerMetricas = async (req, res) => {
  try {
    // Métricas generales
    const general = await query(`
      SELECT
        (SELECT COUNT(*) FROM clientes WHERE activo = TRUE) AS total_clientes,
        (SELECT COUNT(*) FROM clientes WHERE fecha_registro >= CURRENT_DATE - INTERVAL '30 days') AS clientes_nuevos_mes,
        (SELECT COUNT(*) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '30 days' AND estado = 'completada') AS ventas_mes,
        (SELECT COALESCE(SUM(total), 0) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '30 days' AND estado = 'completada') AS ingresos_mes,
        (SELECT COALESCE(SUM(puntos_ganados), 0) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '30 days') AS puntos_otorgados_mes,
        (SELECT COUNT(*) FROM canjes WHERE fecha_canje >= CURRENT_DATE - INTERVAL '30 days') AS canjes_mes
    `);

    // Distribución por nivel de lealtad
    const niveles = await query(`
      SELECT nivel_lealtad, COUNT(*) AS cantidad
      FROM clientes WHERE activo = TRUE
      GROUP BY nivel_lealtad
      ORDER BY CASE nivel_lealtad
        WHEN 'Bronce' THEN 1 WHEN 'Plata' THEN 2
        WHEN 'Oro' THEN 3 WHEN 'Platino' THEN 4
      END
    `);

    // Productos top del último mes
    const topProductos = await query(`
      SELECT p.nombre, cat.nombre AS categoria,
             SUM(d.cantidad) AS unidades,
             SUM(d.subtotal_linea) AS ingresos
      FROM detalle_transaccion d
      JOIN productos p ON d.producto_id = p.id
      JOIN categorias cat ON p.categoria_id = cat.id
      JOIN transacciones t ON d.transaccion_id = t.id
      WHERE t.fecha >= CURRENT_DATE - INTERVAL '30 days'
        AND t.estado = 'completada'
      GROUP BY p.id, p.nombre, cat.nombre
      ORDER BY unidades DESC
      LIMIT 5
    `);

    // Efectividad IA
    const efectividadIA = await query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN mostrada THEN 1 ELSE 0 END) AS mostradas,
        SUM(CASE WHEN clickeada THEN 1 ELSE 0 END) AS clickeadas,
        SUM(CASE WHEN convertida THEN 1 ELSE 0 END) AS convertidas
      FROM recomendaciones
      WHERE fecha_generacion >= CURRENT_DATE - INTERVAL '30 days'
    `);

    // Tendencia de ventas últimos 7 días
    const tendenciaVentas = await query(`
      SELECT
        DATE(fecha) AS dia,
        COUNT(*) AS transacciones,
        COALESCE(SUM(total), 0) AS ingresos
      FROM transacciones
      WHERE fecha >= CURRENT_DATE - INTERVAL '7 days'
        AND estado = 'completada'
      GROUP BY DATE(fecha)
      ORDER BY dia ASC
    `);

    res.json({
      success: true,
      data: {
        general: general.rows[0],
        niveles_lealtad: niveles.rows,
        top_productos: topProductos.rows,
        efectividad_ia: efectividadIA.rows[0],
        tendencia_ventas: tendenciaVentas.rows
      }
    });
  } catch (error) {
    console.error('Error en métricas:', error);
    res.status(500).json({ success: false, message: 'Error al obtener métricas' });
  }
};

/**
 * GET /api/admin/transacciones
 * Lista todas las transacciones (con paginación)
 */
const listarTransacciones = async (req, res) => {
  try {
    const { desde, hasta, tipo, limite = 50, offset = 0 } = req.query;

    let sql = `
      SELECT t.id, t.codigo_factura, t.tipo, t.total, t.puntos_ganados,
             t.estado, t.fecha,
             c.nombre || ' ' || c.apellido AS cliente_nombre,
             c.telefono AS cliente_telefono,
             ua.nombre AS atendido_por
      FROM transacciones t
      JOIN clientes c ON t.cliente_id = c.id
      LEFT JOIN usuarios_admin ua ON t.usuario_admin_id = ua.id
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (desde) { sql += ` AND t.fecha >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND t.fecha <= $${idx++}`; params.push(hasta); }
    if (tipo)  { sql += ` AND t.tipo = $${idx++}`; params.push(tipo); }

    sql += ` ORDER BY t.fecha DESC LIMIT $${idx++} OFFSET $${idx}`;
    params.push(parseInt(limite), parseInt(offset));

    const result = await query(sql, params);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al listar transacciones' });
  }
};

/**
 * GET /api/admin/usuarios
 * Lista todos los usuarios administrativos
 * Solo accesible para rol 'administrador'
 */
const listarUsuariosAdmin = async (req, res) => {
  try {
    // Solo administradores pueden ver la lista de usuarios admin
    if (req.user.rol !== 'administrador') {
      return res.status(403).json({
        success: false,
        message: 'Solo administradores pueden gestionar usuarios'
      });
    }

    const result = await query(
      `SELECT id, nombre, email, rol, activo, fecha_creacion, ultimo_acceso
       FROM usuarios_admin
       ORDER BY fecha_creacion DESC`
    );

    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    console.error('Error al listar usuarios admin:', error);
    res.status(500).json({ success: false, message: 'Error al listar usuarios' });
  }
};

/**
 * POST /api/admin/usuarios
 * Crea un nuevo usuario administrativo
 * Solo accesible para rol 'administrador'
 */
const crearUsuarioAdmin = async (req, res) => {
  try {
    if (req.user.rol !== 'administrador') {
      return res.status(403).json({
        success: false,
        message: 'Solo administradores pueden crear usuarios'
      });
    }

    const { nombre, email, password, rol } = req.body;

    // Validaciones
    if (!nombre || !email || !password || !rol) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son obligatorios: nombre, email, password, rol'
      });
    }

    if (!['administrador', 'tecnico', 'vendedor'].includes(rol)) {
      return res.status(400).json({
        success: false,
        message: 'Rol invalido. Debe ser: administrador, tecnico o vendedor'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'La contrasena debe tener al menos 6 caracteres'
      });
    }

    // Verificar que el email no exista
    const existe = await query(
      'SELECT id FROM usuarios_admin WHERE email = $1',
      [email]
    );
    if (existe.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Ya existe un usuario con ese correo'
      });
    }

    // Hashear contrasena
    const bcrypt = require('bcryptjs');
    const password_hash = await bcrypt.hash(password, 10);

    // Insertar usuario
    const result = await query(
      `INSERT INTO usuarios_admin (nombre, email, password_hash, rol, activo)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, nombre, email, rol, activo, fecha_creacion`,
      [nombre, email, password_hash, rol]
    );

    res.status(201).json({
      success: true,
      message: `Usuario ${nombre} creado correctamente`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al crear usuario admin:', error);
    res.status(500).json({ success: false, message: 'Error al crear usuario' });
  }
};

/**
 * PUT /api/admin/usuarios/:id
 * Actualiza un usuario administrativo (nombre, rol, contrasena opcional)
 * Solo accesible para rol 'administrador'
 */
const actualizarUsuarioAdmin = async (req, res) => {
  try {
    if (req.user.rol !== 'administrador') {
      return res.status(403).json({
        success: false,
        message: 'Solo administradores pueden modificar usuarios'
      });
    }

    const { id } = req.params;
    const { nombre, rol, password } = req.body;

    // Verificar que el usuario exista
    const existe = await query(
      'SELECT id, rol FROM usuarios_admin WHERE id = $1',
      [id]
    );
    if (existe.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    // No permitir que un admin se quite su propio rol de administrador
    // (evitar bloquearse a si mismo del sistema)
    if (parseInt(id) === req.user.id && rol && rol !== 'administrador') {
      return res.status(400).json({
        success: false,
        message: 'No puedes cambiar tu propio rol de administrador'
      });
    }

    // Construir update dinamico
    const campos = [];
    const valores = [];
    let idx = 1;

    if (nombre) {
      campos.push(`nombre = $${idx++}`);
      valores.push(nombre);
    }
    if (rol) {
      if (!['administrador', 'tecnico', 'vendedor'].includes(rol)) {
        return res.status(400).json({ success: false, message: 'Rol invalido' });
      }
      campos.push(`rol = $${idx++}`);
      valores.push(rol);
    }
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'La contrasena debe tener al menos 6 caracteres'
        });
      }
      const bcrypt = require('bcryptjs');
      const hash = await bcrypt.hash(password, 10);
      campos.push(`password_hash = $${idx++}`);
      valores.push(hash);
    }

    if (campos.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No hay campos para actualizar'
      });
    }

    valores.push(id);
    const result = await query(
      `UPDATE usuarios_admin SET ${campos.join(', ')}
       WHERE id = $${idx}
       RETURNING id, nombre, email, rol, activo`,
      valores
    );

    res.json({
      success: true,
      message: 'Usuario actualizado correctamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al actualizar usuario admin:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar usuario' });
  }
};

/**
 * PATCH /api/admin/usuarios/:id/estado
 * Activa o desactiva un usuario administrativo (en vez de eliminar)
 * Solo accesible para rol 'administrador'
 */
const cambiarEstadoUsuarioAdmin = async (req, res) => {
  try {
    if (req.user.rol !== 'administrador') {
      return res.status(403).json({
        success: false,
        message: 'Solo administradores pueden cambiar estado de usuarios'
      });
    }

    const { id } = req.params;
    const { activo } = req.body;

    // No permitir auto-desactivarse
    if (parseInt(id) === req.user.id && !activo) {
      return res.status(400).json({
        success: false,
        message: 'No puedes desactivar tu propia cuenta'
      });
    }

    const result = await query(
      `UPDATE usuarios_admin SET activo = $1 WHERE id = $2
       RETURNING id, nombre, email, rol, activo`,
      [activo, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    res.json({
      success: true,
      message: `Usuario ${activo ? 'activado' : 'desactivado'} correctamente`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al cambiar estado:', error);
    res.status(500).json({ success: false, message: 'Error al cambiar estado' });
  }
};

module.exports = {
  registrarTransaccion,
  listarClientes,
  detalleCliente,
  obtenerMetricas,
  listarTransacciones,
  listarUsuariosAdmin,
  crearUsuarioAdmin,
  actualizarUsuarioAdmin,
  cambiarEstadoUsuarioAdmin
};
