import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

export default function ClientesAdmin() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroNivel, setFiltroNivel] = useState('');
  const [detalleId, setDetalleId] = useState(null);
  const [detalle, setDetalle] = useState(null);

  useEffect(() => {
    cargar();
  }, [filtroNivel]);

  const cargar = async () => {
    setCargando(true);
    try {
      const params = {};
      if (busqueda) params.busqueda = busqueda;
      if (filtroNivel) params.nivel = filtroNivel;
      const res = await adminService.clientes(params);
      if (res.success) setClientes(res.data);
    } finally {
      setCargando(false);
    }
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    cargar();
  };

  const verDetalle = async (id) => {
    setDetalleId(id);
    setDetalle(null);
    try {
      const res = await adminService.detalleCliente(id);
      if (res.success) setDetalle(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 className="mb-1">Clientes</h3>
          <p className="text-muted small mb-0">{clientes.length} clientes registrados</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="card-florycell p-3 mb-3">
        <form onSubmit={handleBuscar} className="row g-2">
          <div className="col-md-6">
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por nombre, email o telefono..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select"
              value={filtroNivel}
              onChange={(e) => setFiltroNivel(e.target.value)}
            >
              <option value="">Todos los niveles</option>
              <option value="Bronce">Bronce</option>
              <option value="Plata">Plata</option>
              <option value="Oro">Oro</option>
              <option value="Platino">Platino</option>
            </select>
          </div>
          <div className="col-md-2">
            <button type="submit" className="btn btn-florycell w-100">
              <i className="bi bi-search"></i> Buscar
            </button>
          </div>
        </form>
      </div>

      {/* Tabla */}
      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Cliente</th>
                  <th>Contacto</th>
                  <th>Nivel</th>
                  <th className="text-end">Puntos</th>
                  <th className="text-end">Transacciones</th>
                  <th className="text-end">Gasto total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {clientes.map(c => (
                  <tr key={c.id}>
                    <td>
                      <div className="fw-bold">{c.nombre_completo}</div>
                      <div className="small text-muted">
                        Registrado: {new Date(c.fecha_registro).toLocaleDateString('es-ES')}
                      </div>
                    </td>
                    <td className="small">
                      <div>{c.email}</div>
                      <div className="text-muted">{c.telefono}</div>
                    </td>
                    <td>
                      <span className={`badge-nivel ${c.nivel_lealtad?.toLowerCase()}`}>
                        {c.nivel_lealtad}
                      </span>
                    </td>
                    <td className="text-end fw-bold" style={{ color: 'var(--florycell-accent)' }}>
                      {c.puntos_actuales?.toLocaleString()}
                    </td>
                    <td className="text-end">{c.total_transacciones}</td>
                    <td className="text-end fw-bold">
                      Q {parseFloat(c.gasto_total || 0).toFixed(2)}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => verDetalle(c.id)}
                      >
                        <i className="bi bi-eye"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {clientes.length === 0 && (
            <div className="p-4 text-center text-muted">No se encontraron clientes</div>
          )}
        </div>
      )}

      {/* Modal de detalle */}
      {detalleId && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setDetalleId(null)}>
          <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Detalle del cliente</h5>
                <button className="btn-close" onClick={() => setDetalleId(null)}></button>
              </div>
              <div className="modal-body">
                {!detalle ? <Loader /> : (
                  <div>
                    <h5>{detalle.cliente.nombre} {detalle.cliente.apellido}</h5>
                    <div className="row g-3 mb-3">
                      <div className="col-6">
                        <div className="small text-muted">Email</div>
                        <div>{detalle.cliente.email}</div>
                      </div>
                      <div className="col-6">
                        <div className="small text-muted">Telefono</div>
                        <div>{detalle.cliente.telefono}</div>
                      </div>
                      <div className="col-4">
                        <div className="small text-muted">Puntos</div>
                        <div className="fw-bold" style={{ color: 'var(--florycell-accent)' }}>
                          {detalle.cliente.puntos_actuales}
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="small text-muted">Nivel</div>
                        <span className={`badge-nivel ${detalle.cliente.nivel_lealtad?.toLowerCase()}`}>
                          {detalle.cliente.nivel_lealtad}
                        </span>
                      </div>
                      <div className="col-4">
                        <div className="small text-muted">Gasto total</div>
                        <div className="fw-bold">Q {parseFloat(detalle.cliente.gasto_total || 0).toFixed(2)}</div>
                      </div>
                    </div>

                    {detalle.dispositivos.length > 0 && (
                      <div className="mb-3">
                        <h6>Dispositivos ({detalle.dispositivos.length})</h6>
                        {detalle.dispositivos.map(d => (
                          <div key={d.id} className="border rounded p-2 mb-2 small">
                            📱 <strong>{d.marca} {d.modelo}</strong>
                            {d.color && ` · ${d.color}`}
                          </div>
                        ))}
                      </div>
                    )}

                    {detalle.ultimas_compras.length > 0 && (
                      <div>
                        <h6>Ultimas compras</h6>
                        <table className="table table-sm">
                          <thead>
                            <tr>
                              <th>Codigo</th>
                              <th>Tipo</th>
                              <th>Fecha</th>
                              <th className="text-end">Total</th>
                              <th className="text-end">Pts</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detalle.ultimas_compras.map(c => (
                              <tr key={c.id}>
                                <td><code className="small">{c.codigo_factura}</code></td>
                                <td>
                                  <span className="badge bg-light text-dark">{c.tipo}</span>
                                </td>
                                <td className="small">
                                  {new Date(c.fecha).toLocaleDateString('es-ES')}
                                </td>
                                <td className="text-end">Q {parseFloat(c.total).toFixed(2)}</td>
                                <td className="text-end text-success">+{c.puntos_ganados}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
