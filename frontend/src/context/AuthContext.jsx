/**
 * Context global de autenticacion.
 * Permite acceder al usuario logueado desde cualquier componente.
 */
import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    inicializar();
  }, []);

  const inicializar = async () => {
    // Restaurar sesion desde localStorage al iniciar la app
    const userGuardado = authService.getUsuarioActual();
    if (userGuardado) {
      setUsuario(userGuardado);
      // Refrescar datos desde el servidor para tener info actualizada
      try {
        const res = await api.get('/auth/me');
        if (res.data.success) {
          const tipo = userGuardado.tipo;
          const datosFrescos = { ...res.data.data, tipo };
          setUsuario(datosFrescos);
          localStorage.setItem('florycell_user', JSON.stringify(datosFrescos));
        }
      } catch (err) {
        // Si el token expiro, hacer logout
        if (err.response?.status === 401) {
          authService.logout();
          setUsuario(null);
        }
      }
    }
    setCargando(false);
  };

  const refrescarUsuario = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        const tipo = usuario?.tipo || 'cliente';
        const datosFrescos = { ...res.data.data, tipo };
        setUsuario(datosFrescos);
        localStorage.setItem('florycell_user', JSON.stringify(datosFrescos));
        return datosFrescos;
      }
    } catch (err) {
      console.error('Error al refrescar usuario:', err);
    }
  };

  const loginCliente = async (email, password) => {
    const res = await authService.loginCliente(email, password);
    if (res.success) setUsuario({ ...res.data.cliente, tipo: 'cliente' });
    return res;
  };

  const loginAdmin = async (email, password) => {
    const res = await authService.loginAdmin(email, password);
    if (res.success) setUsuario({ ...res.data.admin, tipo: 'admin' });
    return res;
  };

  const registrar = async (datos) => {
    const res = await authService.registrar(datos);
    if (res.success) setUsuario({ ...res.data.cliente, tipo: 'cliente' });
    return res;
  };

  const logout = () => {
    authService.logout();
    setUsuario(null);
  };

  // Actualizar datos del usuario (despues de canje, compra, etc)
  const actualizarUsuario = (datos) => {
    const nuevoUser = { ...usuario, ...datos };
    setUsuario(nuevoUser);
    localStorage.setItem('florycell_user', JSON.stringify(nuevoUser));
  };

  return (
    <AuthContext.Provider value={{
      usuario,
      cargando,
      loginCliente,
      loginAdmin,
      registrar,
      logout,
      actualizarUsuario,
      refrescarUsuario,
      esCliente: usuario?.tipo === 'cliente',
      esAdmin: usuario?.tipo === 'admin',
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
