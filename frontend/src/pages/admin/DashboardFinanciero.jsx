import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';

const COLORES = ['#B5275C', '#D4A574', '#D14A7E', '#E8C49A', '#4CAF50', '#29B6F6'];

export default function DashboardFinanciero() {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [desde, setDesde] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0, 10));
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await adminService.dashboardFinanciero({ desde, hasta });
      if (res.success) setData(res.data);
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    } finally {
      setCargando(false);
    }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const aplicarRango = (dias) => {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    setDesde(d.toISOString().slice(0, 10));
    setHasta(new Date().toISOString().slice(0, 10));
  };

  const exportarCSV = async (tipo) => {
    try {
      const res = await adminService.exportarFinanzas({ desde, hasta, tipo });
      if (!res.success || res.data.length === 0) {
        mostrarMensaje('warning', 'No hay datos para exportar en este rango');
        return;
      }
      const headers = Object.keys(res.data[0]);
      const csv = [
        headers.join(','),
        ...res.data.map(r => headers.map(h => {
          const val = r[h];
          if (val === null || val === undefined) return '';
          if (typeof val === 'string' && (val.includes(',') || val.includes('"'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        }).join(','))
      ].join('\n');

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `finanzas-${tipo}-${desde}-${hasta}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      mostrarMensaje('success', `Archivo descargado (${res.data.length} registros)`);
    } catch (err) {
      mostrarMensaje('danger', 'Error al exportar');
    }
  };

  const imprimirPDF = async () => {
    if (!data) return;
    const ventana = window.open('', '_blank');
    const fechaGen = new Date().toLocaleString('es-ES');
    const k = data.kpis;
    const html = `
      <!DOCTYPE html>
      <html><head>
        <title>Reporte Financiero - Florycell Loyal</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { color: #B5275C; }
          .header { border-bottom: 3px solid #D4A574; padding-bottom: 10px; margin-bottom: 20px; }
          .stats { display: flex; gap: 15px; margin: 20px 0; flex-wrap: wrap; }
          .stat { background: #FFF5F7; padding: 15px; border-radius: 8px; flex: 1; min-width: 200px;
                  border-left: 4px solid #B5275C; }
          .stat .label { color: #666; font-size: 0.85rem; }
          .stat .value { font-size: 1.5rem; font-weight: bold; color: #B5275C; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background: #B5275C; color: white; padding: 10px; text-align: left; }
          td { padding: 8px; border-bottom: 1px solid #ddd; }
          tr:nth-child(even) { background: #FFF5F7; }
          .section { margin-top: 30px; }
          h3 { color: #B5275C; }
          @media print { .no-print { display: none; } }
        </style>
      </head><body>
        <div class="header">
          <h1>🌸 Florycell Loyal · Reporte Financiero</h1>
          <p><strong>Periodo:</strong> ${desde} al ${hasta} · <strong>Generado:</strong> ${fechaGen}</p>
        </div>

        <h3>Indicadores principales</h3>
        <div class="stats">
          <div class="stat">
            <div class="label">INGRESOS TOTALES</div>
            <div class="value">Q${parseFloat(k.ingresos_totales).toFixed(2)}</div>
          </div>
          <div class="stat">
            <div class="label">TRANSACCIONES</div>
            <div class="value">${k.total_transacciones}</div>
          </div>
          <div class="stat">
            <div class="label">TICKET PROMEDIO</div>
            <div class="value">Q${parseFloat(k.ticket_promedio).toFixed(2)}</div>
          </div>
          <div class="stat">
            <div class="label">CLIENTES UNICOS</div>
            <div class="value">${k.clientes_unicos}</div>
          </div>
        </div>

        <div class="section">
          <h3>Top 10 Clientes</h3>
          <table>
            <thead><tr>
              <th>Cliente</th><th>Nivel</th><th>Transacciones</th><th>Gasto Total</th>
            </tr></thead>
            <tbody>
              ${data.top_clientes.map(c => `
                <tr>
                  <td>${c.nombre}</td>
                  <td>${c.nivel_lealtad}</td>
                  <td>${c.transacciones}</td>
                  <td>Q${parseFloat(c.gasto_total).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="section">
          <h3>Top 10 Productos</h3>
          <table>
            <thead><tr>
              <th>Producto</th><th>Categoria</th><th>Unidades</th><th>Ingresos</th>
            </tr></thead>
            <tbody>
              ${data.top_productos.map(p => `
                <tr>
                  <td>${p.nombre}</td>
                  <td>${p.categoria || '-'}</td>
                  <td>${p.unidades_vendidas}</td>
                  <td>Q${parseFloat(p.ingresos).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="no-print" style="margin-top: 20px; text-align: center;">
          <button onclick="window.print()" style="padding: 10px 20px; background: #B5275C; color: white;
                  border: none; border-radius: 5px; cursor: pointer; font-size: 1rem;">
            🖨 Imprimir / Guardar como PDF
          </button>
        </div>
      </body></html>
    `;
    ventana.document.write(html);
    ventana.document.close();
  };

  if (cargando) return <Loader mensaje="Cargando dashboard financiero..." />;
  if (!data) return <div className="alert alert-warning">No se pudieron cargar los datos</div>;

  const { kpis, ingresos_por_mes, por_metodo_pago, top_clientes, top_productos, canjes } = data;

  // Preparar datos para gráficos
  const datosGraficoMes = ingresos_por_mes.map(m => ({
    mes: m.mes.slice(5),
    ingresos: parseFloat(m.ingresos),
    compras: parseFloat(m.compras),
    reparaciones: parseFloat(m.reparaciones)
  }));

  const datosPie = [
    { name: 'Compras', value: parseFloat(kpis.ingresos_compras || 0) },
    { name: 'Reparaciones', value: parseFloat(kpis.ingresos_reparaciones || 0) },
    { name: 'Mixtas', value: parseFloat(kpis.ingresos_mixtas || 0) }
  ].filter(d => d.value > 0);

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <h3 className="mb-1">
            <i className="bi bi-cash-stack text-success"></i> Dashboard Financiero
          </h3>
          <p className="text-muted small mb-0">
            Panel del area financiera · Periodo: <strong>{desde}</strong> al <strong>{hasta}</strong>
          </p>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-sm btn-success" onClick={() => exportarCSV('transacciones')}>
            <i className="bi bi-file-earmark-excel-fill"></i> Excel Transacciones
          </button>
          <button className="btn btn-sm btn-info" onClick={() => exportarCSV('productos')}>
            <i className="bi bi-file-earmark-excel-fill"></i> Excel Productos
          </button>
          <button className="btn btn-sm btn-danger" onClick={imprimirPDF}>
            <i className="bi bi-file-earmark-pdf-fill"></i> Reporte PDF
          </button>
        </div>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} scale-in`}>
          {mensaje.texto}
        </div>
      )}

      {/* Filtros de fecha */}
      <div className="card-florycell p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <label className="form-label small fw-bold">Desde</label>
            <input type="date" className="form-control" value={desde}
                   onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-bold">Hasta</label>
            <input type="date" className="form-control" value={hasta}
                   onChange={(e) => setHasta(e.target.value)} />
          </div>
          <div className="col-md-3">
            <button className="btn btn-florycell w-100" onClick={cargar}>
              <i className="bi bi-search"></i> Aplicar
            </button>
          </div>
          <div className="col-md-3 d-flex gap-1 flex-wrap">
            <button className="btn-rango" onClick={() => aplicarRango(7)}>7d</button>
            <button className="btn-rango" onClick={() => aplicarRango(30)}>30d</button>
            <button className="btn-rango" onClick={() => aplicarRango(90)}>3m</button>
            <button className="btn-rango" onClick={() => aplicarRango(365)}>1a</button>
          </div>
        </div>
      </div>

      {/* KPIs grandes */}
      <div className="row g-2 mb-3">
        <div className="col-md-3 col-6 fade-in-up-1">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-success"><i className="bi bi-cash"></i></div>
            <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }} className="text-success">
              Q{parseFloat(kpis.ingresos_totales).toFixed(0)}
            </div>
            <small className="text-muted">Ingresos totales</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-2">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-primary"><i className="bi bi-receipt"></i></div>
            <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }}>{kpis.total_transacciones}</div>
            <small className="text-muted">Transacciones</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-3">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-warning"><i className="bi bi-graph-up"></i></div>
            <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }} className="text-warning">
              Q{parseFloat(kpis.ticket_promedio).toFixed(2)}
            </div>
            <small className="text-muted">Ticket promedio</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-4">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-info"><i className="bi bi-people"></i></div>
            <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }} className="text-info">
              {kpis.clientes_unicos}
            </div>
            <small className="text-muted">Clientes unicos</small>
          </div>
        </div>
      </div>

      {/* KPIs secundarios */}
      <div className="row g-2 mb-3">
        <div className="col-md-4 fade-in-up-1">
          <div className="kpi-card-v4">
            <div className="kpi-icon kpi-gradient-accent"><i className="bi bi-cart-fill"></i></div>
            <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>
              Q{parseFloat(kpis.ingresos_compras || 0).toFixed(0)}
            </div>
            <small className="text-muted">Ingresos por compras</small>
          </div>
        </div>
        <div className="col-md-4 fade-in-up-2">
          <div className="kpi-card-v4">
            <div className="kpi-icon kpi-gradient-warning"><i className="bi bi-tools"></i></div>
            <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>
              Q{parseFloat(kpis.ingresos_reparaciones || 0).toFixed(0)}
            </div>
            <small className="text-muted">Ingresos por reparaciones</small>
          </div>
        </div>
        <div className="col-md-4 fade-in-up-3">
          <div className="kpi-card-v4">
            <div className="kpi-icon kpi-gradient-pink"><i className="bi bi-tag-fill"></i></div>
            <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>
              Q{parseFloat(kpis.descuentos_total || 0).toFixed(0)}
            </div>
            <small className="text-muted">Descuentos otorgados</small>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        {/* Gráfico de evolución de ingresos */}
        <div className="col-md-8">
          <div className="card-florycell p-3 fade-in-up-3 h-100">
            <h6 className="mb-3"><i className="bi bi-graph-up text-success"></i> Evolución de ingresos (últimos 12 meses)</h6>
            {datosGraficoMes.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={datosGraficoMes}>
                  <defs>
                    <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B5275C" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#B5275C" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => `Q${parseFloat(v).toFixed(2)}`} />
                  <Area type="monotone" dataKey="ingresos" stroke="#B5275C"
                        fillOpacity={1} fill="url(#colorIngresos)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <p className="text-muted text-center py-4">No hay datos para mostrar</p>}
          </div>
        </div>

        {/* Pie de tipos de transacción */}
        <div className="col-md-4">
          <div className="card-florycell p-3 fade-in-up-4 h-100">
            <h6 className="mb-3"><i className="bi bi-pie-chart-fill text-warning"></i> Distribución por tipo</h6>
            {datosPie.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={datosPie} dataKey="value" nameKey="name"
                       cx="50%" cy="50%" outerRadius={80} label>
                    {datosPie.map((entry, i) => (
                      <Cell key={i} fill={COLORES[i % COLORES.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `Q${parseFloat(v).toFixed(2)}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : <p className="text-muted text-center py-4">Sin datos</p>}
            <div className="small">
              {datosPie.map((d, i) => (
                <div key={i} className="d-flex justify-content-between">
                  <span>
                    <span style={{ display: 'inline-block', width: 12, height: 12,
                                   background: COLORES[i], borderRadius: 2, marginRight: 6 }}></span>
                    {d.name}
                  </span>
                  <strong>Q{d.value.toFixed(0)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        {/* Top clientes */}
        <div className="col-md-6">
          <div className="card-florycell p-3 fade-in-up-1 h-100">
            <h6 className="mb-3"><i className="bi bi-trophy-fill text-warning"></i> Top 10 clientes</h6>
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0">
                <thead><tr>
                  <th>Cliente</th><th>Nivel</th>
                  <th className="text-end">Gasto</th>
                </tr></thead>
                <tbody>
                  {top_clientes.map((c, i) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{i + 1}.</strong> {c.nombre}
                      </td>
                      <td><span className="badge bg-warning text-dark">{c.nivel_lealtad}</span></td>
                      <td className="text-end fw-bold text-success">
                        Q{parseFloat(c.gasto_total).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  {top_clientes.length === 0 && (
                    <tr><td colSpan="3" className="text-center text-muted py-3">Sin datos</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Top productos */}
        <div className="col-md-6">
          <div className="card-florycell p-3 fade-in-up-2 h-100">
            <h6 className="mb-3"><i className="bi bi-box-seam-fill text-info"></i> Top 10 productos</h6>
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0">
                <thead><tr>
                  <th>Producto</th><th className="text-end">Uds</th>
                  <th className="text-end">Ingresos</th>
                </tr></thead>
                <tbody>
                  {top_productos.map((p, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{i + 1}.</strong> {p.nombre}
                        <br /><small className="text-muted">{p.categoria}</small>
                      </td>
                      <td className="text-end">{p.unidades_vendidas}</td>
                      <td className="text-end fw-bold text-success">
                        Q{parseFloat(p.ingresos).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  {top_productos.length === 0 && (
                    <tr><td colSpan="3" className="text-center text-muted py-3">Sin datos</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Métodos de pago */}
      {por_metodo_pago && por_metodo_pago.length > 0 && (
        <div className="card-florycell p-3 mb-3 fade-in-up-3">
          <h6 className="mb-3"><i className="bi bi-credit-card-fill text-primary"></i> Ingresos por método de pago</h6>
          <div className="row g-2">
            {por_metodo_pago.map((m, i) => (
              <div key={i} className="col-md-3 col-6">
                <div className="p-3 text-center" style={{
                  background: '#FFF5F7', borderRadius: 8, borderLeft: `4px solid ${COLORES[i]}`
                }}>
                  <div className="small text-muted text-uppercase">{m.metodo_pago}</div>
                  <div className="fw-bold" style={{ fontSize: '1.2rem', color: '#B5275C' }}>
                    Q{parseFloat(m.total).toFixed(0)}
                  </div>
                  <small className="text-muted">{m.cantidad} transacciones</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
