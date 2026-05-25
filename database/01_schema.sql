-- =====================================================
-- FLORYCELL LOYAL - Esquema de Base de Datos PostgreSQL
-- Sistema Web de Programa de Lealtad con IA
-- Autor: Carlos Morales
-- Universidad Mariano Gálvez - Administración de TI
-- =====================================================

-- Eliminar tablas si existen (para recrear limpio)
DROP TABLE IF EXISTS recomendaciones CASCADE;
DROP TABLE IF EXISTS movimientos_puntos CASCADE;
DROP TABLE IF EXISTS detalle_transaccion CASCADE;
DROP TABLE IF EXISTS transacciones CASCADE;
DROP TABLE IF EXISTS canjes CASCADE;
DROP TABLE IF EXISTS recompensas CASCADE;
DROP TABLE IF EXISTS productos CASCADE;
DROP TABLE IF EXISTS categorias CASCADE;
DROP TABLE IF EXISTS dispositivos_cliente CASCADE;
DROP TABLE IF EXISTS clientes CASCADE;
DROP TABLE IF EXISTS usuarios_admin CASCADE;

-- =====================================================
-- 1. USUARIOS ADMINISTRADORES (staff de Florycell)
-- =====================================================
CREATE TABLE usuarios_admin (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(30) NOT NULL CHECK (rol IN ('administrador', 'tecnico', 'vendedor')),
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP
);

COMMENT ON TABLE usuarios_admin IS 'Personal de Florycell con acceso al panel administrativo';

-- =====================================================
-- 2. CLIENTES (usuarios del programa de lealtad)
-- =====================================================
CREATE TABLE clientes (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    telefono VARCHAR(20) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    fecha_nacimiento DATE,
    puntos_actuales INTEGER DEFAULT 0 CHECK (puntos_actuales >= 0),
    puntos_totales_historicos INTEGER DEFAULT 0,
    nivel_lealtad VARCHAR(20) DEFAULT 'Bronce' CHECK (nivel_lealtad IN ('Bronce', 'Plata', 'Oro', 'Platino')),
    consentimiento_datos BOOLEAN DEFAULT FALSE,
    consentimiento_marketing BOOLEAN DEFAULT FALSE,
    activo BOOLEAN DEFAULT TRUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP
);

CREATE INDEX idx_clientes_email ON clientes(email);
CREATE INDEX idx_clientes_telefono ON clientes(telefono);

COMMENT ON TABLE clientes IS 'Clientes registrados en el programa de lealtad Florycell Loyal';
COMMENT ON COLUMN clientes.puntos_actuales IS 'Puntos disponibles para canjear actualmente';
COMMENT ON COLUMN clientes.puntos_totales_historicos IS 'Total de puntos ganados desde el registro (define nivel)';

-- =====================================================
-- 3. DISPOSITIVOS DEL CLIENTE (para IA predictiva)
-- =====================================================
CREATE TABLE dispositivos_cliente (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    marca VARCHAR(50) NOT NULL,
    modelo VARCHAR(100) NOT NULL,
    color VARCHAR(30),
    imei VARCHAR(20),
    fecha_compra DATE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notas TEXT
);

CREATE INDEX idx_dispositivos_cliente ON dispositivos_cliente(cliente_id);

COMMENT ON TABLE dispositivos_cliente IS 'Dispositivos asociados a cada cliente para personalizar recomendaciones';

-- =====================================================
-- 4. CATEGORÍAS DE PRODUCTOS Y SERVICIOS
-- =====================================================
CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('accesorio', 'servicio')),
    descripcion TEXT,
    icono VARCHAR(50)
);

-- =====================================================
-- 5. PRODUCTOS Y SERVICIOS
-- =====================================================
CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias(id),
    sku VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL CHECK (precio >= 0),
    stock INTEGER DEFAULT 0 CHECK (stock >= 0),
    puntos_otorgados INTEGER NOT NULL DEFAULT 0,
    compatible_con VARCHAR(255), -- ej: "iPhone 13, iPhone 14"
    es_servicio BOOLEAN DEFAULT FALSE,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    url_imagen VARCHAR(255)
);

CREATE INDEX idx_productos_categoria ON productos(categoria_id);
CREATE INDEX idx_productos_activo ON productos(activo);

COMMENT ON COLUMN productos.puntos_otorgados IS 'Puntos que gana el cliente al comprar este producto';
COMMENT ON COLUMN productos.compatible_con IS 'Lista de modelos compatibles, separados por coma (para IA)';

