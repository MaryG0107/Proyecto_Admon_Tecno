import { useEffect, useState } from 'react';
import { clienteService } from '../services';
import Loader from '../components/Loader';

export default function Historial() {
  const [transacciones, setTransacciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState('');
  const [expandido, setExpandido] = useState(null);

  useEffect(() => {
    cargar();
  }, [filtroTipo]);

  const cargar = async () => {
    setCargando(true);
    try {
      const params = filtroTipo ? { tipo: filtroTipo } : {};
      const res = await clienteService.historial(params);
      if (res.success) setTransacciones(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  const totalGastado = transacciones.reduce((sum, t) => sum + parseFloat(t.total), 0);
  const totalPuntos = transacciones.reduce((sum, t) => sum + (t.puntos_ganados || 0), 0);

  return (
    <div>
      <div className="header-florycell">
        <h4 className="mb-1">Mi Historial</h4>
        <p className="mb-0 opacity-75 small">Todas tus compras y reparaciones</p>
      </div>

      {/* Stats resumen */}
      <div className="row g-2 mb-3">
        <div className="col-4">
          <div className="card-florycell p-3 text-center">
            <div className="text-muted small">Total</div>
            <div className="fw-bold h5 mb-0">{transacciones.length}</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card-florycell p-3 text-center">
            <div className="text-muted small">Gastado</div>
            <div className="fw-bold h5 mb-0">Q {totalGastado.toFixed(0)}</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card-florycell p-3 text-center">
            <div className="text-muted small">Puntos</div>
            <div className="fw-bold h5 mb-0" style={{ color: 'var(--florycell-accent)' }}>
              +{totalPuntos}
            </div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="d-flex gap-2 mb-3 flex-wrap">
        {[
          { val: '', label: 'Todo' },
          { val: 'compra', label: 'Compras' },
          { val: 'reparacion', label: 'Reparaciones' },
          { val: 'mixta', label: 'Mixtas' },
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

      {cargando ? (
        <Loader />
      ) : transacciones.length === 0 ? (
        <div className="text-center text-muted py-5">
          <i className="bi bi-inbox" style={{ fontSize: '3rem' }}></i>
          <p className="mt-2">No hay transacciones en este filtro</p>
        </div>
      ) : (
        transacciones.map(t => {
          const fecha = new Date(t.fecha);
          const expandida = expandido === t.id;
          return (
            <div key={t.id} className="card-florycell mb-2">
              <button
                className="btn w-100 text-start p-3"
                onClick={() => setExpandido(expandida ? null : t.id)}
              >
                <div className="d-flex align-items-center">
                  <div className="fecha-circulo me-3" style={{ width: 48, height: 48 }}>
                    <div className="fecha-dia">{fecha.getDate()}</div>
                    <div className="fecha-mes">
                      {fecha.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
                    </div>
                  </div>
                  <div className="flex-grow-1">
                    <div className="fw-bold">
                      {t.codigo_factura}
                    </div>
                    <div className="small text-muted">
                      {t.tipo === 'compra' ? '🛒 Compra' : t.tipo === 'reparacion' ? '🔧 Reparacion' : '📦 Mixta'}
                      {' · '}
                      {fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="fw-bold">Q {parseFloat(t.total).toFixed(2)}</div>
                    <div className="small" style={{ color: 'var(--florycell-secondary)' }}>
                      +{t.puntos_ganados} pts
                    </div>
                  </div>
                  <i className={`bi bi-chevron-${expandida ? 'up' : 'down'} ms-2 text-muted`}></i>
                </div>
              </button>

              {expandida && t.items && (
                <div className="border-top px-3 py-2 bg-light">
                  <div className="small fw-bold mb-2 text-muted">PRODUCTOS</div>
                  {t.items.map((item, i) => (
                    <div key={i} className="d-flex justify-content-between small mb-1">
                      <div>
                        {item.es_servicio ? '🔧 ' : '🛒 '}
                        {item.nombre} <span className="text-muted">x{item.cantidad}</span>
                      </div>
                      <div>Q {parseFloat(item.subtotal).toFixed(2)}</div>
                    </div>
                  ))}
                  {t.metodo_pago && (
                    <div className="small text-muted mt-2">
                      Pagado con: {t.metodo_pago}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
