import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function LoginAdmin() {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const particulas = [];
    for (let i = 0; i < 25; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      const size = Math.random() * 3 + 1;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.left = `${Math.random() * 100}%`;
      p.style.animation = `particle-float ${Math.random() * 12 + 10}s linear infinite`;
      p.style.animationDelay = `${Math.random() * 12}s`;
      container.appendChild(p);
      particulas.push(p);
    }
    return () => particulas.forEach(p => p.remove());
  }, []);

  const handleMouseMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 5;
    const rotateX = -((y - rect.height / 2) / (rect.height / 2)) * 5;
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
    <div ref={containerRef} className="auth-container d-flex align-items-center justify-content-center p-3"
         style={{ background: 'linear-gradient(135deg, #5C0B30 0%, #B5275C 30%, #D14A7E 60%, #5C0B30 100%)' }}>

      <div className="orb-3d orb-3d-1" style={{ background: 'radial-gradient(circle, #D14A7E 0%, transparent 70%)' }}></div>
      <div className="orb-3d orb-3d-2" style={{ background: 'radial-gradient(circle, #5C0B30 0%, transparent 70%)' }}></div>
      <div className="orb-3d orb-3d-3" style={{ background: 'radial-gradient(circle, #B5275C 0%, transparent 70%)' }}></div>

      <span className="auth-flower-bg" style={{ top: '10%', left: '12%', fontSize: '5rem', animation: 'float 8s ease-in-out infinite' }}>⚙️</span>
      <span className="auth-flower-bg" style={{ bottom: '15%', right: '10%', fontSize: '6rem', animation: 'float 10s ease-in-out infinite reverse' }}>📊</span>
      <span className="auth-flower-bg" style={{ top: '60%', left: '20%', fontSize: '4rem', animation: 'float 12s ease-in-out infinite' }}>🔐</span>

      <div className="auth-card"
           onMouseMove={handleMouseMove}
           onMouseLeave={handleMouseLeave}>
        <div className="text-center mb-3">
          <div className="logo-3d" style={{ fontSize: '3.5rem' }}>🌸</div>
          <h3 className="mb-0 fw-bold" style={{ color: 'var(--florycell-primary)' }}>
            Florycell Admin
          </h3>
          <p className="text-muted small mb-0">Acceso para personal autorizado</p>
        </div>

        <hr className="my-3" />

        {error && (
          <div className="alert alert-danger small scale-in">
            <i className="bi bi-shield-exclamation"></i> {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-bold">
              <i className="bi bi-envelope-fill"></i> Correo corporativo
            </label>
            <input type="email" className="form-control"
                   value={email} onChange={(e) => setEmail(e.target.value)}
                   placeholder="admin@florycell.com" required autoFocus />
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">
              <i className="bi bi-lock-fill"></i> Contrasena
            </label>
            <input type="password" className="form-control"
                   value={password} onChange={(e) => setPassword(e.target.value)}
                   required />
          </div>

          <button type="submit" className="btn btn-florycell w-100 mb-3" disabled={cargando}>
            {cargando ? (
              <><span className="spinner-border spinner-border-sm me-2"></span>Validando...</>
            ) : (
              <><i className="bi bi-shield-check"></i> Entrar al panel</>
            )}
          </button>
        </form>

        <hr className="my-3" />

        <div className="text-center small text-muted mb-3">
          Eres cliente?{' '}
          <Link to="/login" className="text-decoration-none">
            <i className="bi bi-person"></i> Acceso de clientes
          </Link>
        </div>

        <div className="alert alert-light small mb-0" style={{ background: '#f8f9fa', fontSize: '0.78rem' }}>
          <strong>🔧 Datos de prueba:</strong><br />
          admin@florycell.com / <code>password123</code>
        </div>
      </div>
    </div>
  );
}
