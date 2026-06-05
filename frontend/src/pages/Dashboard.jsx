import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clienteService, iaService } from '../services';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar
} from 'recharts';

const ICONO_AVATAR = (icono, color) => ({
  background: { primary: '#0d6efd', success: '#28a745', warning: '#ffc107', danger: '#dc3545',
                info: '#17a2b8', secondary: '#6c757d', dark: '#343a40', florycell: '#B5275C' }[color] || '#0d6efd'
});

export default function Dashboard() {
  const { usuario, actualizarUsuario } = useAuth();
  const [data, setData] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => { cargarTodo(); }, []);

  const cargarTodo = async () => {
    try {
      const [r1, r2] = await Promise.all([
        clienteService.dashboard(),
        clienteService.resumenPuntos().catch(() => null)
      ]);
      if (r1.success) {
        setData(r1.data);
        actualizarUsuario({
          puntos_actuales: r1.data.cliente.puntos_actuales,
          nivel_lealtad: r1.data.cliente.nivel_lealtad,
          avatar_icono: r1.data.cliente.avatar_icono,
          avatar_color: r1.data.cliente.avatar_color
        });
      }
      if (r2?.success) setResumen(r2.data);
    } catch (err) {
      console.error('Error cargando dashboard:', err);
    } finally {
      setCargando(false);
    }
  };

  const handleClickRecomendacion = async (id) => {
    try { await iaService.registrarClick(id); } catch (err) {}
  };

  if (cargando) return <Loader mensaje="Cargando tu informacion..." />;
  if (!data) return <div className="alert alert-warning">No se pudo cargar la informacion</div>;

  const { cliente, progreso_nivel, ultimas_transacciones, recomendaciones_ia,
          recompensas_disponibles, mensaje_cumple } = data;
  const porcentajeProgreso = progreso_nivel.umbral_siguiente
    ? Math.round((progreso_nivel.puntos_actuales_historico / progreso_nivel.umbral_siguiente) * 100)
    : 100;

  // Datos de evolucion para grafico
  const datosEvolucion = (resumen?.evolucion_mes || []).map(m => ({
    mes: m.mes.slice(5),
    ganados: parseInt(m.ganados),
    usados: parseInt(m.usados)
  }));

  return (
    <div className="fade-in">
      {/* Banner de cumpleanos si aplica */}
      {mensaje_cumple && (
        <div className="alert mb-3 p-3 scale-in" style={{
          background: 'linear-gradient(135deg, #C87856 0%, #d49374 100%)',
          color: 'white', border: 'none', borderRadius: 12
        }}>
          <div className="d-flex align-items-center gap-3">
            <span style={{ fontSize: '2rem' }} className="bounce">🎂</span>
            <div>
              <strong>{mensaje_cumple}</strong>
              <div className="small opacity-90">+100 puntos agregados a tu cuenta automaticamente</div>
            </div>
          </div>
        </div>
      )}

      {/* HERO con avatar + puntos + progreso */}
      <div className="hero-cliente mb-4 fade-in-up-1">
        <div className="row align-items-center" style={{ position: 'relative', zIndex: 1 }}>
          <div className="col-auto">
            <div className="avatar-cliente" style={{
              ...ICONO_AVATAR(cliente.avatar_icono, cliente.avatar_color),
              width: 80, height: 80, fontSize: '2.2rem'
            }}>
              <i className={`bi bi-${cliente.avatar_icono || 'person-circle'}`}></i>
            </div>
          </div>
          <div className="col">
            <div className="small opacity-75 text-uppercase fw-bold mb-1">
              Hola, {cliente.nombre}!
            </div>
            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', lineHeight: 1 }}>
              {cliente.puntos_actuales.toLocaleString()}
            </div>
            <div className="small opacity-90">puntos disponibles</div>
          </div>
          <div className="col-auto">
            <span className={`badge-nivel ${cliente.nivel_lealtad.toLowerCase()}`}>
              <i className="bi bi-award-fill"></i> {cliente.nivel_lealtad}
            </span>
          </div>
        </div>

        {progreso_nivel.siguiente_nivel && (
          <div className="mt-3" style={{ position: 'relative', zIndex: 1 }}>
            <div className="d-flex justify-content-between small opacity-90 mb-1">
              <span><i className="bi bi-trophy"></i> Progreso hacia {progreso_nivel.siguiente_nivel}</span>
              <span><strong>{progreso_nivel.puntos_para_siguiente}</strong> pts restantes</span>
            </div>
            <div className="progress" style={{ height: 8, background: 'rgba(255,255,255,0.25)' }}>
              <div className="progress-bar"
                   style={{ width: `${porcentajeProgreso}%`, background: 'white' }}></div>
            </div>
          </div>
        )}
      </div>

      {/* Cards de resumen de puntos */}
      {resumen && (
        <div className="row g-2 mb-4">
          <div className="col-md-3 col-6 fade-in-up-1">
            <div className="kpi-card-v4 hoverable">
              <div className="kpi-icon kpi-gradient-success"><i className="bi bi-coin"></i></div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-success">
                {parseInt(resumen.puntos_ganados_total).toLocaleString()}
              </div>
              <small className="text-muted">Puntos ganados (total)</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-2">
            <div className="kpi-card-v4 hoverable">
              <div className="kpi-icon kpi-gradient-warning"><i className="bi bi-gift-fill"></i></div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-warning">
                {parseInt(resumen.puntos_canjeados).toLocaleString()}
              </div>
              <small className="text-muted">Puntos canjeados</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-3">
            <div className="kpi-card-v4 hoverable">
              <div className="kpi-icon kpi-gradient-info"><i className="bi bi-cart-fill"></i></div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-info">
                {resumen.total_compras}
              </div>
              <small className="text-muted">Total compras</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-4">
            <div className="kpi-card-v4 hoverable">
              <div className="kpi-icon kpi-gradient-accent"><i className="bi bi-currency-exchange"></i></div>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} style={{ color: '#C87856' }}>
                Q{parseFloat(resumen.gasto_total).toFixed(0)}
              </div>
              <small className="text-muted">Gasto total</small>
            </div>
          </div>
        </div>
      )}

      {/* Accesos rapidos */}
      <div className="row g-2 mb-4 fade-in-up-2">
        <div className="col-3">
          <Link to="/recompensas" className="acceso-rapido">
            <div className="acceso-rapido-icon kpi-gradient-accent">
              <i className="bi bi-gift-fill"></i>
            </div>
            <div className="small fw-bold">Canjear</div>
          </Link>
        </div>
        <div className="col-3">
          <Link to="/historial" className="acceso-rapido">
            <div className="acceso-rapido-icon kpi-gradient-info">
              <i className="bi bi-clock-history"></i>
            </div>
            <div className="small fw-bold">Historial</div>
          </Link>
        </div>
        <div className="col-3">
          <Link to="/perfil" className="acceso-rapido">
            <div className="acceso-rapido-icon kpi-gradient-purple">
              <i className="bi bi-person-fill"></i>
            </div>
            <div className="small fw-bold">Perfil</div>
          </Link>
        </div>
        <div className="col-3">
          <Link to="/perfil" state={{ tab: 'referidos' }} className="acceso-rapido">
            <div className="acceso-rapido-icon kpi-gradient-pink">
              <i className="bi bi-people-fill"></i>
            </div>
            <div className="small fw-bold">Referir</div>
          </Link>
        </div>
      </div>

      {/* Grafico de evolucion de puntos */}
      {datosEvolucion.length > 0 && (
        <div className="card-florycell p-3 mb-4 fade-in-up-3">
          <h6 className="mb-3">
            <i className="bi bi-graph-up text-success"></i> Tu actividad de los últimos 6 meses
          </h6>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={datosEvolucion}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="ganados" fill="#28a745" name="Ganados" radius={[6, 6, 0, 0]} />
              <Bar dataKey="usados" fill="#C87856" name="Usados" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recomendaciones IA */}
      {recomendaciones_ia && recomendaciones_ia.length > 0 && (
        <div className="mb-4 fade-in-up-4">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0">
              <i className="bi bi-stars text-warning"></i> Recomendado para ti
            </h5>
            <span className="badge bg-light text-dark border">
              <i className="bi bi-cpu"></i> Powered by IA
            </span>
          </div>
          {recomendaciones_ia.slice(0, 3).map(r => (
            <div key={r.id} className="card-florycell p-3 mb-2 hoverable"
                 onClick={() => handleClickRecomendacion(r.id)}
                 style={{ borderLeft: '4px solid #C87856', cursor: 'pointer' }}>
              <div className="d-flex justify-content-between align-items-start">
                <div style={{ flex: 1 }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <strong>{r.producto_nombre}</strong>
                    <span className="badge bg-success" style={{ fontSize: '0.7rem' }}>
                      IA {Math.round(parseFloat(r.score) * 100)}%
                    </span>
                  </div>
                  <div className="small text-muted">{r.razon}</div>
                  <div className="mt-1">
                    <strong style={{ color: '#C87856' }}>Q {parseFloat(r.precio).toFixed(2)}</strong>
                    {' '}<small className="text-muted">+{r.puntos_otorgados} pts</small>
                  </div>
                </div>
                <i className="bi bi-chevron-right text-muted"></i>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ultimas transacciones */}
      {ultimas_transacciones && ultimas_transacciones.length > 0 && (
        <div className="mb-4 fade-in-up-5">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0">
              <i className="bi bi-clock-history"></i> Actividad reciente
            </h5>
            <Link to="/historial" className="small text-decoration-none">Ver todo →</Link>
          </div>
          {ultimas_transacciones.slice(0, 3).map(t => (
            <div key={t.id} className="card-florycell p-3 mb-2 hoverable">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-light text-dark">
                      <i className={`bi bi-${t.tipo === 'reparacion' ? 'tools' : 'cart-fill'}`}></i>
                      {' '}{t.tipo}
                    </span>
                    <small className="text-muted">
                      {new Date(t.fecha).toLocaleDateString('es-ES', {
                        day: 'numeric', month: 'short'
                      })}
                    </small>
                  </div>
                  <div className="small mt-1">
                    {t.items} items - Q{parseFloat(t.total).toFixed(2)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="fw-bold text-success">+{t.puntos_ganados} pts</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recompensas disponibles */}
      {recompensas_disponibles && recompensas_disponibles.length > 0 && (
        <div className="mb-4">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0">
              <i className="bi bi-gift-fill text-warning"></i> Canjea tus puntos
            </h5>
            <Link to="/recompensas" className="small text-decoration-none">Ver todas →</Link>
          </div>
          {recompensas_disponibles.slice(0, 3).map(r => (
            <div key={r.id} className="card-florycell p-3 mb-2 hoverable">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <strong>{r.nombre}</strong>
                  <div className="small text-muted">{r.descripcion}</div>
                </div>
                <div className="text-end">
                  <div className="fw-bold" style={{ color: '#C87856' }}>{r.puntos_requeridos} pts</div>
                  <Link to="/recompensas" className="btn btn-sm btn-florycell-accent mt-1">
                    Canjear
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
