import sqlite3
conn = sqlite3.connect('database.sqlite')
print(conn.execute('SELECT DISTINCT "Note" FROM data').fetchall())
conn.close()
