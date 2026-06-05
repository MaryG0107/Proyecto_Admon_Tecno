import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

const ESTADO_COLORES = {
  'pendiente': { bg: 'success', label: 'PENDIENTE' },
  'usado': { bg: 'secondary', label: 'USADO' },
  'expirado': { bg: 'warning', label: 'EXPIRADO' },
  'cancelado': { bg: 'danger', label: 'CANCELADO' }
};

const TIPO_ICONOS = {
  'descuento_porcentaje': 'bi-percent',
  'producto_gratis': 'bi-box-seam',
  'servicio_gratis': 'bi-tools'
};

export default function CanjesAdmin() {
  const [canjes, setCanjes] = useState([]);
  const [stats, setStats] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [mensaje, setMensaje] = useState(null);

  // Validador rapido por codigo
  const [codigoInput, setCodigoInput] = useState('');
  const [canjeEncontrado, setCanjeEncontrado] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState('');

  // Modal de cancelar
  const [cancelando, setCancelando] = useState(null);
  const [motivoCancel, setMotivoCancel] = useState('');

  useEffect(() => { cargar(); }, [filtroEstado]);

  const cargar = async () => {
    setCargando(true);
    try {
      const params = {};
      if (filtroEstado) params.estado = filtroEstado;
      if (busqueda) params.busqueda = busqueda;
      const res = await adminService.canjes(params);
      if (res.success) {
        setCanjes(res.data);
        setStats(res.stats);
      }
    } finally {
      setCargando(false);
    }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 5000);
  };

  const buscarPorCodigo = async (e) => {
    e?.preventDefault();
    if (!codigoInput.trim()) return;
    setBuscando(true);
    setErrorBusqueda('');
    setCanjeEncontrado(null);
    try {
      const res = await adminService.buscarCanje(codigoInput.trim().toUpperCase());
      if (res.success) {
        setCanjeEncontrado(res.data);
      }
    } catch (err) {
      setErrorBusqueda(err.response?.data?.message || 'No se encontro el canje');
    } finally {
      setBuscando(false);
    }
  };

  const validarCanje = async (id) => {
    try {
      const res = await adminService.validarCanje(id);
      if (res.success) {
        mostrarMensaje('success', res.message);
        setCanjeEncontrado(null);
        setCodigoInput('');
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al validar');
    }
  };

  const confirmarCancelacion = async () => {
    if (!cancelando) return;
    try {
      const res = await adminService.cancelarCanje(cancelando.id, motivoCancel);
      if (res.success) {
        mostrarMensaje('success', res.message);
        setCancelando(null);
        setMotivoCancel('');
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    }
  };

  const calcularDiasRestantes = (expiracion) => {
    const dias = Math.ceil((new Date(expiracion) - new Date()) / (1000 * 60 * 60 * 24));
    return dias;
  };

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <h3 className="mb-1">Validación de Canjes</h3>
          <p className="text-muted small mb-0">
            Valida que canjes presentan los clientes y márcalos como usados
          </p>
        </div>
        <button className="btn btn-sm btn-outline-primary" onClick={cargar}>
          <i className="bi bi-arrow-clockwise"></i> Actualizar
        </button>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible scale-in`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* KPIs */}
      {stats && (
        <div className="row g-2 mb-3">
          <div className="col-md-3 col-6 fade-in-up-1">
            <div className="card-florycell p-3 text-center">
              <div className="fw-bold" style={{ fontSize: '1.8rem' }}>{stats.total || 0}</div>
              <small className="text-muted">Total canjes</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-2">
            <div className="card-florycell p-3 text-center"
                 style={{ borderLeft: '4px solid #28a745' }}>
              <div className="fw-bold text-success" style={{ fontSize: '1.8rem' }}>
                {stats.pendientes || 0}
              </div>
              <small className="text-muted">⏰ Pendientes</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-3">
            <div className="card-florycell p-3 text-center">
              <div className="fw-bold text-secondary" style={{ fontSize: '1.8rem' }}>
                {stats.usados || 0}
              </div>
              <small className="text-muted">✅ Usados</small>
            </div>
          </div>
          <div className="col-md-3 col-6 fade-in-up-4">
            <div className="card-florycell p-3 text-center">
              <div className="fw-bold text-info" style={{ fontSize: '1.4rem' }}>
                {(stats.puntos_total_usados || 0).toLocaleString()}
              </div>
              <small className="text-muted">Puntos canjeados</small>
            </div>
          </div>
        </div>
      )}

      {/* Validador rápido por código */}
      <div className="card-florycell p-3 mb-3" style={{
        background: 'linear-gradient(135deg, #1A2E4A 0%, #2c4870 100%)',
        color: 'white'
      }}>
        <h6 className="mb-3">
          <i className="bi bi-upc-scan"></i> Validar canje por código
        </h6>
        <form onSubmit={buscarPorCodigo} className="row g-2 align-items-center">
          <div className="col-md-8">
            <input className="form-control codigo-input"
                   placeholder="CNJ-XXXXXXXX-XXXX"
                   value={codigoInput}
                   onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                   autoFocus />
          </div>
          <div className="col-md-4">
            <button type="submit" className="btn btn-warning w-100"
                    disabled={buscando || !codigoInput.trim()}>
              {buscando ? (
                <><span className="spinner-border spinner-border-sm"></span> Buscando...</>
              ) : (
                <><i className="bi bi-search"></i> Buscar canje</>
              )}
            </button>
          </div>
        </form>
        <small className="opacity-75 mt-2 d-block">
          Pide al cliente el código de su canje. Lo encuentra en su pantalla de "Mis canjes".
        </small>
      </div>

      {/* Resultado de búsqueda */}
      {errorBusqueda && (
        <div className="alert alert-danger canje-resultado">
          <i className="bi bi-x-circle-fill"></i> {errorBusqueda}
        </div>
      )}

      {canjeEncontrado && (
        <div className="card-florycell p-4 mb-3 canje-resultado"
             style={{ borderLeft: '5px solid #28a745' }}>
          <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
            <div>
              <h5 className="mb-1">
                <i className={`bi ${TIPO_ICONOS[canjeEncontrado.recompensa_tipo] || 'bi-gift'} text-success`}></i>
                {' '}{canjeEncontrado.recompensa_nombre}
              </h5>
              <p className="text-muted small mb-0">{canjeEncontrado.recompensa_descripcion}</p>
            </div>
            <span className={`badge bg-${ESTADO_COLORES[canjeEncontrado.estado]?.bg || 'secondary'}`}
                  style={{ fontSize: '1rem' }}>
              {ESTADO_COLORES[canjeEncontrado.estado]?.label}
            </span>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <small className="text-muted">Cliente</small>
              <div className="fw-bold">{canjeEncontrado.cliente_nombre}</div>
              <small>📞 {canjeEncontrado.cliente_telefono}</small>
            </div>
            <div className="col-md-6">
              <small className="text-muted">Nivel</small>
              <div>
                <span className="badge bg-warning text-dark">
                  <i className="bi bi-award-fill"></i> {canjeEncontrado.nivel_lealtad}
                </span>
              </div>
            </div>
            <div className="col-md-4">
              <small className="text-muted">Código</small>
              <div className="fw-bold" style={{ fontFamily: 'monospace' }}>
                {canjeEncontrado.codigo_canje}
              </div>
            </div>
            <div className="col-md-4">
              <small className="text-muted">Puntos usados</small>
              <div className="fw-bold text-danger">-{canjeEncontrado.puntos_usados} pts</div>
            </div>
            <div className="col-md-4">
              <small className="text-muted">Vence</small>
              <div className="fw-bold">
                {new Date(canjeEncontrado.fecha_expiracion).toLocaleDateString('es-ES')}
                {' '}
                {canjeEncontrado.estado === 'pendiente' && (
                  <small className={`badge bg-${calcularDiasRestantes(canjeEncontrado.fecha_expiracion) <= 7 ? 'warning' : 'info'} text-dark ms-1`}>
                    {calcularDiasRestantes(canjeEncontrado.fecha_expiracion)} dias
                  </small>
                )}
              </div>
            </div>
          </div>

          {canjeEncontrado.recompensa_tipo === 'descuento_porcentaje' && (
            <div className="alert alert-info">
              <strong><i className="bi bi-info-circle"></i> Tipo:</strong> Descuento del
              <strong> {canjeEncontrado.valor_descuento}%</strong> en su próxima compra.
              Aplicar el descuento al total y luego marcar como usado.
            </div>
          )}

          {canjeEncontrado.estado === 'pendiente' ? (
            <div className="d-flex gap-2">
              <button className="btn btn-success btn-lg flex-fill"
                      onClick={() => validarCanje(canjeEncontrado.id)}>
                <i className="bi bi-check-circle-fill"></i> VALIDAR Y MARCAR COMO USADO
              </button>
              <button className="btn btn-outline-danger"
                      onClick={() => setCancelando(canjeEncontrado)}>
                <i className="bi bi-x-circle"></i> Cancelar canje
              </button>
            </div>
          ) : (
            <div className="alert alert-warning mb-0">
              <i className="bi bi-exclamation-triangle-fill"></i> Este canje
              {canjeEncontrado.estado === 'usado' && (
                <> ya fue usado el <strong>{new Date(canjeEncontrado.fecha_uso).toLocaleString('es-ES')}</strong>.
                No se puede usar de nuevo.</>
              )}
              {canjeEncontrado.estado === 'expirado' && <> ya expiró y no puede usarse.</>}
              {canjeEncontrado.estado === 'cancelado' && <> fue cancelado.</>}
            </div>
          )}
        </div>
      )}

      {/* Lista de todos los canjes */}
      <div className="card-florycell">
        <div className="p-3 border-bottom">
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <h6 className="mb-0 me-auto">
              <i className="bi bi-list-ul"></i> Lista de canjes
            </h6>
            <select className="form-select form-select-sm" style={{ maxWidth: 180 }}
                    value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="">Todos los estados</option>
              <option value="pendiente">⏰ Pendientes</option>
              <option value="usado">✅ Usados</option>
              <option value="expirado">⌛ Expirados</option>
              <option value="cancelado">❌ Cancelados</option>
            </select>
            <input className="form-control form-control-sm" style={{ maxWidth: 250 }}
                   placeholder="Buscar cliente o codigo..."
                   value={busqueda}
                   onChange={(e) => setBusqueda(e.target.value)}
                   onKeyDown={(e) => e.key === 'Enter' && cargar()} />
            <button className="btn btn-sm btn-outline-primary" onClick={cargar}>
              <i className="bi bi-search"></i>
            </button>
          </div>
        </div>

        {cargando ? <Loader /> : (
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Recompensa</th>
                  <th className="text-end">Puntos</th>
                  <th>Fecha canje</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {canjes.map(c => {
                  const esPendiente = c.estado === 'pendiente';
                  const expirado = new Date(c.fecha_expiracion) < new Date();
                  return (
                    <tr key={c.id}>
                      <td>
                        <code style={{
                          background: '#f0f0f0', padding: '2px 6px',
                          borderRadius: 4, fontSize: '0.8rem'
                        }}>
                          {c.codigo_canje}
                        </code>
                      </td>
                      <td className="small">
                        <div className="fw-bold">{c.cliente_nombre}</div>
                        <small className="text-muted">📞 {c.cliente_telefono}</small>
                      </td>
                      <td className="small">
                        <div className="fw-bold">{c.recompensa_nombre}</div>
                        <small className="text-muted">
                          <i className={`bi ${TIPO_ICONOS[c.recompensa_tipo] || 'bi-gift'}`}></i>
                          {' '}{c.recompensa_tipo?.replace('_', ' ')}
                        </small>
                      </td>
                      <td className="text-end fw-bold">{c.puntos_usados}</td>
                      <td className="small">
                        {new Date(c.fecha_canje).toLocaleDateString('es-ES', {
                          day: '2-digit', month: 'short'
                        })}
                      </td>
                      <td>
                        <span className={`badge bg-${ESTADO_COLORES[c.estado]?.bg || 'secondary'}`}>
                          {expirado && c.estado === 'pendiente'
                            ? 'EXPIRADO'
                            : ESTADO_COLORES[c.estado]?.label}
                        </span>
                      </td>
                      <td className="text-end">
                        {esPendiente && !expirado && (
                          <div className="btn-group btn-group-sm">
                            <button className="btn btn-outline-success"
                                    onClick={() => validarCanje(c.id)}
                                    title="Validar y marcar como usado">
                              <i className="bi bi-check-circle-fill"></i>
                            </button>
                            <button className="btn btn-outline-danger"
                                    onClick={() => setCancelando(c)}
                                    title="Cancelar (devuelve puntos)">
                              <i className="bi bi-x-circle"></i>
                            </button>
                          </div>
                        )}
                        {c.estado === 'usado' && c.usado_por && (
                          <small className="text-muted">por {c.usado_por}</small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {canjes.length === 0 && (
              <p className="text-center text-muted py-5 mb-0">
                <i className="bi bi-ticket-perforated" style={{ fontSize: '3rem' }}></i>
                <br />No hay canjes que mostrar
              </p>
            )}
          </div>
        )}
      </div>

      {/* Modal cancelar canje */}
      {cancelando && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content scale-in">
              <div className="modal-header">
                <h5 className="modal-title">Cancelar canje</h5>
                <button className="btn-close" onClick={() => setCancelando(null)}></button>
              </div>
              <div className="modal-body">
                <div className="alert alert-warning">
                  <i className="bi bi-exclamation-triangle-fill"></i>
                  Esto devolvera <strong>{cancelando.puntos_usados} puntos</strong> al cliente
                  <strong> {cancelando.cliente_nombre}</strong>.
                </div>
                <label className="form-label small fw-bold">Motivo (opcional)</label>
                <textarea className="form-control" rows="3"
                          placeholder="Ej: Cliente cambio de opinion, recompensa agotada, error..."
                          value={motivoCancel}
                          onChange={(e) => setMotivoCancel(e.target.value)}></textarea>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setCancelando(null)}>
                  No cancelar
                </button>
                <button className="btn btn-danger" onClick={confirmarCancelacion}>
                  <i className="bi bi-x-circle"></i> Confirmar cancelacion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
