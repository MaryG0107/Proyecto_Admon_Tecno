import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminService } from '../services';

export default function CampanaNotificacionesAdmin() {
  const navigate = useNavigate();
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    cargar();
    const interval = setInterval(cargar, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setAbierto(false);
      }
    };
    if (abierto) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [abierto]);

  const cargar = async () => {
    try {
      const res = await adminService.notificacionesAdmin();
      if (res.success) {
        setNotificaciones(res.data);
        setNoLeidas(res.no_leidas);
      }
    } catch (err) {}
  };

  const marcarLeida = async (id, enlace) => {
    try {
      await adminService.marcarNotifAdminLeida(id);
      cargar();
      if (enlace) {
        setAbierto(false);
        navigate(enlace);
      }
    } catch (err) {}
  };

  const marcarTodas = async () => {
    try {
      await adminService.marcarTodasNotifAdmin();
      cargar();
    } catch (err) {}
  };

  const formatFecha = (fecha) => {
    const ahora = new Date();
    const f = new Date(fecha);
    const diffMin = Math.floor((ahora - f) / 60000);
    if (diffMin < 1) return 'Justo ahora';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `Hace ${diffHr}h`;
    return f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        className="btn btn-sm position-relative"
        onClick={() => setAbierto(!abierto)}
        style={{
          borderRadius: '50%', width: 36, height: 36, padding: 0,
          background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white'
        }}>
        <i className={`bi bi-bell${noLeidas > 0 ? '-fill' : ''}`}></i>
        {noLeidas > 0 && (
          <span className="badge-notif">{noLeidas > 9 ? '9+' : noLeidas}</span>
        )}
      </button>

      {abierto && (
        <div className="notif-dropdown" style={{ right: 'auto', left: 0 }}>
          <div className="p-3 border-bottom d-flex justify-content-between align-items-center"
               style={{ background: '#B5275C', color: 'white', borderRadius: '12px 12px 0 0' }}>
            <strong><i className="bi bi-bell-fill"></i> Notificaciones</strong>
            {noLeidas > 0 && (
              <button className="btn btn-sm btn-link text-white p-0" onClick={marcarTodas}
                      style={{ textDecoration: 'none', fontSize: '0.8rem' }}>
                Marcar todas
              </button>
            )}
          </div>

          {notificaciones.length === 0 ? (
            <div className="text-center p-4 text-muted">
              <i className="bi bi-bell-slash" style={{ fontSize: '2rem' }}></i>
              <p className="small mb-0 mt-2">No tienes notificaciones</p>
            </div>
          ) : (
            notificaciones.map(n => (
              <div key={n.id}
                   className={`notif-item ${!n.leida ? 'no-leida' : ''}`}
                   onClick={() => marcarLeida(n.id, n.enlace)}
                   style={{ cursor: 'pointer' }}>
                <div className="notif-icon" style={{
                  background: `var(--bs-${n.color || 'info'})`,
                  color: 'white'
                }}>
                  <i className={`bi bi-${n.icono || 'bell'}`}></i>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="fw-bold small">{n.titulo}</div>
                  <div className="small text-muted" style={{
                    overflow: 'hidden', textOverflow: 'ellipsis',
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical'
                  }}>
                    {n.mensaje}
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                    {formatFecha(n.fecha_creacion)}
                  </div>
                </div>
                {!n.leida && (
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: 'var(--florycell-accent)', flexShrink: 0, marginTop: 6
                  }}></div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
