/**
 * Controlador del Chatbot Florycell
 * Sistema híbrido: respuestas locales inteligentes + opcional LLM (Groq)
 *
 * RECURSOS:
 * - Modo local: ~5MB RAM, <100ms latencia, $0
 * - Modo Groq:  ~30MB RAM, 1-3s latencia, $0 (free tier)
 */
const { query } = require('../config/database');

// Configuracion de Groq (opcional)
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// =====================================================================
// PARTE 1: CLASIFICACION DE INTENT (sin IA, basado en palabras clave)
// =====================================================================

const detectarIntent = (mensaje) => {
  const m = mensaje.toLowerCase().trim();

  // Saludos
  if (/^(hola|hi|hey|buen[oa]s|saludos|que tal|holi)/i.test(m)) return 'saludo';

  // Consultas sobre puntos
  if (/(cuantos? puntos|mis puntos|saldo|puntos.*tengo|tengo.*puntos)/i.test(m)) return 'consulta_puntos';

  // Consultas sobre nivel
  if (/(mi nivel|que nivel|nivel.*lealtad|cuanto.*falta.*subir|siguiente nivel)/i.test(m)) return 'consulta_nivel';

  // Recompensas/canjes
  if (/(canjear|recompensa|premio|que puedo.*canjear|cosas.*canjear)/i.test(m)) return 'consulta_recompensas';

  // Reparaciones
  if (/(reparacion|reparar|mi celular|esta listo|cuando.*lista|repararon)/i.test(m)) return 'consulta_reparaciones';

  // Dispositivos
  if (/(mis dispositivos|mi celular|que tengo registrado|telefono registrado)/i.test(m)) return 'consulta_dispositivos';

  // Historial
  if (/(mis compras|que compre|historial|ultimas? compras)/i.test(m)) return 'consulta_historial';

  // Referidos
  if (/(referido|codigo|invitar|amigo|compartir)/i.test(m)) return 'referidos';

  // Recomendaciones
  if (/(recomienda|recomendar|sugiere|que me.*compre|que comprar)/i.test(m)) return 'consulta_recomendaciones';

  // Contacto / horario / ubicacion
  if (/(horario|abren|cierran|donde quedan|ubicacion|direccion|telefono.*tienda)/i.test(m)) return 'contacto';

  // Ayuda
  if (/(ayuda|que puedes|que sabes|opciones|menu)/i.test(m)) return 'ayuda';

  // Agradecimiento
  if (/(gracias|thanks|ty)/i.test(m)) return 'agradecimiento';

  // Despedida
  if (/(adios|bye|chao|hasta luego|nos vemos)/i.test(m)) return 'despedida';

  return 'desconocido';
};

// =====================================================================
// PARTE 2: RESPUESTAS LOCALES (consultando BD)
// =====================================================================

