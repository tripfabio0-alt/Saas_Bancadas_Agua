import sqlite3
conn = sqlite3.connect('database.sqlite')
print(conn.execute('SELECT "Meter Number", "Save time" FROM data ORDER BY _rowid_ DESC LIMIT 10').fetchall())
conn.close()
