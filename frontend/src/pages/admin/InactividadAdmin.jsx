import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import Loader from '../../components/Loader';

const ESTADO_INFO = {
  'activo': { color: 'success', label: 'Activo', icon: 'check-circle-fill',
              descripcion: 'Cliente activo (acceso en los ultimos 30 dias)' },
  'en_riesgo': { color: 'warning', label: 'En riesgo', icon: 'exclamation-triangle-fill',
                 descripcion: 'Sin actividad de 30 a 90 dias - Riesgo de churn' },
  'inactivo': { color: 'orange', label: 'Inactivo', icon: 'moon-fill',
                descripcion: 'Sin actividad de 90 a 180 dias' },
  'muy_inactivo': { color: 'danger', label: 'Muy inactivo', icon: 'x-circle-fill',
                    descripcion: 'Sin actividad por mas de 180 dias - Pierde beneficios' },
  'bloqueado': { color: 'dark', label: 'Bloqueado', icon: 'lock-fill',
                 descripcion: 'Cliente bloqueado por el administrador' }
};

export default function InactividadAdmin() {
  const [data, setData] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState('');
  const [mensaje, setMensaje] = useState(null);
  const [enviandoMasivo, setEnviandoMasivo] = useState(false);

  // Modal notificacion
  const [notificandoA, setNotificandoA] = useState(null);
  const [tituloNotif, setTituloNotif] = useState('');
  const [mensajeNotif, setMensajeNotif] = useState('');

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await adminService.clientesInactividad();
      if (res.success) {
        setData(res.data);
        setResumen(res.resumen);
      }
    } finally { setCargando(false); }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const abrirNotificacion = (cliente) => {
    setNotificandoA(cliente);
    setTituloNotif('Te extranamos!');
    setMensajeNotif(`Hola ${cliente.nombre}, hace tiempo que no te vemos en Florycell. Vuelve y aprovecha tus ${cliente.puntos_actuales} puntos antes de que tu nivel ${cliente.nivel_lealtad} caduque.`);
  };

  const notificarTodosInactivos = async () => {
    if (!confirm('Se enviara notificacion automatica a todos los clientes inactivos (en_riesgo, inactivo, muy_inactivo) que no hayan recibido en los ultimos 7 dias. Continuar?')) return;
    setEnviandoMasivo(true);
    try {
      const res = await adminService.notificarInactivos();
      if (res.success) {
        mostrarMensaje('success', res.message);
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    } finally {
      setEnviandoMasivo(false);
    }
  };

  const enviarNotificacion = async () => {
    if (!notificandoA) return;
    try {
      const res = await adminService.notificarCliente(notificandoA.id, {
        titulo: tituloNotif,
        mensaje: mensajeNotif,
        tipo: 'inactividad',
        icono: 'heart-fill',
        color: 'danger'
      });
      if (res.success) {
        mostrarMensaje('success', res.message);
        setNotificandoA(null);
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error');
    }
  };

  const filtrados = filtro ? data.filter(c => c.estado_actividad === filtro) : data;

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <h3 className="mb-1">
            <i className="bi bi-clock-history text-warning"></i> Inactividad de clientes
          </h3>
          <p className="text-muted small mb-0">
            Identifica clientes inactivos y reactivalos con notificaciones personalizadas
          </p>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-sm btn-warning" onClick={notificarTodosInactivos}
                  disabled={enviandoMasivo}>
            <i className="bi bi-megaphone-fill"></i>
            {' '}{enviandoMasivo ? 'Enviando...' : 'Notificar a todos los inactivos'}
          </button>
          <button className="btn btn-sm btn-outline-primary" onClick={cargar}>
            <i className="bi bi-arrow-clockwise"></i> Actualizar
          </button>
        </div>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible scale-in`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Resumen por estado */}
      {resumen && (
        <div className="row g-2 mb-3">
          {[
            { id: 'activo', key: 'activos', gradient: 'success' },
            { id: 'en_riesgo', key: 'en_riesgo', gradient: 'warning' },
            { id: 'inactivo', key: 'inactivos', gradient: 'accent' },
            { id: 'muy_inactivo', key: 'muy_inactivos', gradient: 'pink' },
            { id: 'bloqueado', key: 'bloqueados', gradient: 'primary' }
          ].map((e, i) => {
            const info = ESTADO_INFO[e.id];
            const count = resumen[e.key] || 0;
            return (
              <div key={e.id} className={`col-md col-6 fade-in-up-${i + 1}`}>
                <div className={`kpi-card-v4 hoverable ${filtro === e.id ? 'border-3 border-primary' : ''}`}
                     onClick={() => setFiltro(filtro === e.id ? '' : e.id)}
                     style={{ cursor: 'pointer' }}>
                  <div className={`kpi-icon kpi-gradient-${e.gradient}`}>
                    <i className={`bi bi-${info.icon}`}></i>
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{count}</div>
                  <small className="text-muted">{info.label}</small>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Info de pérdida de beneficios */}
      <div className="info-box info-box-warning mb-3">
        <h6 className="fw-bold mb-2">
          <i className="bi bi-info-circle-fill text-warning"></i> Politica de inactividad
        </h6>
        <div className="small">
          <div><strong>30-90 dias inactivo (En riesgo):</strong> Cliente recibe notificacion de retorno</div>
          <div><strong>90-180 dias (Inactivo):</strong> Pierde acceso a beneficios exclusivos del nivel</div>
          <div><strong>180+ dias (Muy inactivo):</strong> Posible baja de nivel de lealtad</div>
        </div>
      </div>

      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
            <h6 className="mb-0">
              {filtro ? ESTADO_INFO[filtro]?.label : 'Todos los clientes'}
              {' '}<span className="badge bg-light text-dark">{filtrados.length}</span>
            </h6>
            {filtro && (
              <button className="btn btn-sm btn-outline-secondary" onClick={() => setFiltro('')}>
                <i className="bi bi-x"></i> Limpiar filtro
              </button>
            )}
          </div>

          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Cliente</th>
                  <th>Nivel</th>
                  <th className="text-end">Puntos</th>
                  <th>Ultima actividad</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(c => {
                  const info = ESTADO_INFO[c.estado_actividad];
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="fw-bold">{c.nombre} {c.apellido}</div>
                        <small className="text-muted">{c.email}</small>
                      </td>
                      <td>
                        <span className="badge bg-warning text-dark">{c.nivel_lealtad}</span>
                      </td>
                      <td className="text-end fw-bold text-success">{c.puntos_actuales}</td>
                      <td className="small">
                        {new Date(c.ultima_actividad).toLocaleDateString('es-ES', {
                          day: '2-digit', month: 'short', year: 'numeric'
                        })}
                        <br />
                        <small className="text-muted">Hace {c.dias_inactivo} dias</small>
                      </td>
                      <td>
                        <span className={`estado-${c.estado_actividad}`}
                              style={{ padding: '4px 10px', borderRadius: 100, fontSize: '0.8rem', fontWeight: 'bold' }}>
                          <i className={`bi bi-${info.icon}`}></i> {info.label}
                        </span>
                      </td>
                      <td className="text-end">
                        {c.estado_actividad !== 'activo' && (
                          <button className="btn btn-sm btn-outline-warning"
                                  onClick={() => abrirNotificacion(c)}
                                  title="Enviar notificacion de retorno">
                            <i className="bi bi-bell-fill"></i> Notificar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtrados.length === 0 && (
              <p className="text-center text-muted py-4 mb-0">
                No hay clientes en esta categoria
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal de notificación */}
      {notificandoA && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content scale-in">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-bell-fill text-warning"></i> Notificar al cliente
                </h5>
                <button className="btn-close" onClick={() => setNotificandoA(null)}></button>
              </div>
              <div className="modal-body">
                <div className="alert alert-light">
                  <strong>{notificandoA.nombre} {notificandoA.apellido}</strong><br />
                  <small className="text-muted">{notificandoA.email}</small>
                </div>

                <label className="form-label small fw-bold">Titulo</label>
                <input className="form-control mb-3"
                       value={tituloNotif}
                       onChange={(e) => setTituloNotif(e.target.value)} />

                <label className="form-label small fw-bold">Mensaje</label>
                <textarea className="form-control mb-2" rows="4"
                          value={mensajeNotif}
                          onChange={(e) => setMensajeNotif(e.target.value)}></textarea>

                <small className="text-muted">
                  <i className="bi bi-info-circle"></i> El cliente vera esta notificacion en su panel
                </small>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setNotificandoA(null)}>
                  Cancelar
                </button>
                <button className="btn btn-florycell" onClick={enviarNotificacion}>
                  <i className="bi bi-send"></i> Enviar notificacion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
