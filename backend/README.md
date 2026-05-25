# Florycell Loyal - Backend API

API REST en Node.js + Express para el sistema de lealtad con IA de Florycell y Más.

## 🚀 Instalación

### Requisitos previos
- Node.js 18+ ([descargar](https://nodejs.org))
- PostgreSQL 14+ ([descargar](https://www.postgresql.org/download/))

### Pasos

1. **Instalar dependencias**
```bash
cd backend
npm install
```

2. **Configurar variables de entorno**
```bash
cp .env.example .env
# Editar .env con tus credenciales de PostgreSQL
```

3. **Crear la base de datos**
```bash
# Conectarse a PostgreSQL
psql -U postgres

# Crear la base
CREATE DATABASE florycell_loyal;
\q

# Ejecutar el esquema
psql -U postgres -d florycell_loyal -f ../database/01_schema.sql

# Cargar datos de prueba
psql -U postgres -d florycell_loyal -f ../database/02_seed_data.sql
```

4. **Iniciar el servidor**
```bash
# Modo desarrollo (con auto-reload)
npm run dev

# Modo producción
npm start
```

Servidor disponible en `http://localhost:3001`

## 📡 Endpoints principales

### Autenticación
- `POST /api/auth/registro` - Registrar nuevo cliente
- `POST /api/auth/login` - Login de cliente
- `POST /api/auth/admin/login` - Login de admin
- `GET /api/auth/me` - Datos del usuario actual

### Clientes
- `GET /api/clientes/dashboard` - Dashboard principal
- `GET /api/clientes/historial` - Historial de transacciones
- `GET /api/clientes/movimientos` - Movimientos de puntos
- `GET /api/clientes/dispositivos` - Dispositivos registrados
- `POST /api/clientes/dispositivos` - Agregar dispositivo

### Catálogo
- `GET /api/catalogo/productos` - Lista productos
- `GET /api/catalogo/productos/categorias` - Lista categorías
- `GET /api/catalogo/recompensas` - Recompensas disponibles
- `POST /api/catalogo/recompensas/canjear` - Canjear puntos

### Recomendaciones IA
- `GET /api/recomendaciones` - Recomendaciones vigentes
- `POST /api/recomendaciones/generar` - Generar nuevas
- `POST /api/recomendaciones/:id/click` - Registrar interacción

### Admin
- `GET /api/admin/metricas` - KPIs del negocio
- `GET /api/admin/clientes` - Lista de clientes
- `POST /api/admin/transacciones` - Registrar venta/reparación

## 🔐 Credenciales de prueba

**Admin:**
- Email: `admin@florycell.com`
- Password: `password123`

**Cliente:**
- Email: `maria.perez@correo.com`
- Password: `password123`

## 📂 Estructura

```
backend/
├── src/
│   ├── config/         # Configuración de BD
│   ├── controllers/    # Lógica de negocio
│   ├── middlewares/    # Auth, validaciones
│   ├── routes/         # Definición de rutas
│   └── server.js       # Entry point
├── .env.example
└── package.json
```
