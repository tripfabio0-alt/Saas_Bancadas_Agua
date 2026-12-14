const sqlite3 = require('sqlite3');
const fs = require('fs');
const db = new sqlite3.Database('database.sqlite');
const opId = '42940';

db.all(`SELECT * FROM op_records WHERE "N° OP" = ?`, [opId], (err, rows) => {
    if (err) return console.error(err);
    fs.writeFileSync('op_42940_records.json', JSON.stringify(rows, null, 2));
});
