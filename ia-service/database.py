"""
Módulo de conexión a PostgreSQL para el microservicio de IA.
Lee datos de transacciones y productos para entrenar los modelos.
"""
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from contextlib import contextmanager
from dotenv import load_dotenv

load_dotenv()

DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': int(os.getenv('DB_PORT', 5432)),
    'database': os.getenv('DB_NAME', 'florycell_loyal'),
    'user': os.getenv('DB_USER', 'postgres'),
    'password': os.getenv('DB_PASSWORD', 'postgres'),
}


@contextmanager
def get_connection():
    """Context manager para conexiones seguras a PostgreSQL"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        yield conn
    except psycopg2.Error as e:
        if conn:
            conn.rollback()
        raise e
    finally:
        if conn:
            conn.close()


def query_all(sql, params=None):
    """Ejecuta SELECT y devuelve todas las filas como diccionarios"""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql, params or ())
            return [dict(row) for row in cur.fetchall()]


def query_one(sql, params=None):
    """Ejecuta SELECT y devuelve la primera fila"""
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(sql, params or ())
            row = cur.fetchone()
            return dict(row) if row else None


def test_connection():
    """Prueba la conexion al iniciar el servicio"""
    try:
        result = query_one("SELECT version() AS version")
        print(f"Conectado a PostgreSQL")
        print(f"   Version: {result['version'][:50]}...")
        return True
    except Exception as e:
        print(f"Error conectando a PostgreSQL: {e}")
        return False
