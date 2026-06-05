import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { loginCliente } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const containerRef = useRef(null);

  // Generar particulas brillantes
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const particulas = [];
    for (let i = 0; i < 30; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      const size = Math.random() * 4 + 1;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.left = `${Math.random() * 100}%`;
      p.style.animation = `particle-float ${Math.random() * 10 + 10}s linear infinite`;
      p.style.animationDelay = `${Math.random() * 10}s`;
      container.appendChild(p);
      particulas.push(p);
    }
    return () => particulas.forEach(p => p.remove());
  }, []);

  // Efecto 3D al mover el mouse sobre la tarjeta
  const handleMouseMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateY = ((x - centerX) / centerX) * 5;
    const rotateX = -((y - centerY) / centerY) * 5;
    card.style.transform = `perspective(1000px) rotateY(${rotateY}deg) rotateX(${rotateX}deg)`;
  };

  const handleMouseLeave = (e) => {
    e.currentTarget.style.transform = '';
  };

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
    <div ref={containerRef} className="auth-container d-flex align-items-center justify-content-center p-3">
      {/* Orbes 3D flotantes */}
      <div className="orb-3d orb-3d-1"></div>
      <div className="orb-3d orb-3d-2"></div>
      <div className="orb-3d orb-3d-3"></div>

      {/* Emojis decorativos */}
      <span className="auth-flower-bg" style={{ top: '8%', left: '6%', animation: 'float 7s ease-in-out infinite' }}>🌸</span>
      <span className="auth-flower-bg" style={{ bottom: '12%', right: '8%', fontSize: '6rem', animation: 'float 9s ease-in-out infinite reverse' }}>🌺</span>
      <span className="auth-flower-bg" style={{ top: '60%', left: '10%', fontSize: '4rem', animation: 'float 11s ease-in-out infinite' }}>📱</span>
      <span className="auth-flower-bg" style={{ top: '20%', right: '15%', fontSize: '3.5rem', animation: 'float 8s ease-in-out infinite reverse' }}>✨</span>

      <div className="auth-card"
           onMouseMove={handleMouseMove}
           onMouseLeave={handleMouseLeave}>
        <div className="text-center mb-3">
          <div className="logo-3d" style={{ fontSize: '4rem' }}>🌸</div>
          <h3 className="mb-0 fw-bold" style={{ color: 'var(--florycell-primary)' }}>
            Florycell Loyal
          </h3>
          <p className="text-muted small mb-0">Tu programa de lealtad personalizado</p>
        </div>

        <hr className="my-3" />

        <h6 className="mb-3 fw-bold">Bienvenido de vuelta</h6>

        {error && (
          <div className="alert alert-danger small scale-in">
            <i className="bi bi-exclamation-triangle-fill"></i> {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-bold">
              <i className="bi bi-envelope-fill"></i> Correo electronico
            </label>
            <input type="email" className="form-control"
                   value={email} onChange={(e) => setEmail(e.target.value)}
                   placeholder="tucorreo@ejemplo.com" required autoFocus />
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">
              <i className="bi bi-lock-fill"></i> Contrasena
            </label>
            <input type="password" className="form-control"
                   value={password} onChange={(e) => setPassword(e.target.value)}
                   placeholder="********" required />
          </div>

          <button type="submit" className="btn btn-florycell w-100 mb-3" disabled={cargando}>
            {cargando ? (
              <><span className="spinner-border spinner-border-sm me-2"></span>Iniciando...</>
            ) : (
              <><i className="bi bi-box-arrow-in-right"></i> Iniciar sesion</>
            )}
          </button>
        </form>

        <div className="text-center small mb-2">
          <span className="text-muted">No tienes cuenta? </span>
          <Link to="/registro" className="text-decoration-none fw-bold"
                style={{ color: 'var(--florycell-accent)' }}>
            Registrate aqui →
          </Link>
        </div>

        <hr className="my-3" />

        <div className="text-center small text-muted mb-3">
          Eres staff de Florycell?{' '}
          <Link to="/admin/login" className="text-decoration-none">
            <i className="bi bi-shield-lock"></i> Acceso administrativo
          </Link>
        </div>

        <div className="alert alert-light small mb-0" style={{ background: '#f8f9fa', fontSize: '0.78rem' }}>
          <strong>👤 Datos de prueba:</strong><br />
          maria.perez@correo.com<br/>
          password: <code>password123</code>
        </div>
      </div>
    </div>
  );
}
