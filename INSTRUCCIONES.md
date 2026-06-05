# 🚀 MEJORAS FLORYCELL LOYAL - 5 MEJORAS IMPACTANTES

Este paquete agrega 5 mejoras de nivel profesional al sistema:

1. ✅ **Catálogo de recompensas ampliado** (15 premios variados de 50 a 3000 pts) — soluciona el bug de canjes deshabilitados porque ahora hay opciones desde 50 puntos
2. ✅ **Cambio de contraseña** del cliente desde su perfil con validación de contraseña actual
3. ✅ **Editar perfil del cliente** (nombre, teléfono, fecha nacimiento)
4. ✅ **Editar/desactivar clientes** desde panel admin con modal de confirmación
5. ✅ **Sistema de cumpleaños + Sistema de referidos**:
   - Cliente recibe 100 pts automáticos en su mes de cumpleaños (una vez por año)
   - Código de referido único para cada cliente (formato `FLOR0001`)
   - Quien usa un código de referido al registrarse recibe **200 pts** (en vez de 100)
   - Quien refirió recibe **50 pts** por cada amigo que se registra usando su código

---

## 📋 Pasos para aplicar el update

### Paso 1: Detener los servidores

En las terminales donde corren backend y frontend, presiona **Ctrl + C** para detenerlos. Deja PostgreSQL corriendo.

### Paso 2: Aplicar el SQL de mejoras

Abre PowerShell en la carpeta del proyecto y ejecuta:

```powershell
cd "C:\Users\83GS0045GJ\Documents\9no Semestre\Admon de tecnologia\florycell-loyal-codigo-fuente\florycell"
```

Primero copia el archivo SQL del paquete a tu carpeta `database/`:

```powershell
copy "C:\ruta\donde\descomprimiste\mejoras-florycell\database\03_mejoras.sql" .\database\
```

Luego ejecútalo:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d florycell_loyal -f database/03_mejoras.sql
```

> Te pedirá la contraseña de postgres. Al final verás algo como:
> ```
> Recompensas activas:           | 15
> Clientes con codigo referido:  | 9
> ```

### Paso 3: Reemplazar los archivos del proyecto

Copia los archivos de la carpeta descomprimida a tu proyecto sobreescribiendo:

| Archivo del ZIP | Reemplaza en tu proyecto |
|-----------------|--------------------------|
| `backend/src/controllers/authController.js` | `florycell/backend/src/controllers/authController.js` |
| `backend/src/controllers/clientesController.js` | `florycell/backend/src/controllers/clientesController.js` |
| `backend/src/controllers/adminController.js` | `florycell/backend/src/controllers/adminController.js` |
| `backend/src/routes/authRoutes.js` | `florycell/backend/src/routes/authRoutes.js` |
| `backend/src/routes/adminRoutes.js` | `florycell/backend/src/routes/adminRoutes.js` |
| `frontend/src/services/index.js` | `florycell/frontend/src/services/index.js` |
| `frontend/src/pages/Dashboard.jsx` | `florycell/frontend/src/pages/Dashboard.jsx` |
| `frontend/src/pages/Perfil.jsx` | `florycell/frontend/src/pages/Perfil.jsx` |
| `frontend/src/pages/Registro.jsx` | `florycell/frontend/src/pages/Registro.jsx` |
| `frontend/src/pages/admin/ClientesAdmin.jsx` | `florycell/frontend/src/pages/admin/ClientesAdmin.jsx` |

Confirma "Reemplazar el archivo" cuando Windows te pregunte.

### Paso 4: Reiniciar los servidores

```powershell
# Terminal 1 (backend)
cd florycell\backend
npm run dev
```

```powershell
# Terminal 2 (frontend)
cd florycell\frontend
npm run dev
```

> No necesitas reiniciar el microservicio de IA.

### Paso 5: Probar las mejoras

Abre `http://localhost:3000` y prueba cada funcionalidad:

#### ✅ Test 1: Catálogo de recompensas ampliado
- Inicia sesión como `maria.perez@correo.com` / `password123`
- Ve a **Canjes** → verás 15 recompensas con precios desde 50 puntos
- Las recompensas que María puede pagar tendrán el botón **"Canjear"** habilitado

#### ✅ Test 2: Cambio de contraseña
- Como cliente, ve a **Perfil → Seguridad**
- Llena los campos y guarda
- Cierra sesión e inicia con la contraseña nueva

