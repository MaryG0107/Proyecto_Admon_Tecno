import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminService } from '../services';
import CampanaNotificacionesAdmin from './CampanaNotificacionesAdmin';

export default function LayoutAdmin() {
  const { usuario, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [canjesPendientes, setCanjesPendientes] = useState(0);
  const [reparacionesPendientes, setReparacionesPendientes] = useState(0);

  useEffect(() => {
    cargarContadores();
    const interval = setInterval(cargarContadores, 60000);
    return () => clearInterval(interval);
  }, [location.pathname]);

  const cargarContadores = async () => {
    try {
      if (usuario?.rol !== 'tecnico') {
        const res = await adminService.canjes({ estado: 'pendiente' });
        if (res.success) setCanjesPendientes(res.stats?.pendientes || 0);
      }
      const repRes = await adminService.reparaciones({ estado_reparacion: 'listo' });
      if (repRes.success) setReparacionesPendientes(repRes.total || 0);
    } catch (err) {}
  };

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const esAdminCompleto = usuario?.rol === 'administrador';
  const esTecnico = usuario?.rol === 'tecnico';
  const esContador = usuario?.rol === 'contador';

  const links = [];

  if (esTecnico) {
    // Tecnico: solo reparaciones
    links.push(
      { to: '/admin/reparaciones', label: 'Mis Reparaciones', icon: 'bi-tools',
        badge: reparacionesPendientes }
    );
  } else if (esContador) {
    // Contador: solo finanzas
    links.push(
      { to: '/admin/finanzas', label: 'Dashboard Financiero', icon: 'bi-cash-stack' },
      { to: '/admin/transacciones', label: 'Transacciones', icon: 'bi-receipt' },
      { to: '/admin/reportes', label: 'Reportes', icon: 'bi-file-earmark-bar-graph' }
    );
  } else {
    links.push(
      { to: '/admin', label: 'Dashboard', icon: 'bi-speedometer2' },
      { to: '/admin/clientes', label: 'Clientes', icon: 'bi-people-fill' },
      { to: '/admin/transacciones', label: 'Transacciones', icon: 'bi-receipt' },
      { to: '/admin/nueva-venta', label: 'Nueva venta', icon: 'bi-plus-circle-fill' },
      { to: '/admin/canjes', label: 'Canjes', icon: 'bi-ticket-perforated-fill', badge: canjesPendientes },
      { to: '/admin/reparaciones', label: 'Reparaciones', icon: 'bi-tools', badge: reparacionesPendientes }
    );

    if (esAdminCompleto) {
      links.push(
        { to: '/admin/finanzas', label: 'Finanzas', icon: 'bi-cash-stack' },
        { to: '/admin/recompensas', label: 'Recompensas', icon: 'bi-gift-fill' },
        { to: '/admin/inactividad', label: 'Inactividad', icon: 'bi-clock-history' },
        { to: '/admin/reportes', label: 'Reportes', icon: 'bi-file-earmark-bar-graph' },
        { to: '/admin/usuarios', label: 'Usuarios', icon: 'bi-person-badge-fill' }
      );
    }
  }

  return (
    <div className="d-flex" style={{ minHeight: '100vh' }}>
      <aside className="sidebar-admin" style={{ width: 240, flexShrink: 0 }}>
        <div className="px-4 mb-4 d-flex justify-content-between align-items-center">
          <div>
            <h5 className="text-white mb-0">🌸 Florycell</h5>
            <small className="text-white-50">Panel {esTecnico ? 'Tecnico' : esContador ? 'Contador' : 'Admin'}</small>
          </div>
          <CampanaNotificacionesAdmin />
        </div>

        <nav>
          {links.map(link => (
            <Link key={link.to} to={link.to}
                  className={location.pathname === link.to ? 'active' : ''}
                  style={{ position: 'relative' }}>
              <i className={`bi ${link.icon}`}></i>
              <span>{link.label}</span>
              {link.badge > 0 && (
                <span className="badge bg-danger ms-auto pulse" style={{
                  fontSize: '0.65rem', padding: '3px 6px', borderRadius: 12
                }}>
                  {link.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="px-4 mt-auto pt-4">
          <div className="text-white-50 small mb-2">
            <i className="bi bi-person-circle"></i> {usuario?.nombre}
            <br />
            <small>{usuario?.rol}</small>
          </div>
          <button className="btn btn-sm btn-outline-light w-100" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right"></i> Cerrar sesion
          </button>
        </div>
      </aside>

      <main className="flex-fill" style={{ padding: '1.5rem', overflow: 'auto', background: '#f5f7fb' }}>
        <Outlet />
      </main>
    </div>
  );
}
