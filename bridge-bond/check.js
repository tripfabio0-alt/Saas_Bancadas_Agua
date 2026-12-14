import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('database.sqlite');

const sql = `
  SELECT "LOTE PRODUTO", "LACRE", "COD. LACRE"
  FROM vinculo_lacre
  WHERE "COD. LACRE" LIKE '%C26Z0002818S%' OR "LOTE PRODUTO" LIKE '%C26Z0002818S%'
  LIMIT 5
`;

db.all(sql, (err, rows) => {
  console.log(err || rows);
  db.close();
});
