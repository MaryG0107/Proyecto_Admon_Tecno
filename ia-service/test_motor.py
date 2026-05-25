"""
Test unitario del motor de IA sin necesidad de PostgreSQL.
Mockea las consultas a BD con datos de ejemplo para validar
que los 3 algoritmos funcionan correctamente.
"""
import sys
import numpy as np
import pandas as pd
from unittest.mock import patch
from datetime import datetime

# Datos mockeados que simulan lo que devolveria la BD
TRANSACCIONES_MOCK = [
    # Cliente 1 (iPhone 13) - compro funda y cargador hace 8 meses (cargador ya viejo)
    {'cliente_id': 1, 'producto_id': 1, 'cantidad': 1, 'dias_atras': 240.0},  # Funda iPhone
    {'cliente_id': 1, 'producto_id': 5, 'cantidad': 1, 'dias_atras': 240.0},  # Cargador

    # Cliente 2 (Samsung) - frecuente
    {'cliente_id': 2, 'producto_id': 10, 'cantidad': 1, 'dias_atras': 60.0},  # Audifonos TWS
    {'cliente_id': 2, 'producto_id': 16, 'cantidad': 1, 'dias_atras': 30.0},  # Power bank
    {'cliente_id': 2, 'producto_id': 5, 'cantidad': 1, 'dias_atras': 90.0},   # Cargador

    # Cliente 3 (Xiaomi)
    {'cliente_id': 3, 'producto_id': 4, 'cantidad': 1, 'dias_atras': 30.0},   # Funda Xiaomi
    {'cliente_id': 3, 'producto_id': 7, 'cantidad': 1, 'dias_atras': 15.0},   # Cable USB-C

    # Cliente 4 (Apple - Platino) - cliente frecuente y diverso
    {'cliente_id': 4, 'producto_id': 16, 'cantidad': 1, 'dias_atras': 100.0},  # Power bank
    {'cliente_id': 4, 'producto_id': 10, 'cantidad': 1, 'dias_atras': 30.0},   # Audifonos
    {'cliente_id': 4, 'producto_id': 1, 'cantidad': 2, 'dias_atras': 15.0},    # Funda iPhone
    {'cliente_id': 4, 'producto_id': 5, 'cantidad': 1, 'dias_atras': 200.0},   # Cargador
    {'cliente_id': 4, 'producto_id': 12, 'cantidad': 1, 'dias_atras': 60.0},   # Protector
]

PRODUCTOS_MOCK = [
    {'id': 1,  'nombre': 'Funda Silicona iPhone 13 Negro', 'precio': 120.00, 'puntos_otorgados': 12,
     'compatible_con': 'iPhone 13, iPhone 13 Pro', 'es_servicio': False, 'activo': True,
     'categoria': 'Fundas y Carcasas', 'tipo_categoria': 'accesorio'},
    {'id': 2,  'nombre': 'Funda Magsafe iPhone 14', 'precio': 180.00, 'puntos_otorgados': 18,
     'compatible_con': 'iPhone 14, iPhone 14 Pro', 'es_servicio': False, 'activo': True,
     'categoria': 'Fundas y Carcasas', 'tipo_categoria': 'accesorio'},
    {'id': 4,  'nombre': 'Funda Xiaomi 13 Cuero', 'precio': 200.00, 'puntos_otorgados': 20,
     'compatible_con': 'Xiaomi 13, Xiaomi 13 Pro', 'es_servicio': False, 'activo': True,
     'categoria': 'Fundas y Carcasas', 'tipo_categoria': 'accesorio'},
    {'id': 5,  'nombre': 'Cargador USB-C 20W', 'precio': 95.00, 'puntos_otorgados': 9,
     'compatible_con': 'iPhone 12+, Android USB-C', 'es_servicio': False, 'activo': True,
     'categoria': 'Cargadores', 'tipo_categoria': 'accesorio'},
    {'id': 7,  'nombre': 'Cable USB-C a USB-C', 'precio': 60.00, 'puntos_otorgados': 6,
     'compatible_con': 'Universal USB-C', 'es_servicio': False, 'activo': True,
     'categoria': 'Cargadores', 'tipo_categoria': 'accesorio'},
    {'id': 9,  'nombre': 'Audifonos Bluetooth In-Ear', 'precio': 180.00, 'puntos_otorgados': 18,
     'compatible_con': 'Universal Bluetooth', 'es_servicio': False, 'activo': True,
     'categoria': 'Audífonos', 'tipo_categoria': 'accesorio'},
    {'id': 10, 'nombre': 'Audifonos TWS Pro', 'precio': 450.00, 'puntos_otorgados': 45,
     'compatible_con': 'Universal Bluetooth', 'es_servicio': False, 'activo': True,
     'categoria': 'Audífonos', 'tipo_categoria': 'accesorio'},
    {'id': 12, 'nombre': 'Protector Cristal Templado iPhone 13', 'precio': 45.00, 'puntos_otorgados': 4,
     'compatible_con': 'iPhone 13', 'es_servicio': False, 'activo': True,
     'categoria': 'Protectores de Pantalla', 'tipo_categoria': 'accesorio'},
    {'id': 16, 'nombre': 'Power Bank 10000mAh PD', 'precio': 220.00, 'puntos_otorgados': 22,
     'compatible_con': 'Universal', 'es_servicio': False, 'activo': True,
     'categoria': 'Power Banks', 'tipo_categoria': 'accesorio'},
    {'id': 26, 'nombre': 'Limpieza Profunda Interna', 'precio': 150.00, 'puntos_otorgados': 15,
     'compatible_con': 'Universal', 'es_servicio': True, 'activo': True,
     'categoria': 'Limpieza y Mantenimiento', 'tipo_categoria': 'servicio'},
]


