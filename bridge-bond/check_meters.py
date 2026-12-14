import sqlite3
conn = sqlite3.connect('database.sqlite')
print(conn.execute('SELECT "Meter Number" FROM data WHERE "Meter Number" != "" AND "Meter Number" IS NOT NULL LIMIT 10').fetchall())
conn.close()
