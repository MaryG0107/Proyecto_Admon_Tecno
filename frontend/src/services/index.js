/**
 * Servicios para las diferentes secciones del sistema.
 * Centraliza las llamadas a la API.
 */
import api from './api';

export const authService = {
  cambiarPassword: (password_actual, password_nueva) =>
    api.put('/auth/cambiar-password', { password_actual, password_nueva }).then(r => r.data),
  actualizarPerfil: (data) =>
    api.put('/auth/actualizar-perfil', data).then(r => r.data),
};

export const clienteService = {
  dashboard: () => api.get('/clientes/dashboard').then(r => r.data),
  historial: (params = {}) => api.get('/clientes/historial', { params }).then(r => r.data),
  movimientos: () => api.get('/clientes/movimientos').then(r => r.data),
  dispositivos: () => api.get('/clientes/dispositivos').then(r => r.data),
  agregarDispositivo: (data) => api.post('/clientes/dispositivos', data).then(r => r.data),
  notificaciones: () => api.get('/clientes/notificaciones').then(r => r.data),
  marcarNotificacionLeida: (id) => api.patch(`/clientes/notificaciones/${id}/leer`).then(r => r.data),
  marcarTodasLeidas: () => api.patch('/clientes/notificaciones/leer-todas').then(r => r.data),
  beneficiosNivel: () => api.get('/clientes/beneficios-nivel').then(r => r.data),
  actualizarAvatar: (avatar_icono, avatar_color) =>
    api.put('/clientes/avatar', { avatar_icono, avatar_color }).then(r => r.data),
  resumenPuntos: () => api.get('/clientes/resumen-puntos').then(r => r.data),
  chatbot: (mensaje, historial = []) => api.post('/clientes/chatbot', { mensaje, historial }).then(r => r.data),
};

export const catalogoService = {
  productos: (params = {}) => api.get('/catalogo/productos', { params }).then(r => r.data),
  categorias: () => api.get('/catalogo/productos/categorias').then(r => r.data),
  recompensas: () => api.get('/catalogo/recompensas').then(r => r.data),
  canjearRecompensa: (recompensa_id) =>
    api.post('/catalogo/recompensas/canjear', { recompensa_id }).then(r => r.data),
  misCanjes: () => api.get('/catalogo/recompensas/mis-canjes').then(r => r.data),
};

export const iaService = {
  obtenerRecomendaciones: (limite = 10) =>
    api.get(`/recomendaciones?limite=${limite}`).then(r => r.data),
  generarRecomendaciones: () =>
    api.post('/recomendaciones/generar').then(r => r.data),
  registrarClick: (id) =>
    api.post(`/recomendaciones/${id}/click`).then(r => r.data),
};

export const adminService = {
  metricas: (params = {}) => api.get('/admin/metricas', { params }).then(r => r.data),
  clientes: (params = {}) => api.get('/admin/clientes', { params }).then(r => r.data),
  detalleCliente: (id) => api.get(`/admin/clientes/${id}`).then(r => r.data),
  actualizarCliente: (id, data) => api.put(`/admin/clientes/${id}`, data).then(r => r.data),
  cambiarEstadoCliente: (id, activo) =>
    api.patch(`/admin/clientes/${id}/estado`, { activo }).then(r => r.data),
  transacciones: (params = {}) => api.get('/admin/transacciones', { params }).then(r => r.data),
  registrarTransaccion: (data) => api.post('/admin/transacciones', data).then(r => r.data),
  // Gestion de usuarios administrativos
  usuarios: () => api.get('/admin/usuarios').then(r => r.data),
  crearUsuario: (data) => api.post('/admin/usuarios', data).then(r => r.data),
  actualizarUsuario: (id, data) => api.put(`/admin/usuarios/${id}`, data).then(r => r.data),
  cambiarEstadoUsuario: (id, activo) =>
    api.patch(`/admin/usuarios/${id}/estado`, { activo }).then(r => r.data),
  // Gestion de recompensas
  recompensasAdmin: () => api.get('/admin/recompensas').then(r => r.data),
  crearRecompensa: (data) => api.post('/admin/recompensas', data).then(r => r.data),
  actualizarRecompensa: (id, data) => api.put(`/admin/recompensas/${id}`, data).then(r => r.data),
  cambiarEstadoRecompensa: (id, activo) =>
    api.patch(`/admin/recompensas/${id}/estado`, { activo }).then(r => r.data),
  // Validacion de canjes
  canjes: (params = {}) => api.get('/admin/canjes', { params }).then(r => r.data),
  buscarCanje: (codigo) => api.get(`/admin/canjes/buscar/${codigo}`).then(r => r.data),
  validarCanje: (id) => api.patch(`/admin/canjes/${id}/validar`).then(r => r.data),
  cancelarCanje: (id, motivo) => api.patch(`/admin/canjes/${id}/cancelar`, { motivo }).then(r => r.data),
  // Inactividad y notificaciones
  clientesInactividad: () => api.get('/admin/clientes-inactividad').then(r => r.data),
  notificarCliente: (id, data) => api.post(`/admin/clientes/${id}/notificar`, data).then(r => r.data),
  // Reportes
  reporteVentas: (params = {}) => api.get('/admin/reporte/ventas', { params }).then(r => r.data),
  reporteCanjes: (params = {}) => api.get('/admin/reporte/canjes', { params }).then(r => r.data),
  // Reparaciones (tecnico)
  reparaciones: (params = {}) => api.get('/admin/reparaciones', { params }).then(r => r.data),
  actualizarReparacion: (id, data) => api.patch(`/admin/reparaciones/${id}/estado`, data).then(r => r.data),
  asignarTecnico: (id, tecnico_id) => api.patch(`/admin/reparaciones/${id}/asignar-tecnico`, { tecnico_id }).then(r => r.data),
  listarTecnicos: () => api.get('/admin/tecnicos').then(r => r.data),
  // Notificaciones admin/tecnico
  notificacionesAdmin: () => api.get('/admin/notificaciones').then(r => r.data),
  marcarNotifAdminLeida: (id) => api.patch(`/admin/notificaciones/${id}/leer`).then(r => r.data),
  marcarTodasNotifAdmin: () => api.patch('/admin/notificaciones/leer-todas').then(r => r.data),
  // Notificar inactivos masivamente
  notificarInactivos: () => api.post('/admin/notificar-inactivos').then(r => r.data),
  // Finanzas (rol contador)
  dashboardFinanciero: (params = {}) => api.get('/admin/finanzas/dashboard', { params }).then(r => r.data),
  exportarFinanzas: (params = {}) => api.get('/admin/finanzas/exportar', { params }).then(r => r.data),
  estadoResultados: (params = {}) => api.get('/admin/finanzas/estado-resultados', { params }).then(r => r.data),
};
