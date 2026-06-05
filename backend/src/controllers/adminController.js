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
      observaciones,
      tecnico_id      // Para reparaciones, asignar a un tecnico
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

    // Determinar tecnico asignado y estado inicial de reparacion
    let tecnicoAsignado = null;
    let estadoReparacion = null;
    if (tipo === 'reparacion' || tipo === 'mixta') {
      estadoReparacion = 'recibido';
      if (tecnico_id) {
        tecnicoAsignado = tecnico_id;
      } else {
        // Auto-asignar al primer tecnico disponible
        const tec = await client.query(
          `SELECT id FROM usuarios_admin
           WHERE rol = 'tecnico' AND activo = TRUE
           ORDER BY id ASC LIMIT 1`
        );
        if (tec.rowCount > 0) tecnicoAsignado = tec.rows[0].id;
      }
    }

    // Insertar transacción (con fallback robusto si columnas V5 no existen)
    let trxResult;
    try {
      // Intentar INSERT con columnas V5 (tecnico_id, estado_reparacion)
      trxResult = await client.query(
        `INSERT INTO transacciones
         (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal,
          descuento, total, puntos_ganados, metodo_pago, observaciones,
          tecnico_id, estado_reparacion)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id, codigo_factura, fecha`,
        [codigoFactura, cliente_id, adminId, tipo, subtotal, descuento,
         total, puntosGanados, metodo_pago, observaciones || null,
         tecnicoAsignado, estadoReparacion]
      );
    } catch (insertError) {
      // Fallback: INSERT sin las columnas V5 (si el SQL no se aplico)
      console.log('Fallback INSERT transaccion (V5 no aplicado):', insertError.message);
      trxResult = await client.query(
        `INSERT INTO transacciones
         (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal,
          descuento, total, puntos_ganados, metodo_pago, observaciones)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, codigo_factura, fecha`,
        [codigoFactura, cliente_id, adminId, tipo, subtotal, descuento,
         total, puntosGanados, metodo_pago, observaciones || null]
      );
      tecnicoAsignado = null; // No se asignó porque la columna no existe
    }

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

    // Notificar al tecnico si se le asigno una reparacion
    if (tecnicoAsignado) {
      try {
        const clienteInfo = await client.query(
          `SELECT nombre || ' ' || apellido AS nombre_completo FROM clientes WHERE id = $1`,
          [cliente_id]
        );
        const nombreCliente = clienteInfo.rows[0]?.nombre_completo || 'Cliente';

        await client.query(
          `INSERT INTO notificaciones_admin
           (usuario_admin_id, tipo, titulo, mensaje, icono, color, enlace)
           VALUES ($1, 'asignacion_reparacion', $2, $3, $4, $5, $6)`,
          [tecnicoAsignado,
           'Nueva reparacion asignada',
           `Te asignaron la reparacion ${codigoFactura} del cliente ${nombreCliente}`,
           'tools', 'warning', '/admin/reparaciones']
        );
      } catch (notifError) {
        // Si tabla notificaciones_admin no existe, ignorar silenciosamente
        console.log('No se pudo crear notificacion admin (tabla no existe):', notifError.message);
      }
    }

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
    res.status(500).json({
      success: false,
      message: 'Error al registrar transacción: ' + (error.message || 'error desconocido'),
      detail: error.detail || undefined
    });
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

    let sql = `
      SELECT
        c.id,
        c.nombre || ' ' || c.apellido AS nombre_completo,
        c.nombre, c.apellido,
        c.email,
        c.telefono,
        c.nivel_lealtad,
        c.puntos_actuales,
        c.puntos_totales_historicos,
        c.fecha_registro,
        c.activo,
        c.ultimo_acceso,
        COUNT(DISTINCT t.id) AS total_transacciones,
        COALESCE(SUM(t.total), 0) AS gasto_total,
        MAX(t.fecha) AS ultima_compra
      FROM clientes c
      LEFT JOIN transacciones t ON c.id = t.cliente_id AND t.estado = 'completada'
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (busqueda) {
      sql += ` AND (c.nombre ILIKE $${idx} OR c.apellido ILIKE $${idx}
                   OR c.email ILIKE $${idx} OR c.telefono ILIKE $${idx})`;
      params.push(`%${busqueda}%`);
      idx++;
    }
    if (nivel) {
      sql += ` AND c.nivel_lealtad = $${idx++}`;
      params.push(nivel);
    }

    sql += ` GROUP BY c.id ORDER BY c.puntos_totales_historicos DESC LIMIT 100`;

    const result = await query(sql, params);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    console.error('Error listarClientes:', error);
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
    // Soportar filtro de rango: ?rango=hoy|semana|mes|3meses|6meses|anio
    const { rango = 'mes' } = req.query;
    const intervalos = {
      'hoy': '1 day',
      'semana': '7 days',
      'mes': '30 days',
      '3meses': '90 days',
      '6meses': '180 days',
      'anio': '365 days'
    };
    const intervalo = intervalos[rango] || '30 days';

    // Métricas generales
    const general = await query(`
      SELECT
        (SELECT COUNT(*) FROM clientes WHERE activo = TRUE) AS total_clientes,
        (SELECT COUNT(*) FROM clientes WHERE fecha_registro >= CURRENT_DATE - INTERVAL '${intervalo}') AS clientes_nuevos_mes,
        (SELECT COUNT(*) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '${intervalo}' AND estado = 'completada') AS ventas_mes,
        (SELECT COALESCE(SUM(total), 0) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '${intervalo}' AND estado = 'completada') AS ingresos_mes,
        (SELECT COALESCE(SUM(puntos_ganados), 0) FROM transacciones WHERE fecha >= CURRENT_DATE - INTERVAL '${intervalo}') AS puntos_otorgados_mes,
        (SELECT COUNT(*) FROM canjes WHERE fecha_canje >= CURRENT_DATE - INTERVAL '${intervalo}') AS canjes_mes,
        (SELECT COUNT(*) FROM transacciones WHERE DATE(fecha) = CURRENT_DATE AND estado = 'completada') AS ventas_hoy,
        (SELECT COALESCE(SUM(total), 0) FROM transacciones WHERE DATE(fecha) = CURRENT_DATE AND estado = 'completada') AS ingresos_hoy,
        (SELECT COUNT(*) FROM clientes WHERE DATE(fecha_registro) = CURRENT_DATE) AS clientes_hoy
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

    // NUEVO: Top 5 clientes por gasto total
    const topClientes = await query(`
      SELECT c.id, c.nombre || ' ' || c.apellido AS cliente,
             c.nivel_lealtad,
             COUNT(t.id) AS total_compras,
             COALESCE(SUM(t.total), 0) AS gasto_total,
             c.puntos_actuales
      FROM clientes c
      LEFT JOIN transacciones t ON c.id = t.cliente_id AND t.estado = 'completada'
      WHERE c.activo = TRUE
      GROUP BY c.id
      ORDER BY gasto_total DESC
      LIMIT 5
    `);

    // NUEVO: Evolución mensual de últimos 6 meses
    const evolucionMensual = await query(`
      SELECT
        TO_CHAR(fecha, 'YYYY-MM') AS mes,
        COUNT(*) AS transacciones,
        COALESCE(SUM(total), 0) AS ingresos,
        COUNT(DISTINCT cliente_id) AS clientes_unicos
      FROM transacciones
      WHERE fecha >= CURRENT_DATE - INTERVAL '6 months'
        AND estado = 'completada'
      GROUP BY TO_CHAR(fecha, 'YYYY-MM')
      ORDER BY mes ASC
    `);

    // NUEVO: Distribución por tipo de transacción (90 dias para tener mas datos)
    const distribucionTipo = await query(`
      SELECT tipo, COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS ingresos
      FROM transacciones
      WHERE fecha >= CURRENT_DATE - INTERVAL '90 days'
        AND estado = 'completada'
      GROUP BY tipo
      ORDER BY cantidad DESC
    `);
    console.log('Distribucion tipo:', JSON.stringify(distribucionTipo.rows));

    // NUEVO: Hora pico de ventas
    const horasPico = await query(`
      SELECT EXTRACT(HOUR FROM fecha) AS hora,
             COUNT(*) AS transacciones
      FROM transacciones
      WHERE fecha >= CURRENT_DATE - INTERVAL '30 days'
        AND estado = 'completada'
      GROUP BY EXTRACT(HOUR FROM fecha)
      ORDER BY hora ASC
    `);

    res.json({
      success: true,
      data: {
        general: general.rows[0],
        niveles_lealtad: niveles.rows,
        top_productos: topProductos.rows,
        efectividad_ia: efectividadIA.rows[0],
        tendencia_ventas: tendenciaVentas.rows,
        top_clientes: topClientes.rows,
        evolucion_mensual: evolucionMensual.rows,
        distribucion_tipo: distribucionTipo.rows,
        horas_pico: horasPico.rows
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

    if (!['administrador', 'tecnico', 'vendedor', 'contador'].includes(rol)) {
      return res.status(400).json({
        success: false,
        message: 'Rol invalido. Debe ser: administrador, tecnico, vendedor o contador'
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
      if (!['administrador', 'tecnico', 'vendedor', 'contador'].includes(rol)) {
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

/**
 * PUT /api/admin/clientes/:id
 * Actualiza datos de un cliente (nombre, apellido, telefono, email)
 * Solo accesible para administradores
 */
const actualizarCliente = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, telefono, email, fecha_nacimiento } = req.body;

    if (!nombre || !apellido || !telefono || !email) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, apellido, telefono y email son obligatorios'
      });
    }

    // Verificar que el email no este en uso por OTRO cliente
    const emailExiste = await query(
      'SELECT id FROM clientes WHERE email = $1 AND id != $2',
      [email, id]
    );
    if (emailExiste.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Ese email ya esta en uso por otro cliente'
      });
    }

    const result = await query(
      `UPDATE clientes
       SET nombre = $1, apellido = $2, telefono = $3, email = $4,
           fecha_nacimiento = $5
       WHERE id = $6
       RETURNING id, nombre, apellido, email, telefono, fecha_nacimiento,
                 puntos_actuales, nivel_lealtad, activo`,
      [nombre, apellido, telefono, email, fecha_nacimiento || null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    res.json({
      success: true,
      message: 'Cliente actualizado correctamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al actualizar cliente:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar cliente' });
  }
};

/**
 * PATCH /api/admin/clientes/:id/estado
 * Activa o desactiva un cliente (soft delete)
 */
const cambiarEstadoCliente = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const result = await query(
      `UPDATE clientes SET activo = $1 WHERE id = $2
       RETURNING id, nombre, apellido, email, activo`,
      [activo, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    res.json({
      success: true,
      message: `Cliente ${activo ? 'activado' : 'desactivado'} correctamente`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al cambiar estado:', error);
    res.status(500).json({ success: false, message: 'Error al cambiar estado del cliente' });
  }
};

/**
 * GET /api/admin/recompensas
 * Lista TODAS las recompensas (activas e inactivas)
 */
const listarRecompensasAdmin = async (req, res) => {
  try {
    const result = await query(`
      SELECT r.id, r.nombre, r.descripcion, r.puntos_requeridos, r.tipo,
             r.valor_descuento, r.stock_disponible, r.activo,
             p.nombre AS producto_nombre,
             (SELECT COUNT(*) FROM canjes WHERE recompensa_id = r.id) AS veces_canjeada
      FROM recompensas r
      LEFT JOIN productos p ON r.producto_id = p.id
      ORDER BY r.activo DESC, r.puntos_requeridos ASC
    `);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    console.error('Error listar recompensas:', error);
    res.status(500).json({ success: false, message: 'Error al listar recompensas' });
  }
};

/**
 * POST /api/admin/recompensas
 * Crea una nueva recompensa
 */
const crearRecompensa = async (req, res) => {
  try {
    const { nombre, descripcion, puntos_requeridos, tipo, valor_descuento, stock_disponible } = req.body;

    if (!nombre || !puntos_requeridos || !tipo) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, puntos requeridos y tipo son obligatorios'
      });
    }

    if (!['descuento_porcentaje', 'producto_gratis', 'servicio_gratis'].includes(tipo)) {
      return res.status(400).json({ success: false, message: 'Tipo invalido' });
    }

    if (puntos_requeridos < 1) {
      return res.status(400).json({ success: false, message: 'Los puntos deben ser mayor a 0' });
    }

    const result = await query(
      `INSERT INTO recompensas
       (nombre, descripcion, puntos_requeridos, tipo, valor_descuento, stock_disponible, activo)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING *`,
      [nombre, descripcion || '', puntos_requeridos, tipo, valor_descuento || null, stock_disponible ?? -1]
    );

    res.status(201).json({
      success: true,
      message: 'Recompensa creada correctamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error crear recompensa:', error);
    res.status(500).json({ success: false, message: 'Error al crear recompensa' });
  }
};

/**
 * PUT /api/admin/recompensas/:id
 * Actualiza una recompensa
 */
const actualizarRecompensa = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, puntos_requeridos, tipo, valor_descuento, stock_disponible } = req.body;

    if (!nombre || !puntos_requeridos || !tipo) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, puntos requeridos y tipo son obligatorios'
      });
    }

    const result = await query(
      `UPDATE recompensas
       SET nombre = $1, descripcion = $2, puntos_requeridos = $3,
           tipo = $4, valor_descuento = $5, stock_disponible = $6
       WHERE id = $7
       RETURNING *`,
      [nombre, descripcion || '', puntos_requeridos, tipo,
       valor_descuento || null, stock_disponible ?? -1, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Recompensa no encontrada' });
    }

    res.json({
      success: true,
      message: 'Recompensa actualizada',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error actualizar recompensa:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar recompensa' });
  }
};

/**
 * PATCH /api/admin/recompensas/:id/estado
 * Activa o desactiva una recompensa
 */
const cambiarEstadoRecompensa = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const result = await query(
      `UPDATE recompensas SET activo = $1 WHERE id = $2 RETURNING *`,
      [activo, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Recompensa no encontrada' });
    }

    res.json({
      success: true,
      message: `Recompensa ${activo ? 'activada' : 'desactivada'}`,
      data: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al cambiar estado' });
  }
};

/**
 * GET /api/admin/canjes
 * Lista todos los canjes (con filtros)
 */
const listarCanjes = async (req, res) => {
  try {
    const { estado, busqueda } = req.query;

    let sql = `
      SELECT cj.id, cj.codigo_canje, cj.estado, cj.fecha_canje,
             cj.fecha_expiracion, cj.fecha_uso,
             cj.puntos_usados,
             r.nombre AS recompensa_nombre,
             r.descripcion AS recompensa_descripcion,
             r.tipo AS recompensa_tipo,
             r.valor_descuento,
             c.id AS cliente_id,
             c.nombre || ' ' || c.apellido AS cliente_nombre,
             c.telefono AS cliente_telefono,
             c.email AS cliente_email,
             c.nivel_lealtad,
             ua.nombre AS usado_por
      FROM canjes cj
      JOIN recompensas r ON cj.recompensa_id = r.id
      JOIN clientes c ON cj.cliente_id = c.id
      LEFT JOIN usuarios_admin ua ON cj.usado_por_admin = ua.id
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (estado) {
      sql += ` AND cj.estado = $${idx++}`;
      params.push(estado);
    }
    if (busqueda) {
      sql += ` AND (cj.codigo_canje ILIKE $${idx} OR
                   c.nombre ILIKE $${idx} OR c.apellido ILIKE $${idx} OR
                   c.telefono ILIKE $${idx})`;
      params.push(`%${busqueda}%`);
      idx++;
    }

    sql += ` ORDER BY
             CASE cj.estado WHEN 'pendiente' THEN 1 WHEN 'usado' THEN 2 ELSE 3 END,
             cj.fecha_canje DESC`;

    const result = await query(sql, params);

    // Estadisticas
    const stats = await query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) AS pendientes,
        SUM(CASE WHEN estado = 'usado' THEN 1 ELSE 0 END) AS usados,
        SUM(CASE WHEN estado = 'expirado' THEN 1 ELSE 0 END) AS expirados,
        SUM(puntos_usados) AS puntos_total_usados
      FROM canjes
    `);

    res.json({
      success: true,
      total: result.rowCount,
      stats: stats.rows[0],
      data: result.rows
    });
  } catch (error) {
    console.error('Error listar canjes:', error);
    res.status(500).json({ success: false, message: 'Error al listar canjes' });
  }
};

/**
 * GET /api/admin/canjes/buscar/:codigo
 * Busca un canje por su codigo (para validar)
 */
const buscarCanjePorCodigo = async (req, res) => {
  try {
    const { codigo } = req.params;
    const result = await query(`
      SELECT cj.id, cj.codigo_canje, cj.estado, cj.fecha_canje,
             cj.fecha_expiracion, cj.fecha_uso, cj.puntos_usados,
             r.nombre AS recompensa_nombre,
             r.descripcion AS recompensa_descripcion,
             r.tipo AS recompensa_tipo,
             r.valor_descuento,
             c.nombre || ' ' || c.apellido AS cliente_nombre,
             c.telefono AS cliente_telefono,
             c.email AS cliente_email,
             c.nivel_lealtad,
             c.puntos_actuales
      FROM canjes cj
      JOIN recompensas r ON cj.recompensa_id = r.id
      JOIN clientes c ON cj.cliente_id = c.id
      WHERE UPPER(cj.codigo_canje) = UPPER($1)
    `, [codigo]);

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'No se encontró ningún canje con ese código'
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error buscar canje:', error);
    res.status(500).json({ success: false, message: 'Error al buscar canje' });
  }
};

/**
 * PATCH /api/admin/canjes/:id/validar
 * Marca un canje como usado (validar entrega)
 */
const validarCanje = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    // Verificar estado actual
    const actual = await query(
      'SELECT estado, fecha_expiracion FROM canjes WHERE id = $1',
      [id]
    );
    if (actual.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Canje no encontrado' });
    }
    if (actual.rows[0].estado === 'usado') {
      return res.status(400).json({
        success: false,
        message: 'Este canje ya fue usado previamente'
      });
    }
    if (actual.rows[0].estado === 'cancelado') {
      return res.status(400).json({
        success: false,
        message: 'Este canje fue cancelado y no puede usarse'
      });
    }
    if (new Date(actual.rows[0].fecha_expiracion) < new Date()) {
      // Marcar como expirado automaticamente
      await query(
        `UPDATE canjes SET estado = 'expirado' WHERE id = $1`,
        [id]
      );
      return res.status(400).json({
        success: false,
        message: 'Este canje ya expiró'
      });
    }

    // Marcar como usado
    const result = await query(
      `UPDATE canjes
       SET estado = 'usado', fecha_uso = CURRENT_TIMESTAMP, usado_por_admin = $1
       WHERE id = $2
       RETURNING *`,
      [adminId, id]
    );

    res.json({
      success: true,
      message: 'Canje validado correctamente. Cliente puede recibir su recompensa.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error validar canje:', error);
    res.status(500).json({ success: false, message: 'Error al validar canje' });
  }
};

