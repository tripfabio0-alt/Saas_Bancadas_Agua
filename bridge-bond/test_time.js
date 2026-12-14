const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'bancadas.db');
const db = new sqlite3.Database(dbPath);

const testIdMark = "28062314234712";
const query = `
  SELECT 
    "Start Time", "Finish Time"
  FROM full_data
  WHERE "ID Mark" = ?
`;

db.all(query, [testIdMark], (err, rows) => {
  if (err) {
    console.error("Error:", err);
  } else {
    console.log("Raw Rows:");
    console.table(rows);
  }
  
  const queryAgg = `
    SELECT 
      MIN("Start Time") AS min_raw,
      MAX("Finish Time") AS max_raw,
      MIN(NULLIF(TRIM("Start Time"), '')) AS min_nullif,
      MAX(NULLIF(TRIM("Finish Time"), '')) AS max_nullif
    FROM full_data
    WHERE "ID Mark" = ?
  `;
  db.get(queryAgg, [testIdMark], (err, agg) => {
     console.log("Aggregations:", agg);
     db.close();
  });
});
