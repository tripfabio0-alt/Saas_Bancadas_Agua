import sqlite3

db = sqlite3.connect('database.sqlite')
cursor = db.cursor()

try:
    cursor.execute("PRAGMA table_info(full_data)")
    print("FULL DATA SCHEMA:", [r[1] for r in cursor.fetchall()])

    cursor.execute("PRAGMA table_info(data)")
    print("DATA SCHEMA:", [r[1] for r in cursor.fetchall()])
    
    cursor.execute("SELECT * FROM global_uniao_mat LIMIT 1")
    rows = cursor.fetchall()
    if rows:
        names = [description[0] for description in cursor.description]
        print("GLOBAL UNIAO MAT keys:", names)
    else:
        print("GLOBAL UNIAO MAT empty.")
except Exception as e:
    print("ERROR:", e)

db.close()
