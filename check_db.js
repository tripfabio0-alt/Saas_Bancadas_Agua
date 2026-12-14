const sqlite3 = require('better-sqlite3');
const db = sqlite3('bridge-bond/database.sqlite');
console.log("Checking vinculo_lacre...");
const v = db.prepare('SELECT * FROM vinculo_lacre LIMIT 1').get();
console.log("vinculo_lacre row:", v);

const d = db.prepare('SELECT "Meter Number", "LACRE" FROM data WHERE "Meter Number" LIKE "C26%" OR "Meter Number" LIKE "ECQ%" LIMIT 5').all();
console.log("data rows:", d);

const j = db.prepare(`
SELECT 
  d."Meter Number",
  v."LOTE PRODUTO",
  v."LACRE"
FROM data d
LEFT JOIN vinculo_lacre v ON TRIM(d."Meter Number") = TRIM(v."LOTE PRODUTO")
WHERE d."Meter Number" LIKE 'C26%'
LIMIT 5
`).all();
console.log("Join test:", j);
