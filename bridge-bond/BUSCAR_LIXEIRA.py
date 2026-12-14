import os
import win32com.client

try:
    shell = win32com.client.Dispatch("Shell.Application")
    recycle_bin = shell.NameSpace(10)
    
    print("PROCURANDO NA LIXEIRA...")
    found_any = False
    for item in recycle_bin.Items():
        if "database" in item.Name.lower() and ".sqlite" in item.Name.lower():
            print(f"- ENCONTRADO: {item.Name} (Deletado de: {item.ExtendedProperty('System.Recycle.DeletedFrom')})")
            found_any = True
            
    if not found_any:
        print("Nenhum banco de dados encontrado na lixeira :(")
        
except Exception as e:
    print(f"Erro: {e}")
