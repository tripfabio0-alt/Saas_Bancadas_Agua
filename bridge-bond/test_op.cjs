const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('database.sqlite');
const opId = '42940';

const query = `
  SELECT *, 0 as is_complementar FROM op_records WHERE "N° OP" = ?
`;

db.all(query, [opId], (err, opRows) => {
  if (err) return console.error(err);
  console.log("opRows count:", opRows.length);
  if (opRows.length === 0) return;
  console.log("Sample Lote:", opRows[0].Lote);

  const exactLotes = opRows.map(r => r.Lote);
  const subLotes = opRows.map(r => r.Lote && r.Lote.length > 1 ? r.Lote.slice(1) : r.Lote);
  const allLotes = [...new Set([...exactLotes, ...subLotes])].filter(Boolean);
  
  console.log("allLotes count:", allLotes.length);
  
  const placeholders = allLotes.map(() => '?').join(',');
  const params = [...allLotes];
  
  const dataQuery = `
      SELECT d."Meter Number", d."Save time"
      FROM data d
      WHERE d."Meter Number" IN (${placeholders})
  `;
  
  db.all(dataQuery, params, (err, dataRows) => {
      if (err) return console.error(err);
      console.log("dataRows count:", dataRows.length);
      if (dataRows.length > 0) {
          console.log("Sample data row:", dataRows[0]);
      }
  });
});
