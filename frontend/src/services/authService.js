/**
 * Servicio de autenticacion: login, registro, logout
 */
import api from './api';

const TOKEN_KEY = 'florycell_token';
const USER_KEY = 'florycell_user';

export const authService = {
  /**
   * Login de cliente
   */
  async loginCliente(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    if (data.success) {
      localStorage.setItem(TOKEN_KEY, data.data.token);
      localStorage.setItem(USER_KEY, JSON.stringify({
        ...data.data.cliente,
        tipo: 'cliente'
      }));
    }
    return data;
  },

  /**
   * Login de administrador
   */
  async loginAdmin(email, password) {
    const { data } = await api.post('/auth/admin/login', { email, password });
    if (data.success) {
      localStorage.setItem(TOKEN_KEY, data.data.token);
      localStorage.setItem(USER_KEY, JSON.stringify({
        ...data.data.admin,
        tipo: 'admin'
      }));
    }
    return data;
  },

  /**
   * Registrar nuevo cliente
   */
  async registrar(datosCliente) {
    const { data } = await api.post('/auth/registro', datosCliente);
    if (data.success) {
      localStorage.setItem(TOKEN_KEY, data.data.token);
      localStorage.setItem(USER_KEY, JSON.stringify({
        ...data.data.cliente,
        tipo: 'cliente'
      }));
    }
    return data;
  },

  /**
   * Cerrar sesion
   */
  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  /**
   * Obtener usuario actual desde localStorage
   */
  getUsuarioActual() {
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  },

  /**
   * Verificar si hay sesion activa
   */
  estaAutenticado() {
    return !!localStorage.getItem(TOKEN_KEY);
  },
};