-- =====================================================
-- 6. TRANSACCIONES (cabecera de cada venta/reparación)
-- =====================================================
CREATE TABLE transacciones (
    id SERIAL PRIMARY KEY,
    codigo_factura VARCHAR(30) UNIQUE NOT NULL,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    usuario_admin_id INTEGER REFERENCES usuarios_admin(id),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('compra', 'reparacion', 'mixta')),
    subtotal DECIMAL(10,2) NOT NULL,
    descuento DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) NOT NULL,
    puntos_ganados INTEGER DEFAULT 0,
    metodo_pago VARCHAR(30),
    estado VARCHAR(20) DEFAULT 'completada' CHECK (estado IN ('pendiente', 'completada', 'cancelada')),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observaciones TEXT
);

CREATE INDEX idx_transacciones_cliente ON transacciones(cliente_id);
CREATE INDEX idx_transacciones_fecha ON transacciones(fecha);

-- =====================================================
-- 7. DETALLE DE TRANSACCIÓN (productos/servicios en cada venta)
-- =====================================================
CREATE TABLE detalle_transaccion (
    id SERIAL PRIMARY KEY,
    transaccion_id INTEGER NOT NULL REFERENCES transacciones(id) ON DELETE CASCADE,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal_linea DECIMAL(10,2) NOT NULL,
    dispositivo_id INTEGER REFERENCES dispositivos_cliente(id), -- para reparaciones
    notas_servicio TEXT
);

CREATE INDEX idx_detalle_transaccion ON detalle_transaccion(transaccion_id);
CREATE INDEX idx_detalle_producto ON detalle_transaccion(producto_id);

-- =====================================================
-- 8. RECOMPENSAS DISPONIBLES (catálogo de canjes)
-- =====================================================
CREATE TABLE recompensas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    puntos_requeridos INTEGER NOT NULL CHECK (puntos_requeridos > 0),
    tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('descuento_porcentaje', 'producto_gratis', 'servicio_gratis', 'descuento_monto')),
    valor_descuento DECIMAL(10,2), -- monto o porcentaje
    producto_id INTEGER REFERENCES productos(id), -- si es producto/servicio gratis
    stock_disponible INTEGER DEFAULT -1, -- -1 = ilimitado
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- 9. CANJES (historial de redenciones de puntos)
-- =====================================================
CREATE TABLE canjes (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    recompensa_id INTEGER NOT NULL REFERENCES recompensas(id),
    puntos_usados INTEGER NOT NULL,
    codigo_canje VARCHAR(20) UNIQUE NOT NULL,
    estado VARCHAR(20) DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'usado', 'expirado', 'cancelado')),
    fecha_canje TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_uso TIMESTAMP,
    fecha_expiracion TIMESTAMP
);

CREATE INDEX idx_canjes_cliente ON canjes(cliente_id);

