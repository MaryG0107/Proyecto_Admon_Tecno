-- =====================================================
-- MEJORAS V7 FLORYCELL LOYAL - Hotfix inactividad
-- =====================================================

-- ===== 1. RECREAR VISTA v_clientes_inactivos =====
-- Ahora incluye TODOS los clientes (no solo activos) y agrega estado 'bloqueado'
DROP VIEW IF EXISTS v_clientes_inactivos;

CREATE OR REPLACE VIEW v_clientes_inactivos AS
SELECT
  c.id, c.nombre, c.apellido, c.email, c.telefono,
  c.nivel_lealtad, c.puntos_actuales,
  c.activo,
  COALESCE(c.ultima_actividad, c.ultimo_acceso, c.fecha_registro) AS ultima_actividad,
  EXTRACT(DAY FROM CURRENT_TIMESTAMP -
    COALESCE(c.ultima_actividad, c.ultimo_acceso, c.fecha_registro))::INTEGER AS dias_inactivo,
  CASE
    WHEN c.activo = FALSE THEN 'bloqueado'
    WHEN COALESCE(c.ultima_actividad, c.ultimo_acceso, c.fecha_registro) < CURRENT_TIMESTAMP - INTERVAL '180 days' THEN 'muy_inactivo'
    WHEN COALESCE(c.ultima_actividad, c.ultimo_acceso, c.fecha_registro) < CURRENT_TIMESTAMP - INTERVAL '90 days' THEN 'inactivo'
    WHEN COALESCE(c.ultima_actividad, c.ultimo_acceso, c.fecha_registro) < CURRENT_TIMESTAMP - INTERVAL '30 days' THEN 'en_riesgo'
    ELSE 'activo'
  END AS estado_actividad
FROM clientes c;

-- ===== 2. DATOS DE PRUEBA: Simular inactividad =====
-- Hacer que algunos clientes tengan ultima_actividad vieja para que se vea
-- la distribucion en la pantalla de inactividad

-- Verificar primero que la columna ultima_actividad existe (de V4)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'clientes' AND column_name = 'ultima_actividad') THEN

    -- Cliente 5 (por id) → hace 45 dias (en_riesgo)
    UPDATE clientes
    SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '45 days'
    WHERE id = (SELECT id FROM clientes ORDER BY id OFFSET 4 LIMIT 1);

    -- Cliente 6 → hace 100 dias (inactivo)
    UPDATE clientes
    SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '100 days'
    WHERE id = (SELECT id FROM clientes ORDER BY id OFFSET 5 LIMIT 1);

    -- Cliente 7 → hace 200 dias (muy_inactivo)
    UPDATE clientes
    SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '200 days'
    WHERE id = (SELECT id FROM clientes ORDER BY id OFFSET 6 LIMIT 1);

    -- Cliente 8 → hace 60 dias (en_riesgo)
    UPDATE clientes
    SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '60 days'
    WHERE id = (SELECT id FROM clientes ORDER BY id OFFSET 7 LIMIT 1);

    RAISE NOTICE 'Datos de prueba aplicados: 4 clientes con inactividad simulada';
  END IF;
END $$;

-- ===== 3. VERIFICACION =====
SELECT estado_actividad, COUNT(*) AS clientes
FROM v_clientes_inactivos
GROUP BY estado_actividad
ORDER BY
  CASE estado_actividad
    WHEN 'activo' THEN 1
    WHEN 'en_riesgo' THEN 2
    WHEN 'inactivo' THEN 3
    WHEN 'muy_inactivo' THEN 4
    WHEN 'bloqueado' THEN 5
  END;
