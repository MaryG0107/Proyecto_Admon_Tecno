import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CampanaNotificaciones from './CampanaNotificaciones';

export default function NavbarCliente() {
  const { usuario, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const links = [
    { to: '/dashboard', label: 'Inicio', icon: 'bi-house-fill' },
    { to: '/historial', label: 'Historial', icon: 'bi-clock-history' },
    { to: '/recompensas', label: 'Canjes', icon: 'bi-gift-fill' },
    { to: '/perfil', label: 'Perfil', icon: 'bi-person-fill' },
  ];

  return (
    <>
      {/* Navbar superior */}
      <nav className="navbar navbar-expand-lg" style={{ background: 'var(--florycell-primary)', padding: '0.75rem 1.25rem' }}>
        <div className="container-fluid">
          <Link to="/dashboard" className="navbar-brand text-white fw-bold">
            🌸 Florycell Loyal
          </Link>
          <div className="d-flex align-items-center text-white gap-2">
            <CampanaNotificaciones />
            <span className="me-2 d-none d-md-inline">
              Hola, <strong>{usuario?.nombre}</strong>
            </span>
            <button className="btn btn-sm btn-outline-light" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right"></i> Salir
            </button>
          </div>
        </div>
      </nav>

      {/* Bottom nav para mobile */}
      <nav
        className="d-flex d-lg-none justify-content-around bg-white border-top fixed-bottom"
        style={{ padding: '0.5rem 0', zIndex: 1000 }}
      >
        {links.map(link => (
          <Link
            key={link.to}
            to={link.to}
            className={`text-center text-decoration-none ${
              location.pathname === link.to ? 'text-primary fw-bold' : 'text-muted'
            }`}
            style={{ flex: 1, fontSize: '0.75rem' }}
          >
            <i className={`bi ${link.icon} d-block`} style={{ fontSize: '1.3rem' }}></i>
            {link.label}
          </Link>
        ))}
      </nav>

      {/* Tabs horizontales para desktop */}
      <div className="d-none d-lg-block bg-white border-bottom">
        <div className="container">
          <div className="d-flex">
            {links.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`text-decoration-none px-4 py-3 ${
                  location.pathname === link.to
                    ? 'text-dark fw-bold border-bottom border-3'
                    : 'text-muted'
                }`}
                style={{
                  borderColor: location.pathname === link.to ? 'var(--florycell-accent)' : 'transparent'
                }}
              >
                <i className={`bi ${link.icon} me-2`}></i>{link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
