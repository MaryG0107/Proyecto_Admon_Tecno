import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

const TIPOS = {
  'descuento_porcentaje': { label: 'Descuento %', icon: 'bi-percent', color: 'success' },
  'producto_gratis': { label: 'Producto gratis', icon: 'bi-box-seam', color: 'primary' },
  'servicio_gratis': { label: 'Servicio gratis', icon: 'bi-tools', color: 'warning' }
};

export default function RecompensasAdmin() {
  const [recompensas, setRecompensas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [confirmar, setConfirmar] = useState(null);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await adminService.recompensasAdmin();
      if (res.success) setRecompensas(res.data);
    } finally { setCargando(false); }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const handleCambiarEstado = async (id, activoActual) => {
    try {
      const res = await adminService.cambiarEstadoRecompensa(id, !activoActual);
      if (res.success) {
        mostrarMensaje('success', res.message);
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    } finally {
      setConfirmar(null);
    }
  };

  const stats = {
    total: recompensas.length,
    activas: recompensas.filter(r => r.activo).length,
    canjeadas: recompensas.reduce((s, r) => s + parseInt(r.veces_canjeada || 0), 0),
    masPopular: recompensas.length > 0
      ? recompensas.reduce((max, r) =>
          parseInt(r.veces_canjeada || 0) > parseInt(max.veces_canjeada || 0) ? r : max, recompensas[0])
      : null
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 className="mb-1">Catálogo de recompensas</h3>
          <p className="text-muted small mb-0">Gestiona las recompensas que los clientes pueden canjear con sus puntos</p>
        </div>
        <button className="btn btn-florycell-accent" onClick={() => setModal('crear')}>
          <i className="bi bi-plus-lg"></i> Nueva recompensa
        </button>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* KPIs */}
      <div className="row g-2 mb-3">
        <div className="col-md-3 col-6">
          <div className="card-florycell p-3 text-center">
            <div className="fw-bold" style={{fontSize: '1.5rem'}}>{stats.total}</div>
            <small className="text-muted">Total</small>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="card-florycell p-3 text-center">
            <div className="fw-bold text-success" style={{fontSize: '1.5rem'}}>{stats.activas}</div>
            <small className="text-muted">Activas</small>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="card-florycell p-3 text-center">
            <div className="fw-bold text-info" style={{fontSize: '1.5rem'}}>{stats.canjeadas}</div>
            <small className="text-muted">Veces canjeadas</small>
          </div>
        </div>
        <div className="col-md-3 col-6">
          <div className="card-florycell p-3 text-center">
            <div className="fw-bold text-warning small">
              {stats.masPopular?.nombre || 'N/A'}
            </div>
            <small className="text-muted">🏆 Más popular</small>
          </div>
        </div>
      </div>

      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Recompensa</th>
                  <th>Tipo</th>
                  <th className="text-end">Puntos</th>
                  <th className="text-end">Stock</th>
                  <th className="text-end">Canjeadas</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {recompensas.map(r => {
                  const tipoInfo = TIPOS[r.tipo] || { label: r.tipo, icon: 'bi-gift', color: 'secondary' };
                  return (
                    <tr key={r.id} className={!r.activo ? 'text-muted' : ''}>
                      <td>
                        <div className="fw-bold">{r.nombre}</div>
                        <small className="text-muted">{r.descripcion}</small>
                      </td>
                      <td>
                        <span className={`badge bg-${tipoInfo.color}`}>
                          <i className={`bi ${tipoInfo.icon}`}></i> {tipoInfo.label}
                        </span>
                        {r.valor_descuento && (
                          <div className="small text-muted mt-1">{r.valor_descuento}%</div>
                        )}
                      </td>
                      <td className="text-end fw-bold">{r.puntos_requeridos}</td>
                      <td className="text-end">
                        {r.stock_disponible === -1 ? (
                          <small className="text-muted">∞</small>
                        ) : r.stock_disponible <= 5 ? (
                          <span className="badge bg-danger">{r.stock_disponible}</span>
                        ) : (
                          r.stock_disponible
                        )}
                      </td>
                      <td className="text-end">
                        <span className="badge bg-light text-dark">{r.veces_canjeada || 0}</span>
                      </td>
                      <td>
                        {r.activo ? (
                          <span className="badge bg-success">Activa</span>
                        ) : (
                          <span className="badge bg-secondary">Inactiva</span>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-outline-primary" onClick={() => setModal({...r})}
                                  title="Editar">
                            <i className="bi bi-pencil"></i>
                          </button>
                          <button className={`btn btn-outline-${r.activo ? 'danger' : 'success'}`}
                                  onClick={() => setConfirmar(r)}
                                  title={r.activo ? 'Desactivar' : 'Activar'}>
                            <i className={`bi bi-${r.activo ? 'pause-fill' : 'play-fill'}`}></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {recompensas.length === 0 && (
              <p className="text-center text-muted py-4 mb-0">No hay recompensas creadas</p>
            )}
          </div>
        </div>
      )}

      {modal && (
        <ModalRecompensa modal={modal} onClose={() => setModal(null)}
          onSuccess={(msg) => { mostrarMensaje('success', msg); cargar(); setModal(null); }} />
      )}

      {confirmar && (
        <div className="modal show d-block" style={{background: 'rgba(0,0,0,0.5)'}}>
          <div className="modal-dialog modal-sm">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title">
                  {confirmar.activo ? 'Desactivar' : 'Activar'} recompensa
                </h6>
                <button className="btn-close" onClick={() => setConfirmar(null)}></button>
              </div>
              <div className="modal-body">
                <p>
                  Seguro que quieres {confirmar.activo ? 'desactivar' : 'activar'}
                  {' '}<strong>{confirmar.nombre}</strong>?
                </p>
                {confirmar.activo && (
                  <div className="alert alert-warning small mb-0">
                    Los clientes ya no podrán canjearla. Los canjes ya hechos se mantienen.
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setConfirmar(null)}>Cancelar</button>
                <button className={`btn btn-${confirmar.activo ? 'danger' : 'success'}`}
                        onClick={() => handleCambiarEstado(confirmar.id, confirmar.activo)}>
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

function ModalRecompensa({ modal, onClose, onSuccess }) {
  const esCrear = modal === 'crear';
  const [datos, setDatos] = useState(esCrear ? {
    nombre: '', descripcion: '', puntos_requeridos: 100,
    tipo: 'descuento_porcentaje', valor_descuento: 10, stock_disponible: -1
  } : {
    id: modal.id, nombre: modal.nombre, descripcion: modal.descripcion || '',
    puntos_requeridos: modal.puntos_requeridos, tipo: modal.tipo,
    valor_descuento: modal.valor_descuento || 0,
    stock_disponible: modal.stock_disponible
  });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const payload = {
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        puntos_requeridos: parseInt(datos.puntos_requeridos),
        tipo: datos.tipo,
        valor_descuento: datos.tipo === 'descuento_porcentaje' ? parseFloat(datos.valor_descuento) : null,
        stock_disponible: parseInt(datos.stock_disponible)
      };
      const res = esCrear
        ? await adminService.crearRecompensa(payload)
        : await adminService.actualizarRecompensa(datos.id, payload);
      if (res.success) onSuccess(res.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal show d-block" style={{background: 'rgba(0,0,0,0.5)'}}>
      <div className="modal-dialog modal-lg">
        <div className="modal-content">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title">
                <i className={`bi bi-${esCrear ? 'plus-circle' : 'pencil-square'}`}></i>
                {' '}{esCrear ? 'Nueva recompensa' : 'Editar recompensa'}
              </h5>
              <button type="button" className="btn-close" onClick={onClose}></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="mb-3">
                <label className="form-label small fw-bold">Tipo de recompensa</label>
                <div className="row g-2">
                  {Object.entries(TIPOS).map(([key, info]) => (
                    <div key={key} className="col-4">
                      <button type="button"
                              className={`btn w-100 ${datos.tipo === key ? 'btn-florycell' : 'btn-outline-secondary'}`}
                              onClick={() => setDatos({...datos, tipo: key})}>
                        <i className={`bi ${info.icon} d-block mb-1`}></i>
                        <small>{info.label}</small>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="row g-3">
                <div className="col-md-8">
                  <label className="form-label small fw-bold">Nombre</label>
                  <input type="text" className="form-control" required
                         value={datos.nombre}
                         onChange={(e) => setDatos({...datos, nombre: e.target.value})}
                         placeholder="Ej: 10% de descuento" />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-bold">Puntos requeridos</label>
                  <input type="number" className="form-control" required min="1"
                         value={datos.puntos_requeridos}
                         onChange={(e) => setDatos({...datos, puntos_requeridos: e.target.value})} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-bold">Descripción</label>
                  <textarea className="form-control" rows="2"
                            value={datos.descripcion}
                            onChange={(e) => setDatos({...datos, descripcion: e.target.value})}
                            placeholder="Descripción que verán los clientes..."></textarea>
                </div>

                {datos.tipo === 'descuento_porcentaje' && (
                  <div className="col-md-6">
                    <label className="form-label small fw-bold">Porcentaje de descuento</label>
                    <div className="input-group">
                      <input type="number" className="form-control" min="1" max="100" step="0.01"
                             value={datos.valor_descuento}
                             onChange={(e) => setDatos({...datos, valor_descuento: e.target.value})} />
                      <span className="input-group-text">%</span>
                    </div>
                  </div>
                )}

                <div className="col-md-6">
                  <label className="form-label small fw-bold">Stock disponible</label>
                  <div className="input-group">
                    <input type="number" className="form-control" min="-1"
                           value={datos.stock_disponible}
                           onChange={(e) => setDatos({...datos, stock_disponible: e.target.value})} />
                    <button type="button" className="btn btn-outline-secondary"
                            onClick={() => setDatos({...datos, stock_disponible: -1})}>
                      ∞ Ilimitado
                    </button>
                  </div>
                  <small className="text-muted">-1 = ilimitado</small>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn btn-florycell" disabled={enviando}>
                {enviando ? 'Guardando...' : (esCrear ? 'Crear recompensa' : 'Guardar cambios')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
