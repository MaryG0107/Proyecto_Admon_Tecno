/**
 * Migraciones automáticas
 * Se ejecutan al iniciar el backend para asegurar que el esquema este actualizado
 * Idempotentes: se pueden correr multiples veces sin causar problemas
 */
const { query } = require('./database');

const migraciones = [
  {
    nombre: 'V3: Agregar columnas avatar y ultima_actividad a clientes',
    sql: `
      ALTER TABLE clientes
        ADD COLUMN IF NOT EXISTS avatar_icono VARCHAR(50) DEFAULT 'person-circle',
        ADD COLUMN IF NOT EXISTS avatar_color VARCHAR(20) DEFAULT 'primary',
        ADD COLUMN IF NOT EXISTS ultima_actividad TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS puntos_por_referidos INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS cantidad_referidos INTEGER DEFAULT 0;
    `
  },
  {
    nombre: 'V3: Tabla notificaciones',
    sql: `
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
        enviada_por_admin INTEGER REFERENCES usuarios_admin(id),
        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_notif_cliente ON notificaciones(cliente_id);
      CREATE INDEX IF NOT EXISTS idx_notif_leida ON notificaciones(leida);
    `
  },
  {
    nombre: 'V3: Tabla beneficios_nivel y datos',
    sql: `
      CREATE TABLE IF NOT EXISTS beneficios_nivel (
        id SERIAL PRIMARY KEY,
        nivel VARCHAR(20) NOT NULL,
        icono VARCHAR(50) NOT NULL,
        titulo VARCHAR(100) NOT NULL,
        descripcion TEXT NOT NULL,
        orden INTEGER DEFAULT 0
      );
    `
  },
  {
    nombre: 'V3: Poblar beneficios_nivel (si vacia)',
    sql: `
      INSERT INTO beneficios_nivel (nivel, icono, titulo, descripcion, orden)
      SELECT * FROM (VALUES
        ('Bronce', 'star-fill', 'Acumulacion basica', '10% del valor en puntos', 1),
        ('Bronce', 'gift-fill', 'Catalogo de recompensas', 'Canjea puntos por descuentos', 2),
        ('Plata', 'percent', 'Acumulacion mejorada', '12% del valor en puntos', 1),
        ('Plata', 'lightning-fill', 'Servicio prioritario', 'Atencion preferente', 2),
        ('Oro', 'percent', 'Acumulacion premium', '15% del valor en puntos', 1),
        ('Oro', 'shield-fill', 'Garantia extendida', '+30 dias en reparaciones', 2),
        ('Oro', 'truck', 'Diagnostico gratuito', 'Sin costo', 3),
        ('Platino', 'percent', 'Maxima acumulacion', '20% del valor en puntos', 1),
        ('Platino', 'gem', 'Atencion VIP', 'Linea directa con gerente', 2),
        ('Platino', 'truck', 'Servicio a domicilio', 'Recogida y entrega', 3)
      ) AS t
      WHERE NOT EXISTS (SELECT 1 FROM beneficios_nivel LIMIT 1);
    `
  },
  {
    nombre: 'V3: Columna usado_por_admin en canjes',
    sql: `
      ALTER TABLE canjes
        ADD COLUMN IF NOT EXISTS usado_por_admin INTEGER REFERENCES usuarios_admin(id);
    `
  },
  {
    nombre: 'V5: Columnas de reparacion en transacciones',
    sql: `
      ALTER TABLE transacciones
        ADD COLUMN IF NOT EXISTS tecnico_id INTEGER REFERENCES usuarios_admin(id),
        ADD COLUMN IF NOT EXISTS estado_reparacion VARCHAR(30) DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS notas_tecnico TEXT;
    `
  },
  {
    nombre: 'V5: Tabla notificaciones_admin',
    sql: `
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
    `
  },
  {
    nombre: 'V5: Setear estado_reparacion a reparaciones sin estado',
    sql: `
      UPDATE transacciones
      SET estado_reparacion = 'recibido'
      WHERE (tipo = 'reparacion' OR tipo = 'mixta')
        AND estado = 'completada'
        AND estado_reparacion IS NULL;
    `
  },
  {
    nombre: 'V5: Auto-asignar primer tecnico a reparaciones sin tecnico',
    sql: `
      UPDATE transacciones
      SET tecnico_id = (
        SELECT id FROM usuarios_admin
        WHERE LOWER(rol) = 'tecnico' AND activo = TRUE
        ORDER BY id ASC LIMIT 1
      )
      WHERE (tipo = 'reparacion' OR tipo = 'mixta')
        AND tecnico_id IS NULL
        AND EXISTS (SELECT 1 FROM usuarios_admin WHERE LOWER(rol) = 'tecnico' AND activo = TRUE);
    `
  },
  {
    nombre: 'V7: Recrear vista v_clientes_inactivos (sin filtro activo, con bloqueado)',
    sql: `
      DROP VIEW IF EXISTS v_clientes_inactivos;
      CREATE VIEW v_clientes_inactivos AS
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
    `
  },
  {
    nombre: 'V7: Simular inactividad en clientes de prueba (solo si tienen actividad reciente)',
    sql: `
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'clientes' AND column_name = 'ultima_actividad') THEN
          UPDATE clientes SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '45 days'
          WHERE id = (SELECT id FROM clientes WHERE ultima_actividad > CURRENT_TIMESTAMP - INTERVAL '30 days' ORDER BY id OFFSET 3 LIMIT 1);

          UPDATE clientes SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '100 days'
          WHERE id = (SELECT id FROM clientes WHERE ultima_actividad > CURRENT_TIMESTAMP - INTERVAL '30 days' ORDER BY id OFFSET 4 LIMIT 1);

          UPDATE clientes SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '200 days'
          WHERE id = (SELECT id FROM clientes WHERE ultima_actividad > CURRENT_TIMESTAMP - INTERVAL '30 days' ORDER BY id OFFSET 5 LIMIT 1);

          UPDATE clientes SET ultima_actividad = CURRENT_TIMESTAMP - INTERVAL '60 days'
          WHERE id = (SELECT id FROM clientes WHERE ultima_actividad > CURRENT_TIMESTAMP - INTERVAL '30 days' ORDER BY id OFFSET 6 LIMIT 1);
        END IF;
      END $$;
    `
  },
  {
    nombre: 'V8: Agregar rol contador (modificar CHECK constraint)',
    sql: `
      DO $$
      BEGIN
        ALTER TABLE usuarios_admin DROP CONSTRAINT IF EXISTS usuarios_admin_rol_check;
        ALTER TABLE usuarios_admin ADD CONSTRAINT usuarios_admin_rol_check
          CHECK (rol IN ('administrador', 'tecnico', 'vendedor', 'contador'));
      EXCEPTION WHEN OTHERS THEN
        NULL; -- ignorar si ya estaba
      END $$;
    `
  },
  {
    nombre: 'V11: Recalcular stats de referidos (puntos_por_referidos y cantidad_referidos)',
    sql: `
      -- Recalcular puntos ganados por referidos basado en movimientos historicos
      UPDATE clientes c
      SET puntos_por_referidos = COALESCE((
        SELECT SUM(mp.puntos)
        FROM movimientos_puntos mp
        WHERE mp.cliente_id = c.id
          AND mp.puntos > 0
          AND (mp.descripcion ILIKE '%referido%' OR mp.descripcion ILIKE '%refirio%' OR mp.descripcion ILIKE '%invitaste%')
      ), 0);

      -- Recalcular cantidad de amigos invitados
      UPDATE clientes c
      SET cantidad_referidos = COALESCE((
        SELECT COUNT(*)
        FROM clientes c2
        WHERE c2.referido_por = c.id
      ), 0);

      -- Si existe gente con cantidad_referidos > 0 pero puntos_por_referidos = 0,
      -- significa que el bonus historico no se registro. Compensar con 50 pts por referido.
      UPDATE clientes
      SET puntos_por_referidos = cantidad_referidos * 50
      WHERE cantidad_referidos > 0 AND puntos_por_referidos = 0;
    `
  }
];

async function ejecutarMigraciones() {
  console.log('🔄 Verificando migraciones de BD...');
  let aplicadas = 0;
  let errores = 0;

  for (const m of migraciones) {
    try {
      await query(m.sql);
      aplicadas++;
    } catch (error) {
      console.error(`  ❌ ${m.nombre}: ${error.message}`);
      errores++;
    }
  }

  console.log(`✅ Migraciones procesadas: ${aplicadas} ok, ${errores} con error\n`);
}

module.exports = { ejecutarMigraciones };
