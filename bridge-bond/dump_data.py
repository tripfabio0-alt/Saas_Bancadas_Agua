import sqlite3
import json
import os

db_path = 'database.sqlite'
output_path = 'backup_dados.json'

print(f"Tentando ler o banco corrompido: {db_path}")

try:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    dados_salvos = {}
    
    tabelas_importantes = ['op_records', 'op_metadata', 'auditoria_op', 'embalagem_records', 'pallet_reads', 'usuarios']
    
    for tabela in tabelas_importantes:
        try:
            print(f"Lendo tabela {tabela}...")
            cursor.execute(f"SELECT * FROM {tabela}")
            rows = cursor.fetchall()
            
            # Pega o nome das colunas
            colunas = [description[0] for description in cursor.description]
            
            # Converte para lista de dicionarios
            tabela_dados = []
            for row in rows:
                row_dict = dict(zip(colunas, row))
                tabela_dados.append(row_dict)
                
            dados_salvos[tabela] = tabela_dados
            print(f"  -> {len(rows)} registros salvos de {tabela}!")
        except Exception as e:
            print(f"  -> Erro ao ler tabela {tabela}: {e}")
            
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(dados_salvos, f, ensure_ascii=False, indent=2)
        
    print(f"\nSUCESSO: Os dados foram extraídos e salvos em {output_path}!")

except Exception as e:
    print(f"Erro fatal: {e}")
finally:
    try:
        conn.close()
    except:
        pass
