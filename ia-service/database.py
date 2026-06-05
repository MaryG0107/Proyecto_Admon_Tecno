"""
Modulo de conexion a PostgreSQL para el microservicio de IA.
Version corregida para Windows en espanol (fix UTF-8).
"""
import os
import sys

# Forzar UTF-8 en la salida de Python (fix Windows)
if sys.platform == 'win32':
    os.environ['PYTHONIOENCODING'] = 'utf-8'
    os.environ['PGCLIENTENCODING'] = 'UTF8'
    os.environ['LANG'] = 'en_US.UTF-8'
    os.environ['LC_ALL'] = 'C'

import psycopg2
from psycopg2.extras import RealDictCursor
from contextlib import contextmanager
from dotenv import load_dotenv

load_dotenv()

# Construir DSN manualmente para evitar problemas de encoding
DB_HOST = os.getenv('DB_HOST', 'localhost')
DB_PORT = os.getenv('DB_PORT', '5432')
DB_NAME = os.getenv('DB_NAME', 'florycell_loyal')
DB_USER = os.getenv('DB_USER', 'postgres')
DB_PASSWORD = os.getenv('DB_PASSWORD', 'postgres')

# DSN string con encoding explicito
DSN = (
    f"host={DB_HOST} port={DB_PORT} dbname={DB_NAME} "
    f"user={DB_USER} password={DB_PASSWORD} "
    f"client_encoding=UTF8 options='-c lc_messages=C'"
)


@contextmanager
def get_connection():
    """Context manager para conexiones seguras a PostgreSQL"""
    conn = None
    try:
        conn = psycopg2.connect(DSN)
        conn.set_client_encoding('UTF8')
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
        print("Conectado a PostgreSQL exitosamente")
        return True
    except Exception as e:
        print(f"Error conectando a PostgreSQL: {e}")
        return False