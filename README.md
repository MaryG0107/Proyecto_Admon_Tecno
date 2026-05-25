# 🌸 Florycell Loyal

**Sistema web de programa de lealtad con Inteligencia Artificial para Florycell y Más**

Universidad Mariano Gálvez de Guatemala
Curso: Administración de Tecnologías de Información
Estudiante: Carlos Morales

---

## 📦 Contenido del proyecto

```
florycell/
├── database/          # Esquema PostgreSQL + datos de prueba
├── backend/           # API REST con Node.js + Express
├── ia-service/        # Microservicio de IA con Python + Flask
├── frontend/          # Interfaz web con React + Vite
└── docs/              # Documentación del proyecto
```

## 🏗️ Arquitectura del sistema

El sistema se compone de **4 capas independientes** que se comunican entre sí:

```
┌──────────────────┐       ┌──────────────────┐
│  Frontend React  │ <──>  │  Backend Node.js │
│  (puerto 3000)   │       │  (puerto 3001)   │
└──────────────────┘       └────────┬─────────┘
                                    │
                          ┌─────────┴─────────┐
                          │                   │
                          ▼                   ▼
                  ┌──────────────┐   ┌──────────────────┐
                  │  PostgreSQL  │   │ Microservicio IA │
                  │ (puerto 5432)│   │ (puerto 5001)    │
                  └──────────────┘   └──────────────────┘
```

## 🚀 Instalación rápida

### 1. Base de datos PostgreSQL

```bash
# Crear la base de datos
psql -U postgres -c "CREATE DATABASE florycell_loyal;"

# Cargar esquema y datos de prueba
psql -U postgres -d florycell_loyal -f database/01_schema.sql
psql -U postgres -d florycell_loyal -f database/02_seed_data.sql
```
# actualizar las contraseñas
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d florycell_loyal -f database/fix_passwords.sql


### 2. Backend Node.js

cd florycell

```bash
cd backend
npm install
cp .env.example .env   # Editar con tus credenciales de PostgreSQL
npm run dev            # Servidor en http://localhost:3001
```

### 3. Microservicio de IA Python

```bash
cd ia-service
py -3.12 -m pip install -r requirements.txt
pip install -r requirements.txt
cp .env.example .env
python3 app.py  
py -3.12 app.py       # Servicio en http://localhost:5001
```

### 4. Frontend React

```bash
cd frontend
npm install
npm run dev            # App en http://localhost:3000
```

## 🔐 Credenciales de prueba

**Cliente:** `maria.perez@correo.com` / `password123`
**Admin:** `admin@florycell.com` / `password123`

(Hay 8 clientes y 3 administradores precargados. Ver `database/02_seed_data.sql`)

## 📊 Características técnicas

- **5,854 líneas de código** en 4 servicios
- **23 endpoints REST** documentados
- **11 tablas** PostgreSQL con triggers automáticos
- **3 algoritmos de Machine Learning** combinados:
  - Filtrado Colaborativo (45%)
  - Basado en Contenido (35%)
  - Mantenimiento Predictivo (20%)
- **Autenticación JWT** con bcrypt
- **Frontend responsive** (móvil + desktop)
- **Dashboard admin** con gráficos en tiempo real (Recharts)

## 📖 Documentación detallada

Cada carpeta tiene su propio README con instrucciones específicas:
- `backend/README.md` - API y endpoints
- `ia-service/README.md` - Motor de recomendaciones
- `frontend/README.md` - Stack y pantallas
- `docs/Proyecto_Florycell_Loyal_ATI.docx` - Documento académico completo

## 🎓 Cumplimiento de la rúbrica

Este proyecto cumple integralmente los 10 puntos solicitados en la guía ATI:

| # | Sección | Estado |
|---|---------|--------|
| 1 | Introducción (contexto, problema, justificación) | ✅ |
| 2 | Análisis de Porter (5 fuerzas) | ✅ |
| 3 | Estrategia Competitiva (diferenciación) | ✅ |
| 4 | Diseño de la Aplicación (con sistema funcional real) | ✅ |
| 5 | Uso de Inteligencia Artificial (Scikit-learn) | ✅ |
| 6 | Generación de Valor (cliente + empresa) | ✅ |
| 7 | Costos de Cambio (4 tipos académicos) | ✅ |
| 8 | Impacto Organizacional (procesos + roles) | ✅ |
| 9 | Riesgos (seguridad, privacidad, dependencia) | ✅ |
| 10 | Conclusiones (aprendizajes, viabilidad) | ✅ |
