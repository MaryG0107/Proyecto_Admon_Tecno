import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';

const COLORES_NIVELES = {
  'Bronce': '#cd7f32',
  'Plata': '#a8a9ad',
  'Oro': '#d4af37',
  'Platino': '#1a2e4a'
};

export default function DashboardAdmin() {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarMetricas();
  }, []);

  const cargarMetricas = async () => {
    try {
      const res = await adminService.metricas();
      if (res.success) setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  if (cargando) return <Loader mensaje="Cargando metricas..." />;
  if (!data) return <div className="alert alert-warning">No se pudieron cargar los datos</div>;

  const { general, niveles_lealtad, top_productos, efectividad_ia, tendencia_ventas } = data;

  // Tasa de conversion de la IA
  const tasaConversion = efectividad_ia.mostradas > 0
    ? Math.round((efectividad_ia.convertidas / efectividad_ia.mostradas) * 100)
    : 0;

  // Formatear datos de tendencia para el grafico
  const datosGrafico = tendencia_ventas.map(d => ({
    dia: new Date(d.dia).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
    ingresos: parseFloat(d.ingresos),
    transacciones: parseInt(d.transacciones)
  }));

  return (
    <div>
      <div className="mb-4">
        <h3 className="mb-1">Panel de Control</h3>
        <p className="text-muted small mb-0">Vision general del negocio · ultimos 30 dias</p>
      </div>

      {/* KPIs principales */}
      <div className="row g-3 mb-4">
        <div className="col-md-3 col-6">
          <div className="kpi-card">
            <div className="kpi-label"><i className="bi bi-people"></i> Clientes activos</div>
            <div className="kpi-value">{general.total_clientes}</div>
            <div className="kpi-delta">
              <i className="bi bi-arrow-up"></i> +{general.clientes_nuevos_mes} este mes
            </div>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="kpi-card">
            <div className="kpi-label"><i className="bi bi-receipt"></i> Ventas del mes</div>
            <div className="kpi-value">{general.ventas_mes}</div>
            <div className="kpi-delta">transacciones</div>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="kpi-card">
            <div className="kpi-label"><i className="bi bi-cash-coin"></i> Ingresos del mes</div>
            <div className="kpi-value">Q {parseFloat(general.ingresos_mes).toLocaleString('es-ES', { maximumFractionDigits: 0 })}</div>
            <div className="kpi-delta">en quetzales</div>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="kpi-card">
            <div className="kpi-label"><i className="bi bi-coin"></i> Puntos otorgados</div>
            <div className="kpi-value">{parseInt(general.puntos_otorgados_mes).toLocaleString()}</div>
            <div className="kpi-delta">{general.canjes_mes} canjes ejecutados</div>
          </div>
        </div>
      </div>

      {/* Fila: Tendencia ventas + Distribucion niveles */}
      <div className="row g-3 mb-4">
        <div className="col-lg-8">
          <div className="card-florycell p-3" style={{ height: '100%' }}>
            <h6 className="mb-3"><i className="bi bi-graph-up"></i> Tendencia de ingresos · ultimos 7 dias</h6>
            {datosGrafico.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={datosGrafico}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value, name) => name === 'ingresos' ? `Q ${value.toFixed(2)}` : value}
                  />
                  <Line type="monotone" dataKey="ingresos" stroke="#c87856" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-muted py-5">Sin ventas en el periodo</div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card-florycell p-3" style={{ height: '100%' }}>
            <h6 className="mb-3"><i className="bi bi-award"></i> Niveles de lealtad</h6>
            {niveles_lealtad.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={niveles_lealtad}
                    dataKey="cantidad"
                    nameKey="nivel_lealtad"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={(e) => `${e.nivel_lealtad}: ${e.cantidad}`}
                    labelLine={false}
                  >
                    {niveles_lealtad.map((entry, i) => (
                      <Cell key={i} fill={COLORES_NIVELES[entry.nivel_lealtad] || '#999'} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted small text-center py-4">Sin datos</div>
            )}
          </div>
        </div>
      </div>

      {/* Fila: Top productos + Efectividad IA */}
      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-trophy"></i> Top 5 productos del mes</h6>
            {top_productos.length === 0 ? (
              <div className="text-muted small text-center py-3">Sin datos</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={top_productos} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="nombre"
                    tick={{ fontSize: 10 }}
                    width={130}
                    tickFormatter={(v) => v.length > 18 ? v.substring(0, 18) + '...' : v}
                  />
                  <Tooltip />
                  <Bar dataKey="unidades" fill="#1a2e4a" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card-florycell p-3">
            <h6 className="mb-3"><i className="bi bi-cpu"></i> Efectividad de la IA</h6>
            <div className="text-center py-2">
              <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--florycell-secondary)', lineHeight: 1 }}>
                {tasaConversion}%
              </div>
              <div className="text-muted small">Tasa de conversion</div>
            </div>

            <hr />

            <div className="small">
              <div className="d-flex justify-content-between mb-2">
                <span><i className="bi bi-stars"></i> Recomendaciones generadas:</span>
                <strong>{efectividad_ia.total}</strong>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span><i className="bi bi-eye"></i> Mostradas al usuario:</span>
                <strong>{efectividad_ia.mostradas}</strong>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span><i className="bi bi-hand-index"></i> Clickeadas:</span>
                <strong>{efectividad_ia.clickeadas}</strong>
              </div>
              <div className="d-flex justify-content-between">
                <span><i className="bi bi-check-circle"></i> Convertidas en venta:</span>
                <strong className="text-success">{efectividad_ia.convertidas}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
