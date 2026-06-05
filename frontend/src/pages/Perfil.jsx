import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { clienteService, authService } from '../services';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Loader from '../components/Loader';
import AvatarPicker from '../components/AvatarPicker';

const COLOR_AVATAR = { primary: '#0d6efd', success: '#28a745', warning: '#ffc107',
  danger: '#dc3545', info: '#17a2b8', secondary: '#6c757d', dark: '#343a40', florycell: '#B5275C' };

const NIVEL_COLORES = {
  'Bronce': { bg: '#cd7f32', text: 'white', clase: 'nivel-bronce' },
  'Plata': { bg: '#a8a9ad', text: 'white', clase: 'nivel-plata' },
  'Oro': { bg: '#d4af37', text: 'white', clase: 'nivel-oro' },
  'Platino': { bg: '#1a2e4a', text: 'white', clase: 'nivel-platino' }
};

export default function Perfil() {
  const location = useLocation();
  const { usuario, refrescarUsuario } = useAuth();
  const [dispositivos, setDispositivos] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [statsReferidos, setStatsReferidos] = useState(null);
  const [beneficios, setBeneficios] = useState([]);
  const [nivelActual, setNivelActual] = useState('Bronce');
  const [tab, setTab] = useState(location.state?.tab || 'info');
  const [mostrarAvatarPicker, setMostrarAvatarPicker] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState(null);

  // Datos del perfil completo (cargado directo desde /auth/me)
  const [perfilCompleto, setPerfilCompleto] = useState(null);

  // Formularios
  const [mostrarFormDisp, setMostrarFormDisp] = useState(false);
  const [nuevoDispositivo, setNuevoDispositivo] = useState({
    marca: '', modelo: '', color: '', fecha_compra: ''
  });
  const [editandoPerfil, setEditandoPerfil] = useState(false);
  const [perfilEdit, setPerfilEdit] = useState({
    nombre: '', apellido: '', telefono: '', fecha_nacimiento: ''
  });
  const [formPassword, setFormPassword] = useState({
    password_actual: '', password_nueva: '', password_confirmar: ''
  });

  useEffect(() => { cargar(); }, []);

  useEffect(() => {
    const data = perfilCompleto || usuario;
    if (data) {
      setPerfilEdit({
        nombre: data.nombre || '',
        apellido: data.apellido || '',
        telefono: data.telefono || '',
        fecha_nacimiento: data.fecha_nacimiento
          ? data.fecha_nacimiento.slice(0, 10) : ''
      });
    }
  }, [perfilCompleto, usuario]);

  const cargar = async () => {
    try {
      const [r1, r2, rPerfil, rBeneficios, rResumen] = await Promise.all([
        clienteService.dispositivos(),
        clienteService.movimientos(),
        api.get('/auth/me').then(r => r.data).catch(() => null),
        clienteService.beneficiosNivel().catch(() => null),
        clienteService.resumenPuntos().catch(() => null)
      ]);
      if (r1.success) setDispositivos(r1.data);
      if (r2.success) setMovimientos(r2.data);
      if (rPerfil?.success) setPerfilCompleto(rPerfil.data);
      if (rBeneficios?.success) {
        setBeneficios(rBeneficios.data);
        setNivelActual(rBeneficios.nivel_actual);
      }
      if (rResumen?.success) setStatsReferidos(rResumen.data);
    } finally {
      setCargando(false);
    }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  // El perfilCompleto tiene el codigo_referido garantizado, fallback a usuario
  const datosPerfil = perfilCompleto || usuario || {};
  const codigoReferido = datosPerfil.codigo_referido;

  const handleAgregar = async (e) => {
    e.preventDefault();
    try {
      const res = await clienteService.agregarDispositivo(nuevoDispositivo);
      if (res.success) {
        setNuevoDispositivo({ marca: '', modelo: '', color: '', fecha_compra: '' });
        setMostrarFormDisp(false);
        cargar();
        mostrarMensaje('success', 'Dispositivo agregado correctamente');
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al agregar');
    }
  };

  const handleEditarPerfil = async (e) => {
    e.preventDefault();
    try {
      const res = await authService.actualizarPerfil(perfilEdit);
      if (res.success) {
        mostrarMensaje('success', 'Perfil actualizado correctamente');
        setEditandoPerfil(false);
        cargar();
        if (refrescarUsuario) refrescarUsuario();
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al actualizar');
    }
  };

  const handleCambiarPassword = async (e) => {
    e.preventDefault();
    if (formPassword.password_nueva !== formPassword.password_confirmar) {
      mostrarMensaje('danger', 'Las contrasenas nuevas no coinciden');
      return;
    }
    if (formPassword.password_nueva.length < 6) {
      mostrarMensaje('danger', 'La contrasena debe tener al menos 6 caracteres');
      return;
    }
    try {
      const res = await authService.cambiarPassword(
        formPassword.password_actual, formPassword.password_nueva
      );
      if (res.success) {
        mostrarMensaje('success', 'Contrasena cambiada correctamente');
        setFormPassword({ password_actual: '', password_nueva: '', password_confirmar: '' });
      }
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al cambiar contrasena');
    }
  };

  const copiarCodigo = () => {
    if (codigoReferido) {
      navigator.clipboard.writeText(codigoReferido);
      mostrarMensaje('success', 'Codigo copiado al portapapeles');
    }
  };

  const compartirWhatsApp = () => {
    const mensaje = encodeURIComponent(
      `Hola! Te invito a unirte a Florycell Loyal, el programa de lealtad de Florycell.\n\n` +
      `Usa mi codigo de referido al registrarte y gana 200 puntos de bienvenida:\n\n` +
      `*${codigoReferido}*\n\n` +
      `Acumula puntos en cada compra y reparacion de tu celular!`
    );
    window.open(`https://wa.me/?text=${mensaje}`, '_blank');
  };

  const compartirEmail = () => {
    const asunto = encodeURIComponent('Te invito a Florycell Loyal');
    const cuerpo = encodeURIComponent(
      `Hola!\n\n` +
      `Te invito a unirte a Florycell Loyal, el programa de lealtad de Florycell.\n\n` +
      `Usa mi codigo de referido al registrarte y gana 200 puntos de bienvenida (en lugar de 100):\n\n` +
      `CODIGO: ${codigoReferido}\n\n` +
      `Acumula puntos en cada compra y reparacion, y canjealos por descuentos y productos gratis!\n\n` +
      `Saludos!`
    );
    window.open(`mailto:?subject=${asunto}&body=${cuerpo}`, '_blank');
  };

  if (cargando) return <Loader />;

  const beneficiosPorNivel = beneficios.reduce((acc, b) => {
    if (!acc[b.nivel]) acc[b.nivel] = [];
    acc[b.nivel].push(b);
    return acc;
  }, {});

  return (
    <div className="fade-in">
      <div className="card-florycell mb-3 p-4" style={{
        background: 'linear-gradient(135deg, #1A2E4A 0%, #2c4870 100%)',
        color: 'white'
      }}>
        <h3 className="mb-1">Mi Perfil</h3>
        <p className="mb-0 opacity-75">Gestiona tu informacion personal y seguridad</p>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible scale-in`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      <div className="d-flex flex-wrap gap-2 mb-3">
        {[
          { id: 'info', icon: 'person-fill', label: 'Datos' },
          { id: 'dispositivos', icon: 'phone-fill', label: `Dispositivos (${dispositivos.length})` },
          { id: 'movimientos', icon: 'coin', label: 'Movimientos' },
          { id: 'referidos', icon: 'gift-fill', label: 'Referidos' },
          { id: 'beneficios', icon: 'award-fill', label: 'Beneficios' },
          { id: 'seguridad', icon: 'shield-lock-fill', label: 'Seguridad' }
        ].map(t => (
          <button key={t.id}
                  className={`btn btn-sm ${tab === t.id ? 'btn-florycell' : 'btn-outline-secondary'}`}
                  onClick={() => setTab(t.id)}>
            <i className={`bi bi-${t.icon}`}></i> {t.label}
          </button>
        ))}
      </div>

      {/* TAB DATOS */}
      {tab === 'info' && (
        <div className="card-florycell p-4 fade-in">
          {/* Avatar destacado */}
          <div className="d-flex align-items-center gap-3 mb-4 p-3" style={{
            background: 'linear-gradient(135deg, #f8f9fa 0%, white 100%)',
            borderRadius: 12, border: '1px solid #e0e0e0'
          }}>
            <div className="avatar-cliente" style={{
              background: COLOR_AVATAR[datosPerfil.avatar_color] || '#0d6efd',
              width: 80, height: 80, fontSize: '2.5rem', cursor: 'pointer'
            }} onClick={() => setMostrarAvatarPicker(true)}
               title="Click para cambiar tu avatar">
              <i className={`bi bi-${datosPerfil.avatar_icono || 'person-circle'}`}></i>
            </div>
            <div style={{ flex: 1 }}>
              <h5 className="mb-1">{datosPerfil.nombre} {datosPerfil.apellido}</h5>
              <div>
                <span className="badge" style={{
                  background: NIVEL_COLORES[datosPerfil.nivel_lealtad]?.bg || '#999',
                  color: 'white'
                }}>
                  <i className="bi bi-award-fill"></i> {datosPerfil.nivel_lealtad}
                </span>
                <span className="ms-2 small text-muted">
                  <i className="bi bi-coin text-success"></i>
                  <strong>{datosPerfil.puntos_actuales?.toLocaleString()}</strong> pts
                </span>
              </div>
              <button className="btn btn-sm btn-link text-decoration-none p-0 mt-1"
                      onClick={() => setMostrarAvatarPicker(true)}>
                <i className="bi bi-palette-fill"></i> Personalizar avatar
              </button>
            </div>
          </div>

          {!editandoPerfil ? (
            <>
              <div className="d-flex justify-content-between align-items-start mb-3">
                <h5 className="mb-0">Informacion personal</h5>
                <button className="btn btn-sm btn-outline-primary"
                        onClick={() => setEditandoPerfil(true)}>
                  <i className="bi bi-pencil"></i> Editar
                </button>
              </div>
              <div className="row g-3">
                <div className="col-md-6">
                  <small className="text-muted">Nombre completo</small>
                  <div className="fw-bold">{datosPerfil.nombre} {datosPerfil.apellido}</div>
                </div>
                <div className="col-md-6">
                  <small className="text-muted">Email</small>
                  <div className="fw-bold">{datosPerfil.email}</div>
                </div>
                <div className="col-md-6">
                  <small className="text-muted">Telefono</small>
                  <div className="fw-bold">{datosPerfil.telefono || 'No registrado'}</div>
                </div>
                <div className="col-md-6">
                  <small className="text-muted">Nivel de lealtad</small>
                  <div>
                    <span className="badge px-3 py-2" style={{
                      background: NIVEL_COLORES[datosPerfil.nivel_lealtad]?.bg || '#999',
                      color: NIVEL_COLORES[datosPerfil.nivel_lealtad]?.text || 'white'
                    }}>
                      <i className="bi bi-award-fill"></i> {datosPerfil.nivel_lealtad}
                    </span>
                  </div>
                </div>
                <div className="col-md-6">
                  <small className="text-muted">Puntos disponibles</small>
                  <div className="fw-bold text-success" style={{ fontSize: '1.3rem' }}>
                    {datosPerfil.puntos_actuales?.toLocaleString()} pts
                  </div>
                </div>
                <div className="col-md-6">
                  <small className="text-muted">Puntos acumulados (historico)</small>
                  <div className="fw-bold">{datosPerfil.puntos_totales_historicos?.toLocaleString()} pts</div>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleEditarPerfil}>
              <h5 className="mb-3">Editar perfil</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Nombre</label>
                  <input type="text" className="form-control" required value={perfilEdit.nombre}
                         onChange={(e) => setPerfilEdit({...perfilEdit, nombre: e.target.value})} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Apellido</label>
                  <input type="text" className="form-control" required value={perfilEdit.apellido}
                         onChange={(e) => setPerfilEdit({...perfilEdit, apellido: e.target.value})} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Telefono</label>
                  <input type="tel" className="form-control" required value={perfilEdit.telefono}
                         onChange={(e) => setPerfilEdit({...perfilEdit, telefono: e.target.value})} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold">Fecha de nacimiento</label>
                  <input type="date" className="form-control" value={perfilEdit.fecha_nacimiento}
                         onChange={(e) => setPerfilEdit({...perfilEdit, fecha_nacimiento: e.target.value})} />
                  <small className="text-muted">Te enviaremos un bonus en tu mes de cumpleanos!</small>
                </div>
              </div>
              <div className="mt-3">
                <button type="submit" className="btn btn-florycell me-2">
                  <i className="bi bi-check"></i> Guardar cambios
                </button>
                <button type="button" className="btn btn-secondary"
                        onClick={() => setEditandoPerfil(false)}>Cancelar</button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB DISPOSITIVOS */}
      {tab === 'dispositivos' && (
        <div className="card-florycell p-4 fade-in">
          {/* Infobox educativo */}
          <div className="info-box mb-3">
            <h6 className="fw-bold mb-2">
              <i className="bi bi-info-circle-fill text-success"></i>
              {' '}Por que agregar tus dispositivos?
            </h6>
            <ul className="small mb-0">
              <li><strong>Recomendaciones precisas:</strong> Nuestra IA te sugiere accesorios COMPATIBLES con tus dispositivos (no recibiras recomendaciones de fundas iPhone si tienes Samsung)</li>
              <li><strong>Mantenimiento predictivo:</strong> Te avisamos cuando tu bateria, pantalla u otros componentes podrian necesitar atencion segun el uso historico</li>
              <li><strong>Historial por dispositivo:</strong> Llevamos registro de las reparaciones de cada uno, util para garantia y diagnostico</li>
              <li><strong>Recompensas exclusivas:</strong> Algunas recompensas son especificas para tu modelo de telefono</li>
            </ul>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="mb-0">Mis dispositivos</h5>
            <button className="btn btn-sm btn-florycell"
                    onClick={() => setMostrarFormDisp(!mostrarFormDisp)}>
              <i className="bi bi-plus"></i> {mostrarFormDisp ? 'Cancelar' : 'Agregar'}
            </button>
          </div>
          {mostrarFormDisp && (
            <form onSubmit={handleAgregar} className="row g-2 mb-3 p-3 scale-in"
                  style={{background: '#f8f9fa', borderRadius: 8}}>
              <div className="col-md-3">
                <input className="form-control form-control-sm" placeholder="Marca (Apple)"
                       required value={nuevoDispositivo.marca}
                       onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, marca: e.target.value})} />
              </div>
              <div className="col-md-3">
                <input className="form-control form-control-sm" placeholder="Modelo (iPhone 13)"
                       required value={nuevoDispositivo.modelo}
                       onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, modelo: e.target.value})} />
              </div>
              <div className="col-md-2">
                <input className="form-control form-control-sm" placeholder="Color"
                       value={nuevoDispositivo.color}
                       onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, color: e.target.value})} />
              </div>
              <div className="col-md-3">
                <input type="date" className="form-control form-control-sm"
                       value={nuevoDispositivo.fecha_compra}
                       onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, fecha_compra: e.target.value})} />
              </div>
              <div className="col-md-1">
                <button type="submit" className="btn btn-sm btn-success w-100">
                  <i className="bi bi-check"></i>
                </button>
              </div>
            </form>
          )}
          {dispositivos.length === 0 ? (
            <p className="text-center text-muted py-4">
              <i className="bi bi-phone fs-1 d-block mb-2"></i>
              No tienes dispositivos registrados.
            </p>
          ) : (
            <div className="row g-3">
              {dispositivos.map((d, i) => (
                <div key={d.id} className={`col-md-6 fade-in-up-${(i % 5) + 1}`}>
                  <div className="p-3 border rounded card-florycell hoverable">
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <i className="bi bi-phone-fill text-primary"></i>
                      <strong>{d.marca} {d.modelo}</strong>
                    </div>
                    <small className="text-muted">
                      {d.color && <>Color: {d.color} · </>}
                      {d.fecha_compra && <>Comprado: {new Date(d.fecha_compra).toLocaleDateString('es-ES')}</>}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB MOVIMIENTOS */}
      {tab === 'movimientos' && (
        <div className="card-florycell fade-in">
          <div className="p-3 border-bottom">
            <h5 className="mb-0">Historial de movimientos de puntos</h5>
          </div>
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead className="table-light">
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Descripcion</th>
                  <th className="text-end">Puntos</th>
                  <th className="text-end">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map(m => (
                  <tr key={m.id}>
                    <td className="small">
                      {new Date(m.fecha).toLocaleDateString('es-ES', {
                        day: '2-digit', month: 'short', year: 'numeric'
                      })}
                    </td>
                    <td>
                      <span className={`badge bg-${m.puntos > 0 ? 'success' : 'danger'}`}>{m.tipo}</span>
                    </td>
                    <td className="small">{m.descripcion}</td>
                    <td className={`text-end fw-bold ${m.puntos > 0 ? 'text-success' : 'text-danger'}`}>
                      {m.puntos > 0 ? '+' : ''}{m.puntos}
                    </td>
                    <td className="text-end">{m.saldo_nuevo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {movimientos.length === 0 && (
              <p className="text-center text-muted py-4 mb-0">No hay movimientos aun</p>
            )}
          </div>
        </div>
      )}

      {/* TAB REFERIDOS - V5: con stats + lista */}
      {tab === 'referidos' && (
        <div className="fade-in">
          {/* Stats de referidos */}
          {statsReferidos && (
            <div className="row g-2 mb-3">
              <div className="col-md-4 col-6 fade-in-up-1">
                <div className="kpi-card-v4 hoverable">
                  <div className="kpi-icon kpi-gradient-pink">
                    <i className="bi bi-people-fill"></i>
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>
                    {statsReferidos.cantidad_referidos || 0}
                  </div>
                  <small className="text-muted">Amigos invitados</small>
                </div>
              </div>
              <div className="col-md-4 col-6 fade-in-up-2">
                <div className="kpi-card-v4 hoverable">
                  <div className="kpi-icon kpi-gradient-success">
                    <i className="bi bi-coin"></i>
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }} className="text-success">
                    {statsReferidos.puntos_por_referidos || 0}
                  </div>
                  <small className="text-muted">Puntos ganados por referidos</small>
                </div>
              </div>
              <div className="col-md-4 col-12 fade-in-up-3">
                <div className="kpi-card-v4 hoverable">
                  <div className="kpi-icon kpi-gradient-warning">
                    <i className="bi bi-cash-stack"></i>
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>
                    Q{((statsReferidos.puntos_por_referidos || 0) * 0.1).toFixed(0)}
                  </div>
                  <small className="text-muted">Valor aprox. (10% conversion)</small>
                </div>
              </div>
            </div>
          )}

          <div className="card-florycell p-4">
            <h5 className="mb-3"><i className="bi bi-gift-fill text-warning"></i> Programa de referidos</h5>

            <div className="alert alert-info">
              <strong><i className="bi bi-stars"></i> ¡Invita amigos y ambos ganan puntos!</strong>
              <ul className="mb-0 mt-2 small">
                <li>Cuando alguien se registra usando tu codigo, recibe <strong>200 puntos</strong> (en lugar de 100)</li>
                <li>Tu recibes <strong>50 puntos</strong> por cada amigo que invites</li>
                <li>Sin limite de invitaciones</li>
              </ul>
            </div>

            {codigoReferido ? (
              <div className="p-4 text-center scale-in" style={{
                background: 'linear-gradient(135deg, #C87856 0%, #d49374 100%)',
                borderRadius: 12, color: 'white'
              }}>
                <p className="mb-2 opacity-75">Tu codigo de referido es:</p>
                <h2 className="mb-3" style={{ letterSpacing: '4px', fontFamily: 'monospace' }}>
                  {codigoReferido}
                </h2>
                <div className="d-flex gap-2 justify-content-center flex-wrap">
                  <button className="btn btn-light btn-sm" onClick={copiarCodigo}>
                    <i className="bi bi-clipboard"></i> Copiar
                  </button>
                  <button className="btn btn-success btn-sm" onClick={compartirWhatsApp}>
                    <i className="bi bi-whatsapp"></i> WhatsApp
                  </button>
                  <button className="btn btn-info btn-sm" onClick={compartirEmail}>
                    <i className="bi bi-envelope-fill"></i> Email
                  </button>
                </div>
              </div>
            ) : (
              <div className="alert alert-warning">
                <i className="bi bi-exclamation-triangle-fill"></i> No se pudo cargar tu codigo de referido.
                Intenta recargar la pagina.
              </div>
            )}

            {/* Lista de referidos */}
            {statsReferidos?.referidos && statsReferidos.referidos.length > 0 && (
              <div className="mt-4">
                <h6 className="mb-3">
                  <i className="bi bi-people-fill text-pink"></i> Tus referidos
                  <span className="badge bg-light text-dark ms-2">{statsReferidos.referidos.length}</span>
                </h6>
                <div className="list-group">
                  {statsReferidos.referidos.map((r, i) => (
                    <div key={r.id} className={`list-group-item d-flex justify-content-between align-items-center fade-in-up-${(i % 4) + 1}`}>
                      <div>
                        <i className="bi bi-person-check-fill text-success"></i>
                        <strong className="ms-2">{r.nombre}</strong>
                      </div>
                      <small className="text-muted">
                        Se unio: {new Date(r.fecha_registro).toLocaleDateString('es-ES', {
                          day: '2-digit', month: 'short', year: 'numeric'
                        })}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 p-3 border rounded">
              <h6 className="mb-2"><i className="bi bi-info-circle"></i> Como compartir tu codigo:</h6>
              <ol className="small mb-0">
                <li>Usa los botones de WhatsApp, Email o copiar arriba</li>
                <li>Tus amigos se registran ingresando tu codigo en el campo "Codigo de referido"</li>
                <li>Ambos reciben puntos al instante en la cuenta</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* TAB BENEFICIOS POR NIVEL */}
      {tab === 'beneficios' && (
        <div className="fade-in">
          <h5 className="mb-3"><i className="bi bi-award-fill"></i> Beneficios por nivel de lealtad</h5>
          <p className="text-muted small">
            Tu nivel actual: <strong>{nivelActual}</strong>. Acumula mas puntos historicos para subir de nivel
            y desbloquear beneficios exclusivos.
          </p>

          <div className="row g-3">
            {['Bronce', 'Plata', 'Oro', 'Platino'].map((nivel, i) => {
              const esActual = nivel === nivelActual;
              const beneficiosDeEste = beneficiosPorNivel[nivel] || [];
              return (
                <div key={nivel} className={`col-md-6 fade-in-up-${i + 1}`}>
                  <div className={`nivel-card ${NIVEL_COLORES[nivel].clase}`} style={{
                    border: esActual ? '3px solid #ffc107' : 'none',
                    boxShadow: esActual ? '0 0 20px rgba(255, 193, 7, 0.5)' : 'none'
                  }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h5 className="mb-0">
                        <i className="bi bi-award-fill"></i> {nivel}
                      </h5>
                      {esActual && (
                        <span className="badge bg-warning text-dark">TU NIVEL</span>
                      )}
                    </div>
                    <div>
                      {beneficiosDeEste.map((b, idx) => (
                        <div key={idx} className="d-flex gap-2 align-items-start mb-2">
                          <i className={`bi bi-${b.icono}`} style={{ marginTop: 3 }}></i>
                          <div>
                            <div className="fw-bold small">{b.titulo}</div>
                            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>{b.descripcion}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="alert alert-info mt-3 small">
            <i className="bi bi-info-circle"></i> Los niveles se calculan automaticamente segun tus
            puntos historicos: Plata (1,500 pts), Oro (5,000 pts), Platino (10,000 pts).
          </div>
        </div>
      )}

      {/* TAB SEGURIDAD */}
      {tab === 'seguridad' && (
        <div className="card-florycell p-4 fade-in">
          <h5 className="mb-3"><i className="bi bi-shield-lock-fill"></i> Cambiar contrasena</h5>
          <form onSubmit={handleCambiarPassword} style={{ maxWidth: 500 }}>
            <div className="mb-3">
              <label className="form-label small fw-bold">Contrasena actual</label>
              <input type="password" className="form-control" required
                     value={formPassword.password_actual}
                     onChange={(e) => setFormPassword({...formPassword, password_actual: e.target.value})} />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold">Contrasena nueva</label>
              <input type="password" className="form-control" required minLength={6}
                     value={formPassword.password_nueva}
                     onChange={(e) => setFormPassword({...formPassword, password_nueva: e.target.value})} />
              <small className="text-muted">Minimo 6 caracteres</small>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold">Confirmar contrasena nueva</label>
              <input type="password" className="form-control" required minLength={6}
                     value={formPassword.password_confirmar}
                     onChange={(e) => setFormPassword({...formPassword, password_confirmar: e.target.value})} />
            </div>
            <button type="submit" className="btn btn-florycell">
              <i className="bi bi-check"></i> Actualizar contrasena
            </button>
          </form>
        </div>
      )}

      {/* Modal AvatarPicker */}
      {mostrarAvatarPicker && (
        <AvatarPicker
          currentIcono={datosPerfil.avatar_icono}
          currentColor={datosPerfil.avatar_color}
          onClose={() => setMostrarAvatarPicker(false)}
          onUpdate={(icono, color) => {
            mostrarMensaje('success', 'Avatar actualizado!');
            cargar();
            if (refrescarUsuario) refrescarUsuario();
          }} />
      )}
    </div>
  );
}
