import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

export default function TransaccionesAdmin() {
  const [transacciones, setTransacciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState('');

  useEffect(() => {
    cargar();
  }, [filtroTipo]);

  const cargar = async () => {
    setCargando(true);
    try {
      const params = filtroTipo ? { tipo: filtroTipo } : {};
      const res = await adminService.transacciones(params);
      if (res.success) setTransacciones(res.data);
    } finally {
      setCargando(false);
    }
  };

  const totalIngresos = transacciones.reduce((sum, t) => sum + parseFloat(t.total), 0);
  const totalPuntos = transacciones.reduce((sum, t) => sum + (t.puntos_ganados || 0), 0);

  return (
    <div>
      <div className="mb-3">
        <h3 className="mb-1">Transacciones</h3>
        <p className="text-muted small mb-0">Registro de ventas y reparaciones</p>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="kpi-card">
            <div className="kpi-label">Total transacciones</div>
            <div className="kpi-value">{transacciones.length}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="kpi-card">
            <div className="kpi-label">Ingresos</div>
            <div className="kpi-value">Q {totalIngresos.toFixed(2)}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="kpi-card">
            <div className="kpi-label">Puntos otorgados</div>
            <div className="kpi-value" style={{ color: 'var(--florycell-accent)' }}>
              {totalPuntos.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex gap-2 mb-3">
        {[
          { val: '', label: 'Todas' },
          { val: 'compra', label: 'Compras' },
          { val: 'reparacion', label: 'Reparaciones' },
          { val: 'mixta', label: 'Mixtas' }
        ].map(f => (
          <button
            key={f.val}
            className={`btn btn-sm ${filtroTipo === f.val ? 'btn-florycell' : 'btn-outline-secondary'}`}
            onClick={() => setFiltroTipo(f.val)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Codigo</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Atendido por</th>
                  <th>Fecha</th>
                  <th className="text-end">Total</th>
                  <th className="text-end">Puntos</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {transacciones.map(t => (
                  <tr key={t.id}>
                    <td><code className="small">{t.codigo_factura}</code></td>
                    <td>
                      <div className="small">{t.cliente_nombre}</div>
                      <div className="small text-muted">{t.cliente_telefono}</div>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark">
                        {t.tipo === 'compra' ? '🛒' : t.tipo === 'reparacion' ? '🔧' : '📦'} {t.tipo}
                      </span>
                    </td>
                    <td className="small">{t.atendido_por || '-'}</td>
                    <td className="small">
                      {new Date(t.fecha).toLocaleDateString('es-ES', {
                        day: '2-digit', month: 'short', year: '2-digit'
                      })}
                      <div className="text-muted">
                        {new Date(t.fecha).toLocaleTimeString('es-ES', {
                          hour: '2-digit', minute: '2-digit'
                        })}
                      </div>
                    </td>
                    <td className="text-end fw-bold">Q {parseFloat(t.total).toFixed(2)}</td>
                    <td className="text-end" style={{ color: 'var(--florycell-secondary)' }}>
                      +{t.puntos_ganados}
                    </td>
                    <td>
                      <span className={`badge bg-${t.estado === 'completada' ? 'success' : t.estado === 'cancelada' ? 'danger' : 'warning'}`}>
                        {t.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {transacciones.length === 0 && (
            <div className="p-4 text-center text-muted">No hay transacciones</div>
          )}
        </div>
      )}
    </div>
  );
}
