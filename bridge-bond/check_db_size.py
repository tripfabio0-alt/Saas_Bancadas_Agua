import os

db_path = 'database.sqlite'
if os.path.exists(db_path):
    size_mb = os.path.getsize(db_path) / (1024 * 1024)
    print(f"O banco de dados atual tem {size_mb:.2f} MB")
else:
    print("O arquivo database.sqlite nao existe na pasta!")
