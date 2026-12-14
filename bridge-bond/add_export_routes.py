import sys

with open('server.js', 'r', encoding='utf-8') as f:
    c = f.read()

export_routes = """
// ==========================================
// EXPORTAÇÕES DA INSPEÇÃO NQA
// ==========================================

app.get('/api/inspecoes/:id/export/ensaiados', (req, res) => {
  const inspecaoId = req.params.id;
  
  const query = `
    SELECT im.serial_number as scanned_serial, im.caixa_qr as novo_pallet, r.*
    FROM inspecoes_medidores im
    LEFT JOIN op_records r ON (
      r."Meter Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Lote" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Serial Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '')
    )
    WHERE im.inspecao_id = ?
  `;
  
  db.all(query, [inspecaoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    // Deduplicate logic: prioritize OK rows if there are duplicates
    const uniqueMap = new Map();
    rows.forEach(row => {
      const sn = row.scanned_serial;
      if (!uniqueMap.has(sn)) {
        uniqueMap.set(sn, row);
      } else {
        const existing = uniqueMap.get(sn);
        if (existing["Final conclusion"] !== "OK" && row["Final conclusion"] === "OK") {
          uniqueMap.set(sn, row);
        }
      }
    });
    
    const finalData = Array.from(uniqueMap.values());
    res.json(finalData);
  });
});

app.get('/api/inspecoes/:id/export/inspecionados', (req, res) => {
  const inspecaoId = req.params.id;
  
  const query = `
    SELECT im.serial_number as scanned_serial, im.caixa_qr as novo_pallet, r.*
    FROM inspecoes_medidores im
    LEFT JOIN op_records r ON (
      r."Meter Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Lote" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Serial Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '')
    )
    WHERE im.inspecao_id = ? AND (
      im.serial_number LIKE '%I' OR 
      im.serial_number LIKE '%-I' OR 
      im.serial_number LIKE '%_I'
    )
  `;
  
  db.all(query, [inspecaoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const uniqueMap = new Map();
    rows.forEach(row => {
      const sn = row.scanned_serial;
      if (!uniqueMap.has(sn)) {
        uniqueMap.set(sn, row);
      } else {
        const existing = uniqueMap.get(sn);
        if (existing["Final conclusion"] !== "OK" && row["Final conclusion"] === "OK") {
          uniqueMap.set(sn, row);
        }
      }
    });
    
    const finalData = Array.from(uniqueMap.values());
    res.json(finalData);
  });
});
"""

if "/api/inspecoes/:id/export/ensaiados" not in c:
    # Insert before the catch-all static route
    target = "app.get('*', (req, res) => {"
    if target in c:
        c = c.replace(target, export_routes + "\n" + target)
        with open('server.js', 'w', encoding='utf-8') as f:
            f.write(c)
        print("Added export routes to server.js")
    else:
        print("Could not find target to insert routes")
else:
    print("Routes already exist")
