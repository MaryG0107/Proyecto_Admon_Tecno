/**
 * Controlador de Autenticación
 * Maneja registro y login tanto para clientes como administradores
 */
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const { generarToken } = require('../middlewares/auth');

/**
 * POST /api/auth/registro
 * Registra un nuevo cliente en el programa de lealtad
 */
const registrarCliente = async (req, res) => {
  try {
    const {
      nombre,
      apellido,
      email,
      telefono,
      password,
      fecha_nacimiento,
      consentimiento_datos,
      consentimiento_marketing
    } = req.body;

    // Validaciones básicas
    if (!nombre || !apellido || !email || !telefono || !password) {
      return res.status(400).json({
        success: false,
        message: 'Faltan campos obligatorios: nombre, apellido, email, telefono, password'
      });
    }

    if (!consentimiento_datos) {
      return res.status(400).json({
        success: false,
        message: 'Debes aceptar el tratamiento de datos para registrarte'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'La contraseña debe tener al menos 6 caracteres'
      });
    }

    // Verificar si ya existe el email o teléfono
    const existe = await query(
      'SELECT id FROM clientes WHERE email = $1 OR telefono = $2',
      [email, telefono]
    );

    if (existe.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Ya existe un cliente con ese email o teléfono'
      });
    }

    // Hashear contraseña
    const password_hash = await bcrypt.hash(password, 10);

    // === SISTEMA DE REFERIDOS ===
    // Si viene un codigo de referido, validar y obtener el referidor
    const { codigo_referido } = req.body;
    let referidoPorId = null;
    let puntosBienvenida = 100;
    let mensajeBienvenida = '¡Bienvenido a Florycell Loyal! Has ganado 100 puntos de bienvenida 🎉';

    if (codigo_referido) {
      const referidor = await query(
        'SELECT id, nombre FROM clientes WHERE codigo_referido = $1 AND activo = TRUE',
        [codigo_referido.toUpperCase()]
      );
      if (referidor.rowCount > 0) {
        referidoPorId = referidor.rows[0].id;
        puntosBienvenida = 200; // Bonus extra por venir referido
        mensajeBienvenida = `¡Bienvenido a Florycell Loyal! ${referidor.rows[0].nombre} te invito y ganaste 200 puntos extra 🎉`;
      }
    }

    // Generar codigo de referido unico para este cliente nuevo
    // Lo creamos despues del insert con el ID real

    // Insertar cliente (bonificación de bienvenida: 100 o 200 puntos)
    const result = await query(
      `INSERT INTO clientes
       (nombre, apellido, email, telefono, password_hash, fecha_nacimiento,
        puntos_actuales, puntos_totales_historicos, nivel_lealtad,
        consentimiento_datos, consentimiento_marketing, referido_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 'Bronce', $8, $9, $10)
       RETURNING id, nombre, apellido, email, telefono, puntos_actuales, nivel_lealtad`,
      [nombre, apellido, email, telefono, password_hash, fecha_nacimiento || null,
       puntosBienvenida, consentimiento_datos, consentimiento_marketing || false,
       referidoPorId]
    );

    const cliente = result.rows[0];

    // Asignar codigo de referido propio al cliente nuevo
    const codigoNuevo = 'FLOR' + String(cliente.id).padStart(4, '0');
    await query(
      'UPDATE clientes SET codigo_referido = $1 WHERE id = $2',
      [codigoNuevo, cliente.id]
    );
    cliente.codigo_referido = codigoNuevo;

    // Registrar movimiento de bienvenida
    await query(
      `INSERT INTO movimientos_puntos
       (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, descripcion)
       VALUES ($1, 'bonificacion', $2, 0, $2, $3)`,
      [cliente.id, puntosBienvenida,
       referidoPorId ? 'Bonificación de bienvenida + Bonus por referido' : 'Bonificación de bienvenida al programa Florycell Loyal']
    );

    // Si vino referido, bonificar al referidor con 50 puntos
    if (referidoPorId) {
      // Otorgar 50 pts al que refirio + actualizar stats
      const refResult = await query(
        `UPDATE clientes
         SET puntos_actuales = puntos_actuales + 50,
             puntos_totales_historicos = puntos_totales_historicos + 50,
             puntos_por_referidos = COALESCE(puntos_por_referidos, 0) + 50,
             cantidad_referidos = COALESCE(cantidad_referidos, 0) + 1
         WHERE id = $1
         RETURNING puntos_actuales`,
        [referidoPorId]
      );
      const saldoActual = refResult.rows[0].puntos_actuales - 50;
      await query(
        `INSERT INTO movimientos_puntos
         (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, descripcion)
         VALUES ($1, 'bonificacion', 50, $2, $3, $4)`,
        [referidoPorId, saldoActual, saldoActual + 50,
         `Bonus por referido: invitaste a ${cliente.nombre} ${cliente.apellido}`]
      );

      // Notificar al cliente que refirio
      await query(
        `INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color)
         VALUES ($1, 'referido_exitoso', $2, $3, 'gift-fill', 'success')`,
        [referidoPorId,
         '+50 puntos por tu referido!',
         `${cliente.nombre} ${cliente.apellido} se registro con tu codigo. Has ganado 50 puntos!`]
      );
    }

    // Generar recomendaciones iniciales para cliente nuevo (top productos / accesibles)
    try {
      const productosPopulares = await query(
        `SELECT id, precio FROM productos
         WHERE activo = TRUE
         ORDER BY id ASC
         LIMIT 5`
      );

      for (let i = 0; i < productosPopulares.rows.length; i++) {
        const p = productosPopulares.rows[i];
        const score = (0.7 - i * 0.05).toFixed(4);
        await query(
          `INSERT INTO recomendaciones
           (cliente_id, producto_id, score, razon, tipo_recomendacion)
           VALUES ($1, $2, $3, $4, 'similar_a_otros')`,
          [cliente.id, p.id, score,
           'Producto popular entre nuestros clientes - perfecto para empezar']
        ).catch((e) => { console.log('Recomendacion no insertada:', e.message); });
      }
    } catch (recError) {
      console.error('Error generando recomendaciones iniciales:', recError);
      // No bloqueamos el registro si fallan las recomendaciones
    }

    // Generar notificacion de bienvenida
    try {
      await query(
        `INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
         VALUES ($1, 'bienvenida', $2, $3, 'star-fill', 'success', '/dashboard')`,
        [cliente.id,
         `Bienvenido(a) ${cliente.nombre}!`,
         'Gracias por unirte a Florycell Loyal. Acumula puntos en cada compra y reparacion.']
      );
    } catch (notifError) {}

    // Generar token JWT
    const token = generarToken({
      id: cliente.id,
      email: cliente.email,
      tipo: 'cliente'
    });

    res.status(201).json({
      success: true,
      message: mensajeBienvenida,
      data: { cliente, token }
    });

  } catch (error) {
    console.error('Error en registro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al registrar cliente',
      error: error.message
    });
  }
};

