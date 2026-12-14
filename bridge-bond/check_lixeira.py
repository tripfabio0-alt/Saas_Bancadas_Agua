import os
import win32com.client

try:
    shell = win32com.client.Dispatch("Shell.Application")
    recycle_bin = shell.NameSpace(10) # 10 is the Recycle Bin

    print("Buscando database.sqlite na Lixeira...")
    found = False
    for item in recycle_bin.Items():
        if "database.sqlite" in item.Name or "database" in item.Name:
            print(f"Encontrado na lixeira: {item.Name} (Path original: {item.ExtendedProperty('System.Recycle.DeletedFrom')})")
            found = True
            
    if not found:
        print("Nenhum database.sqlite encontrado na lixeira.")

except Exception as e:
    print(f"Erro ao acessar lixeira: {e}")