-- =====================================================
-- 10. MOVIMIENTOS DE PUNTOS (libro mayor de puntos)
-- =====================================================
CREATE TABLE movimientos_puntos (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ganados', 'canjeados', 'expirados', 'bonificacion', 'ajuste')),
    puntos INTEGER NOT NULL, -- positivo si gana, negativo si pierde
    saldo_anterior INTEGER NOT NULL,
    saldo_nuevo INTEGER NOT NULL,
    referencia_id INTEGER, -- id de transaccion o canje
    referencia_tipo VARCHAR(20), -- 'transaccion' o 'canje'
    descripcion VARCHAR(255),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_movimientos_cliente ON movimientos_puntos(cliente_id);
CREATE INDEX idx_movimientos_fecha ON movimientos_puntos(fecha);

COMMENT ON TABLE movimientos_puntos IS 'Auditoría completa de cada movimiento de puntos del cliente';

-- =====================================================
-- 11. RECOMENDACIONES IA (cache de resultados del motor)
-- =====================================================
CREATE TABLE recomendaciones (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    score DECIMAL(5,4) NOT NULL CHECK (score >= 0 AND score <= 1),
    razon VARCHAR(255),
    tipo_recomendacion VARCHAR(30) CHECK (tipo_recomendacion IN ('historial', 'similar_a_otros', 'mantenimiento_predictivo', 'cross_sell')),
    mostrada BOOLEAN DEFAULT FALSE,
    clickeada BOOLEAN DEFAULT FALSE,
    convertida BOOLEAN DEFAULT FALSE,
    fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion TIMESTAMP DEFAULT CURRENT_TIMESTAMP + INTERVAL '7 days'
);

CREATE INDEX idx_recomendaciones_cliente ON recomendaciones(cliente_id);
CREATE INDEX idx_recomendaciones_score ON recomendaciones(score DESC);

COMMENT ON TABLE recomendaciones IS 'Cache de recomendaciones generadas por el motor de IA';
COMMENT ON COLUMN recomendaciones.score IS 'Puntuación de relevancia 0-1 generada por el modelo';

-- =====================================================
-- TRIGGERS Y FUNCIONES AUTOMÁTICAS
-- =====================================================

-- Función: Actualizar puntos del cliente cuando se inserta un movimiento
CREATE OR REPLACE FUNCTION actualizar_puntos_cliente()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE clientes
    SET puntos_actuales = NEW.saldo_nuevo,
        puntos_totales_historicos = CASE
            WHEN NEW.puntos > 0 THEN puntos_totales_historicos + NEW.puntos
            ELSE puntos_totales_historicos
        END,
        nivel_lealtad = CASE
            WHEN puntos_totales_historicos + GREATEST(NEW.puntos, 0) >= 10000 THEN 'Platino'
            WHEN puntos_totales_historicos + GREATEST(NEW.puntos, 0) >= 5000 THEN 'Oro'
            WHEN puntos_totales_historicos + GREATEST(NEW.puntos, 0) >= 1500 THEN 'Plata'
            ELSE 'Bronce'
        END
    WHERE id = NEW.cliente_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_actualizar_puntos
AFTER INSERT ON movimientos_puntos
FOR EACH ROW
EXECUTE FUNCTION actualizar_puntos_cliente();

-- Función: Generar código de factura automático
CREATE OR REPLACE FUNCTION generar_codigo_factura()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.codigo_factura IS NULL OR NEW.codigo_factura = '' THEN
        NEW.codigo_factura := 'FLR-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(NEW.id::TEXT, 5, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- VISTAS ÚTILES PARA REPORTES
-- =====================================================

-- Vista: Resumen de cliente con estadísticas
CREATE OR REPLACE VIEW v_resumen_clientes AS
SELECT
    c.id,
    c.nombre || ' ' || c.apellido AS nombre_completo,
    c.email,
    c.telefono,
    c.nivel_lealtad,
    c.puntos_actuales,
    c.puntos_totales_historicos,
    COUNT(DISTINCT t.id) AS total_transacciones,
    COALESCE(SUM(t.total), 0) AS gasto_total,
    MAX(t.fecha) AS ultima_compra,
    c.fecha_registro
FROM clientes c
LEFT JOIN transacciones t ON c.id = t.cliente_id AND t.estado = 'completada'
GROUP BY c.id;

-- Vista: Productos más vendidos
CREATE OR REPLACE VIEW v_productos_top AS
SELECT
    p.id,
    p.nombre,
    cat.nombre AS categoria,
    COUNT(d.id) AS veces_vendido,
    SUM(d.cantidad) AS unidades_totales,
    SUM(d.subtotal_linea) AS ingresos_totales
FROM productos p
JOIN categorias cat ON p.categoria_id = cat.id
LEFT JOIN detalle_transaccion d ON p.id = d.producto_id
GROUP BY p.id, cat.nombre
ORDER BY unidades_totales DESC NULLS LAST;

-- Vista: Efectividad de recomendaciones IA
CREATE OR REPLACE VIEW v_efectividad_ia AS
SELECT
    DATE_TRUNC('week', fecha_generacion) AS semana,
    COUNT(*) AS recomendaciones_generadas,
    SUM(CASE WHEN mostrada THEN 1 ELSE 0 END) AS mostradas,
    SUM(CASE WHEN clickeada THEN 1 ELSE 0 END) AS clickeadas,
    SUM(CASE WHEN convertida THEN 1 ELSE 0 END) AS convertidas,
    ROUND(100.0 * SUM(CASE WHEN convertida THEN 1 ELSE 0 END) / NULLIF(SUM(CASE WHEN mostrada THEN 1 ELSE 0 END), 0), 2) AS tasa_conversion_pct
FROM recomendaciones
GROUP BY DATE_TRUNC('week', fecha_generacion)
ORDER BY semana DESC;

-- =====================================================
-- FIN DEL ESQUEMA
-- =====================================================