/**
 * POST /api/auth/login
 * Login para clientes
 */
const loginCliente = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son obligatorios'
      });
    }

    // Buscar cliente
    const result = await query(
      `SELECT id, nombre, apellido, email, telefono, password_hash,
              puntos_actuales, puntos_totales_historicos, nivel_lealtad, activo
       FROM clientes WHERE email = $1`,
      [email]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    const cliente = result.rows[0];

    if (!cliente.activo) {
      return res.status(403).json({
        success: false,
        message: 'Tu cuenta está desactivada. Contacta al administrador.'
      });
    }

    // Verificar contraseña
    const passwordValida = await bcrypt.compare(password, cliente.password_hash);

    if (!passwordValida) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    // Actualizar último acceso
    await query(
      'UPDATE clientes SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id = $1',
      [cliente.id]
    );

    // Generar token
    const token = generarToken({
      id: cliente.id,
      email: cliente.email,
      tipo: 'cliente'
    });

    // No devolver password_hash
    delete cliente.password_hash;

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      data: { cliente, token }
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión'
    });
  }
};

/**
 * POST /api/auth/admin/login
 * Login exclusivo para administradores y personal
 */
const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son obligatorios'
      });
    }

    const result = await query(
      `SELECT id, nombre, email, password_hash, rol, activo
       FROM usuarios_admin WHERE email = $1`,
      [email]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    const admin = result.rows[0];

    if (!admin.activo) {
      return res.status(403).json({
        success: false,
        message: 'Cuenta desactivada'
      });
    }

    const passwordValida = await bcrypt.compare(password, admin.password_hash);

    if (!passwordValida) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    await query(
      'UPDATE usuarios_admin SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id = $1',
      [admin.id]
    );

    const token = generarToken({
      id: admin.id,
      email: admin.email,
      tipo: 'admin',
      rol: admin.rol
    });

    delete admin.password_hash;

    res.json({
      success: true,
      message: `Bienvenido, ${admin.nombre}`,
      data: { admin, token }
    });

  } catch (error) {
    console.error('Error en login admin:', error);
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión'
    });
  }
};

