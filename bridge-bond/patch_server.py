import sys

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Patch 1: Add op_complementares table
target1 = """  db.run(`CREATE INDEX IF NOT EXISTS idx_embalagem_op ON embalagem_records(op_num)`);"""
if target1 in content:
    replacement1 = target1 + """

  db.run(`CREATE TABLE IF NOT EXISTS op_complementares (
    main_op TEXT,
    comp_op TEXT,
    PRIMARY KEY (main_op, comp_op)
  )`);"""
    content = content.replace(target1, replacement1)
else:
    print("Failed Patch 1")

# Patch 2: Add APIs for op_complementares
target2 = """    res.json(grouped);
  });
});"""
replacement2 = target2 + """

app.get('/api/op/:id/complementares', (req, res) => {
  db.all('SELECT comp_op FROM op_complementares WHERE main_op = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.comp_op));
  });
});

app.post('/api/op/complementares', (req, res) => {
  const { mainOp, compOp } = req.body;
  if (!mainOp || !compOp) return res.status(400).json({ error: 'Dados inválidos' });
  db.run('INSERT OR IGNORE INTO op_complementares (main_op, comp_op) VALUES (?, ?)', [mainOp, compOp], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/op/complementares/:mainOp/:compOp', (req, res) => {
  db.run('DELETE FROM op_complementares WHERE main_op = ? AND comp_op = ?', [req.params.mainOp, req.params.compOp], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});"""
# Replace ONLY the FIRST occurrence that matches this block near /api/op/pallets/all
# Since it's a common closing, let's find the exact block:
target2_full = """app.get('/api/op/pallets/all', (req, res) => {
  const query = `SELECT op_num, pallet_index, serial_number FROM pallet_reads`;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const grouped = {};
    rows.forEach(r => {
      if (!grouped[r.op_num]) grouped[r.op_num] = {};
      if (!grouped[r.op_num][r.pallet_index]) grouped[r.op_num][r.pallet_index] = [];
      grouped[r.op_num][r.pallet_index].push(r.serial_number);
    });
    res.json(grouped);
  });
});"""
if target2_full in content:
    content = content.replace(target2_full, target2_full + replacement2.replace(target2, ""))
else:
    print("Failed Patch 2")

# Patch 3: /api/op/:id/medidores UNION query
target3 = """app.get('/api/op/:id/medidores', (req, res) => {
  const opId = req.params.id;
  const { resultadoFilter } = req.query;

  db.all(`SELECT * FROM op_records WHERE "N° OP" = ?`, [opId], (err, opRows) => {"""
replacement3 = """app.get('/api/op/:id/medidores', (req, res) => {
  const opId = req.params.id;
  const { resultadoFilter } = req.query;

  const query = `
    SELECT *, 0 as is_complementar FROM op_records WHERE "N° OP" = ?
    UNION ALL
    SELECT *, 1 as is_complementar FROM op_records WHERE "N° OP" IN (SELECT comp_op FROM op_complementares WHERE main_op = ?)
  `;

  db.all(query, [opId, opId], (err, opRows) => {"""
if target3 in content:
    content = content.replace(target3, replacement3)
else:
    print("Failed Patch 3")

# Patch 4: is_complementar in emptyFinalData
target4 = """          "Danificado_Codigo": op.Danificado_Codigo
        }));"""
replacement4 = """          "Danificado_Codigo": op.Danificado_Codigo,
          "is_complementar": op.is_complementar
        }));"""
if target4 in content:
    content = content.replace(target4, replacement4)
else:
    print("Failed Patch 4")

# Patch 5: is_complementar in finalData
target5 = """              "Danificado_Codigo": op.Danificado_Codigo
            };
            finalData.push(merged);"""
replacement5 = """              "Danificado_Codigo": op.Danificado_Codigo,
              "is_complementar": op.is_complementar
            };
            finalData.push(merged);"""
if target5 in content:
    content = content.replace(target5, replacement5)
else:
    print("Failed Patch 5")

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)

print("Patch applied.")
