import requests
import io

csv_data = b"N\xb0 OP;Produto;Descricao\n44222;Teste;Teste\n"
files = {'file': ('test.csv', io.BytesIO(csv_data), 'text/csv')}

try:
    print("Sending request...")
    r = requests.post("http://localhost:3001/api/op/upload", files=files, timeout=5)
    print("Status:", r.status_code)
    print("Response:", r.text)
except Exception as e:
    print("Error:", e)
