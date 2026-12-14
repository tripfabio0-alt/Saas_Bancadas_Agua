import sqlite3

try:
    conn = sqlite3.connect('database.sqlite')
    cursor = conn.cursor()
    cursor.execute("SELECT bancada_id, \"Meter Number\", \"LACRE\" FROM data WHERE \"Meter Number\" = 'D25Z0070376D'")
    print("DATA TABLE:", cursor.fetchall())
except Exception as e:
    print(e)
