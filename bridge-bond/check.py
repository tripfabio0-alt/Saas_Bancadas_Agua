import pyodbc
conn = pyodbc.connect(r'DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ=C:\Users\User\Documents\BD\database1\Data.accdb;')
cursor = conn.cursor()
cursor.execute('SELECT [Save time], [Meter Number] FROM [2608] WHERE [Meter Number] = \'C26Z0011416S\'')
print('Data.accdb:', cursor.fetchall())
