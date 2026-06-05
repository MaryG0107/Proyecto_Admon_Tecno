import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

const COLORES_NIVEL = {
  'Bronce': 'warning',
  'Plata': 'secondary',
  'Oro': 'warning',
  'Platino': 'info'
};

export default function ClientesAdmin() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroNivel, setFiltroNivel] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [detalleId, setDetalleId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [confirmarEstado, setConfirmarEstado] = useState(null);

  useEffect(() => { cargar(); }, [filtroNivel]);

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

  // Aplicar filtro de estado localmente
  const clientesFiltrados = clientes.filter(c => {
    if (filtroEstado === 'activo') return c.activo === true;
    if (filtroEstado === 'inactivo') return c.activo === false;
    return true;
  });

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    cargar();
  };

  const verDetalle = async (id) => {
    try {
      const res = await adminService.detalleCliente(id);
      if (res.success) {
        setDetalle(res.data);
        setDetalleId(id);
      }
    } catch (err) {
      mostrarMensaje('danger', 'Error al cargar detalle');
    }
  };

  const handleCambiarEstado = async (id, activoActual) => {
    try {
      const res = await adminService.cambiarEstadoCliente(id, !activoActual);
      if (res.success) {
        mostrarMensaje('success', res.message);
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    } finally {
      setConfirmarEstado(null);
    }
  };

  return (
    <div>
      <h3 className="mb-1">Clientes</h3>
      <p className="text-muted small mb-3">Gestion completa de la base de clientes</p>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Filtros */}
      <div className="card-florycell p-3 mb-3">
        <form onSubmit={handleBuscar} className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-bold">Buscar</label>
            <input className="form-control" placeholder="Nombre, email o telefono..."
                   value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-bold">Nivel</label>
            <select className="form-select" value={filtroNivel}
                    onChange={(e) => setFiltroNivel(e.target.value)}>
              <option value="">Todos</option>
              <option value="Bronce">Bronce</option>
              <option value="Plata">Plata</option>
              <option value="Oro">Oro</option>
              <option value="Platino">Platino</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-bold">Estado</label>
            <select className="form-select" value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="">Todos</option>
              <option value="activo">Activos</option>
              <option value="inactivo">Inactivos</option>
            </select>
          </div>
          <div className="col-md-2">
            <button type="submit" className="btn btn-florycell w-100">
              <i className="bi bi-search"></i> Buscar
            </button>
          </div>
          <div className="col-md-1">
            <button type="button" className="btn btn-outline-secondary w-100"
                    onClick={() => { setBusqueda(''); setFiltroNivel(''); setFiltroEstado(''); cargar(); }}>
              <i className="bi bi-x"></i>
            </button>
          </div>
        </form>
      </div>

      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Cliente</th>
                  <th>Email / Telefono</th>
                  <th>Nivel</th>
                  <th className="text-end">Puntos</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.map(c => (
                  <tr key={c.id} className={!c.activo ? 'text-muted' : ''}>
                    <td>
                      <div className="fw-bold">{c.nombre_completo || `${c.nombre || ''} ${c.apellido || ''}`.trim()}</div>
                      <small className="text-muted">
                        {c.fecha_registro
                          ? `Desde ${new Date(c.fecha_registro).toLocaleDateString('es-ES')}`
                          : 'Cliente'}
                      </small>
                    </td>
                    <td className="small">
                      {c.email}<br/>
                      <span className="text-muted">{c.telefono}</span>
                    </td>
                    <td>
                      <span className={`badge bg-${COLORES_NIVEL[c.nivel_lealtad] || 'secondary'}`}>
                        {c.nivel_lealtad}
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="fw-bold text-success">{c.puntos_actuales}</div>
                      <small className="text-muted">{c.puntos_totales_historicos} hist</small>
                    </td>
                    <td>
                      {c.activo ? (
                        <span className="badge bg-success">Activo</span>
                      ) : (
                        <span className="badge bg-secondary">Inactivo</span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button className="btn btn-outline-info" onClick={() => verDetalle(c.id)}
                                title="Ver detalle">
                          <i className="bi bi-eye"></i>
                        </button>
                        <button className="btn btn-outline-primary" onClick={() => setEditando(c)}
                                title="Editar">
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button className={`btn btn-outline-${c.activo ? 'danger' : 'success'}`}
                                onClick={() => setConfirmarEstado(c)}
                                title={c.activo ? 'Desactivar' : 'Activar'}>
                          <i className={`bi bi-${c.activo ? 'pause-fill' : 'play-fill'}`}></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {clientes.length === 0 && (
              <p className="text-center text-muted py-4 mb-0">No hay clientes que mostrar</p>
            )}
          </div>
        </div>
      )}

      {/* Modal detalle */}
      {detalle && (
        <div className="modal show d-block" style={{background: 'rgba(0,0,0,0.5)'}}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-person-fill"></i> {detalle.cliente.nombre} {detalle.cliente.apellido}
                </h5>
                <button className="btn-close" onClick={() => { setDetalle(null); setDetalleId(null); }}></button>
              </div>
              <div className="modal-body">
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <small className="text-muted">Email</small>
                    <div>{detalle.cliente.email}</div>
                  </div>
                  <div className="col-md-6">
                    <small className="text-muted">Telefono</small>
                    <div>{detalle.cliente.telefono}</div>
                  </div>
                  <div className="col-md-4">
                    <small className="text-muted">Puntos actuales</small>
                    <div className="fw-bold text-success">{detalle.cliente.puntos_actuales}</div>
                  </div>
                  <div className="col-md-4">
                    <small className="text-muted">Total transacciones</small>
                    <div className="fw-bold">{detalle.estadisticas?.total_transacciones || 0}</div>
                  </div>
                  <div className="col-md-4">
                    <small className="text-muted">Total gastado</small>
                    <div className="fw-bold">Q {detalle.estadisticas?.total_gastado || 0}</div>
                  </div>
                </div>
                {detalle.dispositivos?.length > 0 && (
                  <>
                    <h6 className="mt-3">Dispositivos ({detalle.dispositivos.length})</h6>
                    <ul className="small mb-3">
                      {detalle.dispositivos.map(d => (
                        <li key={d.id}>{d.marca} {d.modelo} - {d.color}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar */}
      {editando && (
        <ModalEditarCliente cliente={editando} onClose={() => setEditando(null)}
          onSuccess={(msg) => { mostrarMensaje('success', msg); cargar(); setEditando(null); }} />
      )}

      {/* Modal confirmar estado */}
      {confirmarEstado && (
        <div className="modal show d-block" style={{background: 'rgba(0,0,0,0.5)'}}>
          <div className="modal-dialog modal-sm">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title">
                  {confirmarEstado.activo ? 'Desactivar' : 'Activar'} cliente
                </h6>
                <button className="btn-close" onClick={() => setConfirmarEstado(null)}></button>
              </div>
              <div className="modal-body">
                <p className="mb-2">
                  Seguro que quieres {confirmarEstado.activo ? 'desactivar' : 'activar'} a
                  {' '}<strong>{confirmarEstado.nombre} {confirmarEstado.apellido}</strong>?
                </p>
                {confirmarEstado.activo && (
                  <div className="alert alert-warning small mb-0">
                    El cliente no podra iniciar sesion. Sus datos historicos se conservan.
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setConfirmarEstado(null)}>
                  Cancelar
                </button>
                <button className={`btn btn-${confirmarEstado.activo ? 'danger' : 'success'}`}
                        onClick={() => handleCambiarEstado(confirmarEstado.id, confirmarEstado.activo)}>
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ModalEditarCliente({ cliente, onClose, onSuccess }) {
  const [datos, setDatos] = useState({
    nombre: cliente.nombre || '',
    apellido: cliente.apellido || '',
    email: cliente.email || '',
    telefono: cliente.telefono || '',
    fecha_nacimiento: cliente.fecha_nacimiento ? cliente.fecha_nacimiento.slice(0, 10) : ''
  });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const res = await adminService.actualizarCliente(cliente.id, datos);
      if (res.success) onSuccess(res.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal show d-block" style={{background: 'rgba(0,0,0,0.5)'}}>
      <div className="modal-dialog">
        <div className="modal-content">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title">
                <i className="bi bi-pencil-square"></i> Editar cliente
              </h5>
              <button type="button" className="btn-close" onClick={onClose}></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Nombre</label>
                  <input type="text" className="form-control" required
                         value={datos.nombre}
                         onChange={(e) => setDatos({...datos, nombre: e.target.value})} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Apellido</label>
                  <input type="text" className="form-control" required
                         value={datos.apellido}
                         onChange={(e) => setDatos({...datos, apellido: e.target.value})} />
                </div>
                <div className="col-md-7">
                  <label className="form-label small fw-bold">Email</label>
                  <input type="email" className="form-control" required
                         value={datos.email}
                         onChange={(e) => setDatos({...datos, email: e.target.value})} />
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-bold">Telefono</label>
                  <input type="tel" className="form-control" required
                         value={datos.telefono}
                         onChange={(e) => setDatos({...datos, telefono: e.target.value})} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Fecha nacimiento</label>
                  <input type="date" className="form-control"
                         value={datos.fecha_nacimiento}
                         onChange={(e) => setDatos({...datos, fecha_nacimiento: e.target.value})} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn btn-florycell" disabled={enviando}>
                {enviando ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
