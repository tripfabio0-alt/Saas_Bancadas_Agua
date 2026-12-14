const sqlite3 = require('sqlite3');
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

const dbPath = path.join(__dirname, 'database.sqlite');
const csvPath = path.join(__dirname, 'Relatorio.csv');

console.log("Iniciando limpeza profunda do monstro...");

if (fs.existsSync(csvPath)) {
    console.log("Excluindo Relatorio.csv gigante...");
    fs.unlinkSync(csvPath);
}

const db = new sqlite3.Database(dbPath);
db.serialize(() => {
    console.log("Limpando tabelas corrompidas do banco de dados...");
    db.run("DROP TABLE IF EXISTS vinculo_lacre");
    db.run("DROP TABLE IF EXISTS temp_lacre_agrupado");
    db.run("DROP TABLE IF EXISTS global_uniao_mat");
    db.run("DROP TABLE IF EXISTS global_uniao_mat_new");
    console.log("Otimizando espaço (isso pode levar alguns minutos)...");
    db.run("VACUUM", (err) => {
        if (err) console.error("Erro no VACUUM:", err.message);
        else console.log("Limpeza concluída com sucesso! Pode fechar esta tela.");
        db.close();
    });
});
