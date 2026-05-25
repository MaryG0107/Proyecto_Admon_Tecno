# Florycell Loyal - Frontend

Sistema web React para el programa de lealtad de Florycell.

## 🚀 Instalacion

```bash
cd frontend
npm install
npm run dev
```

Disponible en `http://localhost:3000`

## 🎨 Stack

- **React 18** con Hooks
- **Vite** (build tool moderno)
- **React Router 6** (navegacion)
- **Bootstrap 5** + Bootstrap Icons
- **Recharts** (graficos del dashboard admin)
- **Axios** (cliente HTTP)

## 📂 Estructura

```
frontend/
├── src/
│   ├── components/    # Layouts, navbar, loader, rutas protegidas
│   ├── pages/         # Pantallas del cliente
│   ├── pages/admin/   # Pantallas del admin
│   ├── services/      # Comunicacion con backend
│   ├── context/       # Context global (auth)
│   ├── assets/        # Estilos
│   ├── App.jsx        # Configuracion de rutas
│   └── main.jsx       # Entry point
├── vite.config.js     # Proxy al backend en /api
└── package.json
```

## 🔐 Credenciales de prueba

**Cliente:**
- maria.perez@correo.com / password123

**Admin:**
- admin@florycell.com / password123

## 🎯 Pantallas implementadas

### Cliente
- Login / Registro
- Dashboard (puntos, recomendaciones IA, historial)
- Historial completo con filtros
- Canje de recompensas
- Perfil con dispositivos y movimientos de puntos

### Admin
- Login administrativo
- Dashboard con KPIs y graficos (Recharts)
- Listado de clientes con detalle
- Listado de transacciones
- Nueva venta / reparacion (carrito con calculo automatico de puntos)
