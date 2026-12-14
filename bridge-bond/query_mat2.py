import sqlite3
import json

try:
    conn = sqlite3.connect('database.sqlite')
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM global_uniao_mat WHERE \"Meter Number\" = 'D25Z0070376D'")
    rows = [dict(r) for r in cursor.fetchall()]
    print(json.dumps(rows, indent=2))
except Exception as e:
    print(e)
