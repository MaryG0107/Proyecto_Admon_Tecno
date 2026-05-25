import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from './Loader';

/**
 * Protege rutas que requieren autenticacion.
 * Opcionalmente filtra por tipo de usuario (cliente/admin).
 */
export default function RutaProtegida({ children, tipoRequerido }) {
  const { usuario, cargando } = useAuth();

  if (cargando) {
    return <Loader mensaje="Verificando sesion..." />;
  }

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  if (tipoRequerido && usuario.tipo !== tipoRequerido) {
    // Si es admin tratando de entrar a area de cliente, redirigir a su area
    const destino = usuario.tipo === 'admin' ? '/admin' : '/dashboard';
    return <Navigate to={destino} replace />;
  }

  return children;
}
