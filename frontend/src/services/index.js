/**
 * Servicios para las diferentes secciones del sistema.
 * Centraliza las llamadas a la API.
 */
import api from './api';

export const clienteService = {
  dashboard: () => api.get('/clientes/dashboard').then(r => r.data),
  historial: (params = {}) => api.get('/clientes/historial', { params }).then(r => r.data),
  movimientos: () => api.get('/clientes/movimientos').then(r => r.data),
  dispositivos: () => api.get('/clientes/dispositivos').then(r => r.data),
  agregarDispositivo: (data) => api.post('/clientes/dispositivos', data).then(r => r.data),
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
  metricas: () => api.get('/admin/metricas').then(r => r.data),
  clientes: (params = {}) => api.get('/admin/clientes', { params }).then(r => r.data),
  detalleCliente: (id) => api.get(`/admin/clientes/${id}`).then(r => r.data),
  transacciones: (params = {}) => api.get('/admin/transacciones', { params }).then(r => r.data),
  registrarTransaccion: (data) => api.post('/admin/transacciones', data).then(r => r.data),
  // Gestion de usuarios administrativos
  usuarios: () => api.get('/admin/usuarios').then(r => r.data),
  crearUsuario: (data) => api.post('/admin/usuarios', data).then(r => r.data),
  actualizarUsuario: (id, data) => api.put(`/admin/usuarios/${id}`, data).then(r => r.data),
  cambiarEstadoUsuario: (id, activo) =>
    api.patch(`/admin/usuarios/${id}/estado`, { activo }).then(r => r.data),
};
