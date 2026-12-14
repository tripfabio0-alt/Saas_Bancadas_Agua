const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'bancadas.db');
const db = new sqlite3.Database(dbPath);

const testIdMark = "1720"; // Adjust to a valid ID Mark or just query all
const query = `
  SELECT 
    "ID Mark",
    MIN(NULLIF("Start Time", '')) AS min_start,
    MAX(NULLIF("Finish Time", '')) AS max_finish,
    MIN("Start Time") AS old_min,
    MAX("Finish Time") AS old_max
  FROM full_data
  WHERE "ID Mark" IS NOT NULL AND "ID Mark" != ''
  GROUP BY "ID Mark"
  LIMIT 5;
`;

db.all(query, [], (err, rows) => {
  if (err) {
    console.error("Error:", err);
  } else {
    console.log("Results:");
    console.table(rows);
  }
  db.close();
});
