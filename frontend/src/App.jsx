import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';

// Pages cliente
import Login from './pages/Login';
import Registro from './pages/Registro';
import Dashboard from './pages/Dashboard';
import Historial from './pages/Historial';
import Recompensas from './pages/Recompensas';
import Perfil from './pages/Perfil';
import LayoutCliente from './components/LayoutCliente';

// Pages admin
import LoginAdmin from './pages/admin/LoginAdmin';
import DashboardAdmin from './pages/admin/DashboardAdmin';
import ClientesAdmin from './pages/admin/ClientesAdmin';
import TransaccionesAdmin from './pages/admin/TransaccionesAdmin';
import NuevaVenta from './pages/admin/NuevaVenta';
import UsuariosAdmin from './pages/admin/UsuariosAdmin';
import RecompensasAdmin from './pages/admin/RecompensasAdmin';
import CanjesAdmin from './pages/admin/CanjesAdmin';
import ReparacionesAdmin from './pages/admin/ReparacionesAdmin';
import InactividadAdmin from './pages/admin/InactividadAdmin';
import ReportesAdmin from './pages/admin/ReportesAdmin';
import DashboardFinanciero from './pages/admin/DashboardFinanciero';
import LayoutAdmin from './components/LayoutAdmin';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Publicas */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/admin/login" element={<LoginAdmin />} />

          {/* Cliente */}
          <Route element={<RutaProtegida tipoRequerido="cliente"><LayoutCliente /></RutaProtegida>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/recompensas" element={<Recompensas />} />
            <Route path="/perfil" element={<Perfil />} />
          </Route>

          {/* Admin */}
          <Route element={<RutaProtegida tipoRequerido="admin"><LayoutAdmin /></RutaProtegida>}>
            <Route path="/admin" element={<DashboardAdmin />} />
            <Route path="/admin/clientes" element={<ClientesAdmin />} />
            <Route path="/admin/transacciones" element={<TransaccionesAdmin />} />
            <Route path="/admin/nueva-venta" element={<NuevaVenta />} />
            <Route path="/admin/canjes" element={<CanjesAdmin />} />
            <Route path="/admin/reparaciones" element={<ReparacionesAdmin />} />
            <Route path="/admin/recompensas" element={<RecompensasAdmin />} />
            <Route path="/admin/inactividad" element={<InactividadAdmin />} />
            <Route path="/admin/reportes" element={<ReportesAdmin />} />
            <Route path="/admin/finanzas" element={<DashboardFinanciero />} />
            <Route path="/admin/usuarios" element={<UsuariosAdmin />} />
          </Route>

          {/* 404 */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