const responderLocal = async (intent, clienteId, mensaje) => {
  switch (intent) {
    case 'saludo': {
      const c = await query('SELECT nombre, puntos_actuales, nivel_lealtad FROM clientes WHERE id = $1', [clienteId]);
      const cliente = c.rows[0];
      const horaActual = new Date().getHours();
      const saludo = horaActual < 12 ? 'Buenos dias' : horaActual < 19 ? 'Buenas tardes' : 'Buenas noches';
      return {
        texto: `${saludo} ${cliente.nombre}! 🌸 Soy Flory, tu asistente virtual de Florycell. Tienes ${cliente.puntos_actuales} puntos y eres nivel ${cliente.nivel_lealtad}. ¿En que puedo ayudarte hoy?`,
        sugerencias: ['¿Cuántos puntos tengo?', '¿Qué puedo canjear?', '¿Cómo está mi reparación?', 'Recomiéndame algo']
      };
    }

    case 'consulta_puntos': {
      const c = await query(
        `SELECT nombre, puntos_actuales, puntos_totales_historicos, nivel_lealtad,
                puntos_por_referidos, cantidad_referidos
         FROM clientes WHERE id = $1`,
        [clienteId]
      );
      const cl = c.rows[0];
      const proxNivel = {
        'Bronce': { siguiente: 'Plata', umbral: 1500 },
        'Plata': { siguiente: 'Oro', umbral: 5000 },
        'Oro': { siguiente: 'Platino', umbral: 15000 },
        'Platino': { siguiente: null, umbral: 0 }
      };
      const info = proxNivel[cl.nivel_lealtad];
      let resp = `📊 Tu saldo actual:\n\n• **${cl.puntos_actuales} puntos disponibles**\n• Nivel: ${cl.nivel_lealtad}\n• Total historico ganado: ${cl.puntos_totales_historicos} pts`;
      if (cl.cantidad_referidos > 0) {
        resp += `\n• Ganados por referidos: ${cl.puntos_por_referidos} pts (${cl.cantidad_referidos} amigos invitados)`;
      }
      if (info.siguiente) {
        const faltan = info.umbral - cl.puntos_totales_historicos;
        if (faltan > 0) {
          resp += `\n\n🎯 Te faltan **${faltan} puntos** para subir a ${info.siguiente}!`;
        }
      } else {
        resp += `\n\n👑 Estas en el nivel maximo!`;
      }
      return { texto: resp, sugerencias: ['¿Qué puedo canjear?', '¿Cómo gano más puntos?'] };
    }

    case 'consulta_nivel': {
      const c = await query(
        `SELECT nombre, nivel_lealtad, puntos_totales_historicos FROM clientes WHERE id = $1`,
        [clienteId]
      );
      const cl = c.rows[0];
      const beneficiosNivel = {
        'Bronce': '10% del valor en puntos, acceso al catalogo de recompensas',
        'Plata': '12% del valor en puntos, servicio prioritario, descuentos exclusivos',
        'Oro': '15% del valor en puntos, garantia extendida +30 dias, diagnostico gratuito',
        'Platino': '20% del valor en puntos, atencion VIP, servicio a domicilio'
      };
      return {
        texto: `🏅 Eres nivel **${cl.nivel_lealtad}** con ${cl.puntos_totales_historicos} puntos historicos.\n\nBeneficios de tu nivel:\n${beneficiosNivel[cl.nivel_lealtad]}`,
        sugerencias: ['¿Cuántos puntos tengo?', '¿Qué puedo canjear?']
      };
    }

    case 'consulta_recompensas': {
      const c = await query('SELECT puntos_actuales FROM clientes WHERE id = $1', [clienteId]);
      const puntos = c.rows[0].puntos_actuales;
      const r = await query(
        `SELECT nombre, puntos_requeridos, descripcion
         FROM recompensas
         WHERE activa = TRUE AND puntos_requeridos <= $1
         ORDER BY puntos_requeridos DESC
         LIMIT 5`,
        [puntos]
      );
      if (r.rowCount === 0) {
        const proxima = await query(
          `SELECT nombre, puntos_requeridos FROM recompensas
           WHERE activa = TRUE AND puntos_requeridos > $1
           ORDER BY puntos_requeridos ASC LIMIT 1`,
          [puntos]
        );
        const prox = proxima.rows[0];
        return {
          texto: `🎁 Con tus ${puntos} puntos aun no puedes canjear nada. La proxima recompensa es **${prox?.nombre}** que requiere ${prox?.puntos_requeridos} puntos. Te faltan ${prox?.puntos_requeridos - puntos} puntos!`,
          sugerencias: ['¿Cómo gano más puntos?', 'Refiere a un amigo']
        };
      }
      let resp = `🎁 Con tus **${puntos} puntos** puedes canjear:\n\n`;
      r.rows.forEach((rec, i) => {
        resp += `${i + 1}. **${rec.nombre}** - ${rec.puntos_requeridos} pts\n`;
        if (rec.descripcion) resp += `   ${rec.descripcion}\n`;
      });
      resp += `\nVe a la seccion "Canjes" para canjearlas!`;
      return { texto: resp, sugerencias: ['¿Cuántos puntos tengo?', 'Ver mis canjes'] };
    }

    case 'consulta_reparaciones': {
      const r = await query(
        `SELECT t.codigo_factura, t.estado_reparacion, t.notas_tecnico, t.fecha,
                ua.nombre AS tecnico
         FROM transacciones t
         LEFT JOIN usuarios_admin ua ON t.tecnico_id = ua.id
         WHERE t.cliente_id = $1 AND (t.tipo = 'reparacion' OR t.tipo = 'mixta')
           AND t.estado = 'completada'
         ORDER BY t.fecha DESC LIMIT 3`,
        [clienteId]
      );
      if (r.rowCount === 0) {
        return {
          texto: `🔧 No tienes reparaciones registradas en este momento. Si necesitas reparar tu dispositivo, visitanos en cualquier sucursal.`,
          sugerencias: ['Ver mis dispositivos', '¿Dónde están?']
        };
      }
      let resp = `🔧 Tus reparaciones recientes:\n\n`;
      const estados = {
        'recibido': '📥 Recibido', 'diagnosticando': '🔍 Diagnosticando',
        'en_reparacion': '🛠️ En reparacion', 'esperando_repuesto': '⏳ Esperando repuesto',
        'listo': '✅ LISTO para recoger!', 'entregado': '📦 Entregado'
      };
      r.rows.forEach(rep => {
        resp += `• **${rep.codigo_factura}** - ${estados[rep.estado_reparacion] || rep.estado_reparacion}\n`;
        if (rep.tecnico) resp += `  Tecnico: ${rep.tecnico}\n`;
        if (rep.notas_tecnico) resp += `  Nota: ${rep.notas_tecnico}\n`;
      });
      return { texto: resp, sugerencias: ['¿Dónde recojo?', 'Ver historial completo'] };
    }

    case 'consulta_dispositivos': {
      const d = await query(
        `SELECT marca, modelo, color, fecha_compra
         FROM dispositivos_cliente WHERE cliente_id = $1`,
        [clienteId]
      );
      if (d.rowCount === 0) {
        return {
          texto: `📱 No tienes dispositivos registrados. Agrega tu dispositivo en tu perfil para recibir recomendaciones especificas!`,
          sugerencias: ['Ir a mi perfil']
        };
      }
      let resp = `📱 Tus dispositivos registrados:\n\n`;
      d.rows.forEach((disp, i) => {
        resp += `${i + 1}. **${disp.marca} ${disp.modelo}**`;
        if (disp.color) resp += ` (${disp.color})`;
        resp += `\n`;
      });
      return { texto: resp, sugerencias: ['Recomiéndame accesorios', '¿Cómo está mi reparación?'] };
    }

    case 'consulta_historial': {
      const t = await query(
        `SELECT codigo_factura, total, tipo, fecha
         FROM transacciones
         WHERE cliente_id = $1 AND estado = 'completada'
         ORDER BY fecha DESC LIMIT 5`,
        [clienteId]
      );
      if (t.rowCount === 0) {
        return {
          texto: `📋 Aun no tienes compras registradas. Visitanos y empieza a acumular puntos!`,
          sugerencias: ['¿Dónde están?']
        };
      }
      let resp = `📋 Tus ultimas ${t.rowCount} transacciones:\n\n`;
      t.rows.forEach(tr => {
        const tipoLabel = { 'compra': '🛒', 'reparacion': '🔧', 'mixta': '📦' };
        const fecha = new Date(tr.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
        resp += `• ${tipoLabel[tr.tipo] || ''} ${tr.codigo_factura} - **Q${parseFloat(tr.total).toFixed(2)}** (${fecha})\n`;
      });
      return { texto: resp, sugerencias: ['Ver historial completo'] };
    }

    case 'referidos': {
      const c = await query(
        `SELECT codigo_referido, puntos_por_referidos, cantidad_referidos FROM clientes WHERE id = $1`,
        [clienteId]
      );
      const cl = c.rows[0];
      return {
        texto: `🎁 Tu codigo de referido es: **${cl.codigo_referido}**\n\nInvita a tus amigos:\n• Ellos reciben **200 puntos** al registrarse con tu codigo\n• Tu recibes **50 puntos** por cada uno\n\nHasta ahora has invitado a ${cl.cantidad_referidos} amigos y ganado ${cl.puntos_por_referidos} puntos por referidos. Ve a Perfil → Referidos para compartir!`,
        sugerencias: ['Compartir por WhatsApp', '¿Cuántos puntos tengo?']
      };
    }

    case 'consulta_recomendaciones': {
      const r = await query(
        `SELECT p.nombre, p.precio, p.id, r.razon
         FROM recomendaciones r
         JOIN productos p ON r.producto_id = p.id
         WHERE r.cliente_id = $1 AND r.fecha_expiracion > CURRENT_TIMESTAMP
         ORDER BY r.score DESC LIMIT 3`,
        [clienteId]
      );
      if (r.rowCount === 0) {
        return {
          texto: `🤖 Aun no tengo recomendaciones para ti. Agrega un dispositivo en tu perfil y te dare sugerencias especificas!`,
          sugerencias: ['Ver mis dispositivos']
        };
      }
      let resp = `🤖 Mis recomendaciones para ti:\n\n`;
      r.rows.forEach((rec, i) => {
        resp += `${i + 1}. **${rec.nombre}** - Q${parseFloat(rec.precio).toFixed(2)}\n`;
        if (rec.razon) resp += `   _${rec.razon}_\n\n`;
      });
      return { texto: resp, sugerencias: ['Ver más opciones', '¿Cuántos puntos tengo?'] };
    }

    case 'contacto':
      return {
        texto: `📍 **Florycell - Contactanos:**\n\n• 🕐 Horario: Lunes a Sabado 9:00 AM - 7:00 PM\n• 📞 Telefono: 2222-3333\n• 📧 Email: contacto@florycell.com\n• 📍 Direccion: Coban, Alta Verapaz, zona 1 (por el Mercado Cantonal)\n\nEstamos aqui para ayudarte!`,
        sugerencias: ['¿Cómo está mi reparación?', 'Recomiéndame algo']
      };

    case 'ayuda':
      return {
        texto: `🌸 Soy **Flory**, tu asistente virtual de Florycell. Puedo ayudarte con:\n\n• 💰 Consultar tus **puntos** y nivel de lealtad\n• 🎁 Mostrarte que **recompensas** puedes canjear\n• 🔧 Estado de tus **reparaciones**\n• 📱 Tus **dispositivos** registrados\n• 🤖 **Recomendaciones** personalizadas\n• 🎉 Tu codigo de **referidos**\n• 📋 Historial de tus compras\n• 📍 Horarios y contacto\n\nSolo preguntame con tus propias palabras!`,
        sugerencias: ['¿Cuántos puntos tengo?', '¿Qué puedo canjear?', '¿Cómo está mi reparación?']
      };

    case 'agradecimiento':
      return {
        texto: `🌸 De nada! Para eso estoy aqui. Si necesitas algo mas, preguntame!`,
        sugerencias: ['¿Qué puedo canjear?', 'Recomiéndame algo']
      };

    case 'despedida':
      return {
        texto: `Hasta luego! 🌸 Vuelve cuando necesites algo. Que tengas un excelente dia!`,
        sugerencias: []
      };

    default:
      return null; // No pudimos responder localmente, intentar con LLM
  }
};

// =====================================================================
// PARTE 3: LLAMADA OPCIONAL A GROQ LLM (preguntas abiertas)
// =====================================================================

const responderConIA = async (mensaje, clienteId, historial = []) => {
  if (!GROQ_API_KEY) {
    return {
      texto: `🤔 No entendi tu pregunta. Puedes preguntarme sobre tus puntos, recompensas, reparaciones, dispositivos o recomendaciones. Escribe "ayuda" para ver todo lo que puedo hacer.`,
      sugerencias: ['Ayuda', '¿Cuántos puntos tengo?'],
      fuente: 'fallback'
    };
  }

  try {
    // Obtener contexto del cliente
    const ctx = await query(
      `SELECT nombre, nivel_lealtad, puntos_actuales,
              (SELECT json_agg(marca || ' ' || modelo) FROM dispositivos_cliente WHERE cliente_id = $1) AS dispositivos
       FROM clientes WHERE id = $1`,
      [clienteId]
    );
    const cliente = ctx.rows[0];

    const systemPrompt = `Eres "Flory", asistente virtual de Florycell, tienda de celulares y accesorios en Coban, Alta Verapaz, Guatemala.
Personalidad: amigable, breve, profesional, usa emojis con moderacion. Responde en espanol.

Datos de la empresa:
- Direccion: Coban, Alta Verapaz, zona 1 (por el Mercado Cantonal)
- Horario: Lunes a Sabado 9:00 AM - 7:00 PM
- Telefono: 2222-3333
- Email: contacto@florycell.com

Datos del cliente actual:
- Nombre: ${cliente.nombre}
- Nivel: ${cliente.nivel_lealtad}
- Puntos: ${cliente.puntos_actuales}
- Dispositivos: ${cliente.dispositivos?.join(', ') || 'ninguno'}

Reglas estrictas:
- Manten respuestas cortas (max 3-4 oraciones)
- Solo habla sobre temas relacionados con Florycell (celulares, accesorios, reparaciones, programa de lealtad)
- Si te preguntan donde recoger algo o donde queda la tienda, di SIEMPRE "Coban, Alta Verapaz, zona 1 (por el Mercado Cantonal)"
- Si te preguntan algo fuera de tema, redirige amablemente
- NO inventes precios o promociones especificas
- Si necesitan ayuda concreta (canje, reparacion) sugiere ir a la seccion correspondiente`;

    const mensajes = [
      { role: 'system', content: systemPrompt },
      ...historial.slice(-6).map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: mensaje }
    ];

    const axios = require('axios');
    const respuesta = await axios.post(GROQ_URL, {
      model: GROQ_MODEL,
      messages: mensajes,
      temperature: 0.7,
      max_tokens: 200
    }, {
      headers: { 'Authorization': `Bearer ${GROQ_API_KEY}` },
      timeout: 10000
    });

    const texto = respuesta.data.choices[0].message.content;
    return { texto, sugerencias: [], fuente: 'groq' };
  } catch (err) {
    console.error('Error Groq:', err.message);
    return {
      texto: `🤔 No pude procesar tu pregunta en este momento. ¿Quieres preguntarme algo sobre tus puntos, reparaciones o recompensas?`,
      sugerencias: ['¿Cuántos puntos tengo?', 'Ayuda'],
      fuente: 'fallback'
    };
  }
};

// =====================================================================
// ENDPOINT PRINCIPAL
// =====================================================================

const conversar = async (req, res) => {
  try {
    const clienteId = req.user.id;
    const { mensaje, historial = [] } = req.body;

    if (!mensaje || mensaje.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Mensaje vacio' });
    }

    if (mensaje.length > 500) {
      return res.status(400).json({ success: false, message: 'Mensaje demasiado largo (max 500 caracteres)' });
    }

    // 1. Clasificar intent
    const intent = detectarIntent(mensaje);

    // 2. Intentar respuesta local
    let respuesta = await responderLocal(intent, clienteId, mensaje);

    // 3. Si no se pudo, usar LLM (Groq) o fallback
    if (!respuesta) {
      respuesta = await responderConIA(mensaje, clienteId, historial);
    } else {
      respuesta.fuente = 'local';
    }

    res.json({
      success: true,
      intent,
      ...respuesta
    });
  } catch (error) {
    console.error('Error chatbot:', error);
    res.status(500).json({
      success: false,
      message: 'Error en chatbot: ' + error.message
    });
  }
};

module.exports = { conversar };
