# Florycell Loyal - Microservicio de IA

Motor de recomendaciones con Machine Learning para el sistema de lealtad de Florycell.

## 🧠 Arquitectura del modelo

El motor combina **3 algoritmos** de Machine Learning con pesos ponderados:

| Algoritmo | Peso | Tecnica |
|-----------|------|---------|
| **Filtrado Colaborativo** | 45% | Similitud coseno producto-producto (Item-Item) |
| **Basado en Contenido** | 35% | Match de compatibilidad con dispositivos |
| **Mantenimiento Predictivo** | 20% | Decay temporal vs vida util esperada |

**Score final** = 0.45 × colaborativo + 0.35 × contenido + 0.20 × predictivo

## 🚀 Instalacion

### Requisitos
- Python 3.9+
- PostgreSQL 14+ (compartido con el backend)

### Pasos

```bash
cd ia-service

# Crear entorno virtual (recomendado)
python3 -m venv venv
source venv/bin/activate   # Linux/Mac
# venv\Scripts\activate     # Windows

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
cp .env.example .env

# Iniciar servidor
python3 app.py
```

Servidor disponible en `http://localhost:5001`

## 🧪 Pruebas

```bash
# Test sin necesidad de BD (datos mock)
python3 test_motor.py
```

## 📡 Endpoints

### `GET /` - Info del servicio
Devuelve metadata del microservicio y algoritmos usados.

### `GET /health` - Health check
Estado del servicio y conexion a BD.

### `GET /modelo/info` - Estado del modelo
Metricas del modelo entrenado: numero de clientes, productos, pesos.

### `POST /modelo/entrenar` - Reentrenar
Vuelve a entrenar el modelo con datos actuales de la BD.

### `POST /recomendar` - Generar recomendaciones

**Request:**
```json
{
  "cliente": {
    "id": 1,
    "nivel_lealtad": "Plata",
    "dispositivos": [
      {"marca": "Apple", "modelo": "iPhone 13", "fecha_compra": "2023-03-15"}
    ]
  },
  "top_n": 10
}
```

**Response:**
```json
{
  "success": true,
  "cliente_id": 1,
  "total": 5,
  "recomendaciones": [
    {
      "producto_id": 12,
      "score": 0.601,
      "razon": "Compatible con los dispositivos registrados en tu cuenta",
      "tipo_recomendacion": "historial",
      "desglose": {
        "colaborativo": 0.560,
        "contenido": 1.000,
        "predictivo": 0.000
      }
    }
  ]
}
```

## 🎯 Como funciona cada algoritmo

### 1. Filtrado Colaborativo
1. Construye matriz cliente × producto a partir del historial
2. Aplica decay temporal: compras viejas pesan menos (exp(-dias/180))
3. Normaliza L2 por cliente
4. Calcula matriz de similitud coseno entre productos
5. Para un cliente: producto matricial → score predicho por producto

### 2. Basado en Contenido
1. Lee dispositivos registrados del cliente (marca, modelo)
2. Compara con campo `compatible_con` de cada producto
3. Match exacto de modelo → score 1.0
4. Match de marca → score 0.6
5. Producto universal → score 0.4

### 3. Mantenimiento Predictivo
Vida util tipica de accesorios:
- Cables: 6 meses
- Cargadores: 8 meses
- Protectores: 9 meses
- Audifonos: 12 meses
- Fundas: 12 meses
- Power Banks: 24 meses

Si `dias_desde_compra / vida_util >= 0.7` → recomendar reemplazo
Score = % de vida util consumida (max 1.0)

## 📂 Estructura

```
ia-service/
├── app.py                    # Servidor Flask (entry point)
├── motor_recomendaciones.py  # Logica de los 3 algoritmos
├── database.py               # Conexion a PostgreSQL
├── test_motor.py             # Tests con datos mock
├── requirements.txt
├── .env.example
└── README.md
```
