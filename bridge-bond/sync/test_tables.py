import pyodbc
import sys
import os

db_path = r"C:\Users\User\Documents\BD\SaaS_Bancada_4\Data.accdb"
if not os.path.exists(db_path):
    print("File not found")
    sys.exit(1)

conn_str = r'DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ=' + db_path + ';'
try:
    conn = pyodbc.connect(conn_str)
    cursor = conn.cursor()
    tables = [t.table_name for t in cursor.tables(tableType='TABLE') if not t.table_name.startswith('MSys')]
    print("Tables:", tables)
except Exception as e:
    print("Error:", e)
