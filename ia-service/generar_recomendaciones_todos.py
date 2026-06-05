"""
=====================================================
GENERAR RECOMENDACIONES PARA TODOS LOS CLIENTES
=====================================================
Este script entrena el modelo de IA y genera recomendaciones
para TODOS los clientes activos de la base de datos.

Ejecutar con: py -3.12 generar_recomendaciones_todos.py

Requisitos:
- PostgreSQL corriendo
- Variables de entorno configuradas en .env
=====================================================
"""
import sys
from datetime import datetime, timedelta
from database import query_all, query_one, get_connection
from motor_recomendaciones import motor


def generar_para_todos():
    print("=" * 60)
    print("  GENERADOR MASIVO DE RECOMENDACIONES IA")
    print("=" * 60)
    print()

    # 1. Entrenar el modelo con todos los datos historicos
    print("Paso 1: Entrenando el modelo con datos historicos...")
    if not motor.entrenar():
        print("ERROR: No hay suficientes datos para entrenar el modelo")
        print("Asegurate de tener transacciones en la BD")
        return False
    print()

    # 2. Obtener todos los clientes activos
    print("Paso 2: Obteniendo lista de clientes activos...")
    clientes = query_all("""
        SELECT c.id, c.nombre, c.apellido, c.email,
               json_agg(DISTINCT jsonb_build_object(
                   'marca', dc.marca,
                   'modelo', dc.modelo,
                   'fecha_compra', dc.fecha_compra
               )) FILTER (WHERE dc.id IS NOT NULL) AS dispositivos
        FROM clientes c
        LEFT JOIN dispositivos_cliente dc ON c.id = dc.cliente_id
        WHERE c.activo = TRUE
        GROUP BY c.id
        ORDER BY c.id
    """)
    print(f"Encontrados {len(clientes)} clientes activos")
    print()

    # 3. Generar recomendaciones para cada cliente
    print("Paso 3: Generando recomendaciones por cliente...")
    print("-" * 60)

    total_generadas = 0
    total_clientes_con_recomendaciones = 0
    fecha_expiracion = datetime.now() + timedelta(days=30)

    with get_connection() as conn:
        with conn.cursor() as cur:
            for cliente in clientes:
                dispositivos = cliente.get('dispositivos') or []
                # Filtrar dispositivos nulos
                dispositivos = [d for d in dispositivos if d and d.get('marca')]

                # Generar recomendaciones
                recomendaciones = motor.recomendar(
                    cliente_id=cliente['id'],
                    dispositivos=dispositivos,
                    top_n=8
                )

                if not recomendaciones:
                    print(f"  Cliente {cliente['id']} ({cliente['nombre']}): SIN recomendaciones (cold start)")
                    continue

                # Eliminar recomendaciones anteriores del cliente
                cur.execute("""
                    DELETE FROM recomendaciones WHERE cliente_id = %s
                """, (cliente['id'],))

                # Insertar nuevas recomendaciones con fecha de expiracion FUTURA
                insertadas = 0
                for rec in recomendaciones:
                    try:
                        cur.execute("""
                            INSERT INTO recomendaciones
                            (cliente_id, producto_id, score, razon,
                             tipo_recomendacion, fecha_generacion, fecha_expiracion, mostrada)
                            VALUES (%s, %s, %s, %s, %s, CURRENT_TIMESTAMP, %s, FALSE)
                        """, (
                            cliente['id'],
                            rec['producto_id'],
                            rec['score'],
                            rec['razon'],
                            rec['tipo_recomendacion'],
                            fecha_expiracion
                        ))
                        insertadas += 1
                    except Exception as e:
                        print(f"    [WARN] No se inserto recomendacion: {e}")
                        conn.rollback()
                        cur = conn.cursor()
                        continue

                total_generadas += insertadas
                total_clientes_con_recomendaciones += 1

                print(f"  Cliente {cliente['id']} ({cliente['nombre']}): {insertadas} recomendaciones generadas")

            conn.commit()

    print("-" * 60)
    print()
    print("=" * 60)
    print("  RESUMEN")
    print("=" * 60)
    print(f"  Clientes procesados:               {len(clientes)}")
    print(f"  Clientes con recomendaciones:      {total_clientes_con_recomendaciones}")
    print(f"  Total de recomendaciones creadas:  {total_generadas}")
    print(f"  Validas hasta:                     {fecha_expiracion.strftime('%Y-%m-%d')}")
    print("=" * 60)
    print()
    print("Listo! Ahora los clientes veran recomendaciones en su dashboard.")
    print("Recarga el frontend (F5) para ver los cambios.")
    return True


if __name__ == '__main__':
    try:
        exito = generar_para_todos()
        sys.exit(0 if exito else 1)
    except Exception as e:
        print(f"\nERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
