import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { clienteService } from '../services';

export default function CampanaNotificaciones() {
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    cargar();
    // Refrescar cada 60 segundos
    const interval = setInterval(cargar, 60000);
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
      const res = await clienteService.notificaciones();
      if (res.success) {
        setNotificaciones(res.data);
        setNoLeidas(res.no_leidas);
      }
    } catch (err) {
      // Silencioso para no interrumpir UX
    }
  };

  const marcarLeida = async (id) => {
    try {
      await clienteService.marcarNotificacionLeida(id);
      cargar();
    } catch (err) {}
  };

  const marcarTodas = async () => {
    try {
      await clienteService.marcarTodasLeidas();
      cargar();
    } catch (err) {}
  };

  const formatFecha = (fecha) => {
    const ahora = new Date();
    const f = new Date(fecha);
    const diffMs = ahora - f;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDias = Math.floor(diffHr / 24);

    if (diffMin < 1) return 'Justo ahora';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    if (diffHr < 24) return `Hace ${diffHr}h`;
    if (diffDias < 7) return `Hace ${diffDias}d`;
    return f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        className="btn btn-light position-relative"
        onClick={() => setAbierto(!abierto)}
        style={{ borderRadius: '50%', width: 40, height: 40, padding: 0 }}
        title="Notificaciones"
      >
        <i className={`bi bi-bell${noLeidas > 0 ? '-fill' : ''}`} style={{ fontSize: '1.1rem' }}></i>
        {noLeidas > 0 && (
          <span className="badge-notif">{noLeidas > 9 ? '9+' : noLeidas}</span>
        )}
      </button>

      {abierto && (
        <div className="notif-dropdown">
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
            <>
              {notificaciones.map(n => (
                <div key={n.id}
                     className={`notif-item ${!n.leida ? 'no-leida' : ''}`}
                     onClick={() => !n.leida && marcarLeida(n.id)}>
                  <div className="notif-icon" style={{
                    background: `var(--bs-${n.color || 'info'})`,
                    color: 'white'
                  }}>
                    <i className={`bi bi-${n.icono || 'bell'}`}></i>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="fw-bold small">{n.titulo}</div>
                    <div className="small text-muted" style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical'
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
                      background: 'var(--florycell-accent)', flexShrink: 0,
                      marginTop: 6
                    }}></div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
