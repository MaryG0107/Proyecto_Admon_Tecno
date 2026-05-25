import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clienteService, iaService } from '../services';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';

export default function Dashboard() {
  const { usuario, actualizarUsuario } = useAuth();
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarDashboard();
  }, []);

  const cargarDashboard = async () => {
    try {
      const res = await clienteService.dashboard();
      if (res.success) {
        setData(res.data);
        // Actualizar puntos en el contexto
        actualizarUsuario({
          puntos_actuales: res.data.cliente.puntos_actuales,
          nivel_lealtad: res.data.cliente.nivel_lealtad
        });
      }
    } catch (err) {
      console.error('Error cargando dashboard:', err);
    } finally {
      setCargando(false);
    }
  };

  const handleClickRecomendacion = async (id) => {
    try {
      await iaService.registrarClick(id);
    } catch (err) {
      // No bloquear si falla el tracking
    }
  };

  if (cargando) return <Loader mensaje="Cargando tu informacion..." />;
  if (!data) return <div className="alert alert-warning">No se pudo cargar la informacion</div>;

  const { cliente, progreso_nivel, ultimas_transacciones, recomendaciones_ia, recompensas_disponibles } = data;
  const porcentajeProgreso = progreso_nivel.umbral_siguiente
    ? Math.round((progreso_nivel.puntos_actuales_historico / progreso_nivel.umbral_siguiente) * 100)
    : 100;

  return (
    <div>
      {/* Tarjeta de puntos (hero) */}
      <div className="card-puntos p-4 mb-4">
        <div className="row align-items-center">
          <div className="col">
            <div className="small opacity-75 text-uppercase fw-bold mb-2">
              Hola {cliente.nombre}
            </div>
            <div style={{ fontSize: '2.8rem', fontWeight: 'bold', lineHeight: 1 }}>
              {cliente.puntos_actuales.toLocaleString()}
            </div>
            <div className="small opacity-90 mt-1">
              puntos disponibles
            </div>
          </div>
          <div className="col-auto">
            <span className={`badge-nivel ${cliente.nivel_lealtad.toLowerCase()}`}>
              <i className="bi bi-award-fill"></i> {cliente.nivel_lealtad}
            </span>
          </div>
        </div>

        {progreso_nivel.siguiente_nivel && (
          <div className="mt-3">
            <div className="d-flex justify-content-between small opacity-90 mb-1">
              <span>Progreso hacia {progreso_nivel.siguiente_nivel}</span>
              <span>{progreso_nivel.puntos_para_siguiente} pts restantes</span>
            </div>
            <div className="progress" style={{ height: 6, background: 'rgba(255,255,255,0.3)' }}>
              <div
                className="progress-bar"
                style={{ width: `${porcentajeProgreso}%`, background: 'white' }}
              ></div>
            </div>
          </div>
        )}
      </div>

      {/* Recomendaciones IA */}
      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">
            <i className="bi bi-stars" style={{ color: 'var(--florycell-secondary)' }}></i> Recomendado para ti
          </h5>
          <span className="badge bg-light text-dark small">
            <i className="bi bi-cpu"></i> Powered by IA
          </span>
        </div>

        {recomendaciones_ia.length === 0 ? (
          <div className="text-muted small text-center py-3">
            Realiza tu primera compra para recibir recomendaciones personalizadas
          </div>
        ) : (
          recomendaciones_ia.map(rec => (
            <Link
              key={rec.id}
              to="/recompensas"
              className="card-recomendacion text-decoration-none text-dark d-block"
              onClick={() => handleClickRecomendacion(rec.id)}
            >
              <div className="d-flex justify-content-between align-items-start">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="d-flex align-items-center mb-1">
                    <strong className="me-2">{rec.nombre}</strong>
                    <span className="badge-ia">IA {Math.round(rec.score * 100)}%</span>
                  </div>
                  <div className="small text-muted mb-1">{rec.razon}</div>
                  <div className="small">
                    <span className="fw-bold" style={{ color: 'var(--florycell-accent)' }}>
                      Q {parseFloat(rec.precio).toFixed(2)}
                    </span>
                    <span className="text-muted ms-2">+{rec.puntos_otorgados} pts</span>
                  </div>
                </div>
                <i className="bi bi-chevron-right text-muted"></i>
              </div>
            </Link>
          ))
        )}
      </section>

      {/* Ultimas transacciones */}
      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0"><i className="bi bi-clock-history"></i> Tu actividad reciente</h5>
          <Link to="/historial" className="small text-decoration-none">Ver todo</Link>
        </div>

        {ultimas_transacciones.length === 0 ? (
          <div className="card-florycell p-4 text-center text-muted small">
            No tienes transacciones aun
          </div>
        ) : (
          ultimas_transacciones.map(t => {
            const fecha = new Date(t.fecha);
            const iconoTipo = {
              'compra': '🛒',
              'reparacion': '🔧',
              'mixta': '📦'
            }[t.tipo] || '📦';

            return (
              <div key={t.id} className="item-historial">
                <div className="fecha-circulo">
                  <div className="fecha-dia">{fecha.getDate()}</div>
                  <div className="fecha-mes">
                    {fecha.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
                  </div>
                </div>
                <div className="flex-grow-1">
                  <div className="fw-bold small">
                    {iconoTipo} {t.tipo === 'compra' ? 'Compra' : t.tipo === 'reparacion' ? 'Reparacion' : 'Compra y servicio'}
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                    {t.items} {t.items === 1 ? 'item' : 'items'} · Q {parseFloat(t.total).toFixed(2)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="fw-bold small" style={{ color: 'var(--florycell-secondary)' }}>
                    +{t.puntos_ganados} pts
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Recompensas disponibles */}
      <section>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0"><i className="bi bi-gift-fill"></i> Canjea tus puntos</h5>
          <Link to="/recompensas" className="small text-decoration-none">Ver todas</Link>
        </div>

        {recompensas_disponibles.length === 0 ? (
          <div className="card-florycell p-4 text-center text-muted small">
            Sigue acumulando puntos para desbloquear recompensas
          </div>
        ) : (
          recompensas_disponibles.map(r => (
            <div key={r.id} className="card-recompensa">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="fw-bold">{r.nombre}</div>
                <div className="small text-muted">{r.descripcion}</div>
                <div className="puntos mt-1">{r.puntos_requeridos} pts</div>
              </div>
              <Link to="/recompensas" className="btn btn-sm btn-florycell-accent">
                Canjear
              </Link>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