/**
 * PATCH /api/admin/canjes/:id/cancelar
 * Cancela un canje (cliente cambio de opinion, error, etc)
 */
const cancelarCanje = async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo } = req.body;

    const canje = await query(
      `SELECT cj.estado, cj.cliente_id, cj.puntos_usados, c.puntos_actuales
       FROM canjes cj JOIN clientes c ON cj.cliente_id = c.id
       WHERE cj.id = $1`,
      [id]
    );

    if (canje.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Canje no encontrado' });
    }
    if (canje.rows[0].estado !== 'pendiente') {
      return res.status(400).json({
        success: false,
        message: 'Solo se pueden cancelar canjes pendientes'
      });
    }

    const { cliente_id, puntos_usados, puntos_actuales } = canje.rows[0];

    // Devolver puntos al cliente
    await query(
      `UPDATE clientes
       SET puntos_actuales = puntos_actuales + $1
       WHERE id = $2`,
      [puntos_usados, cliente_id]
    );

    // Registrar movimiento
    await query(
      `INSERT INTO movimientos_puntos
       (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, descripcion)
       VALUES ($1, 'bonificacion', $2, $3, $4, $5)`,
      [cliente_id, puntos_usados, puntos_actuales, puntos_actuales + puntos_usados,
       `Reembolso de canje cancelado: ${motivo || 'sin motivo especificado'}`]
    );

    // Cancelar canje
    await query(
      `UPDATE canjes SET estado = 'cancelado' WHERE id = $1`,
      [id]
    );

    res.json({
      success: true,
      message: `Canje cancelado. Se devolvieron ${puntos_usados} puntos al cliente.`
    });
  } catch (error) {
    console.error('Error cancelar canje:', error);
    res.status(500).json({ success: false, message: 'Error al cancelar canje' });
  }
};

