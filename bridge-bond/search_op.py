with open('server.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    if '/api/op/' in line and 'app.get' in line:
        print(f"Line {i+1}: {line.strip()}")
