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

    // Insertar cliente (bonificación de bienvenida: 100 puntos)
    const result = await query(
      `INSERT INTO clientes
       (nombre, apellido, email, telefono, password_hash, fecha_nacimiento,
        puntos_actuales, puntos_totales_historicos, nivel_lealtad,
        consentimiento_datos, consentimiento_marketing)
       VALUES ($1, $2, $3, $4, $5, $6, 100, 100, 'Bronce', $7, $8)
       RETURNING id, nombre, apellido, email, telefono, puntos_actuales, nivel_lealtad`,
      [nombre, apellido, email, telefono, password_hash, fecha_nacimiento || null,
       consentimiento_datos, consentimiento_marketing || false]
    );

    const cliente = result.rows[0];

    // Registrar movimiento de bienvenida
    await query(
      `INSERT INTO movimientos_puntos
       (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, descripcion)
       VALUES ($1, 'bonificacion', 100, 0, 100, 'Bonificación de bienvenida al programa Florycell Loyal')`,
      [cliente.id]
    );

    // Generar token JWT
    const token = generarToken({
      id: cliente.id,
      email: cliente.email,
      tipo: 'cliente'
    });

    res.status(201).json({
      success: true,
      message: '¡Bienvenido a Florycell Loyal! Has ganado 100 puntos de bienvenida 🎉',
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
                fecha_registro, ultimo_acceso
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

module.exports = {
  registrarCliente,
  loginCliente,
  loginAdmin,
  obtenerPerfil
};