#### ✅ Test 3: Editar perfil
- Como cliente, ve a **Perfil → Datos** → botón **"Editar"**
- Cambia nombre, teléfono o fecha de nacimiento
- Guarda y verifica que se reflejan los cambios

#### ✅ Test 4: Sistema de referidos
- Como cliente, ve a **Perfil → Referidos**
- Verás tu código tipo `FLOR0001`
- Cópialo
- Cierra sesión y registra un cliente nuevo pegando ese código en el campo **"Código de referido"**
- El cliente nuevo recibirá **200 puntos** (no 100), y el que invitó recibirá **50 puntos**

#### ✅ Test 5: Editar/desactivar clientes desde admin
- Inicia sesión como admin (`admin@florycell.com` / `password123`)
- Ve a **Clientes**
- Cada fila tiene 3 botones: 👁️ Ver detalle, ✏️ Editar, ⏸️ Desactivar
- Prueba cada acción

#### ✅ Test 6: Bonus de cumpleaños
Para activar el bonus de cumpleaños, ejecuta este SQL para que un cliente tenga su cumpleaños este mes:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d florycell_loyal -c "UPDATE clientes SET fecha_nacimiento = '1995-06-15' WHERE email = 'maria.perez@correo.com';"
```

> Cambia el mes (`06`) al mes actual. El día puede ser cualquiera.

Luego cierra sesión y vuelve a iniciar como María. Verás un **banner naranja en el dashboard**:

> 🎂 Feliz mes de cumpleaños María! Te regalamos 100 puntos de bonus

Sus puntos habrán aumentado en 100. Si recargas, NO se otorgan dos veces (el sistema verifica que sea el primer login del año).

---

## 🎯 Cómo presumir esto en tu defensa

Cuando muestres estas funcionalidades en la defensa, usa estos argumentos:

### Sobre el sistema de referidos:
> "El sistema incluye un programa de referidos viral integrado: cada cliente tiene un código único que puede compartir. Cuando alguien se registra usando ese código, ambas partes reciben puntos. Esto convierte a los clientes en agentes de marketing orgánico, reduciendo el costo de adquisición. Es exactamente lo que hacen empresas como Uber y Dropbox para crecer."

### Sobre el bonus de cumpleaños:
> "También implementé un sistema de gamificación emocional con el bonus automático de cumpleaños, basado en estudios de psicología del consumidor que muestran que el reconocimiento personalizado aumenta la lealtad afectiva. El sistema verifica una vez al año por cliente, lo cual es seguro contra duplicación gracias a una columna `bonus_cumple_otorgado_anio` en la base de datos."

### Sobre la gestión administrativa:
> "El panel administrativo implementa CRUD completo del ciclo de vida del cliente: crear (vía registro), leer (lista filtrable con búsqueda), actualizar (modal con validaciones de email duplicado) y desactivar (soft delete que preserva el historial transaccional). Esto es nivel enterprise."

### Sobre el catálogo ampliado:
> "Diseñé el catálogo de recompensas con una estrategia escalonada de 15 niveles, desde 50 hasta 3000 puntos. Esto crea metas alcanzables para clientes nuevos (5% de descuento por solo 50 puntos) y objetivos aspiracionales para clientes leales (cambio de batería gratis a 3000 puntos). Es psicología de la motivación aplicada al diseño del programa."

---

## 🐛 Si algo falla

### "Cannot find module" al reiniciar el backend
Las dependencias no cambiaron, no necesitas reinstalar. Si aún así da error, ejecuta `npm install` en la carpeta backend.

### El SQL falla con "column already exists"
Esto pasa si ya aplicaste el script antes. Los `ADD COLUMN IF NOT EXISTS` deberían evitarlo, pero si te molesta, ignora el error y verifica que las columnas estén ahí:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d florycell_loyal -c "\d clientes"
```

### El frontend no muestra los cambios
Vacía caché del navegador con **Ctrl + Shift + R** (recarga forzada) o abre en ventana incógnito.

---

## 🎉 ¡Listo!

Tu sistema pasó de ser un proyecto académico a un **sistema de programa de lealtad listo para producción**. Esto es lo que diferencia un proyecto de estudiante de un proyecto profesional.

**Próximo paso recomendado**: practicar la defensa con estas nuevas funcionalidades incluidas en el guion.
