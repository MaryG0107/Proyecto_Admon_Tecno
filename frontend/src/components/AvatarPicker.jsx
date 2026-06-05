import { useState } from 'react';
import { clienteService } from '../services';

const ICONOS = [
  'person-circle', 'person-fill', 'person-hearts',
  'emoji-smile', 'emoji-sunglasses', 'emoji-heart-eyes',
  'star-fill', 'lightning-fill', 'gem', 'phone-fill'
];

const COLORES = [
  { id: 'primary', hex: '#0d6efd' },
  { id: 'success', hex: '#28a745' },
  { id: 'warning', hex: '#ffc107' },
  { id: 'danger', hex: '#dc3545' },
  { id: 'info', hex: '#17a2b8' },
  { id: 'secondary', hex: '#6c757d' },
  { id: 'dark', hex: '#343a40' },
  { id: 'florycell', hex: '#B5275C' }
];

export default function AvatarPicker({ currentIcono, currentColor, onUpdate, onClose }) {
  const [icono, setIcono] = useState(currentIcono || 'person-circle');
  const [color, setColor] = useState(currentColor || 'primary');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const colorObj = COLORES.find(c => c.id === color) || COLORES[0];

  const handleGuardar = async () => {
    setError('');
    setGuardando(true);
    try {
      const res = await clienteService.actualizarAvatar(icono, color);
      if (res.success) {
        if (onUpdate) onUpdate(icono, color);
        if (onClose) onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="modal-dialog">
        <div className="modal-content scale-in">
          <div className="modal-header">
            <h5 className="modal-title">
              <i className="bi bi-palette-fill"></i> Personaliza tu avatar
            </h5>
            <button className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            {error && <div className="alert alert-danger small">{error}</div>}

            {/* Preview grande */}
            <div className="text-center mb-4">
              <div className="avatar-cliente mx-auto" style={{
                background: colorObj.hex,
                width: 100, height: 100, fontSize: '3rem'
              }}>
                <i className={`bi bi-${icono}`}></i>
              </div>
              <small className="text-muted d-block mt-2">Vista previa</small>
            </div>

            {/* Iconos */}
            <div className="mb-3">
              <label className="form-label small fw-bold">Elige un icono</label>
              <div className="avatar-picker">
                {ICONOS.map(ico => (
                  <div key={ico}
                       className={`avatar-option ${icono === ico ? 'selected' : ''}`}
                       style={{ background: colorObj.hex }}
                       onClick={() => setIcono(ico)}>
                    <i className={`bi bi-${ico}`}></i>
                  </div>
                ))}
              </div>
            </div>

            {/* Colores */}
            <div className="mb-2">
              <label className="form-label small fw-bold">Elige un color</label>
              <div className="color-picker">
                {COLORES.map(c => (
                  <div key={c.id}
                       className={`color-option ${color === c.id ? 'selected' : ''}`}
                       style={{ background: c.hex }}
                       onClick={() => setColor(c.id)}
                       title={c.id}></div>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button className="btn btn-florycell" onClick={handleGuardar} disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { ICONOS, COLORES };
