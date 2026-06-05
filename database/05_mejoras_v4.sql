-- =====================================================
-- MEJORAS V4 FLORYCELL LOYAL - SCRIPT SQL
-- Sistema de inactividad, avatares, notificaciones tecnico, configuracion
-- =====================================================

-- ===== 1. AVATARES DE CLIENTES =====
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS avatar_icono VARCHAR(50) DEFAULT 'person-circle',
  ADD COLUMN IF NOT EXISTS avatar_color VARCHAR(20) DEFAULT 'primary',
  ADD COLUMN IF NOT EXISTS ultima_actividad TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Inicializar ultima_actividad con la fecha del ultimo acceso o registro
UPDATE clientes
SET ultima_actividad = COALESCE(ultimo_acceso, fecha_registro, CURRENT_TIMESTAMP)
WHERE ultima_actividad IS NULL;

-- ===== 2. ESTADO DE INACTIVIDAD =====
-- Agregar columna calculada para inactividad (vista de soporte)
CREATE OR REPLACE VIEW v_clientes_inactivos AS
SELECT
  c.id, c.nombre, c.apellido, c.email, c.telefono,
  c.nivel_lealtad, c.puntos_actuales, c.ultima_actividad,
  EXTRACT(DAY FROM CURRENT_TIMESTAMP - c.ultima_actividad)::INTEGER AS dias_inactivo,
  CASE
    WHEN c.ultima_actividad < CURRENT_TIMESTAMP - INTERVAL '180 days' THEN 'muy_inactivo'
    WHEN c.ultima_actividad < CURRENT_TIMESTAMP - INTERVAL '90 days' THEN 'inactivo'
    WHEN c.ultima_actividad < CURRENT_TIMESTAMP - INTERVAL '30 days' THEN 'en_riesgo'
    ELSE 'activo'
  END AS estado_actividad
FROM clientes c
WHERE c.activo = TRUE;

-- ===== 3. NOTIFICACIONES DEL PERSONAL AL CLIENTE =====
ALTER TABLE notificaciones
  ADD COLUMN IF NOT EXISTS enviada_por_admin INTEGER REFERENCES usuarios_admin(id);

-- ===== 4. CAMPOS DE REPARACION CON NOTIFICACIONES =====
-- Agregar estado de reparacion para que tecnico pueda actualizar
ALTER TABLE transacciones
  ADD COLUMN IF NOT EXISTS estado_reparacion VARCHAR(30) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS notas_tecnico TEXT,
  ADD COLUMN IF NOT EXISTS dispositivo_id INTEGER REFERENCES dispositivos(id);

-- Estados validos: 'recibido', 'diagnosticando', 'en_reparacion', 'esperando_repuesto', 'listo', 'entregado'

-- ===== 5. NOTIFICACIONES PRE-CREADAS PARA CLIENTES INACTIVOS =====
-- "Te extranamos" para clientes inactivos 30-90 dias
INSERT INTO notificaciones (cliente_id, tipo, titulo, mensaje, icono, color, enlace)
SELECT
    c.id,
    'inactividad',
    'Te extranamos!',
    'Hace tiempo que no te vemos. Vuelve y aprovecha tus puntos antes de que pierdas beneficios de tu nivel.',
    'heart-fill',
    'danger',
    '/recompensas'
FROM clientes c
WHERE c.activo = TRUE
  AND c.ultima_actividad < CURRENT_TIMESTAMP - INTERVAL '30 days'
  AND c.ultima_actividad >= CURRENT_TIMESTAMP - INTERVAL '90 days'
  AND NOT EXISTS (
      SELECT 1 FROM notificaciones n
      WHERE n.cliente_id = c.id AND n.tipo = 'inactividad'
        AND n.fecha_creacion > CURRENT_TIMESTAMP - INTERVAL '30 days'
  );

-- ===== 6. INDICES =====
CREATE INDEX IF NOT EXISTS idx_clientes_ultima_actividad ON clientes(ultima_actividad);
CREATE INDEX IF NOT EXISTS idx_transacciones_estado_reparacion ON transacciones(estado_reparacion)
  WHERE estado_reparacion IS NOT NULL;

-- ===== 7. VERIFICACION =====
SELECT
  'Clientes con ultima_actividad:' AS info,
  COUNT(*) AS total FROM clientes WHERE ultima_actividad IS NOT NULL
UNION ALL
SELECT 'Vista v_clientes_inactivos OK:', COUNT(*) FROM v_clientes_inactivos
UNION ALL
SELECT 'Distribucion por estado:', NULL;

-- Mostrar resumen de estados
SELECT estado_actividad, COUNT(*) AS clientes
FROM v_clientes_inactivos
GROUP BY estado_actividad
ORDER BY estado_actividad;
