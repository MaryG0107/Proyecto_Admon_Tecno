/**
 * Middleware de autenticación con JSON Web Tokens
 * Verifica que el cliente o admin tenga un token válido para acceder a rutas protegidas
 */
const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'florycell_default_secret';

/**
 * Verifica el token JWT enviado en el header "Authorization: Bearer TOKEN"
 * Si es válido, agrega req.user con los datos del usuario y continúa
 */
const verificarToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Token no proporcionado. Inicia sesión para continuar.'
    });
  }

  const token = authHeader.substring(7); // quitar "Bearer "

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, email, tipo: 'cliente' | 'admin', rol? }
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token inválido o expirado. Inicia sesión nuevamente.'
    });
  }
};

/**
 * Middleware adicional: solo permite acceso a administradores
 */
const soloAdmin = (req, res, next) => {
  if (!req.user || req.user.tipo !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Solo administradores pueden acceder a este recurso.'
    });
  }
  next();
};

/**
 * Middleware adicional: solo permite acceso a clientes
 */
const soloCliente = (req, res, next) => {
  if (!req.user || req.user.tipo !== 'cliente') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Solo clientes pueden acceder a este recurso.'
    });
  }
  next();
};

/**
 * Genera un nuevo token JWT
 */
const generarToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRATION || '7d'
  });
};

module.exports = {
  verificarToken,
  soloAdmin,
  soloCliente,
  generarToken
};
