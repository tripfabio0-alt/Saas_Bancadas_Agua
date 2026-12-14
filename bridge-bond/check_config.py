import re
with open('server.js', encoding='utf-8') as f:
    content = f.read()
    idx = content.find("app.post('/api/config/bancadas'")
    print(content[idx:idx+1500])
