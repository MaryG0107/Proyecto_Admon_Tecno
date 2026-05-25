-- =====================================================
-- FLORYCELL LOYAL - Datos de Prueba (Seed)
-- =====================================================
-- IMPORTANTE: Ejecutar DESPUÉS de 01_schema.sql
-- Las contraseñas hash corresponden a "password123" usando bcrypt
-- =====================================================

-- =====================================================
-- USUARIOS ADMINISTRADORES
-- =====================================================
INSERT INTO usuarios_admin (nombre, email, password_hash, rol) VALUES
('Carlos Morales', 'admin@florycell.com', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', 'administrador'),
('Ana López', 'tecnico@florycell.com', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', 'tecnico'),
('Luis García', 'ventas@florycell.com', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', 'vendedor');

-- =====================================================
-- CATEGORÍAS
-- =====================================================
INSERT INTO categorias (nombre, tipo, descripcion, icono) VALUES
('Fundas y Carcasas', 'accesorio', 'Protección externa para dispositivos', 'shield'),
('Cargadores', 'accesorio', 'Cables y adaptadores de carga', 'plug'),
('Audífonos', 'accesorio', 'Audífonos con cable y bluetooth', 'headphones'),
('Protectores de Pantalla', 'accesorio', 'Cristales templados y películas', 'mobile-screen'),
('Power Banks', 'accesorio', 'Baterías portátiles', 'battery-full'),
('Memorias y Almacenamiento', 'accesorio', 'MicroSD y dispositivos USB', 'sd-card'),
('Reparación de Pantalla', 'servicio', 'Cambio de pantallas LCD/OLED', 'wrench'),
('Cambio de Batería', 'servicio', 'Reemplazo de baterías originales', 'battery-half'),
('Reparación de Software', 'servicio', 'Flasheo, desbloqueo, recuperación', 'code'),
('Limpieza y Mantenimiento', 'servicio', 'Limpieza profunda interna', 'broom');

-- =====================================================
-- PRODUCTOS Y SERVICIOS
-- =====================================================
INSERT INTO productos (categoria_id, sku, nombre, descripcion, precio, stock, puntos_otorgados, compatible_con, es_servicio) VALUES
-- Fundas (categoria 1)
(1, 'FND-IP13-NGR', 'Funda Silicona iPhone 13 Negro', 'Funda de silicona suave con bordes elevados', 120.00, 25, 12, 'iPhone 13, iPhone 13 Pro', FALSE),
(1, 'FND-IP14-AZL', 'Funda Magsafe iPhone 14', 'Compatible con MagSafe, transparente', 180.00, 18, 18, 'iPhone 14, iPhone 14 Pro', FALSE),
(1, 'FND-SAM-S23', 'Funda Samsung S23 Ultra Resistente', 'Doble capa antigolpes', 150.00, 15, 15, 'Samsung Galaxy S23, S23+', FALSE),
(1, 'FND-XIA-13', 'Funda Xiaomi 13 Cuero', 'Cuero sintético elegante', 200.00, 10, 20, 'Xiaomi 13, Xiaomi 13 Pro', FALSE),

-- Cargadores (categoria 2)
(2, 'CRG-USBC-20W', 'Cargador USB-C 20W Carga Rápida', 'Adaptador con tecnología PD', 95.00, 40, 9, 'iPhone 12+, Android USB-C', FALSE),
(2, 'CRG-LGT-2M', 'Cable Lightning 2 metros Reforzado', 'Trenzado de nylon, certificado MFi', 75.00, 50, 7, 'iPhone, iPad', FALSE),
(2, 'CRG-USBC-CBL', 'Cable USB-C a USB-C 1m', 'Soporta carga rápida hasta 100W', 60.00, 60, 6, 'Universal USB-C', FALSE),
(2, 'CRG-CAR-DUAL', 'Cargador para Carro Dual', '2 puertos USB con carga rápida', 110.00, 22, 11, 'Universal', FALSE),

-- Audífonos (categoria 3)
(3, 'AUD-BT-LITE', 'Audífonos Bluetooth In-Ear', 'Cancelación de ruido básica, 6h batería', 180.00, 20, 18, 'Universal Bluetooth', FALSE),
(3, 'AUD-AIRPRO', 'Audífonos TWS Pro', 'True Wireless, estuche con carga inalámbrica', 450.00, 12, 45, 'Universal Bluetooth', FALSE),
(3, 'AUD-CBL-35', 'Audífonos con Cable 3.5mm', 'Sonido HD con micrófono', 45.00, 35, 4, 'Universal Jack 3.5mm', FALSE),

-- Protectores (categoria 4)
(4, 'PRT-IP13-CRS', 'Protector Cristal Templado iPhone 13', '9H dureza, instalación incluida', 45.00, 50, 4, 'iPhone 13', FALSE),
(4, 'PRT-SAM-S23', 'Protector Curvo Samsung S23', 'UV adhesivo, cobertura total', 80.00, 25, 8, 'Samsung Galaxy S23', FALSE),
(4, 'PRT-UNI-PRV', 'Protector Privacidad Universal', 'Pantalla privada anti-espía', 90.00, 18, 9, 'Varios modelos', FALSE),

-- Power Banks (categoria 5)
(5, 'PWB-10K-PD', 'Power Bank 10000mAh PD', 'Carga rápida 20W, doble salida', 220.00, 15, 22, 'Universal', FALSE),
(5, 'PWB-20K-FAST', 'Power Bank 20000mAh', 'Capacidad alta, 3 puertos', 380.00, 10, 38, 'Universal', FALSE),

-- Memorias (categoria 6)
(6, 'MEM-SD-64', 'MicroSD 64GB Clase 10', 'Lectura 100MB/s', 85.00, 30, 8, 'Android, cámaras', FALSE),
(6, 'MEM-SD-128', 'MicroSD 128GB Ultra', 'Lectura 150MB/s', 145.00, 20, 14, 'Android, cámaras', FALSE),

-- SERVICIOS (categorias 7-10)
(7, 'SRV-PANT-IP13', 'Reparación Pantalla iPhone 13', 'Pantalla OLED original, garantía 90 días', 850.00, 999, 85, 'iPhone 13', TRUE),
(7, 'SRV-PANT-IP14', 'Reparación Pantalla iPhone 14', 'Pantalla OLED original, garantía 90 días', 950.00, 999, 95, 'iPhone 14', TRUE),
(7, 'SRV-PANT-SAM', 'Reparación Pantalla Samsung S23', 'AMOLED original, garantía 90 días', 980.00, 999, 98, 'Samsung S23', TRUE),
(8, 'SRV-BAT-IP13', 'Cambio Batería iPhone 13', 'Batería de capacidad original', 650.00, 999, 65, 'iPhone 13', TRUE),
(8, 'SRV-BAT-SAM', 'Cambio Batería Samsung', 'Batería original, instalación', 550.00, 999, 55, 'Samsung Galaxy', TRUE),
(9, 'SRV-SW-FLASH', 'Flasheo de Software', 'Reinstalación de sistema operativo', 250.00, 999, 25, 'Android', TRUE),
(9, 'SRV-SW-UNLK', 'Desbloqueo de Cuenta', 'Recuperación de cuenta Google/Apple ID', 350.00, 999, 35, 'Universal', TRUE),
(10, 'SRV-LIMP-PRO', 'Limpieza Profunda Interna', 'Desarmado y limpieza completa', 150.00, 999, 15, 'Universal', TRUE);

-- =====================================================
-- CLIENTES DE PRUEBA
-- =====================================================
INSERT INTO clientes (nombre, apellido, email, telefono, password_hash, fecha_nacimiento, puntos_actuales, puntos_totales_historicos, nivel_lealtad, consentimiento_datos, consentimiento_marketing) VALUES
('María', 'Pérez', 'maria.perez@correo.com', '50212345678', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1995-04-15', 1250, 1250, 'Bronce', TRUE, TRUE),
('Juan', 'Hernández', 'juan.h@correo.com', '50223456789', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1988-09-22', 3450, 5200, 'Oro', TRUE, TRUE),
('Lucía', 'Ramírez', 'lucia.r@correo.com', '50234567890', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1999-12-03', 800, 1800, 'Plata', TRUE, FALSE),
('Pedro', 'Castillo', 'pedro.c@correo.com', '50245678901', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1992-07-18', 12500, 15800, 'Platino', TRUE, TRUE),
('Sofía', 'Martínez', 'sofia.m@correo.com', '50256789012', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '2000-02-28', 450, 450, 'Bronce', TRUE, TRUE),
('Diego', 'Flores', 'diego.f@correo.com', '50267890123', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1985-11-10', 2100, 3300, 'Plata', TRUE, TRUE),
('Andrea', 'Vásquez', 'andrea.v@correo.com', '50278901234', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1997-06-25', 1750, 2400, 'Plata', TRUE, TRUE),
('Roberto', 'Méndez', 'roberto.m@correo.com', '50289012345', '$2b$10$rXvN0z3yK7T9pQ8wL2mE.uJYxC3vK9bN5tH4sR8wQ2pL6nM3kJ8aO', '1990-03-14', 6800, 7200, 'Oro', TRUE, FALSE);

-- =====================================================
-- DISPOSITIVOS DE LOS CLIENTES
-- =====================================================
INSERT INTO dispositivos_cliente (cliente_id, marca, modelo, color, fecha_compra) VALUES
(1, 'Apple', 'iPhone 13', 'Negro', '2023-03-15'),
(2, 'Samsung', 'Galaxy S23 Ultra', 'Verde', '2023-08-10'),
(2, 'Apple', 'iPhone 14', 'Morado', '2024-02-20'),
(3, 'Xiaomi', 'Redmi Note 12', 'Azul', '2023-11-05'),
(4, 'Apple', 'iPhone 14 Pro', 'Negro Espacial', '2023-01-12'),
(4, 'Apple', 'iPhone 13', 'Blanco', '2022-05-30'),
(5, 'Samsung', 'Galaxy A54', 'Lima', '2024-01-08'),
(6, 'Apple', 'iPhone 13', 'Rosa', '2023-04-22'),
(7, 'Xiaomi', '13 Pro', 'Verde', '2023-09-15'),
(8, 'Samsung', 'Galaxy S23', 'Negro', '2023-06-18');

-- =====================================================
-- TRANSACCIONES Y DETALLE (Historial de 30 días)
-- =====================================================
-- Cliente 1 (María) - 3 transacciones
INSERT INTO transacciones (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal, total, puntos_ganados, metodo_pago, fecha) VALUES
('FLR-20251015-00001', 1, 1, 'reparacion', 850.00, 850.00, 85, 'efectivo', '2025-10-15 14:30:00'),
('FLR-20251102-00002', 1, 3, 'compra', 120.00, 120.00, 12, 'tarjeta', '2025-11-02 11:15:00'),
('FLR-20251118-00003', 1, 3, 'compra', 75.00, 75.00, 7, 'efectivo', '2025-11-18 16:45:00');

INSERT INTO detalle_transaccion (transaccion_id, producto_id, cantidad, precio_unitario, subtotal_linea, dispositivo_id) VALUES
(1, 20, 1, 850.00, 850.00, 1),  -- Reparación pantalla iPhone 13
(2, 1, 1, 120.00, 120.00, NULL), -- Funda iPhone 13
(3, 6, 1, 75.00, 75.00, NULL);   -- Cable Lightning

-- Cliente 2 (Juan) - 5 transacciones
INSERT INTO transacciones (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal, total, puntos_ganados, metodo_pago, fecha) VALUES
('FLR-20250815-00004', 2, 1, 'compra', 450.00, 450.00, 45, 'tarjeta', '2025-08-15 10:20:00'),
('FLR-20250920-00005', 2, 2, 'reparacion', 980.00, 980.00, 98, 'tarjeta', '2025-09-20 15:30:00'),
('FLR-20251005-00006', 2, 3, 'compra', 220.00, 220.00, 22, 'efectivo', '2025-10-05 12:00:00'),
('FLR-20251112-00007', 2, 2, 'reparacion', 550.00, 550.00, 55, 'tarjeta', '2025-11-12 17:15:00'),
('FLR-20251120-00008', 2, 3, 'compra', 180.00, 180.00, 18, 'efectivo', '2025-11-20 13:40:00');

INSERT INTO detalle_transaccion (transaccion_id, producto_id, cantidad, precio_unitario, subtotal_linea, dispositivo_id) VALUES
(4, 10, 1, 450.00, 450.00, NULL),   -- Audífonos TWS Pro
(5, 21, 1, 980.00, 980.00, 2),      -- Reparación pantalla Samsung S23
(6, 15, 1, 220.00, 220.00, NULL),   -- Power Bank 10K
(7, 23, 1, 550.00, 550.00, 2),      -- Cambio batería Samsung
(8, 9, 1, 180.00, 180.00, NULL);    -- Audífonos BT Lite

-- Cliente 3 (Lucía) - 2 transacciones
INSERT INTO transacciones (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal, total, puntos_ganados, metodo_pago, fecha) VALUES
('FLR-20251025-00009', 3, 3, 'compra', 200.00, 200.00, 20, 'efectivo', '2025-10-25 11:30:00'),
('FLR-20251115-00010', 3, 1, 'compra', 60.00, 60.00, 6, 'efectivo', '2025-11-15 14:00:00');

INSERT INTO detalle_transaccion (transaccion_id, producto_id, cantidad, precio_unitario, subtotal_linea) VALUES
(9, 4, 1, 200.00, 200.00),   -- Funda Xiaomi 13
(10, 7, 1, 60.00, 60.00);    -- Cable USB-C

-- Cliente 4 (Pedro - Platino) - cliente frecuente
INSERT INTO transacciones (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal, total, puntos_ganados, metodo_pago, fecha) VALUES
('FLR-20250710-00011', 4, 1, 'reparacion', 950.00, 950.00, 95, 'tarjeta', '2025-07-10 10:00:00'),
('FLR-20250812-00012', 4, 3, 'compra', 380.00, 380.00, 38, 'tarjeta', '2025-08-12 16:20:00'),
('FLR-20250918-00013', 4, 2, 'reparacion', 650.00, 650.00, 65, 'tarjeta', '2025-09-18 11:45:00'),
('FLR-20251020-00014', 4, 3, 'compra', 450.00, 450.00, 45, 'tarjeta', '2025-10-20 15:10:00'),
('FLR-20251108-00015', 4, 1, 'mixta', 1100.00, 1100.00, 110, 'tarjeta', '2025-11-08 13:25:00');

INSERT INTO detalle_transaccion (transaccion_id, producto_id, cantidad, precio_unitario, subtotal_linea, dispositivo_id) VALUES
(11, 21, 1, 950.00, 950.00, 5),     -- Pantalla iPhone 14 Pro
(12, 16, 1, 380.00, 380.00, NULL),  -- Power Bank 20K
(13, 22, 1, 650.00, 650.00, 5),     -- Batería iPhone 13
(14, 10, 1, 450.00, 450.00, NULL),  -- Audífonos TWS Pro
(15, 20, 1, 850.00, 850.00, 6),     -- Pantalla iPhone 13
(15, 12, 1, 45.00, 45.00, NULL),    -- Protector pantalla
(15, 1, 1, 120.00, 120.00, NULL),   -- Funda
(15, 5, 1, 95.00, 95.00, NULL);     -- Cargador

-- Más clientes con transacciones variadas
INSERT INTO transacciones (codigo_factura, cliente_id, usuario_admin_id, tipo, subtotal, total, puntos_ganados, metodo_pago, fecha) VALUES
('FLR-20251110-00016', 5, 3, 'compra', 45.00, 45.00, 4, 'efectivo', '2025-11-10 12:30:00'),
('FLR-20251122-00017', 6, 2, 'reparacion', 250.00, 250.00, 25, 'tarjeta', '2025-11-22 14:20:00'),
('FLR-20251005-00018', 7, 3, 'compra', 150.00, 150.00, 15, 'efectivo', '2025-10-05 16:00:00'),
('FLR-20251015-00019', 8, 1, 'compra', 380.00, 380.00, 38, 'tarjeta', '2025-10-15 11:00:00'),
('FLR-20251030-00020', 8, 3, 'compra', 145.00, 145.00, 14, 'efectivo', '2025-10-30 15:30:00');

INSERT INTO detalle_transaccion (transaccion_id, producto_id, cantidad, precio_unitario, subtotal_linea, dispositivo_id) VALUES
(16, 11, 1, 45.00, 45.00, NULL),    -- Audífonos cable
(17, 24, 1, 250.00, 250.00, 8),     -- Flasheo
(18, 3, 1, 150.00, 150.00, NULL),   -- Funda Samsung
(19, 16, 1, 380.00, 380.00, NULL),  -- Power Bank 20K
(20, 18, 1, 145.00, 145.00, NULL);  -- MicroSD 128GB

-- =====================================================
-- MOVIMIENTOS DE PUNTOS (registro histórico)
-- =====================================================
-- Insertamos los movimientos correspondientes a cada transacción
INSERT INTO movimientos_puntos (cliente_id, tipo, puntos, saldo_anterior, saldo_nuevo, referencia_id, referencia_tipo, descripcion, fecha) VALUES
-- Cliente 1
(1, 'ganados', 85, 0, 85, 1, 'transaccion', 'Compra FLR-20251015-00001', '2025-10-15 14:30:00'),
(1, 'ganados', 12, 85, 97, 2, 'transaccion', 'Compra FLR-20251102-00002', '2025-11-02 11:15:00'),
(1, 'ganados', 7, 97, 104, 3, 'transaccion', 'Compra FLR-20251118-00003', '2025-11-18 16:45:00'),
(1, 'bonificacion', 1146, 104, 1250, NULL, NULL, 'Bonificación de bienvenida acumulada', '2025-11-19 09:00:00'),

-- Cliente 4 (Pedro)
(4, 'ganados', 95, 0, 95, 11, 'transaccion', 'Compra FLR-20250710-00011', '2025-07-10 10:00:00'),
(4, 'ganados', 38, 95, 133, 12, 'transaccion', 'Compra FLR-20250812-00012', '2025-08-12 16:20:00'),
(4, 'ganados', 65, 133, 198, 13, 'transaccion', 'Compra FLR-20250918-00013', '2025-09-18 11:45:00'),
(4, 'ganados', 45, 198, 243, 14, 'transaccion', 'Compra FLR-20251020-00014', '2025-10-20 15:10:00'),
(4, 'ganados', 110, 243, 353, 15, 'transaccion', 'Compra FLR-20251108-00015', '2025-11-08 13:25:00'),
(4, 'bonificacion', 12147, 353, 12500, NULL, NULL, 'Acumulado histórico cliente premium', '2025-11-15 10:00:00');

-- =====================================================
-- RECOMPENSAS DISPONIBLES
-- =====================================================
INSERT INTO recompensas (nombre, descripcion, puntos_requeridos, tipo, valor_descuento, producto_id, activo) VALUES
('10% de Descuento', 'Aplicable en tu próxima reparación', 500, 'descuento_porcentaje', 10.00, NULL, TRUE),
('20% de Descuento', 'Aplicable en cualquier accesorio', 1000, 'descuento_porcentaje', 20.00, NULL, TRUE),
('Protector de Pantalla Gratis', 'Cristal templado con instalación', 1200, 'producto_gratis', NULL, 12, TRUE),
('Limpieza Profunda Gratis', 'Servicio de limpieza interna sin costo', 1500, 'servicio_gratis', NULL, 26, TRUE),
('Funda Premium', 'Funda Magsafe o cuero a elegir', 2000, 'producto_gratis', NULL, 2, TRUE),
('Q50 de Descuento', 'En compras mayores a Q200', 800, 'descuento_monto', 50.00, NULL, TRUE),
('Audífonos Bluetooth', 'Audífonos In-Ear de regalo', 3000, 'producto_gratis', NULL, 9, TRUE),
('Power Bank 10000mAh', 'Cargador portátil de regalo', 4000, 'producto_gratis', NULL, 15, TRUE);

-- =====================================================
-- ALGUNAS RECOMENDACIONES IA INICIALES (semilla)
-- =====================================================
-- El sistema generará más automáticamente, pero damos ejemplos
INSERT INTO recomendaciones (cliente_id, producto_id, score, razon, tipo_recomendacion) VALUES
(1, 5, 0.92, 'Tu cargador habitual podría necesitar reemplazo', 'mantenimiento_predictivo'),
(1, 9, 0.85, 'Clientes con perfil similar al tuyo compraron este producto', 'similar_a_otros'),
(1, 12, 0.78, 'Recomendado tras tu reparación de pantalla reciente', 'cross_sell'),
(2, 2, 0.88, 'Compatible con tu iPhone 14 recién adquirido', 'historial'),
(2, 16, 0.81, 'Power Bank de mayor capacidad para usuarios frecuentes', 'cross_sell'),
(4, 2, 0.94, 'Producto premium para tu nivel Platino', 'similar_a_otros'),
(4, 17, 0.87, 'Ampliación de almacenamiento recomendada', 'historial');

-- =====================================================
-- VERIFICACIÓN
-- =====================================================
SELECT 'Clientes registrados:' AS info, COUNT(*) AS total FROM clientes
UNION ALL SELECT 'Productos en catálogo:', COUNT(*) FROM productos
UNION ALL SELECT 'Transacciones registradas:', COUNT(*) FROM transacciones
UNION ALL SELECT 'Recompensas disponibles:', COUNT(*) FROM recompensas
UNION ALL SELECT 'Recomendaciones IA:', COUNT(*) FROM recomendaciones;
