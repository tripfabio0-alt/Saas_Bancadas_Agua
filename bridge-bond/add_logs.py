import sys

with open('server.js', 'r', encoding='utf-8') as f:
    c = f.read()

target = """app.post('/api/op/upload', upload.single('file'), (req, res) => {"""
replacement = """app.post('/api/op/upload', upload.single('file'), (req, res) => {
  console.log("==> ROTA /upload ACIONADA!");
"""

if target in c and "ROTA /upload" not in c:
    c = c.replace(target, replacement)

target2 = """    const records = parse(req.file.buffer,"""
replacement2 = """    console.log("==> Parseando o arquivo...");
    const records = parse(req.file.buffer,"""

if target2 in c and "Parseando" not in c:
    c = c.replace(target2, replacement2)

target3 = """        db.run('COMMIT', (err) => {"""
replacement3 = """        db.run('COMMIT', (err) => {
          console.log("==> COMMIT concluído. Retornando resposta...");
"""

if target3 in c and "COMMIT concluído" not in c:
    c = c.replace(target3, replacement3)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(c)
    
print("Logs adicionados ao server.js")
