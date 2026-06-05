import { useState, useRef, useEffect } from 'react';
import { clienteService } from '../services';

export default function Chatbot() {
  const [abierto, setAbierto] = useState(false);
  const [minimizado, setMinimizado] = useState(false);
  const [mensajes, setMensajes] = useState([]);
  const [input, setInput] = useState('');
  const [pensando, setPensando] = useState(false);
  const [sugerencias, setSugerencias] = useState([
    '¿Cuántos puntos tengo?',
    '¿Qué puedo canjear?',
    '¿Cómo está mi reparación?',
    'Recomiéndame algo'
  ]);
  const mensajesRef = useRef(null);
  const inputRef = useRef(null);

  // Saludo inicial cuando se abre por primera vez
  useEffect(() => {
    if (abierto && mensajes.length === 0) {
      enviar('Hola', true);
    }
  }, [abierto]);

  // Auto-scroll al fondo
  useEffect(() => {
    if (mensajesRef.current) {
      mensajesRef.current.scrollTop = mensajesRef.current.scrollHeight;
    }
  }, [mensajes, pensando]);

  // Auto-focus al input
  useEffect(() => {
    if (abierto && !minimizado && inputRef.current && !pensando) {
      inputRef.current.focus();
    }
  }, [abierto, minimizado, pensando]);

  const enviar = async (texto, esInicial = false) => {
    const mensaje = (texto || input).trim();
    if (!mensaje || pensando) return;

    // Agregar mensaje del usuario al historial (solo si NO es el saludo inicial)
    const nuevosMensajes = esInicial
      ? []
      : [...mensajes, { role: 'user', content: mensaje, timestamp: new Date() }];

    setMensajes(nuevosMensajes);
    setInput('');
    setPensando(true);

    try {
      // Enviar al backend con historial reciente para contexto
      const historialParaIA = nuevosMensajes.slice(-6).map(m => ({
        role: m.role, content: m.content
      }));
      const res = await clienteService.chatbot(mensaje, historialParaIA);

      if (res.success) {
        setMensajes([
          ...nuevosMensajes,
          {
            role: 'assistant',
            content: res.texto,
            fuente: res.fuente,
            timestamp: new Date()
          }
        ]);
        setSugerencias(res.sugerencias || []);
      }
    } catch (err) {
      setMensajes([
        ...nuevosMensajes,
        {
          role: 'assistant',
          content: '😕 Hubo un error al procesar tu mensaje. Intenta de nuevo.',
          timestamp: new Date()
        }
      ]);
    } finally {
      setPensando(false);
    }
  };

  const limpiarChat = () => {
    setMensajes([]);
    setSugerencias([
      '¿Cuántos puntos tengo?',
      '¿Qué puedo canjear?',
      '¿Cómo está mi reparación?',
      'Recomiéndame algo'
    ]);
    enviar('Hola', true);
  };

  return (
    <>
      {/* Boton flotante para abrir */}
      {!abierto && (
        <button
          onClick={() => setAbierto(true)}
          style={{
            position: 'fixed', bottom: 20, right: 20, zIndex: 1000,
            width: 60, height: 60, borderRadius: '50%',
            background: 'linear-gradient(135deg, #B5275C 0%, #D14A7E 100%)',
            border: 'none', color: 'white', fontSize: '1.5rem',
            boxShadow: '0 6px 20px rgba(181, 39, 92, 0.4)',
            cursor: 'pointer',
            animation: 'pulse-chatbot 2s ease-in-out infinite'
          }}
          title="Hablar con Flory"
        >
          <i className="bi bi-chat-heart-fill"></i>
        </button>
      )}

      {/* Ventana del chatbot */}
      {abierto && (
        <div style={{
          position: 'fixed',
          bottom: minimizado ? -370 : 20,
          right: 20,
          zIndex: 1000,
          width: 360,
          height: minimizado ? 60 : 520,
          maxHeight: 'calc(100vh - 40px)',
          background: 'white',
          borderRadius: 16,
          boxShadow: '0 10px 40px rgba(0,0,0,0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          transition: 'all 0.3s ease'
        }}>
          {/* Header */}
          <div style={{
            background: 'linear-gradient(135deg, #B5275C 0%, #D14A7E 100%)',
            color: 'white', padding: '12px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                background: 'rgba(255,255,255,0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.3rem'
              }}>
                🌸
              </div>
              <div>
                <div style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>
                  Flory · Asistente Florycell
                </div>
                <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                  <span style={{
                    display: 'inline-block', width: 8, height: 8,
                    background: '#4CAF50', borderRadius: '50%', marginRight: 4
                  }}></span>
                  En línea · Responde al instante
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button onClick={limpiarChat}
                      style={{ background: 'transparent', border: 'none', color: 'white',
                              cursor: 'pointer', padding: 4 }}
                      title="Limpiar conversacion">
                <i className="bi bi-arrow-clockwise"></i>
              </button>
              <button onClick={() => setMinimizado(!minimizado)}
                      style={{ background: 'transparent', border: 'none', color: 'white',
                              cursor: 'pointer', padding: 4 }}
                      title={minimizado ? 'Maximizar' : 'Minimizar'}>
                <i className={`bi bi-${minimizado ? 'arrows-fullscreen' : 'dash'}`}></i>
              </button>
              <button onClick={() => setAbierto(false)}
                      style={{ background: 'transparent', border: 'none', color: 'white',
                              cursor: 'pointer', padding: 4 }}
                      title="Cerrar">
                <i className="bi bi-x-lg"></i>
              </button>
            </div>
          </div>

          {!minimizado && (
            <>
              {/* Mensajes */}
              <div ref={mensajesRef} style={{
                flex: 1, overflowY: 'auto', padding: 16,
                background: '#FFF5F7'
              }}>
                {mensajes.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '20px 0', color: '#999' }}>
                    <i className="bi bi-chat-heart" style={{ fontSize: '2rem', opacity: 0.5 }}></i>
                    <p style={{ marginTop: 8, fontSize: '0.85rem' }}>Iniciando conversacion...</p>
                  </div>
                )}

                {mensajes.map((m, i) => (
                  <div key={i} style={{
                    display: 'flex',
                    justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
                    marginBottom: 12
                  }}>
                    <div style={{
                      maxWidth: '85%',
                      padding: '10px 14px',
                      borderRadius: m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: m.role === 'user'
                        ? 'linear-gradient(135deg, #B5275C 0%, #D14A7E 100%)'
                        : 'white',
                      color: m.role === 'user' ? 'white' : '#333',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                      fontSize: '0.88rem',
                      whiteSpace: 'pre-wrap',
                      lineHeight: 1.4
                    }}>
                      {m.content.split(/(\*\*[^*]+\*\*)/).map((parte, j) =>
                        parte.startsWith('**') && parte.endsWith('**') ? (
                          <strong key={j}>{parte.slice(2, -2)}</strong>
                        ) : (
                          <span key={j}>{parte}</span>
                        )
                      )}
                      {m.fuente && m.role === 'assistant' && (
                        <div style={{ fontSize: '0.65rem', opacity: 0.5, marginTop: 4 }}>
                          {m.fuente === 'groq' ? '🤖 IA' : m.fuente === 'local' ? '📊 Datos' : '💬'}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {pensando && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}>
                    <div style={{
                      padding: '12px 16px', borderRadius: '16px 16px 16px 4px',
                      background: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                    }}>
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                    </div>
                  </div>
                )}
              </div>

              {/* Sugerencias */}
              {sugerencias.length > 0 && !pensando && (
                <div style={{ padding: '8px 12px', borderTop: '1px solid #F0E0E5', background: '#FFF' }}>
                  <div style={{ fontSize: '0.7rem', color: '#999', marginBottom: 6 }}>Sugerencias:</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {sugerencias.slice(0, 3).map((s, i) => (
                      <button key={i}
                              onClick={() => enviar(s)}
                              style={{
                                fontSize: '0.75rem',
                                padding: '5px 10px',
                                background: 'transparent',
                                border: '1px solid #B5275C',
                                color: '#B5275C',
                                borderRadius: 16,
                                cursor: 'pointer'
                              }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input */}
              <form onSubmit={(e) => { e.preventDefault(); enviar(); }}
                    style={{
                      padding: 12, borderTop: '1px solid #F0E0E5',
                      background: 'white', display: 'flex', gap: 8
                    }}>
                <input ref={inputRef}
                       type="text"
                       value={input}
                       onChange={(e) => setInput(e.target.value)}
                       placeholder="Escribe tu pregunta..."
                       disabled={pensando}
                       maxLength={500}
                       style={{
                         flex: 1, padding: '8px 12px',
                         border: '1px solid #F0E0E5', borderRadius: 20,
                         fontSize: '0.88rem', outline: 'none'
                       }} />
                <button type="submit"
                        disabled={pensando || !input.trim()}
                        style={{
                          width: 40, height: 40, borderRadius: '50%',
                          background: input.trim() ? 'linear-gradient(135deg, #B5275C 0%, #D14A7E 100%)' : '#ccc',
                          border: 'none', color: 'white',
                          cursor: input.trim() ? 'pointer' : 'not-allowed'
                        }}>
                  <i className="bi bi-send-fill"></i>
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Estilos CSS embebidos */}
      <style>{`
        @keyframes pulse-chatbot {
          0%, 100% { transform: scale(1); box-shadow: 0 6px 20px rgba(181, 39, 92, 0.4); }
          50% { transform: scale(1.05); box-shadow: 0 8px 25px rgba(181, 39, 92, 0.6); }
        }
        .typing-dot {
          display: inline-block; width: 7px; height: 7px;
          background: #B5275C; border-radius: 50%; margin-right: 3px;
          animation: typing-bounce 1.4s ease-in-out infinite;
        }
        .typing-dot:nth-child(2) { animation-delay: 0.2s; }
        .typing-dot:nth-child(3) { animation-delay: 0.4s; }
        @keyframes typing-bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
          30% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>
    </>
  );
}