/**
 * GET /api/admin/clientes-inactividad
 * Lista clientes agrupados por estado de inactividad
 */
const listarClientesPorInactividad = async (req, res) => {
  try {
    const result = await query(`
      SELECT id, nombre, apellido, email, telefono, nivel_lealtad,
             puntos_actuales, ultima_actividad, dias_inactivo, estado_actividad
      FROM v_clientes_inactivos
      ORDER BY dias_inactivo DESC
    `);

    const resumen = {
      activos: 0, en_riesgo: 0, inactivos: 0, muy_inactivos: 0, bloqueados: 0
    };
    result.rows.forEach(c => {
      if (c.estado_actividad === 'activo') resumen.activos++;
      else if (c.estado_actividad === 'en_riesgo') resumen.en_riesgo++;
      else if (c.estado_actividad === 'inactivo') resumen.inactivos++;
      else if (c.estado_actividad === 'muy_inactivo') resumen.muy_inactivos++;
      else if (c.estado_actividad === 'bloqueado') resumen.bloqueados++;
    });

    res.json({
      success: true,
      total: result.rowCount,
      resumen,
      data: result.rows
    });
  } catch (error) {
    console.error('Error inactividad:', error);
    res.status(500).json({ success: false, message: 'Error al obtener inactividad' });
  }
};

