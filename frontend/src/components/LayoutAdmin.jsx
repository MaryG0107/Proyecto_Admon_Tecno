import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LayoutAdmin() {
  const { usuario, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const links = [
    { to: '/admin', label: 'Dashboard', icon: 'bi-speedometer2' },
    { to: '/admin/clientes', label: 'Clientes', icon: 'bi-people-fill' },
    { to: '/admin/transacciones', label: 'Transacciones', icon: 'bi-receipt' },
    { to: '/admin/nueva-venta', label: 'Nueva venta', icon: 'bi-plus-circle-fill' },
    // Solo administradores ven gestion de usuarios
    ...(usuario?.rol === 'administrador'
      ? [{ to: '/admin/usuarios', label: 'Usuarios', icon: 'bi-person-badge-fill' }]
      : []),
  ];

  return (
    <div className="d-flex" style={{ minHeight: '100vh' }}>
      {/* Sidebar */}
      <aside className="sidebar-admin" style={{ width: 240, flexShrink: 0 }}>
        <div className="px-4 mb-4">
          <h5 className="text-white mb-0">🌸 Florycell</h5>
          <small className="text-white-50">Panel Admin</small>
        </div>

        <nav>
          {links.map(link => (
            <Link
              key={link.to}
              to={link.to}
              className={location.pathname === link.to ? 'active' : ''}
            >
              <i className={`bi ${link.icon} me-2`}></i>{link.label}
            </Link>
          ))}
        </nav>

        <div className="px-4 mt-4 pt-4 border-top border-secondary">
          <div className="text-white-50 small mb-2">
            <i className="bi bi-person-circle"></i> {usuario?.nombre}
          </div>
          <button className="btn btn-sm btn-outline-light w-100" onClick={handleLogout}>
            <i className="bi bi-box-arrow-right"></i> Cerrar sesion
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
      <main style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
        <Outlet />
      </main>
    </div>
  );
}
