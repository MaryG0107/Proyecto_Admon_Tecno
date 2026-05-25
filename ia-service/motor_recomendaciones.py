"""
=====================================================
MOTOR DE RECOMENDACIONES - Florycell Loyal IA
=====================================================
Combina 3 algoritmos de Machine Learning:

1. FILTRADO COLABORATIVO (Item-Item):
   Calcula similitud coseno entre productos basandose
   en patrones de compra. "Clientes que compraron X
   tambien compraron Y".

2. FILTRADO BASADO EN CONTENIDO:
   Recomienda productos compatibles con los dispositivos
   registrados del cliente.

3. MANTENIMIENTO PREDICTIVO:
   Predice cuando el cliente necesitara reemplazar
   accesorios o reparar dispositivos basandose en
   fechas de compra y patrones historicos.

Los tres scores se combinan con pesos ponderados
para generar el ranking final.
=====================================================
"""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import normalize
from database import query_all


class MotorRecomendaciones:
    """Motor principal de recomendaciones de Florycell Loyal"""

    # Pesos de cada algoritmo en el score final
    PESO_COLABORATIVO = 0.45
    PESO_CONTENIDO = 0.35
    PESO_PREDICTIVO = 0.20

    # Vida util tipica de accesorios en dias (mantenimiento predictivo)
    VIDA_UTIL_DIAS = {
        'Cargadores': 240,            # ~8 meses
        'Cables': 180,                # ~6 meses
        'Audífonos': 365,             # ~12 meses
        'Protectores de Pantalla': 270,  # ~9 meses
        'Fundas y Carcasas': 365,     # ~12 meses
        'Power Banks': 730,           # ~24 meses
    }

    def __init__(self):
        self.matriz_compras = None      # matriz cliente x producto
        self.similitud_productos = None # matriz producto x producto
        self.productos = None
        self.clientes = None
        self.ultimo_entrenamiento = None

    # =====================================================
    # ENTRENAMIENTO DEL MODELO
    # =====================================================
    def entrenar(self):
        """
        Carga datos historicos y entrena el modelo colaborativo.
        Se debe ejecutar periodicamente (cada hora o diario).
        """
        print("Entrenando modelo de recomendaciones...")

        # 1. Cargar todas las transacciones completadas
        transacciones = query_all("""
            SELECT t.cliente_id, d.producto_id, d.cantidad,
                   EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - t.fecha))/86400 AS dias_atras
            FROM transacciones t
            JOIN detalle_transaccion d ON t.id = d.transaccion_id
            WHERE t.estado = 'completada'
        """)

        if not transacciones:
            print("No hay transacciones para entrenar")
            return False

        df = pd.DataFrame(transacciones)

        # Aplicar decay temporal: compras recientes pesan mas
        # exp(-dias/180) -> compras de hace 6 meses pesan ~37%
        df['peso'] = df['cantidad'] * np.exp(-df['dias_atras'] / 180)

        # 2. Construir matriz cliente x producto (pivot)
        self.matriz_compras = df.pivot_table(
            index='cliente_id',
            columns='producto_id',
            values='peso',
            aggfunc='sum',
            fill_value=0
        )

        # 3. Normalizar por cliente (L2) y calcular similitud coseno producto-producto
        matriz_norm = normalize(self.matriz_compras.values, norm='l2', axis=1)
        matriz_productos = matriz_norm.T  # transponer para producto x cliente

        self.similitud_productos = cosine_similarity(matriz_productos)

        # 4. Cargar catalogo de productos para enriquecer recomendaciones
        self.productos = pd.DataFrame(query_all("""
            SELECT p.id, p.nombre, p.precio, p.puntos_otorgados,
                   p.compatible_con, p.es_servicio, p.activo,
                   cat.nombre AS categoria, cat.tipo AS tipo_categoria
            FROM productos p
            JOIN categorias cat ON p.categoria_id = cat.id
            WHERE p.activo = TRUE
        """))

        self.ultimo_entrenamiento = datetime.now()

        n_clientes = self.matriz_compras.shape[0]
        n_productos = self.matriz_compras.shape[1]
        n_transacciones = len(df)

        print(f"Modelo entrenado:")
        print(f"   - {n_clientes} clientes")
        print(f"   - {n_productos} productos con interacciones")
        print(f"   - {n_transacciones} transacciones procesadas")
        print(f"   - Matriz de similitud: {self.similitud_productos.shape}")
        return True

    # =====================================================
    # ALGORITMO 1: FILTRADO COLABORATIVO
    # =====================================================
    def _scores_colaborativo(self, cliente_id):
        """
        Calcula scores basados en patrones de compra de clientes similares.
        Devuelve dict {producto_id: score}
        """
        if self.matriz_compras is None or cliente_id not in self.matriz_compras.index:
            return {}

        # Vector de compras del cliente
        vector_cliente = self.matriz_compras.loc[cliente_id].values

        # Producto matricial: similitud x vector cliente
        # Resultado: score predicho para cada producto
        scores_raw = self.similitud_productos @ vector_cliente

        # Normalizar al rango 0-1
        if scores_raw.max() > 0:
            scores_raw = scores_raw / scores_raw.max()

        # Construir dict {producto_id: score}
        productos_ids = self.matriz_compras.columns.tolist()
        scores = dict(zip(productos_ids, scores_raw))

        # Excluir productos que el cliente YA compró
        comprados = set(self.matriz_compras.columns[vector_cliente > 0])
        scores = {pid: s for pid, s in scores.items() if pid not in comprados}

        return scores

    # =====================================================
    # ALGORITMO 2: FILTRADO BASADO EN CONTENIDO
    # =====================================================
    def _scores_contenido(self, dispositivos_cliente):
        """
        Calcula scores basados en compatibilidad con los dispositivos
        del cliente. Un producto compatible con un dispositivo del
        cliente recibe score alto.
        """
        if self.productos is None or not dispositivos_cliente:
            return {}

        scores = {}

        # Construir lista de modelos del cliente (ej: "iPhone 13", "Samsung S23")
        modelos_cliente = []
        marcas_cliente = set()
        for disp in dispositivos_cliente:
            if disp.get('modelo'):
                modelos_cliente.append(disp['modelo'].lower())
            if disp.get('marca'):
                marcas_cliente.add(disp['marca'].lower())

        if not modelos_cliente:
            return {}

        for _, prod in self.productos.iterrows():
            score = 0.0
            compat = (prod.get('compatible_con') or '').lower()

            if not compat or compat == 'universal':
                # Producto universal: score moderado
                score = 0.4
            else:
                # Verificar compatibilidad exacta de modelo
                for modelo in modelos_cliente:
                    if modelo in compat:
                        score = 1.0  # match perfecto
                        break
                # Si no hay match exacto, intentar por marca
                if score == 0.0:
                    for marca in marcas_cliente:
                        if marca in compat:
                            score = 0.6
                            break

            if score > 0:
                scores[int(prod['id'])] = score

        return scores

    # =====================================================
    # ALGORITMO 3: MANTENIMIENTO PREDICTIVO
    # =====================================================
    def _scores_predictivo(self, cliente_id, dispositivos_cliente):
        """
        Predice que productos necesitara el cliente proximamente.
        Compara fecha de ultima compra de cada categoria con la
        vida util tipica del producto.
        """
        scores = {}
        if self.productos is None:
            return scores

        # Obtener historial de compras del cliente con categorias
        historial = query_all("""
            SELECT p.id AS producto_id, cat.nombre AS categoria,
                   p.nombre, MAX(t.fecha) AS ultima_compra,
                   EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - MAX(t.fecha)))/86400 AS dias_desde
            FROM transacciones t
            JOIN detalle_transaccion d ON t.id = d.transaccion_id
            JOIN productos p ON d.producto_id = p.id
            JOIN categorias cat ON p.categoria_id = cat.id
            WHERE t.cliente_id = %s AND t.estado = 'completada'
            GROUP BY p.id, cat.nombre, p.nombre
        """, (cliente_id,))

        if not historial:
            return scores

        # Para cada compra historica, evaluar si esta cerca de necesitar reemplazo
        for item in historial:
            categoria = item['categoria']
            dias_desde = float(item['dias_desde'])
            vida_util = self.VIDA_UTIL_DIAS.get(categoria)

            if not vida_util:
                continue

            # Score = % de vida util consumida
            # 80% consumida -> score 0.8
            # 100% consumida -> score 1.0
            # 120% consumida -> score 1.0 (urgente)
            pct_vida = dias_desde / vida_util

            if pct_vida < 0.7:
                continue  # aun muy nuevo

            # Buscar productos similares en la misma categoria (renovacion)
            productos_categoria = self.productos[
                self.productos['categoria'] == categoria
            ]

            for _, prod in productos_categoria.iterrows():
                score_predictivo = min(pct_vida, 1.0)
                pid = int(prod['id'])
                # Quedarse con el mayor score si ya existe
                scores[pid] = max(scores.get(pid, 0), score_predictivo)

        # Tambien reparaciones: si el cliente NO ha hecho mantenimiento
        # en sus dispositivos por mas de 12 meses, recomendar limpieza
        for disp in dispositivos_cliente or []:
            fecha_compra = disp.get('fecha_compra')
            if not fecha_compra:
                continue
            try:
                if isinstance(fecha_compra, str):
                    fecha_compra = datetime.fromisoformat(fecha_compra)
                edad_dispositivo = (datetime.now() - fecha_compra).days
                if edad_dispositivo > 365:
                    # Recomendar limpieza profunda
                    limpieza = self.productos[
                        self.productos['nombre'].str.contains('Limpieza', case=False, na=False)
                    ]
                    for _, prod in limpieza.iterrows():
                        scores[int(prod['id'])] = 0.85
            except (ValueError, TypeError):
                pass

        return scores

    # =====================================================
    # FUNCION PRINCIPAL: GENERAR RECOMENDACIONES
    # =====================================================
    def recomendar(self, cliente_id, dispositivos=None, top_n=10):
        """
        Genera recomendaciones combinando los 3 algoritmos.

        Args:
            cliente_id: int - ID del cliente
            dispositivos: list - lista de dispositivos del cliente
            top_n: int - cantidad de recomendaciones a devolver

        Returns:
            list de dicts con producto_id, score, razon, tipo_recomendacion
        """
        # Entrenar si no se ha hecho
        if self.matriz_compras is None:
            self.entrenar()

        # Calcular scores de cada algoritmo
        scores_colab = self._scores_colaborativo(cliente_id)
        scores_cont = self._scores_contenido(dispositivos or [])
        scores_pred = self._scores_predictivo(cliente_id, dispositivos or [])

        # Combinar scores con pesos
        productos_candidatos = set(scores_colab.keys()) | \
                              set(scores_cont.keys()) | \
                              set(scores_pred.keys())

        recomendaciones = []
        for pid in productos_candidatos:
            sc = scores_colab.get(pid, 0)
            sn = scores_cont.get(pid, 0)
            sp = scores_pred.get(pid, 0)

            # Score combinado ponderado
            score_final = (self.PESO_COLABORATIVO * sc +
                          self.PESO_CONTENIDO * sn +
                          self.PESO_PREDICTIVO * sp)

            if score_final < 0.1:
                continue  # filtrar muy bajos

            # Determinar razon y tipo principal
            razon, tipo = self._explicar_recomendacion(sc, sn, sp, pid)

            recomendaciones.append({
                'producto_id': pid,
                'score': round(float(score_final), 4),
                'razon': razon,
                'tipo_recomendacion': tipo,
                'desglose': {
                    'colaborativo': round(float(sc), 3),
                    'contenido': round(float(sn), 3),
                    'predictivo': round(float(sp), 3)
                }
            })

        # Ordenar por score descendente y tomar top N
        recomendaciones.sort(key=lambda x: x['score'], reverse=True)
        return recomendaciones[:top_n]

    def _explicar_recomendacion(self, sc, sn, sp, producto_id):
        """Genera una razón legible explicando por qué se recomienda"""
        # El algoritmo dominante determina la razon principal
        max_score = max(sc, sn, sp)

        prod_nombre = ""
        if self.productos is not None:
            match = self.productos[self.productos['id'] == producto_id]
            if not match.empty:
                prod_nombre = match.iloc[0]['nombre']

        if sp == max_score and sp > 0:
            return ("Es momento de renovar este accesorio basado en tu historial",
                   "mantenimiento_predictivo")
        elif sn == max_score and sn > 0:
            return ("Compatible con los dispositivos registrados en tu cuenta",
                   "historial")
        elif sc == max_score and sc > 0:
            return ("Clientes con perfil similar al tuyo compraron este producto",
                   "similar_a_otros")
        else:
            return ("Producto recomendado para ti", "cross_sell")

    def info_modelo(self):
        """Devuelve info del estado del modelo para debugging"""
        return {
            'entrenado': self.matriz_compras is not None,
            'ultimo_entrenamiento': self.ultimo_entrenamiento.isoformat() if self.ultimo_entrenamiento else None,
            'n_clientes_modelo': int(self.matriz_compras.shape[0]) if self.matriz_compras is not None else 0,
            'n_productos_modelo': int(self.matriz_compras.shape[1]) if self.matriz_compras is not None else 0,
            'algoritmos': ['filtrado_colaborativo', 'basado_en_contenido', 'mantenimiento_predictivo'],
            'pesos': {
                'colaborativo': self.PESO_COLABORATIVO,
                'contenido': self.PESO_CONTENIDO,
                'predictivo': self.PESO_PREDICTIVO
            }
        }


# Instancia global del motor
motor = MotorRecomendaciones()
