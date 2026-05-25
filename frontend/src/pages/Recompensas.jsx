import { useEffect, useState } from 'react';
import { catalogoService } from '../services';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';

export default function Recompensas() {
  const { usuario, actualizarUsuario } = useAuth();
  const [recompensas, setRecompensas] = useState([]);
  const [misCanjes, setMisCanjes] = useState([]);
  const [tab, setTab] = useState('disponibles');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [confirmando, setConfirmando] = useState(null);

  useEffect(() => {
    cargar();
  }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const [r1, r2] = await Promise.all([
        catalogoService.recompensas(),
        catalogoService.misCanjes(),
      ]);
      if (r1.success) setRecompensas(r1.data);
      if (r2.success) setMisCanjes(r2.data);
    } catch (err) {
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  const handleCanjear = async (recompensa_id) => {
    setMensaje(null);
    try {
      const res = await catalogoService.canjearRecompensa(recompensa_id);
      if (res.success) {
        setMensaje({ tipo: 'success', texto: res.message });
        actualizarUsuario({ puntos_actuales: res.data.puntos_restantes });
        cargar();
      } else {
        setMensaje({ tipo: 'danger', texto: res.message });
      }
    } catch (err) {
      setMensaje({
        tipo: 'danger',
        texto: err.response?.data?.message || 'Error al canjear'
      });
    } finally {
      setConfirmando(null);
    }
  };

  if (cargando) return <Loader />;

  return (
    <div>
      <div className="header-florycell">
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <h4 className="mb-1">Canjea tus puntos</h4>
            <p className="mb-0 opacity-75 small">
              Tienes <strong>{usuario?.puntos_actuales?.toLocaleString()} puntos</strong> disponibles
            </p>
          </div>
        </div>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Tabs */}
      <div className="d-flex gap-2 mb-3">
        <button
          className={`btn ${tab === 'disponibles' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('disponibles')}
        >
          Disponibles
        </button>
        <button
          className={`btn ${tab === 'mis_canjes' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('mis_canjes')}
        >
          Mis canjes ({misCanjes.length})
        </button>
      </div>

      {tab === 'disponibles' ? (
        recompensas.length === 0 ? (
          <div className="text-center text-muted py-5">No hay recompensas disponibles</div>
        ) : (
          recompensas.map(r => (
            <div key={r.id} className={`card-recompensa ${!r.puede_canjear ? 'bloqueada' : ''}`}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="fw-bold">{r.nombre}</div>
                <div className="small text-muted mb-1">{r.descripcion}</div>
                <div className="puntos">{r.puntos_requeridos} pts</div>
              </div>

              {confirmando === r.id ? (
                <div className="d-flex gap-1">
                  <button className="btn btn-sm btn-success" onClick={() => handleCanjear(r.id)}>
                    Confirmar
                  </button>
                  <button className="btn btn-sm btn-secondary" onClick={() => setConfirmando(null)}>
                    Cancelar
                  </button>
                </div>
              ) : r.puede_canjear ? (
                <button
                  className="btn btn-sm btn-florycell-accent"
                  onClick={() => setConfirmando(r.id)}
                >
                  Canjear
                </button>
              ) : (
                <button className="btn btn-sm btn-secondary" disabled>
                  Faltan {r.puntos_faltantes} pts
                </button>
              )}
            </div>
          ))
        )
      ) : (
        misCanjes.length === 0 ? (
          <div className="text-center text-muted py-5">
            <i className="bi bi-ticket-perforated" style={{ fontSize: '3rem' }}></i>
            <p className="mt-2">No has canjeado nada todavia</p>
          </div>
        ) : (
          misCanjes.map(c => {
            const expirado = new Date(c.fecha_expiracion) < new Date();
            const estadoClass = {
              'pendiente': 'success',
              'usado': 'secondary',
              'expirado': 'warning',
              'cancelado': 'danger'
            }[c.estado] || 'secondary';

            return (
              <div key={c.id} className="card-florycell p-3 mb-2">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <div className="fw-bold">{c.recompensa_nombre}</div>
                    <div className="small text-muted">{c.recompensa_descripcion}</div>
                    <div className="small mt-1">
                      <strong>Codigo:</strong>{' '}
                      <code style={{ background: '#f0f0f0', padding: '2px 6px', borderRadius: 4 }}>
                        {c.codigo_canje}
                      </code>
                    </div>
                    <div className="small text-muted mt-1">
                      Canjeado: {new Date(c.fecha_canje).toLocaleDateString('es-ES')}
                    </div>
                  </div>
                  <span className={`badge bg-${estadoClass}`}>
                    {expirado && c.estado === 'pendiente' ? 'EXPIRADO' : c.estado.toUpperCase()}
                  </span>
                </div>
              </div>
            );
          })
        )
      )}
    </div>
  );
}
