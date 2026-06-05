import { useState } from 'react';
import { adminService } from '../../services';

export default function ReportesAdmin() {
  const [tipo, setTipo] = useState('ventas');
  const [desde, setDesde] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const generarReporte = async () => {
    setCargando(true);
    setData(null);
    try {
      const params = { desde, hasta: hasta + ' 23:59:59' };
      const res = tipo === 'ventas'
        ? await adminService.reporteVentas(params)
        : await adminService.reporteCanjes(params);
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al generar');
    } finally {
      setCargando(false);
    }
  };

  const exportarCSV = () => {
    if (!data?.data || data.data.length === 0) return;
    const rows = data.data;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => {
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
    link.download = `reporte-${tipo}-${desde}-${hasta}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    mostrarMensaje('success', 'Archivo CSV descargado');
  };

  const imprimirPDF = () => {
    if (!data?.data) return;
    // Abrir ventana de impresion (el usuario elige imprimir o guardar como PDF)
    const ventana = window.open('', '_blank');
    const fechaGen = new Date().toLocaleString('es-ES');
    const titulo = tipo === 'ventas' ? 'Reporte de Ventas' : 'Reporte de Canjes';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${titulo} - Florycell Loyal</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { color: #B5275C; }
          .header { border-bottom: 3px solid #D4A574; padding-bottom: 10px; margin-bottom: 20px; }
          .stats { display: flex; gap: 20px; margin: 20px 0; }
          .stat { background: #f8f9fa; padding: 15px; border-radius: 8px; flex: 1; }
          .stat .label { color: #666; font-size: 0.85rem; }
          .stat .value { font-size: 1.5rem; font-weight: bold; color: #B5275C; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background: #B5275C; color: white; padding: 10px; text-align: left; }
          td { padding: 8px; border-bottom: 1px solid #ddd; }
          tr:nth-child(even) { background: #f9f9f9; }
          .footer { margin-top: 30px; text-align: center; color: #888; font-size: 0.85rem; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🌸 Florycell Loyal - ${titulo}</h1>
          <p><strong>Periodo:</strong> ${desde} al ${hasta} · <strong>Generado:</strong> ${fechaGen}</p>
        </div>

        <div class="stats">
          ${Object.entries(data.totales || {}).map(([k, v]) => `
            <div class="stat">
              <div class="label">${k.replace(/_/g, ' ').toUpperCase()}</div>
              <div class="value">${typeof v === 'number' && k.toLowerCase().includes('ingresos') ? 'Q' + v.toFixed(2) : v}</div>
            </div>
          `).join('')}
        </div>

        <table>
          <thead>
            <tr>${data.data.length > 0 ? Object.keys(data.data[0]).map(k =>
              `<th>${k.replace(/_/g, ' ').toUpperCase()}</th>`).join('') : ''}</tr>
          </thead>
          <tbody>
            ${data.data.map(row => `
              <tr>${Object.values(row).map(v =>
                `<td>${v === null || v === undefined ? '-' :
                       typeof v === 'string' && v.match(/^\d{4}-\d{2}-\d{2}/) ?
                         new Date(v).toLocaleDateString('es-ES') :
                       v}</td>`).join('')}</tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          Florycell Loyal - Sistema de programa de lealtad impulsado por IA
        </div>

        <div class="no-print" style="margin-top: 20px; text-align: center;">
          <button onclick="window.print()" style="padding: 10px 20px; background: #B5275C; color: white; border: none; border-radius: 5px; cursor: pointer;">
            🖨 Imprimir / Guardar como PDF
          </button>
        </div>
      </body>
      </html>
    `;

    ventana.document.write(html);
    ventana.document.close();
  };

  return (
    <div className="fade-in">
      <h3 className="mb-1">
        <i className="bi bi-file-earmark-bar-graph text-info"></i> Reportes
      </h3>
      <p className="text-muted small mb-3">
        Genera reportes de ventas o canjes y expórtalos a Excel o PDF
      </p>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible scale-in`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Configuracion del reporte */}
      <div className="card-florycell p-3 mb-3">
        <h6 className="mb-3"><i className="bi bi-sliders"></i> Configuración del reporte</h6>
        <div className="row g-3 align-items-end">
          <div className="col-md-3">
            <label className="form-label small fw-bold">Tipo de reporte</label>
            <select className="form-select" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="ventas">📈 Ventas</option>
              <option value="canjes">🎁 Canjes</option>
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-bold">Desde</label>
            <input type="date" className="form-control"
                   value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-bold">Hasta</label>
            <input type="date" className="form-control"
                   value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
          <div className="col-md-3">
            <button className="btn btn-florycell w-100" onClick={generarReporte} disabled={cargando}>
              {cargando ? 'Generando...' : (<><i className="bi bi-search"></i> Generar</>)}
            </button>
          </div>
        </div>

        {/* Atajos de rango */}
        <div className="mt-3 d-flex gap-2 flex-wrap">
          <small className="text-muted me-2">Rangos rapidos:</small>
          {[
            { label: 'Hoy', dias: 0 },
            { label: '7 dias', dias: 7 },
            { label: '30 dias', dias: 30 },
            { label: '3 meses', dias: 90 },
            { label: 'Este ano', dias: 365 }
          ].map(r => (
            <button key={r.label} className="btn-rango" onClick={() => {
              const d = new Date();
              d.setDate(d.getDate() - r.dias);
              setDesde(d.toISOString().slice(0, 10));
              setHasta(new Date().toISOString().slice(0, 10));
            }}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Resultados */}
      {data && (
        <>
          {/* KPIs del reporte */}
          {data.totales && (
            <div className="row g-2 mb-3">
              {Object.entries(data.totales).map(([k, v], i) => (
                <div key={k} className={`col-md-3 col-6 fade-in-up-${(i % 4) + 1}`}>
                  <div className="kpi-card-v4 hoverable">
                    <div className={`kpi-icon kpi-gradient-${
                      i === 0 ? 'primary' : i === 1 ? 'success' :
                      i === 2 ? 'warning' : 'info'}`}>
                      <i className="bi bi-bar-chart"></i>
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
                      {typeof v === 'number' && k.toLowerCase().includes('ingresos')
                        ? 'Q' + parseFloat(v).toFixed(0)
                        : parseInt(v).toLocaleString()}
                    </div>
                    <small className="text-muted">
                      {k.replace(/_/g, ' ').charAt(0).toUpperCase() + k.replace(/_/g, ' ').slice(1)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Botones de exportar */}
          <div className="d-flex gap-2 mb-3">
            <button className="btn btn-success" onClick={exportarCSV}>
              <i className="bi bi-file-earmark-excel-fill"></i> Descargar Excel (CSV)
            </button>
            <button className="btn btn-danger" onClick={imprimirPDF}>
              <i className="bi bi-file-earmark-pdf-fill"></i> Generar PDF
            </button>
            <span className="ms-auto small text-muted align-self-center">
              <i className="bi bi-list"></i> {data.data.length} registros
            </span>
          </div>

          {/* Tabla de datos */}
          <div className="card-florycell">
            <div className="table-responsive" style={{ maxHeight: 500 }}>
              <table className="table table-hover table-sm mb-0">
                <thead className="table-light sticky-top">
                  <tr>
                    {data.data.length > 0 && Object.keys(data.data[0]).map(k => (
                      <th key={k} style={{ textTransform: 'capitalize', fontSize: '0.8rem' }}>
                        {k.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((row, i) => (
                    <tr key={i}>
                      {Object.entries(row).map(([k, v]) => (
                        <td key={k} className="small">
                          {v === null || v === undefined ? '-' :
                           typeof v === 'string' && v.match(/^\d{4}-\d{2}-\d{2}/) ?
                             new Date(v).toLocaleDateString('es-ES') : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.data.length === 0 && (
              <p className="text-center text-muted py-4 mb-0">
                No hay datos en este rango de fechas
              </p>
            )}
          </div>
        </>
      )}

      {!data && !cargando && (
        <div className="alert alert-info text-center">
          <i className="bi bi-info-circle"></i> Configura las fechas y haz click en "Generar" para ver el reporte
        </div>
      )}
    </div>
  );
}
