export default function Loader({ mensaje = 'Cargando...' }) {
  return (
    <div className="loader text-center">
      <div>
        <div className="spinner-florycell mx-auto mb-2"></div>
        <p className="text-muted small mb-0">{mensaje}</p>
      </div>
    </div>
  );
}
