const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('database.sqlite');

db.all("PRAGMA table_info(op_records)", [], (err, rows) => {
    if (err) console.error(err);
    console.log("op_records:", rows);
});
db.all("PRAGMA table_info(pallet_reads)", [], (err, rows) => {
    if (err) console.error(err);
    console.log("pallet_reads:", rows);
});