/**
 * GET /api/auth/me
 * Devuelve los datos del usuario autenticado (cliente o admin)
 */
const obtenerPerfil = async (req, res) => {
  try {
    const { id, tipo } = req.user;

    if (tipo === 'cliente') {
      const result = await query(
        `SELECT id, nombre, apellido, email, telefono, fecha_nacimiento,
                puntos_actuales, puntos_totales_historicos, nivel_lealtad,
                fecha_registro, ultimo_acceso, codigo_referido,
                avatar_icono, avatar_color
         FROM clientes WHERE id = $1`,
        [id]
      );
      return res.json({ success: true, data: result.rows[0] });
    } else {
      const result = await query(
        `SELECT id, nombre, email, rol, fecha_creacion, ultimo_acceso
         FROM usuarios_admin WHERE id = $1`,
        [id]
      );
      return res.json({ success: true, data: result.rows[0] });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener perfil' });
  }
};

/**
 * PUT /api/auth/cambiar-password
 * Permite al cliente cambiar su contrasena
 */
const cambiarPassword = async (req, res) => {
  try {
    const { id, tipo } = req.user;
    const { password_actual, password_nueva } = req.body;

    if (!password_actual || !password_nueva) {
      return res.status(400).json({
        success: false,
        message: 'Debes proporcionar la contrasena actual y la nueva'
      });
    }

    if (password_nueva.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'La contrasena nueva debe tener al menos 6 caracteres'
      });
    }

    // Obtener hash actual segun tipo
    const tabla = tipo === 'admin' ? 'usuarios_admin' : 'clientes';
    const usuario = await query(
      `SELECT password_hash FROM ${tabla} WHERE id = $1`,
      [id]
    );

    if (usuario.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    // Verificar contrasena actual
    const valida = await bcrypt.compare(password_actual, usuario.rows[0].password_hash);
    if (!valida) {
      return res.status(401).json({
        success: false,
        message: 'La contrasena actual es incorrecta'
      });
    }

    // Hashear y guardar la nueva
    const nuevo_hash = await bcrypt.hash(password_nueva, 10);
    await query(
      `UPDATE ${tabla} SET password_hash = $1 WHERE id = $2`,
      [nuevo_hash, id]
    );

    res.json({
      success: true,
      message: 'Contrasena actualizada correctamente'
    });
  } catch (error) {
    console.error('Error al cambiar password:', error);
    res.status(500).json({ success: false, message: 'Error al cambiar contrasena' });
  }
};

/**
 * PUT /api/auth/actualizar-perfil
 * Permite al cliente actualizar sus datos personales
 */
const actualizarPerfil = async (req, res) => {
  try {
    const { id, tipo } = req.user;
    if (tipo !== 'cliente') {
      return res.status(403).json({
        success: false,
        message: 'Solo clientes pueden usar este endpoint'
      });
    }

    const { nombre, apellido, telefono, fecha_nacimiento } = req.body;

    if (!nombre || !apellido || !telefono) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, apellido y telefono son obligatorios'
      });
    }

    const result = await query(
      `UPDATE clientes
       SET nombre = $1, apellido = $2, telefono = $3, fecha_nacimiento = $4
       WHERE id = $5
       RETURNING id, nombre, apellido, email, telefono, fecha_nacimiento,
                 puntos_actuales, puntos_totales_historicos, nivel_lealtad,
                 codigo_referido`,
      [nombre, apellido, telefono, fecha_nacimiento || null, id]
    );

    res.json({
      success: true,
      message: 'Perfil actualizado correctamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al actualizar perfil:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar perfil' });
  }
};

module.exports = {
  registrarCliente,
  loginCliente,
  loginAdmin,
  obtenerPerfil,
  cambiarPassword,
  actualizarPerfil
};
