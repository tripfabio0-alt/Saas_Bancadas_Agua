import sqlite3
import json

try:
    conn = sqlite3.connect('database.sqlite')
    cursor = conn.cursor()
    cursor.execute("PRAGMA table_info(data)")
    cols = cursor.fetchall()
    
    col_names = [c[1] for c in cols]
    print(f"Colunas na tabela data: {col_names}")
    
    cursor.execute("SELECT COUNT(*) FROM data")
    print(f"Linhas na tabela data: {cursor.fetchone()[0]}")
    
    cursor.execute("SELECT COUNT(*) FROM full_data")
    print(f"Linhas na tabela full_data: {cursor.fetchone()[0]}")

    cursor.execute("SELECT COUNT(*) FROM op_records")
    print(f"Linhas na tabela op_records: {cursor.fetchone()[0]}")

except Exception as e:
    print(f"Erro: {e}")
finally:
    conn.close()
