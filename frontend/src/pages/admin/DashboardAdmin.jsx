import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';

const COLORES_NIVELES = {
  'Bronce': '#cd7f32',
  'Plata': '#a8a9ad',
  'Oro': '#d4af37',
  'Platino': '#B5275C'
};

const COLORES_TIPOS = {
  'compra': '#B5275C',      // Rosa Florycell
  'reparacion': '#D4A574',  // Dorado
  'mixta': '#D14A7E'        // Rosa medio
};

export default function DashboardAdmin() {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [ultimaActualizacion, setUltimaActualizacion] = useState(new Date());
  const [rango, setRango] = useState('mes');

  useEffect(() => {
    cargarMetricas();
  }, [rango]);

  // Auto-refresh cada 30 segundos si esta activo
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      cargarMetricas(true);
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, rango]);

  const cargarMetricas = async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    try {
      const res = await adminService.metricas({ rango });
      if (res.success) {
        setData(res.data);
        setUltimaActualizacion(new Date());
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!silencioso) setCargando(false);
    }
  };

  if (cargando) return <Loader mensaje="Cargando metricas..." />;
  if (!data) return <div className="alert alert-warning">No se pudieron cargar los datos</div>;

  const {
    general, niveles_lealtad, top_productos, efectividad_ia, tendencia_ventas,
    top_clientes = [], evolucion_mensual = [], distribucion_tipo = [], horas_pico = []
  } = data;

  const tasaConversion = efectividad_ia.mostradas > 0
    ? Math.round((efectividad_ia.convertidas / efectividad_ia.mostradas) * 100) : 0;

  const datosGrafico = tendencia_ventas.map(d => ({
    dia: new Date(d.dia).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
    ingresos: parseFloat(d.ingresos),
    transacciones: parseInt(d.transacciones)
  }));

  const datosEvolucion = evolucion_mensual.map(m => ({
    mes: m.mes,
    ingresos: parseFloat(m.ingresos),
    transacciones: parseInt(m.transacciones),
    clientes: parseInt(m.clientes_unicos)
  }));

  // Asegurar 24 horas
  const horasCompletas = Array.from({length: 24}, (_, h) => {
    const found = horas_pico.find(p => parseInt(p.hora) === h);
    return { hora: `${h}h`, transacciones: found ? parseInt(found.transacciones) : 0 };
  });

  const datosNiveles = niveles_lealtad.map(n => ({
    name: n.nivel_lealtad,
    value: parseInt(n.cantidad),
    color: COLORES_NIVELES[n.nivel_lealtad]
  }));

  return (
    <div className="fade-in">
      {/* Header con auto-refresh */}
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <h3 className="mb-1">Dashboard de gestión</h3>
          <p className="text-muted small mb-0">
            <i className="bi bi-clock"></i> Última actualización: {ultimaActualizacion.toLocaleTimeString('es-ES')}
          </p>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <div className="form-check form-switch">
            <input className="form-check-input" type="checkbox" id="autoRefresh"
                   checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            <label className="form-check-label small" htmlFor="autoRefresh">
              Auto-actualizar (30s)
            </label>
          </div>
          <button className="btn btn-sm btn-outline-primary" onClick={() => cargarMetricas()}>
            <i className="bi bi-arrow-clockwise"></i> Actualizar
          </button>
        </div>
      </div>

      {/* Filtro de rango */}
      <div className="d-flex gap-2 flex-wrap align-items-center mb-3">
        <small className="text-muted me-2"><i className="bi bi-calendar-range"></i> Periodo:</small>
        {[
          { id: 'hoy', label: 'Hoy' },
          { id: 'semana', label: '7 dias' },
          { id: 'mes', label: '30 dias' },
          { id: '3meses', label: '3 meses' },
          { id: '6meses', label: '6 meses' },
          { id: 'anio', label: '1 año' }
        ].map(r => (
          <button key={r.id}
                  className={`btn-rango ${rango === r.id ? 'active' : ''}`}
                  onClick={() => setRango(r.id)}>
            {r.label}
          </button>
        ))}
      </div>

      {/* KPIs DE HOY (en vivo) */}
      <div className="card-florycell p-3 mb-3" style={{
        background: 'linear-gradient(135deg, #B5275C 0%, #D14A7E 100%)',
        color: 'white'
      }}>
        <small className="opacity-75 d-block mb-2">📊 ACTIVIDAD DE HOY</small>
        <div className="row g-3">
          <div className="col-md-4 text-center">
            <div style={{fontSize: '2.5rem', fontWeight: 'bold', lineHeight: 1}}>
              {general.ventas_hoy}
            </div>
            <small className="opacity-90">Ventas hoy</small>
          </div>
          <div className="col-md-4 text-center" style={{borderLeft: '1px solid rgba(255,255,255,0.2)', borderRight: '1px solid rgba(255,255,255,0.2)'}}>
            <div style={{fontSize: '2.5rem', fontWeight: 'bold', lineHeight: 1}}>
              Q{parseFloat(general.ingresos_hoy).toFixed(0)}
            </div>
            <small className="opacity-90">Ingresos hoy</small>
          </div>
          <div className="col-md-4 text-center">
            <div style={{fontSize: '2.5rem', fontWeight: 'bold', lineHeight: 1}}>
              {general.clientes_hoy}
            </div>
            <small className="opacity-90">Clientes nuevos hoy</small>
          </div>
        </div>
      </div>

      {/* KPIs DEL MES */}
      <div className="row g-2 mb-3">
        {[
          { label: 'Total clientes', valor: general.total_clientes, icono: 'people-fill', color: 'primary' },
          { label: 'Nuevos (30d)', valor: `+${general.clientes_nuevos_mes}`, icono: 'person-plus-fill', color: 'success' },
          { label: 'Ventas mes', valor: general.ventas_mes, icono: 'cart-fill', color: 'info' },
          { label: 'Ingresos mes', valor: `Q${parseFloat(general.ingresos_mes).toFixed(0)}`, icono: 'cash-stack', color: 'warning' },
          { label: 'Puntos otorgados', valor: general.puntos_otorgados_mes, icono: 'coin', color: 'secondary' },
          { label: 'Canjes mes', valor: general.canjes_mes, icono: 'gift-fill', color: 'danger' },
        ].map((kpi, i) => (
          <div key={i} className="col-md-2 col-6">
            <div className="card-florycell p-3 text-center h-100">
              <i className={`bi bi-${kpi.icono} text-${kpi.color}`} style={{fontSize: '1.5rem'}}></i>
              <div className="fw-bold mt-1" style={{fontSize: '1.4rem'}}>{kpi.valor}</div>
              <small className="text-muted">{kpi.label}</small>
            </div>
          </div>
        ))}
      </div>

      {/* Gráfico de evolución mensual (6 meses) */}
      <div className="row g-3 mb-3">
        <div className="col-md-8">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-graph-up"></i> Evolución últimos 6 meses</h6>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={datosEvolucion}>
                <defs>
                  <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4A574" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#D4A574" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="mes" tick={{fontSize: 11}} />
                <YAxis tick={{fontSize: 11}} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="ingresos" stroke="#D4A574" fillOpacity={1}
                      fill="url(#colorIngresos)" name="Ingresos (Q)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card-florycell p-3 h-100">
            <h6 className="mb-3"><i className="bi bi-award"></i> Distribución por nivel</h6>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={datosNiveles} cx="50%" cy="50%" outerRadius={80}
                     dataKey="value" label={(e) => `${e.name}: ${e.value}`}>
                  {datosNiveles.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tendencia 7 días + Horas pico */}
      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-bar-chart-line"></i> Ventas últimos 7 días</h6>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={datosGrafico}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="dia" tick={{fontSize: 10}} />
                <YAxis tick={{fontSize: 10}} />
                <Tooltip />
                <Bar dataKey="ingresos" fill="#B5275C" name="Ingresos (Q)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-clock-history"></i> Horas pico de ventas</h6>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={horasCompletas}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hora" tick={{fontSize: 9}} interval={1} />
                <YAxis tick={{fontSize: 10}} />
                <Tooltip />
                <Line type="monotone" dataKey="transacciones" stroke="#D4A574"
                      strokeWidth={2} dot={{r: 3}} name="Transacciones" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top 5 clientes + Top 5 productos */}
      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-trophy-fill text-warning"></i> Top 5 clientes (por gasto)</h6>
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Cliente</th>
                    <th>Nivel</th>
                    <th className="text-end">Compras</th>
                    <th className="text-end">Gasto</th>
                  </tr>
                </thead>
                <tbody>
                  {top_clientes.map((c, i) => (
                    <tr key={c.id}>
                      <td>
                        {i === 0 && <span>🥇</span>}
                        {i === 1 && <span>🥈</span>}
                        {i === 2 && <span>🥉</span>}
                        {i > 2 && <span className="text-muted">{i + 1}</span>}
                      </td>
                      <td className="small">{c.cliente}</td>
                      <td>
                        <span className="badge" style={{
                          background: COLORES_NIVELES[c.nivel_lealtad],
                          color: c.nivel_lealtad === 'Platino' ? 'white' : 'black',
                          fontSize: '0.7rem'
                        }}>
                          {c.nivel_lealtad}
                        </span>
                      </td>
                      <td className="text-end">{c.total_compras}</td>
                      <td className="text-end fw-bold text-success">Q{parseFloat(c.gasto_total).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-fire text-danger"></i> Top 5 productos (30 días)</h6>
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead className="table-light">
                  <tr>
                    <th>#</th>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th className="text-end">Unidades</th>
                    <th className="text-end">Ingresos</th>
                  </tr>
                </thead>
                <tbody>
                  {top_productos.map((p, i) => (
                    <tr key={i}>
                      <td className="text-muted">{i + 1}</td>
                      <td className="small">{p.nombre}</td>
                      <td><small className="text-muted">{p.categoria}</small></td>
                      <td className="text-end fw-bold">{p.unidades}</td>
                      <td className="text-end text-success">Q{parseFloat(p.ingresos).toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Distribución por tipo + Efectividad IA */}
      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-pie-chart"></i> Tipos de transacción (últimos 90 días)</h6>
            {distribucion_tipo && distribucion_tipo.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={distribucion_tipo} cx="50%" cy="50%" outerRadius={80}
                         dataKey="cantidad"
                         label={(e) => `${e.tipo}: ${e.cantidad}`}>
                      {distribucion_tipo.map((entry, i) => (
                        <Cell key={i} fill={COLORES_TIPOS[entry.tipo] || '#B5275C'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v, n, props) =>
                      [`${v} transacciones · Q${parseFloat(props.payload.ingresos).toFixed(2)}`, props.payload.tipo]
                    } />
                  </PieChart>
                </ResponsiveContainer>
                <div className="small mt-2">
                  {distribucion_tipo.map((d, i) => (
                    <div key={i} className="d-flex justify-content-between mb-1">
                      <span>
                        <span style={{
                          display: 'inline-block', width: 10, height: 10,
                          background: COLORES_TIPOS[d.tipo] || '#B5275C',
                          borderRadius: 2, marginRight: 6
                        }}></span>
                        {d.tipo === 'compra' ? '🛒 Compras' :
                         d.tipo === 'reparacion' ? '🔧 Reparaciones' :
                         d.tipo === 'mixta' ? '📦 Mixtas' : d.tipo}
                      </span>
                      <strong>{d.cantidad} · Q{parseFloat(d.ingresos).toFixed(0)}</strong>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center text-muted py-5">
                <i className="bi bi-pie-chart" style={{ fontSize: '3rem', opacity: 0.3 }}></i>
                <p className="mb-0 mt-2">No hay transacciones registradas en los últimos 90 días</p>
                <small>Las transacciones aparecerán aquí una vez registradas</small>
              </div>
            )}
          </div>
        </div>

        <div className="col-md-6">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-cpu"></i> Efectividad de IA</h6>
            <div className="text-center mb-2">
              <div style={{fontSize: '3rem', fontWeight: 'bold', color: '#D4A574'}}>
                {tasaConversion}%
              </div>
              <small className="text-muted">Tasa de conversión</small>
            </div>
            <div className="row text-center small">
              <div className="col-4">
                <div className="fw-bold">{efectividad_ia.mostradas || 0}</div>
                <small className="text-muted">Mostradas</small>
              </div>
              <div className="col-4">
                <div className="fw-bold">{efectividad_ia.clickeadas || 0}</div>
                <small className="text-muted">Clicks</small>
              </div>
              <div className="col-4">
                <div className="fw-bold text-success">{efectividad_ia.convertidas || 0}</div>
                <small className="text-muted">Conversiones</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
