import os
import sys

# Add the sync directory to the path so we can import sync_bridge
current_dir = os.path.dirname(os.path.abspath(__file__))
if current_dir not in sys.path:
    sys.path.append(current_dir)

import sync_bridge

def main():
    print("Iniciando carga apenas do CSV (Relatorio)...")
    sync_bridge.init_sqlite_db()
    
    # Internal CSV updated by server.js
    internal_csv = os.path.join(os.path.dirname(current_dir), 'Relatorio.csv')
    print(f"Buscando CSV em: {internal_csv}")
    
    sync_bridge.sync_relatorio_csv(internal_csv)
    print("Carga do CSV finalizada com sucesso!")

if __name__ == "__main__":
    main()
