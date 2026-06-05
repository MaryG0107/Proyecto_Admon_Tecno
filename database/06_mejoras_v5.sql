-- =====================================================
-- MEJORAS V5 FLORYCELL LOYAL
-- Asignacion de tecnicos, recomendaciones nuevos clientes, fix bugs
-- =====================================================

-- ===== 1. AGREGAR tecnico_id a transacciones =====
ALTER TABLE transacciones
  ADD COLUMN IF NOT EXISTS tecnico_id INTEGER REFERENCES usuarios_admin(id);

CREATE INDEX IF NOT EXISTS idx_transacciones_tecnico ON transacciones(tecnico_id)
  WHERE tecnico_id IS NOT NULL;

-- ===== 2. ACTUALIZAR TRANSACCIONES EXISTENTES SIN estado_reparacion =====
-- Setear estado 'recibido' para reparaciones que no tienen estado aun
UPDATE transacciones
SET estado_reparacion = 'recibido'
WHERE (tipo = 'reparacion' OR tipo = 'mixta')
  AND estado = 'completada'
  AND estado_reparacion IS NULL;

-- ===== 3. ASIGNAR TECNICO POR DEFECTO A REPARACIONES EXISTENTES =====
-- Asignar al primer tecnico disponible las reparaciones sin asignar
DO $$
DECLARE
  primer_tecnico_id INTEGER;
BEGIN
  SELECT id INTO primer_tecnico_id
  FROM usuarios_admin
  WHERE rol = 'tecnico' AND activo = TRUE
  ORDER BY id ASC
  LIMIT 1;

  IF primer_tecnico_id IS NOT NULL THEN
    UPDATE transacciones
    SET tecnico_id = primer_tecnico_id
    WHERE (tipo = 'reparacion' OR tipo = 'mixta')
      AND tecnico_id IS NULL;
  END IF;
END $$;

-- ===== 4. TABLA DE NOTIFICACIONES PARA ADMINS =====
-- (similar a notificaciones pero para personal interno)
CREATE TABLE IF NOT EXISTS notificaciones_admin (
    id SERIAL PRIMARY KEY,
    usuario_admin_id INTEGER NOT NULL REFERENCES usuarios_admin(id) ON DELETE CASCADE,
    tipo VARCHAR(50) NOT NULL,
    titulo VARCHAR(200) NOT NULL,
    mensaje TEXT NOT NULL,
    icono VARCHAR(50) DEFAULT 'bell',
    color VARCHAR(20) DEFAULT 'info',
    enlace VARCHAR(200),
    leida BOOLEAN DEFAULT FALSE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notif_admin_usuario ON notificaciones_admin(usuario_admin_id);
CREATE INDEX IF NOT EXISTS idx_notif_admin_leida ON notificaciones_admin(leida);

-- ===== 5. AGREGAR puntos_por_referidos al cliente =====
-- (para stats: cuanto ha ganado por referidos)
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS puntos_por_referidos INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cantidad_referidos INTEGER DEFAULT 0;

-- Recalcular los acumulados existentes
UPDATE clientes c
SET puntos_por_referidos = COALESCE((
  SELECT SUM(mp.puntos)
  FROM movimientos_puntos mp
  WHERE mp.cliente_id = c.id
    AND mp.puntos > 0
    AND (mp.descripcion ILIKE '%referido%' OR mp.descripcion ILIKE '%refirio%')
), 0);

-- Contar cuantos referidos invito cada cliente
UPDATE clientes c
SET cantidad_referidos = COALESCE((
  SELECT COUNT(*)
  FROM clientes c2
  WHERE c2.referido_por = c.id
), 0);

-- ===== 6. VERIFICACION =====
SELECT 'Transacciones con tecnico asignado:' AS info, COUNT(*) AS total
FROM transacciones WHERE tecnico_id IS NOT NULL
UNION ALL
SELECT 'Reparaciones con estado seteado:', COUNT(*)
FROM transacciones
WHERE estado_reparacion IS NOT NULL
UNION ALL
SELECT 'Tabla notificaciones_admin:', COUNT(*)
FROM notificaciones_admin
UNION ALL
SELECT 'Clientes con stats referidos:', COUNT(*)
FROM clientes WHERE puntos_por_referidos IS NOT NULL;
