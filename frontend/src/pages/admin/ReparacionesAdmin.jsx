import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';

const ESTADOS = [
  { id: 'recibido', label: 'Recibido', icon: 'check-circle', color: 'info' },
  { id: 'diagnosticando', label: 'Diagnosticando', icon: 'search', color: 'info' },
  { id: 'en_reparacion', label: 'En reparacion', icon: 'tools', color: 'warning' },
  { id: 'esperando_repuesto', label: 'Esperando repuesto', icon: 'clock', color: 'danger' },
  { id: 'listo', label: 'Listo', icon: 'check-circle-fill', color: 'success' },
  { id: 'entregado', label: 'Entregado', icon: 'box-arrow-right', color: 'secondary' }
];

export default function ReparacionesAdmin() {
  const { usuario } = useAuth();
  const esTecnico = usuario?.rol === 'tecnico';
  const esAdminCompleto = usuario?.rol === 'administrador';

  const [reparaciones, setReparaciones] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroAsignacion, setFiltroAsignacion] = useState('');
  const [editando, setEditando] = useState(null);
  const [asignando, setAsignando] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  // Form de actualizacion
  const [nuevoEstado, setNuevoEstado] = useState('');
  const [notas, setNotas] = useState('');
  const [notificar, setNotificar] = useState(true);

  // Form de asignacion
  const [tecnicoSeleccionado, setTecnicoSeleccionado] = useState('');

  useEffect(() => { cargar(); }, [filtroEstado, filtroAsignacion]);

  const cargar = async () => {
    setCargando(true);
    try {
      const params = {};
      if (filtroEstado) params.estado_reparacion = filtroEstado;
      if (filtroAsignacion === 'sin_asignar') params.sin_asignar = 'true';

      const reqs = [adminService.reparaciones(params)];
      if (!esTecnico) reqs.push(adminService.listarTecnicos());

      const results = await Promise.all(reqs);
      if (results[0].success) setReparaciones(results[0].data);
      if (results[1]?.success) setTecnicos(results[1].data);
    } finally { setCargando(false); }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const abrirEditor = (rep) => {
    setEditando(rep);
    setNuevoEstado(rep.estado_reparacion || 'recibido');
    setNotas(rep.notas_tecnico || '');
    setNotificar(true);
  };

  const guardar = async () => {
    if (!editando || !nuevoEstado) return;
    try {
      const res = await adminService.actualizarReparacion(editando.id, {
        estado_reparacion: nuevoEstado,
        notas_tecnico: notas,
        notificar_cliente: notificar
      });
      if (res.success) {
        mostrarMensaje('success', res.message);
        setEditando(null);
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al actualizar');
    }
  };

  // Mensajes pre-armados segun estado
  const mensajesEstado = {
    'recibido': 'Tu dispositivo fue recibido en taller',
    'diagnosticando': 'Estamos revisando tu dispositivo',
    'en_reparacion': 'Tu dispositivo esta siendo reparado',
    'esperando_repuesto': 'Estamos esperando el repuesto necesario',
    'listo': 'Tu dispositivo esta listo para recoger en Florycell!',
    'entregado': 'Gracias por confiar en Florycell!'
  };

  const construirMensajeCliente = (rep, estado, nota) => {
    const base = mensajesEstado[estado] || 'Actualizacion de tu reparacion';
    let mensaje = `Hola ${rep.cliente.split(' ')[0]}! ${base}.`;
    if (rep.codigo_factura) mensaje += `\n\nReferencia: ${rep.codigo_factura}`;
    if (nota) mensaje += `\n\nDetalle: ${nota}`;
    mensaje += `\n\n- Florycell`;
    return mensaje;
  };

  const abrirWhatsApp = () => {
    if (!editando) return;
    const mensaje = construirMensajeCliente(editando, nuevoEstado, notas);
    // Limpiar telefono (quitar espacios, guiones, +)
    const tel = (editando.telefono || '').replace(/[\s\-\+\(\)]/g, '');
    // Asumir codigo de Guatemala si tiene 8 digitos
    const telConCodigo = tel.length === 8 ? '502' + tel : tel;
    window.open(`https://wa.me/${telConCodigo}?text=${encodeURIComponent(mensaje)}`, '_blank');
  };

  const abrirEmail = () => {
    if (!editando || !editando.email) return;
    const asunto = `Florycell: ${mensajesEstado[nuevoEstado] || 'Actualizacion de tu reparacion'}`;
    const cuerpo = construirMensajeCliente(editando, nuevoEstado, notas);
    window.open(`mailto:${editando.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`, '_blank');
  };

  const abrirAsignacion = (rep) => {
    setAsignando(rep);
    setTecnicoSeleccionado(rep.tecnico_id || '');
  };

  const asignarTecnico = async () => {
    if (!asignando || !tecnicoSeleccionado) return;
    try {
      const res = await adminService.asignarTecnico(asignando.id, parseInt(tecnicoSeleccionado));
      if (res.success) {
        mostrarMensaje('success', res.message);
        setAsignando(null);
        cargar();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al asignar');
    }
  };

  const stats = {
    total: reparaciones.length,
    pendientes: reparaciones.filter(r => !['listo', 'entregado'].includes(r.estado_reparacion)).length,
    listos: reparaciones.filter(r => r.estado_reparacion === 'listo').length,
    entregados: reparaciones.filter(r => r.estado_reparacion === 'entregado').length
  };

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <h3 className="mb-1">
            <i className="bi bi-tools text-warning"></i>
            {' '}{esTecnico ? 'Mis Reparaciones' : 'Reparaciones'}
          </h3>
          <p className="text-muted small mb-0">
            {esTecnico
              ? 'Gestiona las reparaciones que te han asignado y notifica al cliente'
              : 'Gestiona todas las reparaciones del taller. Puedes asignar tecnicos.'}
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
      <div className="row g-2 mb-3">
        <div className="col-md-3 col-6 fade-in-up-1">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-primary"><i className="bi bi-tools"></i></div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{stats.total}</div>
            <small className="text-muted">Total</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-2">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-warning"><i className="bi bi-clock"></i></div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-warning">
              {stats.pendientes}
            </div>
            <small className="text-muted">En proceso</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-3">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-success"><i className="bi bi-check-circle-fill"></i></div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-success">
              {stats.listos}
            </div>
            <small className="text-muted">Listos</small>
          </div>
        </div>
        <div className="col-md-3 col-6 fade-in-up-4">
          <div className="kpi-card-v4 hoverable">
            <div className="kpi-icon kpi-gradient-info"><i className="bi bi-box-arrow-right"></i></div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }} className="text-secondary">
              {stats.entregados}
            </div>
            <small className="text-muted">Entregados</small>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="card-florycell p-3 mb-3">
        <div className="d-flex gap-2 flex-wrap align-items-center mb-2">
          <small className="text-muted me-2">Estado:</small>
          <button className={`btn-rango ${!filtroEstado ? 'active' : ''}`}
                  onClick={() => setFiltroEstado('')}>Todos</button>
          {ESTADOS.map(e => (
            <button key={e.id}
                    className={`btn-rango ${filtroEstado === e.id ? 'active' : ''}`}
                    onClick={() => setFiltroEstado(e.id)}>
              <i className={`bi bi-${e.icon}`}></i> {e.label}
            </button>
          ))}
        </div>
        {!esTecnico && (
          <div className="d-flex gap-2 flex-wrap align-items-center">
            <small className="text-muted me-2">Asignacion:</small>
            <button className={`btn-rango ${!filtroAsignacion ? 'active' : ''}`}
                    onClick={() => setFiltroAsignacion('')}>Todas</button>
            <button className={`btn-rango ${filtroAsignacion === 'sin_asignar' ? 'active' : ''}`}
                    onClick={() => setFiltroAsignacion('sin_asignar')}>
              <i className="bi bi-exclamation-circle"></i> Sin asignar
            </button>
          </div>
        )}
      </div>

      {cargando ? <Loader /> : (
        reparaciones.length === 0 ? (
          <div className="card-florycell text-center text-muted py-5">
            <i className="bi bi-tools" style={{ fontSize: '3rem' }}></i>
            <p className="mt-2 mb-0">
              {esTecnico ? 'No tienes reparaciones asignadas con este filtro' : 'No hay reparaciones con este filtro'}
            </p>
          </div>
        ) : (
          <div className="row g-3">
            {reparaciones.map((r, i) => {
              const estado = ESTADOS.find(e => e.id === r.estado_reparacion) || ESTADOS[0];
              const sinTecnico = !r.tecnico_id;
              return (
                <div key={r.id} className={`col-md-6 fade-in-up-${(i % 4) + 1}`}>
                  <div className="card-florycell p-3 hoverable h-100"
                       style={{ borderLeft: `4px solid var(--bs-${estado.color})` }}>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div>
                        <div className="fw-bold small">
                          <i className="bi bi-receipt"></i> {r.codigo_factura}
                        </div>
                        <small className="text-muted">
                          {new Date(r.fecha).toLocaleDateString('es-ES', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                          })}
                        </small>
                      </div>
                      <span className={`estado-reparacion rep-${estado.id}`}>
                        <i className={`bi bi-${estado.icon}`}></i> {estado.label}
                      </span>
                    </div>

                    {/* Tecnico asignado */}
                    {r.tecnico_nombre ? (
                      <div className="small mb-2">
                        <i className="bi bi-person-badge-fill text-info"></i>
                        {' '}Tecnico: <strong>{r.tecnico_nombre}</strong>
                      </div>
                    ) : (
                      <div className="small mb-2 text-warning">
                        <i className="bi bi-exclamation-triangle-fill"></i> Sin tecnico asignado
                      </div>
                    )}

                    {r.dispositivo_marca && (
                      <div className="p-2 mb-2 small" style={{
                        background: '#f8f9fa', borderRadius: 6
                      }}>
                        <i className="bi bi-phone-fill text-primary"></i>
                        <strong> {r.dispositivo_marca} {r.dispositivo_modelo}</strong>
                        {r.dispositivo_color && (
                          <span className="text-muted"> · {r.dispositivo_color}</span>
                        )}
                      </div>
                    )}

                    <div className="small mb-2">
                      <i className="bi bi-person-fill"></i> <strong>{r.cliente}</strong>
                      <br />
                      <span className="text-muted">
                        <i className="bi bi-telephone"></i> {r.telefono}
                      </span>
                    </div>

                    {r.observaciones && (
                      <div className="p-2 mb-2 small" style={{
                        background: '#e3f2fd', borderRadius: 6
                      }}>
                        <i className="bi bi-chat-square-text"></i>
                        {' '}<strong>Descripcion del problema:</strong> {r.observaciones}
                      </div>
                    )}

                    {r.notas_tecnico && (
                      <div className="p-2 mb-2 small" style={{
                        background: '#fff3cd', borderRadius: 6, fontStyle: 'italic'
                      }}>
                        <i className="bi bi-chat-text"></i>
                        {' '}<strong>Nota tecnico:</strong> {r.notas_tecnico}
                      </div>
                    )}

                    <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                      <strong className="text-success">Q{parseFloat(r.total).toFixed(2)}</strong>
                      <div className="d-flex gap-1">
                        {!esTecnico && (
                          <button className="btn btn-sm btn-outline-info"
                                  onClick={() => abrirAsignacion(r)}>
                            <i className="bi bi-person-badge"></i>
                            {' '}{sinTecnico ? 'Asignar' : 'Reasignar'}
                          </button>
                        )}
                        <button className="btn btn-sm btn-florycell"
                                onClick={() => abrirEditor(r)}>
                          <i className="bi bi-pencil"></i> Actualizar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Modal de actualización de estado */}
      {editando && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content scale-in">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-tools"></i> Actualizar reparacion
                </h5>
                <button className="btn-close" onClick={() => setEditando(null)}></button>
              </div>
              <div className="modal-body">
                <div className="alert alert-light">
                  <strong>{editando.cliente}</strong><br />
                  <small>
                    <i className="bi bi-receipt"></i> {editando.codigo_factura}
                    {editando.dispositivo_marca && (
                      <> · <i className="bi bi-phone-fill"></i> {editando.dispositivo_marca} {editando.dispositivo_modelo}</>
                    )}
                  </small>
                </div>

                <label className="form-label small fw-bold">Estado de la reparacion</label>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {ESTADOS.map(e => (
                    <button key={e.id} type="button"
                            className={`btn btn-sm ${nuevoEstado === e.id ? `btn-${e.color}` : `btn-outline-${e.color}`}`}
                            onClick={() => setNuevoEstado(e.id)}>
                      <i className={`bi bi-${e.icon}`}></i> {e.label}
                    </button>
                  ))}
                </div>

                <label className="form-label small fw-bold">Notas para el cliente (opcional)</label>
                <textarea className="form-control mb-3" rows="3"
                          placeholder="Ej: Reemplazamos la bateria, listo para recoger"
                          value={notas}
                          onChange={(e) => setNotas(e.target.value)}></textarea>

                <div className="form-check">
                  <input type="checkbox" className="form-check-input" id="notificar"
                         checked={notificar}
                         onChange={(e) => setNotificar(e.target.checked)} />
                  <label className="form-check-label" htmlFor="notificar">
                    <i className="bi bi-bell-fill text-warning"></i>
                    {' '}<strong>Notificar al cliente</strong> en el sistema (campanita)
                  </label>
                </div>
                <small className="text-muted d-block mt-1 mb-3">
                  Se enviara notificacion automatica con mensaje pre-armado
                </small>

                {/* Botones adicionales de notificacion externa */}
                <div className="p-3 mt-3" style={{ background: '#f0f9ff', borderRadius: 8 }}>
                  <h6 className="mb-2 small fw-bold">
                    <i className="bi bi-megaphone-fill text-info"></i> Notificar por otros medios
                  </h6>
                  <p className="small text-muted mb-2">
                    Abre WhatsApp o Email con el mensaje pre-armado para enviar al cliente directamente
                  </p>
                  <div className="d-flex gap-2 flex-wrap">
                    <button type="button" className="btn btn-success btn-sm"
                            onClick={abrirWhatsApp}
                            disabled={!editando.telefono}>
                      <i className="bi bi-whatsapp"></i> WhatsApp
                      {editando.telefono && (
                        <small className="d-block" style={{ fontSize: '0.7rem' }}>
                          {editando.telefono}
                        </small>
                      )}
                    </button>
                    <button type="button" className="btn btn-info btn-sm"
                            onClick={abrirEmail}
                            disabled={!editando.email}>
                      <i className="bi bi-envelope-fill"></i> Email
                      {editando.email && (
                        <small className="d-block" style={{ fontSize: '0.7rem' }}>
                          {editando.email}
                        </small>
                      )}
                    </button>
                  </div>
                  <small className="text-muted d-block mt-2">
                    <i className="bi bi-info-circle"></i> Estos botones abren la app de WhatsApp Web o tu cliente de correo. No envian automaticamente.
                  </small>
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
                <button className="btn btn-florycell" onClick={guardar}>
                  <i className="bi bi-check"></i> Guardar y notificar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de asignacion de tecnico */}
      {asignando && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content scale-in">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-person-badge-fill"></i> Asignar tecnico
                </h5>
                <button className="btn-close" onClick={() => setAsignando(null)}></button>
              </div>
              <div className="modal-body">
                <div className="alert alert-light">
                  <strong>{asignando.cliente}</strong><br />
                  <small>
                    <i className="bi bi-receipt"></i> {asignando.codigo_factura}
                    {asignando.tecnico_nombre && (
                      <><br />Actualmente asignado a: <strong>{asignando.tecnico_nombre}</strong></>
                    )}
                  </small>
                </div>

                <label className="form-label small fw-bold">Selecciona un tecnico</label>
                {tecnicos.length === 0 ? (
                  <div className="alert alert-warning small">
                    No hay tecnicos disponibles. Crea uno en Usuarios.
                  </div>
                ) : (
                  <select className="form-select"
                          value={tecnicoSeleccionado}
                          onChange={(e) => setTecnicoSeleccionado(e.target.value)}>
                    <option value="">Selecciona un tecnico...</option>
                    {tecnicos.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.nombre} ({t.reparaciones_activas} activas)
                      </option>
                    ))}
                  </select>
                )}

                <small className="text-muted d-block mt-2">
                  <i className="bi bi-info-circle"></i> El tecnico recibira una notificacion automatica
                </small>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setAsignando(null)}>
                  Cancelar
                </button>
                <button className="btn btn-florycell"
                        onClick={asignarTecnico}
                        disabled={!tecnicoSeleccionado}>
                  <i className="bi bi-check"></i> Asignar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
