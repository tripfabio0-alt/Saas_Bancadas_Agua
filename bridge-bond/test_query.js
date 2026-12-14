const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('database.sqlite');

db.serialize(() => {
  db.all("PRAGMA table_info(full_data)", (err, rows) => {
    console.log("FULL DATA SCHEMA:", rows);
  });
  
  db.all("PRAGMA table_info(data)", (err, rows) => {
    console.log("DATA SCHEMA:", rows.map(r => r.name).join(", "));
  });

  db.all("SELECT * FROM global_uniao_mat LIMIT 1", (err, rows) => {
    if (err) console.error("ERROR querying global_uniao_mat:", err.message);
    else {
      if (rows.length > 0) console.log("GLOBAL UNIAO MAT keys:", Object.keys(rows[0]).join(", "));
      else console.log("GLOBAL UNIAO MAT empty.");
    }
  });
  
  db.all("SELECT composite_id FROM data LIMIT 3", (err, rows) => {
    console.log("DATA composite_id:", rows);
  });
});
