import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('database.sqlite', sqlite3.OPEN_READONLY);
db.all(`SELECT d."Save time", d.bancada_id, d."Meter Position", f."Test time"
        FROM data d 
        LEFT JOIN full_data f ON d.bancada_id = f.bancada_id AND d."Save time" = f."Save time" AND d."Meter Position" = f."Meter Position"
        WHERE d."Save time" GLOB "260824*" LIMIT 20`, [], (err, rows) => {
    if (err) console.error("ERR:", err);
    console.log("CORRECT JOIN RESULT:", rows);
    db.close();
});