def query_all_mock(sql, params=None):
    """Reemplaza la funcion query_all con datos en memoria"""
    if 'JOIN detalle_transaccion' in sql and 'JOIN productos' in sql and params:
        # Es la query de historial del cliente para predictivo
        cliente_id = params[0]
        # Filtrar transacciones del cliente y enriquecer con datos de productos
        resultado = []
        prods_dict = {p['id']: p for p in PRODUCTOS_MOCK}
        for t in TRANSACCIONES_MOCK:
            if t['cliente_id'] == cliente_id:
                prod = prods_dict.get(t['producto_id'])
                if prod:
                    resultado.append({
                        'producto_id': prod['id'],
                        'categoria': prod['categoria'],
                        'nombre': prod['nombre'],
                        'ultima_compra': datetime.now(),
                        'dias_desde': t['dias_atras']
                    })
        return resultado
    elif 'transacciones t' in sql and 'detalle_transaccion d' in sql:
        return TRANSACCIONES_MOCK
    elif 'productos p' in sql and 'categorias cat' in sql:
        return PRODUCTOS_MOCK
    return []


def run_tests():
    print('')
    print('========================================')
    print('  TEST DEL MOTOR DE IA (datos mock)')
    print('========================================')
    print('')

    # Patch de la funcion query_all
    with patch('motor_recomendaciones.query_all', side_effect=query_all_mock):
        from motor_recomendaciones import motor

        # Reset por si quedo estado
        motor.matriz_compras = None
        motor.similitud_productos = None
        motor.productos = None
        motor.ultimo_entrenamiento = None

        # TEST 1: Entrenar el modelo
        print('TEST 1: Entrenar modelo')
        print('-' * 40)
        exito = motor.entrenar()
        assert exito, 'El modelo debio entrenarse'
        info = motor.info_modelo()
        print(f"   OK - Entrenado: {info['entrenado']}")
        print(f"   OK - Clientes en modelo: {info['n_clientes_modelo']}")
        print(f"   OK - Productos en modelo: {info['n_productos_modelo']}")
        print(f"   OK - Algoritmos: {info['algoritmos']}")
        print('')

        # TEST 2: Recomendar al Cliente 1 (iPhone 13)
        print('TEST 2: Recomendaciones para Cliente 1 (iPhone 13, compras hace 8 meses)')
        print('-' * 40)
        dispositivos_c1 = [{'marca': 'Apple', 'modelo': 'iPhone 13', 'fecha_compra': '2023-03-15'}]
        recs = motor.recomendar(cliente_id=1, dispositivos=dispositivos_c1, top_n=5)
        assert len(recs) > 0, 'Cliente 1 debe tener recomendaciones'
        print(f"   OK - {len(recs)} recomendaciones generadas")
        for i, r in enumerate(recs[:5], 1):
            prod = next((p for p in PRODUCTOS_MOCK if p['id'] == r['producto_id']), None)
            nombre = prod['nombre'] if prod else f"Producto {r['producto_id']}"
            print(f"   {i}. {nombre[:40]:40} score={r['score']:.3f}")
            print(f"      Razon: {r['razon']}")
            print(f"      Desglose: colab={r['desglose']['colaborativo']:.2f}, "
                  f"cont={r['desglose']['contenido']:.2f}, "
                  f"pred={r['desglose']['predictivo']:.2f}")
        print('')

        # TEST 3: Cliente 4 (Apple Platino) - debe ver muchas opciones
        print('TEST 3: Recomendaciones para Cliente 4 (Apple Platino)')
        print('-' * 40)
        dispositivos_c4 = [
            {'marca': 'Apple', 'modelo': 'iPhone 14 Pro', 'fecha_compra': '2023-01-12'},
            {'marca': 'Apple', 'modelo': 'iPhone 13', 'fecha_compra': '2022-05-30'}
        ]
        recs = motor.recomendar(cliente_id=4, dispositivos=dispositivos_c4, top_n=5)
        print(f"   OK - {len(recs)} recomendaciones generadas")
        for i, r in enumerate(recs[:5], 1):
            prod = next((p for p in PRODUCTOS_MOCK if p['id'] == r['producto_id']), None)
            nombre = prod['nombre'] if prod else f"Producto {r['producto_id']}"
            print(f"   {i}. {nombre[:40]:40} score={r['score']:.3f} ({r['tipo_recomendacion']})")
        print('')

        # TEST 4: Cliente nuevo sin historial (cold start)
        print('TEST 4: Cliente nuevo sin historial (cold start)')
        print('-' * 40)
        dispositivos_nuevo = [{'marca': 'Samsung', 'modelo': 'Galaxy S23', 'fecha_compra': '2024-08-01'}]
        recs = motor.recomendar(cliente_id=999, dispositivos=dispositivos_nuevo, top_n=5)
        print(f"   OK - {len(recs)} recomendaciones para cliente nuevo")
        for i, r in enumerate(recs[:5], 1):
            prod = next((p for p in PRODUCTOS_MOCK if p['id'] == r['producto_id']), None)
            nombre = prod['nombre'] if prod else f"Producto {r['producto_id']}"
            print(f"   {i}. {nombre[:40]:40} score={r['score']:.3f}")
        print('')

        # TEST 5: Validar matriz de similitud
        print('TEST 5: Validar matriz de similitud cosine')
        print('-' * 40)
        sim = motor.similitud_productos
        assert sim is not None, 'Matriz de similitud no existe'
        assert sim.shape[0] == sim.shape[1], 'Matriz debe ser cuadrada'
        # La diagonal debe ser ~1 (similitud de un producto consigo mismo)
        diag_promedio = np.diag(sim).mean()
        print(f"   OK - Matriz {sim.shape[0]}x{sim.shape[1]}")
        print(f"   OK - Diagonal promedio: {diag_promedio:.4f} (debe ser ~1)")
        # Los valores deben estar entre -1 y 1
        assert sim.min() >= -1.0001 and sim.max() <= 1.0001, 'Valores fuera de rango'
        print(f"   OK - Rango de similitud: [{sim.min():.3f}, {sim.max():.3f}]")
        print('')

    print('========================================')
    print('  TODOS LOS TESTS PASARON')
    print('========================================')


if __name__ == '__main__':
    try:
        run_tests()
        sys.exit(0)
    except AssertionError as e:
        print(f'FALLO: {e}')
        sys.exit(1)
    except Exception as e:
        print(f'ERROR: {e}')
        import traceback
        traceback.print_exc()
        sys.exit(1)
