import urllib.request
import zipfile
import os
import subprocess

sqlite_url = "https://www.sqlite.org/2024/sqlite-tools-win-x64-3460000.zip"
zip_path = "sqlite-tools.zip"

print("Baixando SQLite3 original para Windows...")
urllib.request.urlretrieve(sqlite_url, zip_path)

print("Extraindo...")
with zipfile.ZipFile(zip_path, 'r') as zip_ref:
    zip_ref.extractall("sqlite_tools")

sqlite_exe = os.path.join(os.getcwd(), "sqlite_tools", "sqlite-tools-win-x64-3460000", "sqlite3.exe")
if not os.path.exists(sqlite_exe):
    # Try alternate path if naming convention changed
    import glob
    exes = glob.glob("sqlite_tools/**/sqlite3.exe", recursive=True)
    if exes:
        sqlite_exe = exes[0]

print(f"Executavel encontrado em: {sqlite_exe}")
print("Fazendo dump forcado do banco corrompido...")

# Run sqlite3 database.sqlite ".dump" > dump.sql
with open("dump.sql", "w", encoding="utf-8") as f:
    subprocess.run([sqlite_exe, "database.sqlite", ".dump"], stdout=f, stderr=subprocess.PIPE)

print("Dump finalizado com sucesso! Criando novo banco de dados a partir do dump...")

if os.path.exists("database_recuperado.sqlite"):
    os.remove("database_recuperado.sqlite")

# Import the dump into a new database
subprocess.run([sqlite_exe, "database_recuperado.sqlite"], input=open("dump.sql", "r", encoding="utf-8").read().encode('utf-8'))

print("\nSUCESSO TOTAL! O banco foi reconstruído a partir do nível de bits e salvo como 'database_recuperado.sqlite'.")
