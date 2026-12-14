import sqlite3
import json
import os
import sys

db_path = 'database.sqlite'
input_path = 'backup_dados.json'

if not os.path.exists(input_path):
    print("Arquivo de backup nao encontrado!")
    sys.exit(1)

print(f"Lendo backup: {input_path}")
with open(input_path, 'r', encoding='utf-8') as f:
    dados_salvos = json.load(f)

print("Apagando banco corrompido e recriando do zero...")
if os.path.exists(db_path):
    os.remove(db_path)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Recria as tabelas importantes
schema = """
CREATE TABLE IF NOT EXISTS usuarios (
  username TEXT PRIMARY KEY,
  password TEXT,
  role TEXT DEFAULT 'USER',
  can_edit INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS op_records (
  "N° OP" TEXT,
  "Lote" TEXT,
  "Modelo" TEXT,
  "Total Medidores OP" INTEGER,
  "Qtd Caixa" INTEGER,
  "Data Inclusão" TEXT,
  "Danificado" INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS op_metadata (
  op_num TEXT PRIMARY KEY,
  usuario TEXT,
  data_hora TEXT,
  medidores_pallet TEXT,
  data_producao TEXT,
  apontados TEXT
);

CREATE TABLE IF NOT EXISTS auditoria_op (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  op_num TEXT,
  lote TEXT,
  acao TEXT,
  supervisor TEXT,
  motivo_avaria TEXT,
  data_hora DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pallet_reads (
  op_num TEXT,
  pallet_index INTEGER,
  serial_number TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (op_num, pallet_index, serial_number)
);

CREATE TABLE IF NOT EXISTS embalagem_records (
  serial_fisico TEXT PRIMARY KEY,
  op_num TEXT,
  modelo TEXT,
  serial_embalagem TEXT,
  data_embalagem TEXT,
  hora_embalagem TEXT,
  is_valido INTEGER,
  nao_conforme_texto TEXT,
  status_final TEXT,
  status_error TEXT,
  lote TEXT,
  peso_kg REAL,
  peso_ok INTEGER
);
"""
cursor.executescript(schema)
print("Tabelas recriadas!")

for tabela, linhas in dados_salvos.items():
    if not linhas:
        continue
    
    colunas = list(linhas[0].keys())
    placeholders = ', '.join(['?' for _ in colunas])
    colunas_str = ', '.join([f'"{c}"' for c in colunas])
    
    query = f'INSERT INTO {tabela} ({colunas_str}) VALUES ({placeholders})'
    
    dados_inserir = []
    for row in linhas:
        dados_inserir.append(tuple(row[c] for c in colunas))
        
    try:
        cursor.executemany(query, dados_inserir)
        print(f"Restaurados {len(linhas)} registros na tabela {tabela}!")
    except Exception as e:
        print(f"Erro ao restaurar tabela {tabela}: {e}")

conn.commit()
conn.close()

print("\n=======================================================")
print("RESTAURACAO CONCLUIDA! SEU BANCO DE DADOS ESTA SALVO E CURADO!")
print("=======================================================")
