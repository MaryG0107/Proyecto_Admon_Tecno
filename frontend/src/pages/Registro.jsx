import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Registro() {
  const navigate = useNavigate();
  const { registrar } = useAuth();
  const [datos, setDatos] = useState({
    nombre: '', apellido: '', email: '', telefono: '',
    password: '', fecha_nacimiento: '', codigo_referido: '',
    consentimiento_datos: false, consentimiento_marketing: false
  });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setDatos({ ...datos, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const res = await registrar(datos);
      if (res.success) {
        navigate('/dashboard');
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrarse');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ maxWidth: 520 }}>
        <div className="auth-logo">🌸 Unete a Florycell Loyal</div>
        <p className="auth-subtitle">Gana 100 puntos de bienvenida</p>

        {error && <div className="alert alert-danger small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="form-label small fw-bold">Nombre</label>
              <input type="text" className="form-control" name="nombre"
                value={datos.nombre} onChange={handleChange} required />
            </div>
            <div className="col-6">
              <label className="form-label small fw-bold">Apellido</label>
              <input type="text" className="form-control" name="apellido"
                value={datos.apellido} onChange={handleChange} required />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">Correo electronico</label>
            <input type="email" className="form-control" name="email"
              value={datos.email} onChange={handleChange} required />
          </div>

          <div className="row g-2 mb-3">
            <div className="col-7">
              <label className="form-label small fw-bold">Telefono</label>
              <input type="tel" className="form-control" name="telefono"
                value={datos.telefono} onChange={handleChange}
                placeholder="50212345678" required />
            </div>
            <div className="col-5">
              <label className="form-label small fw-bold">Fecha nac.</label>
              <input type="date" className="form-control" name="fecha_nacimiento"
                value={datos.fecha_nacimiento} onChange={handleChange} />
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">Contrasena</label>
            <input type="password" className="form-control" name="password"
              value={datos.password} onChange={handleChange}
              placeholder="Minimo 6 caracteres" required minLength={6} />
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">
              <i className="bi bi-gift-fill text-warning"></i> Codigo de referido (opcional)
            </label>
            <input type="text" className="form-control" name="codigo_referido"
              value={datos.codigo_referido}
              onChange={(e) => setDatos({...datos, codigo_referido: e.target.value.toUpperCase()})}
              placeholder="Ej: FLOR0001"
              style={{fontFamily: 'monospace', letterSpacing: '2px'}} />
            <small className="text-muted">
              ¿Te invito un amigo? Ingresa su codigo y ambos ganan puntos extra
            </small>
          </div>

          <div className="form-check mb-2">
            <input type="checkbox" className="form-check-input" name="consentimiento_datos"
              id="cd" checked={datos.consentimiento_datos} onChange={handleChange} required />
            <label className="form-check-label small" htmlFor="cd">
              Acepto el tratamiento de mis datos para personalizar mi experiencia
            </label>
          </div>

          <div className="form-check mb-3">
            <input type="checkbox" className="form-check-input" name="consentimiento_marketing"
              id="cm" checked={datos.consentimiento_marketing} onChange={handleChange} />
            <label className="form-check-label small" htmlFor="cm">
              Quiero recibir promociones y ofertas (opcional)
            </label>
          </div>

          <button type="submit" className="btn btn-florycell-accent w-100 mb-3" disabled={cargando}>
            {cargando ? 'Creando cuenta...' : 'Crear cuenta y ganar 100 puntos'}
          </button>
        </form>

        <div className="text-center small">
          <span className="text-muted">Ya tienes cuenta? </span>
          <Link to="/login" className="text-decoration-none fw-bold" style={{ color: 'var(--florycell-primary)' }}>
            Inicia sesion
          </Link>
        </div>
      </div>
    </div>
  );
}
