import sys

with open('server.js', 'r', encoding='utf-8') as f:
    c = f.read()

target = """        missingCols.forEach(col => {
          db.run(`ALTER TABLE op_records ADD COLUMN "${col}" TEXT`, err => {
            if (err) console.error(`Erro ao adicionar coluna ${col}:`, err);
          });
        });

        const placeholders = csvCols.map(() => '?').join(', ');
        const query = `INSERT OR REPLACE INTO op_records ("${csvCols.join('", "')}") VALUES (${placeholders})`;

        db.run('BEGIN TRANSACTION');"""

replacement = """        missingCols.forEach(col => {
          db.run(`ALTER TABLE op_records ADD COLUMN "${col}" TEXT`, err => {
            if (err) console.error(`Erro ao adicionar coluna ${col}:`, err);
          });
        });

        const placeholders = csvCols.map(() => '?').join(', ');
        const query = `INSERT INTO op_records ("${csvCols.join('", "')}") VALUES (${placeholders})`;

        const opNums = Array.from(new Set(records.map(r => r["N° OP"]).filter(Boolean)));
        
        db.run('BEGIN TRANSACTION');
        
        if (opNums.length > 0) {
            const placeholdersDel = opNums.map(() => '?').join(',');
            db.run(`DELETE FROM op_records WHERE "N° OP" IN (${placeholdersDel})`, opNums, (err) => {
                if (err) console.error("Erro ao deletar OP antiga:", err);
            });
        }
"""

if target in c:
    c = c.replace(target, replacement)
    with open('server.js', 'w', encoding='utf-8') as f:
        f.write(c)
    print("Replaced upload logic to prevent duplication")
else:
    print("Could not find upload logic")
