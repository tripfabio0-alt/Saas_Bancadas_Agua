const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('database.sqlite');
db.all(`SELECT * FROM op_records WHERE "N° OP" = '42940' LIMIT 5`, [], (err, rows) => {
    if (err) return console.error(err);
    if (rows.length === 0) return console.log("No rows for OP 42940");
    console.log("Keys in row:", Object.keys(rows[0]));
    console.log("Lote:", rows[0].Lote);
    console.log("Other possible lote cols:", rows[0]["LOTE"], rows[0]["Serial Number"], rows[0]["Série"]);
});
