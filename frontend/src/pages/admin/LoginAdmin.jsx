import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function LoginAdmin() {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const res = await loginAdmin(email, password);
      if (res.success) {
        navigate('/admin');
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al iniciar sesion');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-logo">🌸 Florycell Admin</div>
        <p className="auth-subtitle">Acceso para personal autorizado</p>

        {error && <div className="alert alert-danger small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-bold">Correo corporativo</label>
            <input
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@florycell.com"
              required
              autoFocus
            />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Contrasena</label>
            <input
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-florycell w-100 mb-3"
            disabled={cargando}
          >
            {cargando ? 'Verificando...' : 'Entrar al panel'}
          </button>
        </form>

        <hr className="my-3" />
        <div className="text-center small text-muted">
          Eres cliente?{' '}
          <Link to="/login" className="text-decoration-none">Acceso de clientes</Link>
        </div>

        <div className="alert alert-light mt-3 small">
          <strong>Datos de prueba:</strong><br />
          admin@florycell.com / password123
        </div>
      </div>
    </div>
  );
}
