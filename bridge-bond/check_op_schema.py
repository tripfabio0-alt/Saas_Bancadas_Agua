import sqlite3
conn = sqlite3.connect('database.sqlite')
cursor = conn.cursor()
cursor.execute("PRAGMA table_info(op_records)")
print("op_records:", cursor.fetchall())
cursor.execute("PRAGMA table_info(pallet_reads)")
print("pallet_reads:", cursor.fetchall())
