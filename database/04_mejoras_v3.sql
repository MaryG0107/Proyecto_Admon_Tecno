-- =====================================================
-- MEJORAS V3 FLORYCELL LOYAL - SCRIPT SQL
-- Aplicar después del seed inicial y de las mejoras V1/V2
-- =====================================================

-- ===== 1. AGREGAR COLUMNA usado_por_admin a canjes =====
ALTER TABLE canjes
  ADD COLUMN IF NOT EXISTS usado_por_admin INTEGER REFERENCES usuarios_admin(id);

-- ===== 2. CREAR TABLA DE NOTIFICACIONES (cliente) =====
CREATE TABLE IF NOT EXISTS notificaciones (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    tipo VARCHAR(50) NOT NULL,
    titulo VARCHAR(200) NOT NULL,
    mensaje TEXT NOT NULL,
    icono VARCHAR(50) DEFAULT 'bell',
    color VARCHAR(20) DEFAULT 'info',
    enlace VARCHAR(200),
    leida BOOLEAN DEFAULT FALSE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notif_cliente ON notificaciones(cliente_id);
CREATE INDEX IF NOT EXISTS idx_notif_leida ON notificaciones(leida);

-- ===== 3. CREAR ALGUNAS NOTIFICACIONES DE EJEMPLO =====
-- Generar notificaciones para los clientes existentes
INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
SELECT
    c.id,
    'bienvenida',
    'Bienvenido(a) a Florycell Loyal',
    'Gracias por unirte. Acumula puntos en cada compra y reparacion.',
    'star-fill',
    'success',
    '/dashboard'
FROM clientes c
WHERE NOT EXISTS (
    SELECT 1 FROM notificaciones n
    WHERE n.cliente_id = c.id AND n.tipo = 'bienvenida'
);

-- Notificacion de progreso para clientes cerca del siguiente nivel
INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
SELECT
    c.id,
    'progreso_nivel',
    'Estas cerca del siguiente nivel',
    'Te faltan menos de 500 puntos para alcanzar el siguiente nivel de lealtad',
    'trophy-fill',
    'warning',
    '/dashboard'
FROM clientes c
WHERE c.nivel_lealtad = 'Bronce' AND c.puntos_totales_historicos >= 1000
  AND NOT EXISTS (
      SELECT 1 FROM notificaciones n
      WHERE n.cliente_id = c.id AND n.tipo = 'progreso_nivel'
  );

-- Notificacion sobre referidos para clientes existentes
INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
SELECT
    c.id,
    'referido',
    'Invita amigos y gana puntos',
    'Comparte tu codigo de referido y gana 50 pts por cada amigo que se registre',
    'gift-fill',
    'primary',
    '/perfil'
FROM clientes c
WHERE c.codigo_referido IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM notificaciones n
      WHERE n.cliente_id = c.id AND n.tipo = 'referido'
  );

-- ===== 4. CREAR TABLA DE BENEFICIOS POR NIVEL =====
CREATE TABLE IF NOT EXISTS beneficios_nivel (
    id SERIAL PRIMARY KEY,
    nivel VARCHAR(20) NOT NULL,
    icono VARCHAR(50) NOT NULL,
    titulo VARCHAR(100) NOT NULL,
    descripcion TEXT NOT NULL,
    orden INTEGER DEFAULT 0
);

-- Limpiar y poblar beneficios
DELETE FROM beneficios_nivel;

INSERT INTO beneficios_nivel (nivel, icono, titulo, descripcion, orden) VALUES
-- BRONCE
('Bronce', 'star-fill', 'Acumulacion de puntos', '10% del valor de cada compra se convierte en puntos', 1),
('Bronce', 'gift-fill', 'Acceso al catalogo', 'Canjea puntos por descuentos y productos basicos', 2),
('Bronce', 'cake2-fill', 'Bonus de cumpleanos', '100 puntos extra en tu mes de cumpleanos', 3),

-- PLATA
('Plata', 'star-fill', 'Todo lo de Bronce', 'Incluye todos los beneficios del nivel anterior', 1),
('Plata', 'percent', 'Acumulacion mejorada', '12% del valor en puntos (en vez de 10%)', 2),
('Plata', 'lightning-fill', 'Servicio prioritario', 'Atencion preferente en reparaciones', 3),
('Plata', 'gift-fill', 'Recompensas exclusivas', 'Acceso a recompensas Plata o superior', 4),

-- ORO
('Oro', 'star-fill', 'Todo lo de Plata', 'Incluye todos los beneficios anteriores', 1),
('Oro', 'percent', 'Acumulacion premium', '15% del valor en puntos', 2),
('Oro', 'shield-fill', 'Garantia extendida', '+30 dias de garantia en reparaciones', 3),
('Oro', 'truck', 'Diagnostico gratuito', 'Revision tecnica sin costo', 4),
('Oro', 'cake2-fill', 'Bonus de cumple doble', '200 puntos en tu cumpleanos', 5),

-- PLATINO
('Platino', 'star-fill', 'Todo lo de Oro', 'Incluye todos los beneficios anteriores', 1),
('Platino', 'percent', 'Maxima acumulacion', '20% del valor en puntos', 2),
('Platino', 'gem', 'Atencion VIP', 'Linea directa con el gerente', 3),
('Platino', 'truck', 'Servicio a domicilio', 'Recogida y entrega de dispositivos', 4),
('Platino', 'shield-fill', 'Garantia premium', '+60 dias en todas las reparaciones', 5),
('Platino', 'cake2-fill', 'Bonus de cumple triple', '300 puntos en tu cumpleanos', 6),
('Platino', 'star-fill', 'Eventos exclusivos', 'Invitaciones a lanzamientos y promociones VIP', 7);

-- ===== 5. VERIFICACION =====
SELECT 'Canjes con columna admin:' AS info,
       COUNT(*) AS total FROM canjes
UNION ALL
SELECT 'Notificaciones creadas:', COUNT(*) FROM notificaciones
UNION ALL
SELECT 'Beneficios por nivel:', COUNT(*) FROM beneficios_nivel;
