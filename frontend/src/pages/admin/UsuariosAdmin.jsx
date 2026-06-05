import { useEffect, useState } from 'react';
import { adminService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';

const ROLES = {
  administrador: { label: 'Administrador', color: 'primary', icon: 'bi-shield-fill-check' },
  tecnico: { label: 'Tecnico', color: 'info', icon: 'bi-tools' },
  vendedor: { label: 'Vendedor', color: 'success', icon: 'bi-shop' },
  contador: { label: 'Contador', color: 'warning', icon: 'bi-calculator' }
};

export default function UsuariosAdmin() {
  const { usuario } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(null); // null | 'crear' | { id, ...datos }
  const [mensaje, setMensaje] = useState(null);
  const [confirmarEstado, setConfirmarEstado] = useState(null);

  // Solo administradores ven esta pantalla
  if (usuario?.rol !== 'administrador') {
    return (
      <div className="alert alert-warning">
        <i className="bi bi-shield-lock"></i> Acceso denegado.
        Solo los administradores pueden gestionar usuarios del sistema.
      </div>
    );
  }

  useEffect(() => {
    cargar();
  }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const res = await adminService.usuarios();
      if (res.success) setUsuarios(res.data);
    } catch (err) {
      mostrarMensaje('danger', err.response?.data?.message || 'Error al cargar usuarios');
    } finally {
      setCargando(false);
    }
  };

  const mostrarMensaje = (tipo, texto) => {
    setMensaje({ tipo, texto });
    setTimeout(() => setMensaje(null), 4000);
  };

  const handleCambiarEstado = async (id, activoActual) => {
    try {
      const res = await adminService.cambiarEstadoUsuario(id, !activoActual);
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

  // Estadisticas
  const stats = {
    total: usuarios.length,
    activos: usuarios.filter(u => u.activo).length,
    administradores: usuarios.filter(u => u.rol === 'administrador' && u.activo).length,
    tecnicos: usuarios.filter(u => u.rol === 'tecnico' && u.activo).length,
    vendedores: usuarios.filter(u => u.rol === 'vendedor' && u.activo).length,
    contadores: usuarios.filter(u => u.rol === 'contador' && u.activo).length
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 className="mb-1">Usuarios del sistema</h3>
          <p className="text-muted small mb-0">
            Gestion de personal administrativo, tecnicos y vendedores
          </p>
        </div>
        <button className="btn btn-florycell-accent" onClick={() => setModal('crear')}>
          <i className="bi bi-person-plus-fill"></i> Nuevo usuario
        </button>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Stats */}
      <div className="row g-3 mb-3">
        <div className="col">
          <div className="kpi-card text-center">
            <div className="kpi-label">Total</div>
            <div className="kpi-value">{stats.total}</div>
          </div>
        </div>
        <div className="col">
          <div className="kpi-card text-center">
            <div className="kpi-label">Activos</div>
            <div className="kpi-value text-success">{stats.activos}</div>
          </div>
        </div>
        <div className="col">
          <div className="kpi-card text-center">
            <div className="kpi-label">Administradores</div>
            <div className="kpi-value">{stats.administradores}</div>
          </div>
        </div>
        <div className="col">
          <div className="kpi-card text-center">
            <div className="kpi-label">Tecnicos</div>
            <div className="kpi-value">{stats.tecnicos}</div>
          </div>
        </div>
        <div className="col">
          <div className="kpi-card text-center">
            <div className="kpi-label">Vendedores</div>
            <div className="kpi-value">{stats.vendedores}</div>
          </div>
        </div>
      </div>

      {cargando ? <Loader /> : (
        <div className="card-florycell">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Usuario</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Ultimo acceso</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map(u => {
                  const rolInfo = ROLES[u.rol] || ROLES.vendedor;
                  const esMiCuenta = u.id === usuario.id;
                  return (
                    <tr key={u.id} className={!u.activo ? 'text-muted' : ''}>
                      <td>
                        <div className="fw-bold">
                          {u.nombre}
                          {esMiCuenta && (
                            <span className="badge bg-warning text-dark ms-2 small">
                              Tu cuenta
                            </span>
                          )}
                        </div>
                        <div className="small text-muted">
                          Creado: {new Date(u.fecha_creacion).toLocaleDateString('es-ES')}
                        </div>
                      </td>
                      <td className="small">{u.email}</td>
                      <td>
                        <span className={`badge bg-${rolInfo.color}`}>
                          <i className={`bi ${rolInfo.icon}`}></i> {rolInfo.label}
                        </span>
                      </td>
                      <td className="small">
                        {u.ultimo_acceso
                          ? new Date(u.ultimo_acceso).toLocaleString('es-ES', {
                              day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                            })
                          : <span className="text-muted">Nunca</span>}
                      </td>
                      <td>
                        {u.activo ? (
                          <span className="badge bg-success">Activo</span>
                        ) : (
                          <span className="badge bg-secondary">Inactivo</span>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-outline-primary"
                            onClick={() => setModal({ ...u })}
                            title="Editar"
                          >
                            <i className="bi bi-pencil"></i>
                          </button>
                          {!esMiCuenta && (
                            <button
                              className={`btn btn-outline-${u.activo ? 'danger' : 'success'}`}
                              onClick={() => setConfirmarEstado(u)}
                              title={u.activo ? 'Desactivar' : 'Activar'}
                            >
                              <i className={`bi bi-${u.activo ? 'pause-fill' : 'play-fill'}`}></i>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {usuarios.length === 0 && (
            <div className="p-4 text-center text-muted">No hay usuarios registrados</div>
          )}
        </div>
      )}

      {/* Modal crear/editar */}
      {modal && (
        <ModalUsuario
          modal={modal}
          onClose={() => setModal(null)}
          onSuccess={(msg) => {
            mostrarMensaje('success', msg);
            cargar();
          }}
        />
      )}

      {/* Modal confirmar cambio de estado */}
      {confirmarEstado && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-sm">
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title">
                  {confirmarEstado.activo ? 'Desactivar' : 'Activar'} usuario
                </h6>
                <button className="btn-close" onClick={() => setConfirmarEstado(null)}></button>
              </div>
              <div className="modal-body">
                <p className="mb-2">
                  Seguro que quieres {confirmarEstado.activo ? 'desactivar' : 'activar'} a
                  {' '}<strong>{confirmarEstado.nombre}</strong>?
                </p>
                {confirmarEstado.activo && (
                  <div className="alert alert-warning small mb-0">
                    El usuario no podra iniciar sesion hasta ser reactivado.
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setConfirmarEstado(null)}>
                  Cancelar
                </button>
                <button
                  className={`btn btn-${confirmarEstado.activo ? 'danger' : 'success'}`}
                  onClick={() => handleCambiarEstado(confirmarEstado.id, confirmarEstado.activo)}
                >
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

// ==========================================
// Modal de crear/editar usuario
// ==========================================
function ModalUsuario({ modal, onClose, onSuccess }) {
  const esCrear = modal === 'crear';
  const [datos, setDatos] = useState(esCrear
    ? { nombre: '', email: '', password: '', rol: 'vendedor' }
    : { id: modal.id, nombre: modal.nombre, rol: modal.rol, password: '' }
  );
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      if (esCrear) {
        const res = await adminService.crearUsuario(datos);
        if (res.success) {
          onSuccess(res.message);
          onClose();
        }
      } else {
        // Editar: solo enviar campos con valor
        const payload = { nombre: datos.nombre, rol: datos.rol };
        if (datos.password) payload.password = datos.password;
        const res = await adminService.actualizarUsuario(datos.id, payload);
        if (res.success) {
          onSuccess(res.message);
          onClose();
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <form onSubmit={handleSubmit}>
            <div className="modal-header">
              <h5 className="modal-title">
                <i className={`bi bi-${esCrear ? 'person-plus' : 'pencil-square'}-fill`}></i>
                {' '}{esCrear ? 'Nuevo usuario' : 'Editar usuario'}
              </h5>
              <button type="button" className="btn-close" onClick={onClose}></button>
            </div>
            <div className="modal-body">
              {error && <div className="alert alert-danger small">{error}</div>}

              <div className="mb-3">
                <label className="form-label small fw-bold">Nombre completo</label>
                <input
                  type="text"
                  className="form-control"
                  value={datos.nombre}
                  onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
                  required
                  autoFocus
                />
              </div>

              {esCrear && (
                <div className="mb-3">
                  <label className="form-label small fw-bold">Correo corporativo</label>
                  <input
                    type="email"
                    className="form-control"
                    value={datos.email}
                    onChange={(e) => setDatos({ ...datos, email: e.target.value })}
                    placeholder="usuario@florycell.com"
                    required
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="form-label small fw-bold">
                  {esCrear ? 'Contrasena' : 'Nueva contrasena (dejar vacio para no cambiar)'}
                </label>
                <input
                  type="password"
                  className="form-control"
                  value={datos.password}
                  onChange={(e) => setDatos({ ...datos, password: e.target.value })}
                  placeholder="Minimo 6 caracteres"
                  required={esCrear}
                  minLength={esCrear ? 6 : 0}
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-bold">Rol</label>
                <div className="row g-2">
                  {Object.entries(ROLES).map(([key, info]) => (
                    <div key={key} className="col-4">
                      <button
                        type="button"
                        className={`btn w-100 ${datos.rol === key ? 'btn-florycell' : 'btn-outline-secondary'}`}
                        onClick={() => setDatos({ ...datos, rol: key })}
                      >
                        <i className={`bi ${info.icon} d-block mb-1`}></i>
                        <small>{info.label}</small>
                      </button>
                    </div>
                  ))}
                </div>
                <div className="small text-muted mt-2">
                  {datos.rol === 'administrador' && '⚡ Acceso total: puede gestionar usuarios, ver metricas y registrar ventas.'}
                  {datos.rol === 'tecnico' && '🔧 Registra reparaciones y consulta historial de dispositivos.'}
                  {datos.rol === 'vendedor' && '🛒 Registra ventas y consulta clientes.'}
                  {datos.rol === 'contador' && '💰 Acceso al dashboard financiero, reportes y transacciones. Puede exportar a Excel/PDF.'}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-florycell" disabled={enviando}>
                {enviando ? 'Guardando...' : (esCrear ? 'Crear usuario' : 'Guardar cambios')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
