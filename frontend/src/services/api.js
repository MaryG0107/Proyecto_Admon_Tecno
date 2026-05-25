/**
 * Cliente HTTP centralizado para comunicacion con el backend.
 * Inyecta automaticamente el token JWT en cada peticion.
 */
import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Interceptor: agregar token JWT en cada peticion
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('florycell_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor: manejar respuestas (sesion expirada, etc)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expirado o invalido: limpiar sesion
      localStorage.removeItem('florycell_token');
      localStorage.removeItem('florycell_user');
      // Redirigir solo si no estamos ya en login
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
