import { useEffect, useState } from 'react';
import { clienteService } from '../services';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';

export default function Perfil() {
  const { usuario } = useAuth();
  const [dispositivos, setDispositivos] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [tab, setTab] = useState('info');
  const [cargando, setCargando] = useState(true);
  const [mostrarFormDisp, setMostrarFormDisp] = useState(false);
  const [nuevoDispositivo, setNuevoDispositivo] = useState({
    marca: '', modelo: '', color: '', fecha_compra: ''
  });

  useEffect(() => {
    cargar();
  }, []);

  const cargar = async () => {
    try {
      const [r1, r2] = await Promise.all([
        clienteService.dispositivos(),
        clienteService.movimientos(),
      ]);
      if (r1.success) setDispositivos(r1.data);
      if (r2.success) setMovimientos(r2.data);
    } finally {
      setCargando(false);
    }
  };

  const handleAgregar = async (e) => {
    e.preventDefault();
    try {
      const res = await clienteService.agregarDispositivo(nuevoDispositivo);
      if (res.success) {
        setNuevoDispositivo({ marca: '', modelo: '', color: '', fecha_compra: '' });
        setMostrarFormDisp(false);
        cargar();
      }
    } catch (err) {
      alert('Error al agregar dispositivo');
    }
  };

  if (cargando) return <Loader />;

  return (
    <div>
      <div className="header-florycell">
        <h4 className="mb-1">Mi Perfil</h4>
        <p className="mb-0 opacity-75 small">Tus datos y dispositivos</p>
      </div>

      <div className="d-flex gap-2 mb-3 flex-wrap">
        <button className={`btn btn-sm ${tab === 'info' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('info')}>
          <i className="bi bi-person"></i> Datos
        </button>
        <button className={`btn btn-sm ${tab === 'dispositivos' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('dispositivos')}>
          <i className="bi bi-phone"></i> Dispositivos ({dispositivos.length})
        </button>
        <button className={`btn btn-sm ${tab === 'movimientos' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('movimientos')}>
          <i className="bi bi-coin"></i> Movimientos
        </button>
      </div>

      {tab === 'info' && (
        <div className="card-florycell p-4">
          <div className="row g-3">
            <div className="col-6">
              <div className="small text-muted">Nombre</div>
              <div className="fw-bold">{usuario?.nombre} {usuario?.apellido}</div>
            </div>
            <div className="col-6">
              <div className="small text-muted">Nivel</div>
              <span className={`badge-nivel ${usuario?.nivel_lealtad?.toLowerCase()}`}>
                {usuario?.nivel_lealtad}
              </span>
            </div>
            <div className="col-12">
              <div className="small text-muted">Email</div>
              <div>{usuario?.email}</div>
            </div>
            <div className="col-12">
              <div className="small text-muted">Telefono</div>
              <div>{usuario?.telefono}</div>
            </div>
            <div className="col-6">
              <div className="small text-muted">Puntos actuales</div>
              <div className="fw-bold" style={{ color: 'var(--florycell-accent)', fontSize: '1.5rem' }}>
                {usuario?.puntos_actuales?.toLocaleString()}
              </div>
            </div>
            <div className="col-6">
              <div className="small text-muted">Puntos totales ganados</div>
              <div className="fw-bold" style={{ fontSize: '1.5rem' }}>
                {usuario?.puntos_totales_historicos?.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'dispositivos' && (
        <div>
          {mostrarFormDisp ? (
            <form onSubmit={handleAgregar} className="card-florycell p-3 mb-3">
              <h6>Nuevo dispositivo</h6>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <input className="form-control form-control-sm" placeholder="Marca"
                    value={nuevoDispositivo.marca}
                    onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, marca: e.target.value})}
                    required />
                </div>
                <div className="col-6">
                  <input className="form-control form-control-sm" placeholder="Modelo"
                    value={nuevoDispositivo.modelo}
                    onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, modelo: e.target.value})}
                    required />
                </div>
                <div className="col-6">
                  <input className="form-control form-control-sm" placeholder="Color"
                    value={nuevoDispositivo.color}
                    onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, color: e.target.value})} />
                </div>
                <div className="col-6">
                  <input type="date" className="form-control form-control-sm"
                    value={nuevoDispositivo.fecha_compra}
                    onChange={(e) => setNuevoDispositivo({...nuevoDispositivo, fecha_compra: e.target.value})} />
                </div>
              </div>
              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-sm btn-florycell">Agregar</button>
                <button type="button" className="btn btn-sm btn-secondary"
                  onClick={() => setMostrarFormDisp(false)}>Cancelar</button>
              </div>
            </form>
          ) : (
            <button className="btn btn-florycell-accent mb-3" onClick={() => setMostrarFormDisp(true)}>
              <i className="bi bi-plus-circle"></i> Agregar dispositivo
            </button>
          )}

          {dispositivos.length === 0 ? (
            <div className="text-center text-muted py-4">
              <i className="bi bi-phone" style={{ fontSize: '3rem' }}></i>
              <p className="mt-2 small">Agrega tus dispositivos para recibir recomendaciones mejores</p>
            </div>
          ) : (
            dispositivos.map(d => (
              <div key={d.id} className="card-florycell p-3 mb-2">
                <div className="d-flex justify-content-between">
                  <div>
                    <div className="fw-bold">📱 {d.marca} {d.modelo}</div>
                    <div className="small text-muted">
                      {d.color && `Color: ${d.color}`}
                      {d.fecha_compra && ` · Comprado: ${new Date(d.fecha_compra).toLocaleDateString('es-ES')}`}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'movimientos' && (
        movimientos.length === 0 ? (
          <div className="text-center text-muted py-4">Sin movimientos aun</div>
        ) : (
          movimientos.map(m => (
            <div key={m.id} className="card-florycell p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="fw-bold small">{m.descripcion || `Movimiento ${m.tipo}`}</div>
                  <div className="small text-muted">
                    {new Date(m.fecha).toLocaleString('es-ES')}
                  </div>
                </div>
                <div className={`fw-bold ${m.puntos > 0 ? 'text-success' : 'text-danger'}`}>
                  {m.puntos > 0 ? '+' : ''}{m.puntos} pts
                </div>
              </div>
            </div>
          ))
        )
      )}
    </div>
  );
}
