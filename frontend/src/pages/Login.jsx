import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { loginCliente } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const res = await loginCliente(email, password);
      if (res.success) {
        navigate('/dashboard');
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
        <div className="auth-logo">🌸 Florycell Loyal</div>
        <p className="auth-subtitle">Inicia sesion en tu cuenta</p>

        {error && (
          <div className="alert alert-danger small">{error}</div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-bold">Correo electronico</label>
            <input
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tucorreo@ejemplo.com"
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
              placeholder="********"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-florycell w-100 mb-3"
            disabled={cargando}
          >
            {cargando ? 'Iniciando...' : 'Iniciar sesion'}
          </button>
        </form>

        <div className="text-center small">
          <span className="text-muted">No tienes cuenta? </span>
          <Link to="/registro" className="text-decoration-none fw-bold" style={{ color: 'var(--florycell-primary)' }}>
            Registrate aqui
          </Link>
        </div>

        <hr className="my-3" />

        <div className="text-center small text-muted">
          Eres staff de Florycell?{' '}
          <Link to="/admin/login" className="text-decoration-none">Acceso administrativo</Link>
        </div>

        <div className="alert alert-light mt-3 small">
          <strong>Datos de prueba:</strong><br />
          maria.perez@correo.com / password123
        </div>
      </div>
    </div>
  );
}
