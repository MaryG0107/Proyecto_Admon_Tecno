"""
=====================================================
FLORYCELL LOYAL IA - Microservicio Flask
=====================================================
Universidad Mariano Galvez - Administracion de TI
Autor: Carlos Morales

API REST que expone el motor de recomendaciones para
ser consumido por el backend Node.js
=====================================================
"""
import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

from database import test_connection
from motor_recomendaciones import motor

load_dotenv()

app = Flask(__name__)
CORS(app)

PORT = int(os.getenv('PORT', 5001))


# =====================================================
# ENDPOINTS
# =====================================================

@app.route('/', methods=['GET'])
def info():
    """Informacion del servicio"""
    return jsonify({
        'servicio': 'Florycell Loyal IA',
        'version': '1.0.0',
        'descripcion': 'Motor de recomendaciones con Machine Learning',
        'institucion': 'Universidad Mariano Galvez',
        'endpoints': {
            'GET /': 'Info del servicio',
            'GET /health': 'Estado del servicio',
            'GET /modelo/info': 'Info del modelo entrenado',
            'POST /modelo/entrenar': 'Reentrenar el modelo',
            'POST /recomendar': 'Generar recomendaciones para un cliente'
        },
        'algoritmos': [
            'Filtrado Colaborativo (Item-Item)',
            'Filtrado Basado en Contenido',
            'Mantenimiento Predictivo'
        ]
    })


@app.route('/health', methods=['GET'])
def health():
    """Health check del servicio"""
    try:
        db_ok = test_connection()
        return jsonify({
            'status': 'OK' if db_ok else 'DEGRADED',
            'database': 'connected' if db_ok else 'disconnected',
            'modelo_entrenado': motor.matriz_compras is not None
        }), 200 if db_ok else 503
    except Exception as e:
        return jsonify({'status': 'ERROR', 'message': str(e)}), 500


@app.route('/modelo/info', methods=['GET'])
def info_modelo():
    """Devuelve estado y metricas del modelo entrenado"""
    return jsonify({
        'success': True,
        'data': motor.info_modelo()
    })


@app.route('/modelo/entrenar', methods=['POST'])
def entrenar_modelo():
    """
    Reentrena el modelo con los datos actuales de la BD.
    Se debe llamar periodicamente o cuando hay muchas transacciones nuevas.
    """
    try:
        exito = motor.entrenar()
        if exito:
            return jsonify({
                'success': True,
                'message': 'Modelo entrenado exitosamente',
                'data': motor.info_modelo()
            })
        else:
            return jsonify({
                'success': False,
                'message': 'No hay suficientes datos para entrenar'
            }), 400
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error al entrenar: {str(e)}'
        }), 500


@app.route('/recomendar', methods=['POST'])
def recomendar():
    """
    Genera recomendaciones personalizadas para un cliente.

    Request body:
    {
        "cliente": {
            "id": 1,
            "nivel_lealtad": "Plata",
            "dispositivos": [
                {"marca": "Apple", "modelo": "iPhone 13", "fecha_compra": "2023-03-15"}
            ],
            "compras": [
                {"producto_id": 5, "fecha": "2024-01-10", "cantidad": 1}
            ]
        },
        "top_n": 10
    }

    Response:
    {
        "success": true,
        "recomendaciones": [
            {
                "producto_id": 12,
                "score": 0.87,
                "razon": "Compatible con los dispositivos registrados",
                "tipo_recomendacion": "historial",
                "desglose": {...}
            }
        ]
    }
    """
    try:
        data = request.get_json()
        if not data or 'cliente' not in data:
            return jsonify({
                'success': False,
                'message': 'Falta el objeto cliente en el request'
            }), 400

        cliente = data['cliente']
        cliente_id = cliente.get('id')
        dispositivos = cliente.get('dispositivos', [])
        top_n = int(data.get('top_n', 10))

        if not cliente_id:
            return jsonify({
                'success': False,
                'message': 'cliente.id es obligatorio'
            }), 400

        # Filtrar dispositivos nulos (puede venir [{None}])
        dispositivos = [d for d in dispositivos if d and d.get('marca')]

        recomendaciones = motor.recomendar(
            cliente_id=cliente_id,
            dispositivos=dispositivos,
            top_n=top_n
        )

        return jsonify({
            'success': True,
            'cliente_id': cliente_id,
            'total': len(recomendaciones),
            'recomendaciones': recomendaciones
        })

    except Exception as e:
        print(f'Error generando recomendaciones: {e}')
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error al generar recomendaciones: {str(e)}'
        }), 500


@app.errorhandler(404)
def not_found(e):
    return jsonify({'success': False, 'message': 'Endpoint no encontrado'}), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify({'success': False, 'message': 'Error interno del servidor'}), 500


# =====================================================
# INICIO DEL SERVIDOR
# =====================================================
if __name__ == '__main__':
    print('')
    print('========================================')
    print('   FLORYCELL LOYAL - Microservicio IA')
    print('========================================')
    print(f'Puerto: {PORT}')
    print(f'Modo: {os.getenv("FLASK_ENV", "development")}')
    print('Probando conexion a BD...')
    db_ok = test_connection()
    print('Algoritmos cargados:')
    print('   1. Filtrado Colaborativo (cosine similarity)')
    print('   2. Filtrado Basado en Contenido')
    print('   3. Mantenimiento Predictivo')
    print('========================================')
    print('')

    # Entrenar al iniciar si hay BD disponible
    if db_ok:
        try:
            motor.entrenar()
        except Exception as e:
            print(f'Aviso: No se pudo entrenar al iniciar: {e}')

    app.run(host='0.0.0.0', port=PORT, debug=(os.getenv('FLASK_ENV') == 'development'))
