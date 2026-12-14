import sqlite3
import pandas as pd

conn = sqlite3.connect('C:\\Users\\User\\Documents\\GitHub\\Saas_Bancadas_Novo\\bridge-bond\\bancadas.db')
df = pd.read_sql_query('SELECT "Start Time", "Finish Time" FROM full_data WHERE "ID Mark" = "28062314234712"', conn)
print("Raw data:")
print(df)

df_agg = pd.read_sql_query('''
    SELECT 
      MIN("Start Time") AS min_raw,
      MAX("Finish Time") AS max_raw,
      MIN(NULLIF(TRIM("Start Time"), '')) AS min_nullif,
      MAX(NULLIF(TRIM("Finish Time"), '')) AS max_nullif
    FROM full_data
    WHERE "ID Mark" = "28062314234712"
''', conn)
print("\nAggregations:")
print(df_agg)
conn.close()
