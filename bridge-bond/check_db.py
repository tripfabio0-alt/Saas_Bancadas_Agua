import sqlite3
import json

conn = sqlite3.connect('database.sqlite')
cursor = conn.cursor()

print("--- SCHEMA turnos_config ---")
cursor.execute("PRAGMA table_info(turnos_config)")
print(cursor.fetchall())

print("\n--- SCHEMA app_config ---")
cursor.execute("PRAGMA table_info(app_config)")
print(cursor.fetchall())

print("\n--- app_config data ---")
cursor.execute("SELECT * FROM app_config")
row = cursor.fetchone()
if row:
    cols = [d[0] for d in cursor.description]
    data = dict(zip(cols, row))
    print(json.dumps(data, indent=2))
else:
    print("No data in app_config")

conn.close()
