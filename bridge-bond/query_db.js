import sqlite3 from 'sqlite3';
const dbPath = 'database.sqlite';
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);
db.all('SELECT d."Meter ID", d."Save time", d."Start Time", f."Test time" FROM data d LEFT JOIN full_data f ON d.composite_id = f.composite_id WHERE d."Save time" GLOB "260824*" OR d."Save time" GLOB "260823*" LIMIT 20', [], (err, rows) => {
  console.log(err || rows);
  db.close();
});