/**
 * POST /api/admin/clientes/:id/notificar
 * Envia una notificacion personalizada a un cliente
 */
const notificarCliente = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    const { titulo, mensaje, tipo, icono, color, enlace } = req.body;

    if (!titulo || !mensaje) {
      return res.status(400).json({
        success: false,
        message: 'Titulo y mensaje son obligatorios'
      });
    }

    const result = await query(
      `INSERT INTO notificaciones
       (cliente_id, tipo, titulo, mensaje, icono, color, enlace, enviada_por_admin)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [id, tipo || 'admin', titulo, mensaje,
       icono || 'bell-fill', color || 'info', enlace || null, adminId]
    );

    res.status(201).json({
      success: true,
      message: 'Notificacion enviada al cliente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error notificar cliente:', error);
    res.status(500).json({ success: false, message: 'Error al notificar' });
  }
};

/**
 * GET /api/admin/reporte/ventas
 * Genera reporte detallado de ventas (para exportar)
 */
const reporteVentas = async (req, res) => {
  try {
    const { desde, hasta } = req.query;

    let sql = `
      SELECT
        t.id, t.codigo_factura, t.tipo, t.total, t.puntos_ganados,
        t.estado, t.fecha,
        c.nombre || ' ' || c.apellido AS cliente,
        c.email AS email_cliente,
        c.nivel_lealtad,
        ua.nombre AS atendido_por
      FROM transacciones t
      JOIN clientes c ON t.cliente_id = c.id
      LEFT JOIN usuarios_admin ua ON t.usuario_admin_id = ua.id
      WHERE t.estado = 'completada'
    `;
    const params = [];
    let idx = 1;

    if (desde) { sql += ` AND t.fecha >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND t.fecha <= $${idx++}`; params.push(hasta); }

    sql += ' ORDER BY t.fecha DESC';

    const result = await query(sql, params);

    // Totales
    const totales = result.rows.reduce((acc, t) => {
      acc.total_ventas++;
      acc.ingresos += parseFloat(t.total);
      acc.puntos_otorgados += parseInt(t.puntos_ganados || 0);
      return acc;
    }, { total_ventas: 0, ingresos: 0, puntos_otorgados: 0 });

    res.json({
      success: true,
      filtros: { desde, hasta },
      totales,
      data: result.rows
    });
  } catch (error) {
    console.error('Error reporte ventas:', error);
    res.status(500).json({ success: false, message: 'Error al generar reporte' });
  }
};

/**
 * GET /api/admin/reporte/canjes
 * Reporte de canjes
 */
const reporteCanjes = async (req, res) => {
  try {
    const { desde, hasta } = req.query;

    let sql = `
      SELECT
        cj.id, cj.codigo_canje, cj.estado, cj.puntos_usados,
        cj.fecha_canje, cj.fecha_uso,
        r.nombre AS recompensa, r.tipo AS tipo_recompensa,
        c.nombre || ' ' || c.apellido AS cliente,
        c.email AS email_cliente,
        c.nivel_lealtad,
        ua.nombre AS validado_por
      FROM canjes cj
      JOIN recompensas r ON cj.recompensa_id = r.id
      JOIN clientes c ON cj.cliente_id = c.id
      LEFT JOIN usuarios_admin ua ON cj.usado_por_admin = ua.id
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (desde) { sql += ` AND cj.fecha_canje >= $${idx++}`; params.push(desde); }
    if (hasta) { sql += ` AND cj.fecha_canje <= $${idx++}`; params.push(hasta); }

    sql += ' ORDER BY cj.fecha_canje DESC';

    const result = await query(sql, params);

    const totales = result.rows.reduce((acc, c) => {
      acc.total_canjes++;
      acc.puntos_canjeados += parseInt(c.puntos_usados);
      if (c.estado === 'usado') acc.usados++;
      if (c.estado === 'pendiente') acc.pendientes++;
      return acc;
    }, { total_canjes: 0, puntos_canjeados: 0, usados: 0, pendientes: 0 });

    res.json({
      success: true,
      filtros: { desde, hasta },
      totales,
      data: result.rows
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al generar reporte' });
  }
};

/**
 * GET /api/admin/reparaciones
 * Lista transacciones de reparacion (filtradas por tecnico si el usuario es tecnico)
 */
const listarReparaciones = async (req, res) => {
  try {
    const { estado_reparacion, sin_asignar } = req.query;
    const usuario = req.user;

    let sql = `
      SELECT t.id, t.codigo_factura, t.total, t.fecha,
             t.estado_reparacion, t.notas_tecnico, t.observaciones,
             t.tecnico_id,
             c.id AS cliente_id,
             c.nombre || ' ' || c.apellido AS cliente,
             c.telefono, c.email,
             (SELECT d.marca FROM detalle_transaccion dt
              LEFT JOIN dispositivos_cliente d ON dt.dispositivo_id = d.id
              WHERE dt.transaccion_id = t.id AND d.marca IS NOT NULL LIMIT 1) AS dispositivo_marca,
             (SELECT d.modelo FROM detalle_transaccion dt
              LEFT JOIN dispositivos_cliente d ON dt.dispositivo_id = d.id
              WHERE dt.transaccion_id = t.id AND d.modelo IS NOT NULL LIMIT 1) AS dispositivo_modelo,
             (SELECT d.color FROM detalle_transaccion dt
              LEFT JOIN dispositivos_cliente d ON dt.dispositivo_id = d.id
              WHERE dt.transaccion_id = t.id AND d.color IS NOT NULL LIMIT 1) AS dispositivo_color,
             ua.nombre AS tecnico_nombre
      FROM transacciones t
      JOIN clientes c ON t.cliente_id = c.id
      LEFT JOIN usuarios_admin ua ON t.tecnico_id = ua.id
      WHERE (t.tipo = 'reparacion' OR t.tipo = 'mixta')
        AND t.estado = 'completada'
    `;
    const params = [];
    let idx = 1;

    // Si el usuario es tecnico, solo ver sus asignadas
    if (usuario?.rol === 'tecnico') {
      sql += ` AND t.tecnico_id = $${idx++}`;
      params.push(usuario.id);
    } else if (sin_asignar === 'true') {
      // Admin filtrando reparaciones sin asignar
      sql += ` AND t.tecnico_id IS NULL`;
    }

    if (estado_reparacion) {
      sql += ` AND t.estado_reparacion = $${idx++}`;
      params.push(estado_reparacion);
    }

    sql += ' ORDER BY t.fecha DESC LIMIT 100';

    const result = await query(sql, params);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    console.error('Error reparaciones:', error);
    res.status(500).json({ success: false, message: 'Error al obtener reparaciones' });
  }
};

/**
 * PATCH /api/admin/reparaciones/:id/estado
 * Actualiza el estado de reparacion + notificacion automatica al cliente
 */
const actualizarEstadoReparacion = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { id } = req.params;
    const { estado_reparacion, notas_tecnico, notificar_cliente } = req.body;

    const estadosValidos = [
      'recibido', 'diagnosticando', 'en_reparacion',
      'esperando_repuesto', 'listo', 'entregado'
    ];

    if (!estadosValidos.includes(estado_reparacion)) {
      return res.status(400).json({
        success: false,
        message: 'Estado de reparacion invalido'
      });
    }

    // Si el usuario es tecnico, validar que la reparacion esta asignada a el
    if (req.user.rol === 'tecnico') {
      const check = await query(
        'SELECT tecnico_id FROM transacciones WHERE id = $1', [id]
      );
      if (check.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Reparacion no encontrada' });
      }
      if (check.rows[0].tecnico_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'No puedes actualizar reparaciones asignadas a otros tecnicos'
        });
      }
    }

    const result = await query(
      `UPDATE transacciones
       SET estado_reparacion = $1, notas_tecnico = $2
       WHERE id = $3
       RETURNING id, cliente_id, codigo_factura`,
      [estado_reparacion, notas_tecnico || null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Reparacion no encontrada' });
    }

    // Si pidio notificar al cliente, crear notificacion
    if (notificar_cliente) {
      const mensajesEstado = {
        'recibido': { titulo: 'Dispositivo recibido', icono: 'check-circle', color: 'info',
                      mensaje: 'Tu dispositivo fue recibido en taller' },
        'diagnosticando': { titulo: 'Diagnosticando tu dispositivo', icono: 'search', color: 'info',
                            mensaje: 'Nuestro tecnico esta revisando tu dispositivo' },
        'en_reparacion': { titulo: 'Tu dispositivo esta en reparacion', icono: 'tools', color: 'warning',
                           mensaje: 'Tu dispositivo esta siendo reparado' },
        'esperando_repuesto': { titulo: 'Esperando repuesto', icono: 'clock', color: 'warning',
                                mensaje: 'Estamos esperando el repuesto necesario para tu reparacion' },
        'listo': { titulo: '🎉 Tu dispositivo esta listo!', icono: 'check-circle-fill', color: 'success',
                   mensaje: 'Puedes pasar a recogerlo cuando gustes' },
        'entregado': { titulo: 'Dispositivo entregado', icono: 'box-arrow-right', color: 'secondary',
                       mensaje: 'Esperamos que disfrutes tu dispositivo!' }
      };

      const info = mensajesEstado[estado_reparacion];
      const mensajeFinal = notas_tecnico ? `${info.mensaje}. Nota: ${notas_tecnico}` : info.mensaje;

      await query(
        `INSERT INTO notificaciones
         (cliente_id, tipo, titulo, mensaje, icono, color, enviada_por_admin)
         VALUES ($1, 'reparacion', $2, $3, $4, $5, $6)`,
        [result.rows[0].cliente_id, info.titulo, mensajeFinal,
         info.icono, info.color, adminId]
      );
    }

    res.json({
      success: true,
      message: 'Estado actualizado' + (notificar_cliente ? ' y cliente notificado' : ''),
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error actualizar reparacion:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar' });
  }
};

/**
 * GET /api/admin/tecnicos
 * Lista de tecnicos disponibles (para asignar reparaciones)
 */
const listarTecnicos = async (req, res) => {
  try {
    // Primero intentar query con tecnico_id (V5)
    let result;
    try {
      result = await query(
        `SELECT id, nombre, email,
                COALESCE((SELECT COUNT(*) FROM transacciones
                 WHERE tecnico_id = usuarios_admin.id
                 AND estado_reparacion IS NOT NULL
                 AND estado_reparacion NOT IN ('entregado')), 0) AS reparaciones_activas
         FROM usuarios_admin
         WHERE LOWER(rol) = 'tecnico' AND activo = TRUE
         ORDER BY nombre ASC`
      );
    } catch (innerError) {
      // Fallback: si tecnico_id o estado_reparacion no existen, query simple
      console.log('Fallback listarTecnicos (V5 no aplicado):', innerError.message);
      result = await query(
        `SELECT id, nombre, email, 0 AS reparaciones_activas
         FROM usuarios_admin
         WHERE LOWER(rol) = 'tecnico' AND activo = TRUE
         ORDER BY nombre ASC`
      );
    }

    console.log(`Tecnicos encontrados: ${result.rowCount}`);
    res.json({ success: true, total: result.rowCount, data: result.rows });
  } catch (error) {
    console.error('Error listarTecnicos:', error);
    res.status(500).json({ success: false, message: 'Error al listar tecnicos', error: error.message });
  }
};

/**
 * PATCH /api/admin/reparaciones/:id/asignar-tecnico
 * Asigna o reasigna un tecnico a una reparacion
 */
const asignarTecnico = async (req, res) => {
  try {
    const { id } = req.params;
    const { tecnico_id } = req.body;

    if (!tecnico_id) {
      return res.status(400).json({ success: false, message: 'tecnico_id requerido' });
    }

    // Validar que sea un tecnico real
    const t = await query(
      `SELECT id, nombre FROM usuarios_admin
       WHERE id = $1 AND rol = 'tecnico' AND activo = TRUE`,
      [tecnico_id]
    );
    if (t.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Tecnico no encontrado' });
    }

    const result = await query(
      `UPDATE transacciones SET tecnico_id = $1
       WHERE id = $2 AND (tipo = 'reparacion' OR tipo = 'mixta')
       RETURNING id, codigo_factura, cliente_id`,
      [tecnico_id, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Reparacion no encontrada' });
    }

    // Obtener cliente
    const cli = await query(
      `SELECT nombre || ' ' || apellido AS nombre FROM clientes WHERE id = $1`,
      [result.rows[0].cliente_id]
    );

    // Notificar al tecnico
    await query(
      `INSERT INTO notificaciones_admin
       (usuario_admin_id, tipo, titulo, mensaje, icono, color, enlace)
       VALUES ($1, 'asignacion_reparacion', $2, $3, $4, $5, $6)`,
      [tecnico_id,
       'Nueva reparacion asignada',
       `Te asignaron la reparacion ${result.rows[0].codigo_factura} del cliente ${cli.rows[0]?.nombre || ''}`,
       'tools', 'warning', '/admin/reparaciones']
    );

    res.json({
      success: true,
      message: `Reparacion asignada a ${t.rows[0].nombre}`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error asignar tecnico:', error);
    res.status(500).json({ success: false, message: 'Error al asignar' });
  }
};

/**
 * GET /api/admin/notificaciones
 * Notificaciones del usuario admin/tecnico actual
 */
const obtenerNotificacionesAdmin = async (req, res) => {
  try {
    const usuarioId = req.user.id;
    const result = await query(
      `SELECT id, tipo, titulo, mensaje, icono, color, enlace, leida, fecha_creacion
       FROM notificaciones_admin
       WHERE usuario_admin_id = $1
       ORDER BY leida ASC, fecha_creacion DESC
       LIMIT 50`,
      [usuarioId]
    );
    const noLeidas = result.rows.filter(n => !n.leida).length;
    res.json({
      success: true,
      total: result.rowCount,
      no_leidas: noLeidas,
      data: result.rows
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

/**
 * PATCH /api/admin/notificaciones/:id/leer
 */
const marcarNotifAdminLeida = async (req, res) => {
  try {
    await query(
      `UPDATE notificaciones_admin SET leida = TRUE
       WHERE id = $1 AND usuario_admin_id = $2`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

/**
 * PATCH /api/admin/notificaciones/leer-todas
 */
const marcarTodasNotifAdmin = async (req, res) => {
  try {
    await query(
      `UPDATE notificaciones_admin SET leida = TRUE
       WHERE usuario_admin_id = $1 AND leida = FALSE`,
      [req.user.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error' });
  }
};

/**
 * POST /api/admin/notificar-inactivos
 * Genera notificaciones masivas a clientes inactivos automaticamente
 */
const notificarInactivos = async (req, res) => {
  try {
    const adminId = req.user.id;

    // Insertar notificaciones para clientes en_riesgo e inactivos
    // que no tengan notificacion reciente
    const result = await query(`
      INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace, enviada_por_admin)
      SELECT
        v.id,
        'inactividad',
        CASE
          WHEN v.estado_actividad = 'en_riesgo' THEN 'Te extranamos!'
          WHEN v.estado_actividad = 'inactivo' THEN 'Vuelve y no pierdas tus beneficios'
          ELSE 'Tu nivel de lealtad esta en riesgo'
        END,
        CASE
          WHEN v.estado_actividad = 'en_riesgo' THEN
            'Hace ' || v.dias_inactivo || ' dias que no te vemos. Tienes ' || v.puntos_actuales || ' puntos esperando!'
          WHEN v.estado_actividad = 'inactivo' THEN
            'Llevas ' || v.dias_inactivo || ' dias sin actividad. Vuelve antes de perder tu nivel ' || v.nivel_lealtad
          ELSE
            'Mas de ' || v.dias_inactivo || ' dias sin actividad. Tu nivel ' || v.nivel_lealtad || ' podria bajar pronto'
        END,
        'heart-fill',
        CASE
          WHEN v.estado_actividad = 'en_riesgo' THEN 'warning'
          WHEN v.estado_actividad = 'inactivo' THEN 'danger'
          ELSE 'danger'
        END,
        '/recompensas',
        $1
      FROM v_clientes_inactivos v
      WHERE v.estado_actividad IN ('en_riesgo', 'inactivo', 'muy_inactivo')
        AND NOT EXISTS (
          SELECT 1 FROM notificaciones n
          WHERE n.cliente_id = v.id
            AND n.tipo = 'inactividad'
            AND n.fecha_creacion > CURRENT_TIMESTAMP - INTERVAL '7 days'
        )
      RETURNING id
    `, [adminId]);

    res.json({
      success: true,
      message: `Se enviaron ${result.rowCount} notificaciones de reactivacion`,
      total: result.rowCount
    });
  } catch (error) {
    console.error('Error notificar inactivos:', error);
    res.status(500).json({ success: false, message: 'Error' });
  }
};

/**
 * ===========================================================
 * ENDPOINTS DEL CONTADOR (rol financiero)
 * ===========================================================
 */

/**
 * GET /api/admin/finanzas/dashboard
 * Dashboard financiero completo con metricas y graficos
 */
const dashboardFinanciero = async (req, res) => {
  try {
    const { desde, hasta } = req.query;

    // Default: ultimos 30 dias si no se especifica rango
    const fechaDesde = desde || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const fechaHasta = hasta || new Date().toISOString().slice(0, 10) + ' 23:59:59';

    // KPIs principales
    const kpis = await query(`
      SELECT
        COALESCE(SUM(total), 0) AS ingresos_totales,
        COALESCE(SUM(descuento), 0) AS descuentos_total,
        COUNT(*) AS total_transacciones,
        COALESCE(AVG(total), 0) AS ticket_promedio,
        COUNT(DISTINCT cliente_id) AS clientes_unicos,
        SUM(CASE WHEN tipo = 'compra' THEN total ELSE 0 END) AS ingresos_compras,
        SUM(CASE WHEN tipo = 'reparacion' THEN total ELSE 0 END) AS ingresos_reparaciones,
        SUM(CASE WHEN tipo = 'mixta' THEN total ELSE 0 END) AS ingresos_mixtas
      FROM transacciones
      WHERE estado = 'completada' AND fecha BETWEEN $1 AND $2
    `, [fechaDesde, fechaHasta]);

    // Ingresos por mes (ultimos 12 meses)
    const ingresosPorMes = await query(`
      SELECT
        TO_CHAR(fecha, 'YYYY-MM') AS mes,
        COUNT(*) AS num_transacciones,
        COALESCE(SUM(total), 0) AS ingresos,
        COALESCE(SUM(CASE WHEN tipo = 'compra' THEN total ELSE 0 END), 0) AS compras,
        COALESCE(SUM(CASE WHEN tipo = 'reparacion' THEN total ELSE 0 END), 0) AS reparaciones
      FROM transacciones
      WHERE estado = 'completada' AND fecha >= CURRENT_DATE - INTERVAL '12 months'
      GROUP BY TO_CHAR(fecha, 'YYYY-MM')
      ORDER BY mes ASC
    `);

    // Ingresos por metodo de pago
    const porMetodoPago = await query(`
      SELECT metodo_pago, COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS total
      FROM transacciones
      WHERE estado = 'completada' AND fecha BETWEEN $1 AND $2
      GROUP BY metodo_pago
      ORDER BY total DESC
    `, [fechaDesde, fechaHasta]);

    // Top 10 clientes por gasto
    const topClientes = await query(`
      SELECT c.id, c.nombre || ' ' || c.apellido AS nombre,
             c.nivel_lealtad, c.email,
             COUNT(t.id) AS transacciones,
             COALESCE(SUM(t.total), 0) AS gasto_total
      FROM clientes c
      LEFT JOIN transacciones t ON c.id = t.cliente_id
        AND t.estado = 'completada' AND t.fecha BETWEEN $1 AND $2
      GROUP BY c.id
      HAVING COUNT(t.id) > 0
      ORDER BY gasto_total DESC
      LIMIT 10
    `, [fechaDesde, fechaHasta]);

    // Top productos vendidos
    const topProductos = await query(`
      SELECT p.nombre, cat.nombre AS categoria,
             SUM(dt.cantidad) AS unidades_vendidas,
             COALESCE(SUM(dt.subtotal_linea), 0) AS ingresos
      FROM detalle_transaccion dt
      JOIN productos p ON dt.producto_id = p.id
      LEFT JOIN categorias cat ON p.categoria_id = cat.id
      JOIN transacciones t ON dt.transaccion_id = t.id
      WHERE t.estado = 'completada' AND t.fecha BETWEEN $1 AND $2
      GROUP BY p.id, p.nombre, cat.nombre
      ORDER BY ingresos DESC
      LIMIT 10
    `, [fechaDesde, fechaHasta]);

    // Puntos canjeados (descuentos otorgados via canjes)
    const canjesData = await query(`
      SELECT COUNT(*) AS total_canjes,
             COALESCE(SUM(puntos_usados), 0) AS puntos_canjeados,
             COUNT(CASE WHEN estado = 'usado' THEN 1 END) AS canjes_usados,
             COUNT(CASE WHEN estado = 'pendiente' THEN 1 END) AS canjes_pendientes
      FROM canjes
      WHERE fecha_canje BETWEEN $1 AND $2
    `, [fechaDesde, fechaHasta]);

    res.json({
      success: true,
      filtros: { desde: fechaDesde, hasta: fechaHasta },
      data: {
        kpis: kpis.rows[0],
        ingresos_por_mes: ingresosPorMes.rows,
        por_metodo_pago: porMetodoPago.rows,
        top_clientes: topClientes.rows,
        top_productos: topProductos.rows,
        canjes: canjesData.rows[0]
      }
    });
  } catch (error) {
    console.error('Error dashboard financiero:', error);
    res.status(500).json({ success: false, message: 'Error al obtener dashboard financiero: ' + error.message });
  }
};

/**
 * GET /api/admin/finanzas/exportar
 * Datos crudos para exportar a Excel (CSV)
 */
const exportarFinanzas = async (req, res) => {
  try {
    const { desde, hasta, tipo } = req.query;
    const fechaDesde = desde || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const fechaHasta = hasta || new Date().toISOString().slice(0, 10) + ' 23:59:59';

    let sql, params;

    if (tipo === 'productos') {
      sql = `
        SELECT t.codigo_factura AS factura,
               t.fecha::date AS fecha,
               c.nombre || ' ' || c.apellido AS cliente,
               c.nivel_lealtad AS nivel,
               p.nombre AS producto,
               cat.nombre AS categoria,
               dt.cantidad,
               dt.precio_unitario,
               dt.subtotal_linea AS subtotal,
               t.tipo AS tipo_transaccion
        FROM detalle_transaccion dt
        JOIN transacciones t ON dt.transaccion_id = t.id
        JOIN productos p ON dt.producto_id = p.id
        LEFT JOIN categorias cat ON p.categoria_id = cat.id
        JOIN clientes c ON t.cliente_id = c.id
        WHERE t.estado = 'completada' AND t.fecha BETWEEN $1 AND $2
        ORDER BY t.fecha DESC
      `;
      params = [fechaDesde, fechaHasta];
    } else {
      // Por defecto: transacciones
      sql = `
        SELECT t.codigo_factura AS factura,
               t.fecha,
               t.tipo,
               t.estado_reparacion,
               c.nombre || ' ' || c.apellido AS cliente,
               c.nivel_lealtad AS nivel,
               t.subtotal,
               t.descuento,
               t.total,
               t.puntos_ganados,
               t.metodo_pago,
               ua.nombre AS atendido_por
        FROM transacciones t
        JOIN clientes c ON t.cliente_id = c.id
        LEFT JOIN usuarios_admin ua ON t.usuario_admin_id = ua.id
        WHERE t.estado = 'completada' AND t.fecha BETWEEN $1 AND $2
        ORDER BY t.fecha DESC
      `;
      params = [fechaDesde, fechaHasta];
    }

    const result = await query(sql, params);
    const totales = result.rows.reduce((acc, r) => {
      acc.registros++;
      acc.total += parseFloat(r.total || r.subtotal || 0);
      return acc;
    }, { registros: 0, total: 0 });

    res.json({
      success: true,
      filtros: { desde: fechaDesde, hasta: fechaHasta, tipo: tipo || 'transacciones' },
      totales,
      data: result.rows
    });
  } catch (error) {
    console.error('Error exportar finanzas:', error);
    res.status(500).json({ success: false, message: 'Error al exportar' });
  }
};

/**
 * GET /api/admin/finanzas/estado-resultados
 * Estado de resultados simple (P&L)
 */
const estadoResultados = async (req, res) => {
  try {
    const { mes } = req.query;
    // Si no se pasa mes, usar el mes actual
    const fechaInicio = mes
      ? mes + '-01'
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
    const fechaFin = mes
      ? new Date(parseInt(mes.slice(0, 4)), parseInt(mes.slice(5, 7)), 0).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const result = await query(`
      SELECT
        COALESCE(SUM(t.subtotal), 0) AS ingresos_brutos,
        COALESCE(SUM(t.descuento), 0) AS descuentos,
        COALESCE(SUM(t.total), 0) AS ingresos_netos,
        COUNT(*) AS num_transacciones,
        COALESCE(SUM(CASE WHEN t.tipo = 'compra' THEN t.total ELSE 0 END), 0) AS ingresos_productos,
        COALESCE(SUM(CASE WHEN t.tipo = 'reparacion' THEN t.total ELSE 0 END), 0) AS ingresos_servicios,
        COALESCE(SUM(CASE WHEN t.tipo = 'mixta' THEN t.total ELSE 0 END), 0) AS ingresos_mixtos
      FROM transacciones t
      WHERE t.estado = 'completada' AND t.fecha BETWEEN $1 AND $2
    `, [fechaInicio, fechaFin + ' 23:59:59']);

    res.json({
      success: true,
      mes: mes || new Date().toISOString().slice(0, 7),
      periodo: { desde: fechaInicio, hasta: fechaFin },
      data: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error en estado de resultados' });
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
  cambiarEstadoUsuarioAdmin,
  actualizarCliente,
  cambiarEstadoCliente,
  listarRecompensasAdmin,
  crearRecompensa,
  actualizarRecompensa,
  cambiarEstadoRecompensa,
  listarCanjes,
  buscarCanjePorCodigo,
  validarCanje,
  cancelarCanje,
  listarClientesPorInactividad,
  notificarCliente,
  reporteVentas,
  reporteCanjes,
  listarReparaciones,
  actualizarEstadoReparacion,
  listarTecnicos,
  asignarTecnico,
  obtenerNotificacionesAdmin,
  marcarNotifAdminLeida,
  marcarTodasNotifAdmin,
  notificarInactivos,
  dashboardFinanciero,
  exportarFinanzas,
  estadoResultados
};
