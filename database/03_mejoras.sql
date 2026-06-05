-- =====================================================
-- MEJORAS FLORYCELL LOYAL - SCRIPT SQL
-- Aplicar despues del seed inicial
-- =====================================================

-- ===== 1. CATALOGO DE RECOMPENSAS AMPLIADO =====
DELETE FROM recompensas WHERE id NOT IN (SELECT recompensa_id FROM canjes WHERE recompensa_id IS NOT NULL);

INSERT INTO recompensas (nombre, descripcion, puntos_requeridos, tipo, valor_descuento, producto_id, activo, stock_disponible) VALUES
('5% de Descuento', 'Descuento en tu proxima compra de accesorios', 50, 'descuento_porcentaje', 5.00, NULL, TRUE, -1),
('Mica de Cristal Gratis', 'Una mica protectora de pantalla incluida', 100, 'producto_gratis', NULL, NULL, TRUE, 20),
('Limpieza Express Gratis', 'Limpieza basica de tu dispositivo sin costo', 150, 'servicio_gratis', NULL, NULL, TRUE, -1),
('10% de Descuento', 'Aplicable en tu proxima reparacion', 200, 'descuento_porcentaje', 10.00, NULL, TRUE, -1),
('Cable USB-C Gratis', 'Cable de calidad para carga rapida', 250, 'producto_gratis', NULL, NULL, TRUE, 15),
('Funda Basica Gratis', 'Funda protectora para tu modelo de telefono', 300, 'producto_gratis', NULL, NULL, TRUE, 10),
('15% de Descuento', 'Aplicable en cualquier reparacion o producto', 400, 'descuento_porcentaje', 15.00, NULL, TRUE, -1),
('Audifonos Cableados', 'Audifonos in-ear de buena calidad', 500, 'producto_gratis', NULL, NULL, TRUE, 8),
('20% de Descuento VIP', 'Descuento especial nivel VIP', 600, 'descuento_porcentaje', 20.00, NULL, TRUE, -1),
('Cargador 20W Gratis', 'Cargador rapido USB-C de 20 vatios', 700, 'producto_gratis', NULL, NULL, TRUE, 12),
('Diagnostico Completo', 'Revision tecnica completa de tu dispositivo', 800, 'servicio_gratis', NULL, NULL, TRUE, -1),
('25% de Descuento Premium', 'El mayor descuento disponible', 1000, 'descuento_porcentaje', 25.00, NULL, TRUE, -1),
('Power Bank 10000mAh', 'Bateria portatil de gran capacidad', 1500, 'producto_gratis', NULL, NULL, TRUE, 5),
('Audifonos Bluetooth', 'Audifonos inalambricos de calidad', 2000, 'producto_gratis', NULL, NULL, TRUE, 5),
('Cambio de Bateria GRATIS', 'Cambio completo de bateria sin costo (incluye mano de obra)', 3000, 'servicio_gratis', NULL, NULL, TRUE, 3);

-- ===== 2. SISTEMA DE REFERIDOS =====
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS codigo_referido VARCHAR(20) UNIQUE,
  ADD COLUMN IF NOT EXISTS referido_por INTEGER REFERENCES clientes(id),
  ADD COLUMN IF NOT EXISTS bonus_cumple_otorgado_anio INTEGER DEFAULT NULL;

UPDATE clientes SET codigo_referido = 'FLOR' || LPAD(id::text, 4, '0')
WHERE codigo_referido IS NULL;

CREATE INDEX IF NOT EXISTS idx_clientes_codigo_referido ON clientes(codigo_referido);
CREATE INDEX IF NOT EXISTS idx_clientes_referido_por ON clientes(referido_por);

-- ===== 3. VERIFICACION =====
SELECT 'Recompensas activas:' AS info, COUNT(*) AS total FROM recompensas WHERE activo = TRUE
UNION ALL
SELECT 'Clientes con codigo referido:', COUNT(*) FROM clientes WHERE codigo_referido IS NOT NULL;
