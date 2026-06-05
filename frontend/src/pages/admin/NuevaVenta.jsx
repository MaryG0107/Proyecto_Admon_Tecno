import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminService, catalogoService } from '../../services';
import Loader from '../../components/Loader';

export default function NuevaVenta() {
  const navigate = useNavigate();
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(null);

  const [venta, setVenta] = useState({
    cliente_id: '',
    tipo: 'compra',
    items: [],
    descuento: 0,
    metodo_pago: 'efectivo',
    observaciones: '',
    tecnico_id: ''
  });
  const [busquedaProducto, setBusquedaProducto] = useState('');

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [c, p, t] = await Promise.all([
        adminService.clientes(),
        catalogoService.productos(),
        adminService.listarTecnicos().catch((e) => {
          console.error('Error al cargar tecnicos:', e.response?.data || e.message);
          return { data: [] };
        })
      ]);
      if (c.success) setClientes(c.data);
      if (p.success) setProductos(p.data);
      if (t.success) {
        console.log('Tecnicos cargados:', t.data?.length || 0);
        setTecnicos(t.data || []);
      }
    } finally {
      setCargando(false);
    }
  };

  const productosFiltrados = busquedaProducto
    ? productos.filter(p =>
        p.nombre.toLowerCase().includes(busquedaProducto.toLowerCase()) ||
        p.sku.toLowerCase().includes(busquedaProducto.toLowerCase())
      ).slice(0, 8)
    : [];

  const agregarItem = (producto) => {
    const existe = venta.items.find(i => i.producto_id === producto.id);
    if (existe) {
      setVenta({
        ...venta,
        items: venta.items.map(i =>
          i.producto_id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      });
    } else {
      setVenta({
        ...venta,
        items: [...venta.items, {
          producto_id: producto.id,
          nombre: producto.nombre,
          precio: parseFloat(producto.precio),
          puntos: producto.puntos_otorgados,
          cantidad: 1,
          es_servicio: producto.es_servicio
        }]
      });
    }
    setBusquedaProducto('');
  };

  const cambiarCantidad = (producto_id, delta) => {
    setVenta({
      ...venta,
      items: venta.items
        .map(i => i.producto_id === producto_id
          ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i)
    });
  };

  const eliminarItem = (producto_id) => {
    setVenta({
      ...venta,
      items: venta.items.filter(i => i.producto_id !== producto_id)
    });
  };

  const subtotal = venta.items.reduce((sum, i) => sum + (i.precio * i.cantidad), 0);
  const total = subtotal - parseFloat(venta.descuento || 0);
  const puntosTotal = venta.items.reduce((sum, i) => sum + (i.puntos * i.cantidad), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!venta.cliente_id) return alert('Selecciona un cliente');
    if (venta.items.length === 0) return alert('Agrega al menos un producto');

    setEnviando(true);
    try {
      const items = venta.items.map(i => ({
        producto_id: i.producto_id,
        cantidad: i.cantidad
      }));
      const res = await adminService.registrarTransaccion({
        cliente_id: parseInt(venta.cliente_id),
        tipo: venta.tipo,
        items,
        descuento: parseFloat(venta.descuento || 0),
        metodo_pago: venta.metodo_pago,
        observaciones: venta.observaciones,
        tecnico_id: venta.tecnico_id ? parseInt(venta.tecnico_id) : undefined
      });
      if (res.success) {
        setExito(res.data);
      } else {
        alert(res.message);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar');
    } finally {
      setEnviando(false);
    }
  };

  if (cargando) return <Loader />;

  if (exito) {
    return (
      <div>
        <div className="card-florycell p-5 text-center">
          <i className="bi bi-check-circle-fill" style={{ fontSize: '4rem', color: 'var(--florycell-secondary)' }}></i>
          <h3 className="mt-3">Transaccion registrada</h3>
          <p className="text-muted">
            Codigo: <code className="fs-5">{exito.codigo_factura}</code>
          </p>
          <div className="row g-3 mt-3" style={{ maxWidth: 500, margin: '0 auto' }}>
            <div className="col-6">
              <div className="kpi-card">
                <div className="kpi-label">Total cobrado</div>
                <div className="kpi-value">Q {parseFloat(exito.total).toFixed(2)}</div>
              </div>
            </div>
            <div className="col-6">
              <div className="kpi-card">
                <div className="kpi-label">Puntos otorgados</div>
                <div className="kpi-value" style={{ color: 'var(--florycell-accent)' }}>
                  +{exito.puntos_ganados}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 d-flex gap-2 justify-content-center">
            <button className="btn btn-florycell" onClick={() => {
              setExito(null);
              setVenta({ cliente_id: '', tipo: 'compra', items: [], descuento: 0, metodo_pago: 'efectivo', observaciones: '', tecnico_id: '' });
            }}>
              Nueva venta
            </button>
            <button className="btn btn-outline-secondary" onClick={() => navigate('/admin')}>
              Volver al panel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h3 className="mb-3">Nueva venta o reparacion</h3>

      <form onSubmit={handleSubmit}>
        <div className="row g-3">
          <div className="col-lg-8">
            {/* Cliente y tipo */}
            <div className="card-florycell p-3 mb-3">
              <div className="row g-2">
                <div className="col-md-7">
                  <label className="form-label small fw-bold">Cliente *</label>
                  <select
                    className="form-select"
                    value={venta.cliente_id}
                    onChange={(e) => setVenta({ ...venta, cliente_id: e.target.value })}
                    required
                  >
                    <option value="">Seleccionar cliente...</option>
                    {clientes
                      .filter(c => c.activo !== false)
                      .map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nombre_completo} · {c.telefono} · {c.nivel_lealtad}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-bold">Tipo</label>
                  <select
                    className="form-select"
                    value={venta.tipo}
                    onChange={(e) => setVenta({ ...venta, tipo: e.target.value })}
                  >
                    <option value="compra">🛒 Compra</option>
                    <option value="reparacion">🔧 Reparacion</option>
                    <option value="mixta">📦 Mixta (compra + servicio)</option>
                  </select>
                </div>
              </div>

              {/* Selector de tecnico (solo si es reparacion/mixta) */}
              {(venta.tipo === 'reparacion' || venta.tipo === 'mixta') && (
                <div className="mt-3 p-3 scale-in" style={{
                  background: 'linear-gradient(135deg, #fff3cd 0%, #ffe69c 100%)',
                  borderRadius: 8, border: '1px solid #ffc107'
                }}>
                  <label className="form-label small fw-bold">
                    <i className="bi bi-tools"></i> Asignar tecnico
                    <small className="text-muted ms-2">(se notificara automaticamente)</small>
                  </label>
                  {tecnicos.length === 0 ? (
                    <div className="alert alert-warning small mb-0">
                      <i className="bi bi-exclamation-triangle"></i> No hay tecnicos registrados.
                      Crea uno en Usuarios para poder asignar reparaciones.
                    </div>
                  ) : (
                    <select className="form-select"
                            value={venta.tecnico_id}
                            onChange={(e) => setVenta({ ...venta, tecnico_id: e.target.value })}>
                      <option value="">Auto-asignar (primer tecnico disponible)</option>
                      {tecnicos.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.nombre} ({t.reparaciones_activas} reparaciones activas)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Buscador de productos */}
            <div className="card-florycell p-3 mb-3 position-relative">
              <label className="form-label small fw-bold">Agregar productos / servicios</label>
              <input
                type="text"
                className="form-control"
                placeholder="Buscar por nombre o SKU..."
                value={busquedaProducto}
                onChange={(e) => setBusquedaProducto(e.target.value)}
              />

              {productosFiltrados.length > 0 && (
                <div className="position-absolute bg-white border rounded shadow-sm mt-1"
                  style={{ top: '100%', left: '1rem', right: '1rem', zIndex: 10, maxHeight: 300, overflowY: 'auto' }}>
                  {productosFiltrados.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="btn btn-light w-100 text-start border-bottom rounded-0"
                      onClick={() => agregarItem(p)}
                    >
                      <div className="d-flex justify-content-between">
                        <div>
                          <div className="fw-bold small">
                            {p.es_servicio ? '🔧' : '🛒'} {p.nombre}
                          </div>
                          <div className="small text-muted">{p.sku} · {p.categoria}</div>
                        </div>
                        <div className="text-end">
                          <div className="fw-bold">Q {parseFloat(p.precio).toFixed(2)}</div>
                          <div className="small text-muted">+{p.puntos_otorgados} pts</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Items agregados */}
            <div className="card-florycell p-3">
              <h6 className="mb-3">Carrito ({venta.items.length})</h6>
              {venta.items.length === 0 ? (
                <div className="text-muted small text-center py-4">
                  Busca productos arriba para agregar
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Item</th>
                        <th className="text-center">Cantidad</th>
                        <th className="text-end">Precio</th>
                        <th className="text-end">Subtotal</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {venta.items.map(i => (
                        <tr key={i.producto_id}>
                          <td>
                            <div className="small fw-bold">{i.es_servicio ? '🔧' : '🛒'} {i.nombre}</div>
                            <div className="small text-muted">+{i.puntos * i.cantidad} pts</div>
                          </td>
                          <td className="text-center">
                            <div className="btn-group btn-group-sm">
                              <button type="button" className="btn btn-outline-secondary"
                                onClick={() => cambiarCantidad(i.producto_id, -1)}>−</button>
                              <span className="btn btn-outline-secondary disabled">{i.cantidad}</span>
                              <button type="button" className="btn btn-outline-secondary"
                                onClick={() => cambiarCantidad(i.producto_id, 1)}>+</button>
                            </div>
                          </td>
                          <td className="text-end small">Q {i.precio.toFixed(2)}</td>
                          <td className="text-end fw-bold">Q {(i.precio * i.cantidad).toFixed(2)}</td>
                          <td>
                            <button type="button" className="btn btn-sm btn-outline-danger"
                              onClick={() => eliminarItem(i.producto_id)}>
                              <i className="bi bi-trash"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Panel resumen */}
          <div className="col-lg-4">
            <div className="card-florycell p-3" style={{ position: 'sticky', top: '1rem' }}>
              <h6 className="mb-3">Resumen</h6>

              <div className="d-flex justify-content-between mb-2">
                <span>Subtotal:</span>
                <strong>Q {subtotal.toFixed(2)}</strong>
              </div>

              <div className="mb-2">
                <label className="form-label small">Descuento</label>
                <div className="input-group input-group-sm">
                  <span className="input-group-text">Q</span>
                  <input
                    type="number"
                    className="form-control"
                    min="0"
                    step="0.01"
                    value={venta.descuento}
                    onChange={(e) => setVenta({ ...venta, descuento: e.target.value })}
                  />
                </div>
              </div>

              <hr />

              <div className="d-flex justify-content-between mb-2">
                <strong>Total:</strong>
                <strong className="fs-5">Q {total.toFixed(2)}</strong>
              </div>

              <div className="d-flex justify-content-between mb-3 small" style={{ color: 'var(--florycell-secondary)' }}>
                <span>Puntos a otorgar:</span>
                <strong>+{puntosTotal}</strong>
              </div>

              <div className="mb-3">
                <label className="form-label small">Metodo de pago</label>
                <select className="form-select form-select-sm"
                  value={venta.metodo_pago}
                  onChange={(e) => setVenta({ ...venta, metodo_pago: e.target.value })}>
                  <option value="efectivo">Efectivo</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="transferencia">Transferencia</option>
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label small">Observaciones</label>
                <textarea className="form-control form-control-sm" rows="2"
                  value={venta.observaciones}
                  onChange={(e) => setVenta({ ...venta, observaciones: e.target.value })}
                  placeholder="Opcional..." />
              </div>

              <button
                type="submit"
                className="btn btn-florycell-accent w-100"
                disabled={enviando || venta.items.length === 0 || !venta.cliente_id}
              >
                {enviando ? 'Registrando...' : `Registrar venta · Q ${total.toFixed(2)}`}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
