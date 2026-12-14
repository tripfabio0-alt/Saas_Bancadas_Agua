import sqlite3
import os

db_path = r'C:\Users\User\Documents\GitHub\Saas_Bancadas_Novo\bridge-bond\database.sqlite'
username = 'FABIO'
new_password = 'Luisa@2017'

try:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("UPDATE usuarios SET password = ? WHERE UPPER(username) = ?", (new_password, username.upper()))
    if cursor.rowcount > 0:
        print(f"Senha do usuário {username} atualizada com sucesso no banco local!")
    else:
        # User not found, let's insert it just in case
        cursor.execute("INSERT INTO usuarios (username, password, role, can_edit) VALUES (?, ?, 'ADMIN', 1)", (username.upper(), new_password))
        print(f"Usuário {username} criado com a nova senha no banco local!")
    conn.commit()
    conn.close()
except Exception as e:
    print(f"Erro: {e}")
