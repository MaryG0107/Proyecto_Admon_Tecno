-- =====================================================
-- FLORYCELL LOYAL - Corregir contrasenas
-- =====================================================
-- Este script actualiza los hashes de contrasena de
-- todos los usuarios (clientes y admins) para que la
-- contrasena "password123" funcione correctamente.
--
-- Ejecutar UNA SOLA VEZ despues de cargar el seed.
-- =====================================================

-- Actualizar contrasena de todos los administradores
UPDATE usuarios_admin
SET password_hash = '$2a$10$ewLAtqk1ex.x4eIvK.UJleHTEn2sNprW3TFHIXLz9eANd46xZl1NW';

-- Actualizar contrasena de todos los clientes
UPDATE clientes
SET password_hash = '$2a$10$ewLAtqk1ex.x4eIvK.UJleHTEn2sNprW3TFHIXLz9eANd46xZl1NW';

-- Verificar que se actualizaron correctamente
SELECT 'Administradores actualizados:' AS info, COUNT(*) AS total
FROM usuarios_admin
UNION ALL
SELECT 'Clientes actualizados:', COUNT(*) FROM clientes;
