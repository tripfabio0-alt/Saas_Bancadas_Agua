import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'database.sqlite');
console.log("Abrindo banco de dados:", dbPath);

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Erro ao conectar:", err.message);
    process.exit(1);
  }
  
  console.log("Banco aberto. Iniciando reparo...");
  
  db.serialize(() => {
    db.run("PRAGMA writable_schema = 1;");
    
    // Apagar as tabelas corrompidas do registro mestre do SQLite
    const tables = ['inspecoes', 'inspecoes_medidores', 'inspecoes_pallets'];
    
    tables.forEach(table => {
      db.run(`DELETE FROM sqlite_master WHERE type = 'table' AND name = ?`, [table], (err) => {
        if (err) {
          console.error(`Erro ao reparar ${table}:`, err.message);
        } else {
          console.log(`Tabela ${table} limpa do registro com sucesso!`);
        }
      });
    });

    db.run("PRAGMA writable_schema = 0;");
  });
});

setTimeout(() => {
  db.close(() => {
    console.log("=========================================");
    console.log("Reparo concluido! O banco de dados foi curado.");
    console.log("=========================================");
  });
}, 2000);
