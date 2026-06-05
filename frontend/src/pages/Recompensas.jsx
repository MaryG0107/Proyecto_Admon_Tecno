import { useEffect, useState, useMemo } from 'react';
import { catalogoService } from '../services';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';

const RANGOS_PRECIO = [
  { label: 'Todos', min: 0, max: Infinity },
  { label: '0 - 200 pts', min: 0, max: 200 },
  { label: '201 - 500 pts', min: 201, max: 500 },
  { label: '501 - 1000 pts', min: 501, max: 1000 },
  { label: '1001+ pts', min: 1001, max: Infinity },
];

const TIPOS_RECOMPENSA = [
  { value: '', label: 'Todos' },
  { value: 'descuento_porcentaje', label: 'Descuentos', icon: 'bi-percent' },
  { value: 'producto_gratis', label: 'Productos gratis', icon: 'bi-box-seam' },
  { value: 'servicio_gratis', label: 'Servicios gratis', icon: 'bi-tools' },
];

export default function Recompensas() {
  const { usuario, actualizarUsuario } = useAuth();
  const [recompensas, setRecompensas] = useState([]);
  const [misCanjes, setMisCanjes] = useState([]);
  const [tab, setTab] = useState('disponibles');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [confirmando, setConfirmando] = useState(null);

  // Filtros y busqueda
  const [busqueda, setBusqueda] = useState('');
  const [rangoIdx, setRangoIdx] = useState(0);
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('puntos_asc');
  const [soloAlcanzables, setSoloAlcanzables] = useState(false);

  useEffect(() => { cargar(); }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const [r1, r2] = await Promise.all([
        catalogoService.recompensas(),
        catalogoService.misCanjes(),
      ]);
      if (r1.success) setRecompensas(r1.data);
      if (r2.success) setMisCanjes(r2.data);
    } catch (err) {
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  // Aplicar filtros y busqueda
  const recompensasFiltradas = useMemo(() => {
    let filtradas = [...recompensas];

    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      filtradas = filtradas.filter(r =>
        r.nombre.toLowerCase().includes(q) ||
        (r.descripcion || '').toLowerCase().includes(q)
      );
    }

    const rango = RANGOS_PRECIO[rangoIdx];
    filtradas = filtradas.filter(r =>
      r.puntos_requeridos >= rango.min && r.puntos_requeridos <= rango.max
    );

    if (tipoFiltro) filtradas = filtradas.filter(r => r.tipo === tipoFiltro);
    if (soloAlcanzables) filtradas = filtradas.filter(r => r.puede_canjear);

    switch (ordenarPor) {
      case 'puntos_asc': filtradas.sort((a, b) => a.puntos_requeridos - b.puntos_requeridos); break;
      case 'puntos_desc': filtradas.sort((a, b) => b.puntos_requeridos - a.puntos_requeridos); break;
      case 'nombre_asc': filtradas.sort((a, b) => a.nombre.localeCompare(b.nombre)); break;
    }

    return filtradas;
  }, [recompensas, busqueda, rangoIdx, tipoFiltro, ordenarPor, soloAlcanzables]);

  const handleCanjear = async (recompensa_id) => {
    setMensaje(null);
    try {
      const res = await catalogoService.canjearRecompensa(recompensa_id);
      if (res.success) {
        setMensaje({ tipo: 'success', texto: res.message });
        actualizarUsuario({ puntos_actuales: res.data.puntos_restantes });
        cargar();
      } else {
        setMensaje({ tipo: 'danger', texto: res.message });
      }
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.response?.data?.message || 'Error al canjear' });
    } finally {
      setConfirmando(null);
    }
  };

  const getTipoIcono = (tipo) => {
    const t = TIPOS_RECOMPENSA.find(x => x.value === tipo);
    return t?.icon || 'bi-gift';
  };

  const getTipoColor = (tipo) => {
    return tipo === 'descuento_porcentaje' ? 'success'
         : tipo === 'producto_gratis' ? 'primary'
         : 'warning';
  };

  if (cargando) return <Loader />;

  return (
    <div>
      <div className="header-florycell">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h4 className="mb-1">Canjea tus puntos</h4>
            <p className="mb-0 opacity-75 small">
              Tienes <strong>{usuario?.puntos_actuales?.toLocaleString()} puntos</strong> disponibles
            </p>
          </div>
          <div className="d-flex gap-2">
            <span className="badge bg-light text-dark px-3 py-2">
              <i className="bi bi-gift-fill text-warning"></i> {recompensasFiltradas.length} recompensas
            </span>
          </div>
        </div>
      </div>

      {mensaje && (
        <div className={`alert alert-${mensaje.tipo} alert-dismissible mt-3`}>
          {mensaje.texto}
          <button className="btn-close" onClick={() => setMensaje(null)}></button>
        </div>
      )}

      {/* Tabs */}
      <div className="d-flex gap-2 mb-3 mt-3">
        <button
          className={`btn ${tab === 'disponibles' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('disponibles')}
        >
          <i className="bi bi-grid"></i> Disponibles
        </button>
        <button
          className={`btn ${tab === 'mis_canjes' ? 'btn-florycell' : 'btn-outline-secondary'}`}
          onClick={() => setTab('mis_canjes')}
        >
          <i className="bi bi-ticket-perforated"></i> Mis canjes ({misCanjes.length})
        </button>
      </div>

      {tab === 'disponibles' ? (
        <>
          {/* BUSCADOR Y FILTROS */}
          <div className="card-florycell p-3 mb-3">
            <div className="row g-2">
              <div className="col-md-4">
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-white"><i className="bi bi-search"></i></span>
                  <input className="form-control" placeholder="Buscar recompensa..."
                         value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                </div>
              </div>
              <div className="col-md-3">
                <select className="form-select form-select-sm" value={rangoIdx}
                        onChange={(e) => setRangoIdx(parseInt(e.target.value))}>
                  {RANGOS_PRECIO.map((r, i) => <option key={i} value={i}>{r.label}</option>)}
                </select>
              </div>
              <div className="col-md-3">
                <select className="form-select form-select-sm" value={tipoFiltro}
                        onChange={(e) => setTipoFiltro(e.target.value)}>
                  {TIPOS_RECOMPENSA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select form-select-sm" value={ordenarPor}
                        onChange={(e) => setOrdenarPor(e.target.value)}>
                  <option value="puntos_asc">Menor precio</option>
                  <option value="puntos_desc">Mayor precio</option>
                  <option value="nombre_asc">A-Z</option>
                </select>
              </div>
            </div>
            <div className="form-check mt-2">
              <input type="checkbox" className="form-check-input" id="alcanzables"
                     checked={soloAlcanzables}
                     onChange={(e) => setSoloAlcanzables(e.target.checked)} />
              <label className="form-check-label small" htmlFor="alcanzables">
                Solo las que puedo canjear con mis {usuario?.puntos_actuales} pts
              </label>
            </div>
          </div>

          {recompensasFiltradas.length === 0 ? (
            <div className="text-center text-muted py-5">
              <i className="bi bi-search" style={{fontSize: '3rem'}}></i>
              <p className="mt-2">No hay recompensas que coincidan con tus filtros</p>
            </div>
          ) : (
            recompensasFiltradas.map(r => (
              <div key={r.id} className={`card-recompensa ${!r.puede_canjear ? 'bloqueada' : ''}`}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`badge bg-${getTipoColor(r.tipo)} small`}>
                      <i className={`bi ${getTipoIcono(r.tipo)}`}></i>
                    </span>
                    <div className="fw-bold">{r.nombre}</div>
                  </div>
                  <div className="small text-muted mb-1">{r.descripcion}</div>
                  <div className="puntos">{r.puntos_requeridos} pts</div>
                  {r.stock_disponible > 0 && r.stock_disponible <= 5 && (
                    <small className="text-danger">
                      <i className="bi bi-fire"></i> Solo quedan {r.stock_disponible}!
                    </small>
                  )}
                </div>

                {confirmando === r.id ? (
                  <div className="d-flex gap-1">
                    <button className="btn btn-sm btn-success" onClick={() => handleCanjear(r.id)}>
                      <i className="bi bi-check"></i> Confirmar
                    </button>
                    <button className="btn btn-sm btn-secondary" onClick={() => setConfirmando(null)}>
                      Cancelar
                    </button>
                  </div>
                ) : r.puede_canjear ? (
                  <button className="btn btn-sm btn-florycell-accent"
                          onClick={() => setConfirmando(r.id)}>
                    <i className="bi bi-gift-fill"></i> Canjear
                  </button>
                ) : (
                  <button className="btn btn-sm btn-secondary" disabled>
                    Faltan {r.puntos_faltantes} pts
                  </button>
                )}
              </div>
            ))
          )}
        </>
      ) : (
        misCanjes.length === 0 ? (
          <div className="text-center text-muted py-5 fade-in">
            <i className="bi bi-ticket-perforated" style={{ fontSize: '3rem' }}></i>
            <p className="mt-2">No has canjeado nada todavia</p>
            <small>Acumula puntos y canjealos por descuentos y productos gratis</small>
          </div>
        ) : (
          <>
            <div className="alert alert-info small fade-in">
              <i className="bi bi-info-circle-fill"></i> <strong>Como usar tu canje:</strong>
              {' '}Presenta el codigo al personal de Florycell cuando hagas tu compra o reparacion.
              Ellos lo validaran y aplicaran tu recompensa.
            </div>
            {misCanjes.map((c, idx) => {
              const expirado = new Date(c.fecha_expiracion) < new Date();
              const estadoEfectivo = expirado && c.estado === 'pendiente' ? 'expirado' : c.estado;
              const estadoClass = {
                'pendiente': 'success', 'usado': 'secondary',
                'expirado': 'warning', 'cancelado': 'danger'
              }[estadoEfectivo] || 'secondary';
              const diasRestantes = Math.ceil(
                (new Date(c.fecha_expiracion) - new Date()) / (1000 * 60 * 60 * 24)
              );

              return (
                <div key={c.id}
                     className={`card-florycell p-3 mb-3 fade-in-up-${(idx % 5) + 1}`}
                     style={{
                       borderLeft: `5px solid var(--bs-${estadoClass})`,
                       background: estadoEfectivo === 'pendiente' ? '#fff8f3' : 'white'
                     }}>
                  <div className="d-flex justify-content-between align-items-start mb-2 flex-wrap gap-2">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="fw-bold">{c.recompensa_nombre}</div>
                      <div className="small text-muted">{c.recompensa_descripcion}</div>
                    </div>
                    <span className={`badge bg-${estadoClass}`} style={{ fontSize: '0.9rem' }}>
                      {estadoEfectivo.toUpperCase()}
                    </span>
                  </div>

                  {estadoEfectivo === 'pendiente' && (
                    <div className="mt-2 p-3 text-center" style={{
                      background: 'linear-gradient(135deg, #1A2E4A 0%, #2c4870 100%)',
                      borderRadius: 8, color: 'white'
                    }}>
                      <small className="opacity-75 d-block mb-1">📱 PRESENTA ESTE CODIGO EN TIENDA</small>
                      <div style={{
                        fontFamily: 'monospace', fontSize: '1.4rem',
                        letterSpacing: '2px', fontWeight: 'bold'
                      }}>
                        {c.codigo_canje}
                      </div>
                      <button className="btn btn-sm btn-light mt-2"
                              onClick={() => {
                                navigator.clipboard.writeText(c.codigo_canje);
                                setMensaje({ tipo: 'success', texto: 'Codigo copiado!' });
                                setTimeout(() => setMensaje(null), 2000);
                              }}>
                        <i className="bi bi-clipboard"></i> Copiar codigo
                      </button>
                    </div>
                  )}

                  <div className="small text-muted mt-2 d-flex justify-content-between flex-wrap gap-2">
                    <span><i className="bi bi-calendar"></i> Canjeado: {new Date(c.fecha_canje).toLocaleDateString('es-ES')}</span>
                    {estadoEfectivo === 'pendiente' && (
                      <span className={diasRestantes <= 7 ? 'text-danger fw-bold' : ''}>
                        <i className="bi bi-clock"></i> Vence en {diasRestantes} dias
                      </span>
                    )}
                    {c.estado === 'usado' && c.fecha_uso && (
                      <span><i className="bi bi-check-circle-fill text-success"></i> Usado el {new Date(c.fecha_uso).toLocaleDateString('es-ES')}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )
      )}
    </div>
  );
}
