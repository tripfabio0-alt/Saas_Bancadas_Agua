import sqlite3
import os

db_path = 'database.sqlite'

if not os.path.exists(db_path):
    print("Banco de dados não encontrado.")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

cursor.execute('''
CREATE TABLE IF NOT EXISTS nomenclaturas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mascara TEXT NOT NULL,
    descricao TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
''')

cursor.execute('SELECT COUNT(*) FROM nomenclaturas')
count = cursor.fetchone()[0]

if count == 0:
    default_mask = '[A-I][0-9][0-9]Z[0-9][0-9][0-9][0-9][0-9][0-9][0-9][DS]'
    cursor.execute('INSERT INTO nomenclaturas (mascara, descricao) VALUES (?, ?)', (default_mask, 'Padrão Oficial (12 char)'))
    print(f"Inserida máscara padrão: {default_mask}")
else:
    print("Tabela nomenclaturas já possui registros.")

conn.commit()
conn.close()
print("Tabela nomenclaturas criada/verificada com sucesso.")
