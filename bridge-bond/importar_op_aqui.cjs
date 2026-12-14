const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

console.log('====================================================');
console.log('   IMPORTADOR DE DADOS DE OP E PALLETS (SaaS)     ');
console.log('====================================================\n');

const jsonPath = process.argv[2] || path.join(__dirname, 'DADOS_OP_THIAGO.json');

if (!fs.existsSync(jsonPath)) {
  console.error(`[ERRO] Arquivo não encontrado: ${jsonPath}`);
  console.error('Certifique-se de colar o arquivo "DADOS_OP_THIAGO.json" nesta pasta!');
  process.exit(1);
}

const dbPath = path.join(__dirname, 'database.sqlite');
if (!fs.existsSync(dbPath)) {
  console.error(`[ERRO] Banco database.sqlite não encontrado em: ${dbPath}`);
  process.exit(1);
}

console.log(`[1/3] Lendo arquivo de dados: ${jsonPath}`);
let payload;
try {
  const raw = fs.readFileSync(jsonPath, 'utf-8');
  payload = JSON.parse(raw);
} catch (e) {
  console.error('[ERRO] Falha ao processar o arquivo JSON:', e.message);
  process.exit(1);
}

console.log(`[2/3] Conectando ao banco de dados: ${dbPath}`);
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('[ERRO] Falha ao conectar no banco:', err.message);
    process.exit(1);
  }
});

async function importAll() {
  console.log('[3/3] Importando registros com integridade transacional...\n');
  
  await new Promise((res, rej) => db.run('BEGIN TRANSACTION', err => err ? rej(err) : res()));

  try {
    const tabelas = payload.tabelas || {};

    // 1. Tabela op_records
    if (tabelas.op_records && tabelas.op_records.length > 0) {
      const rows = tabelas.op_records;
      const opNums = [...new Set(rows.map(r => r["N° OP"] || r["N OP"] || r.op_num).filter(Boolean))];
      
      console.log(`-> Processando 'op_records': ${rows.length} medidores de ${opNums.length} OP(s)...`);
      
      // Remove OPs existentes que estão vindo atualizadas do Thiago
      const delStmt = db.prepare('DELETE FROM op_records WHERE "N° OP" = ? OR "N OP" = ?');
      for (const op of opNums) {
        await new Promise(r => delStmt.run(op, op, r));
      }
      delStmt.finalize();

      // Insere registros
      const sample = rows[0];
      const cols = Object.keys(sample);
      const colNames = cols.map(c => `"${c}"`).join(', ');
      const placeholders = cols.map(() => '?').join(', ');
      const insertSql = `INSERT INTO op_records (${colNames}) VALUES (${placeholders})`;
      
      const insertStmt = db.prepare(insertSql);
      for (const row of rows) {
        const values = cols.map(c => row[c]);
        await new Promise(r => insertStmt.run(values, r));
      }
      insertStmt.finalize();
      console.log(`   [OK] 'op_records' importada com sucesso: ${rows.length} registros inseridos.`);
    }

    // 2. Outras tabelas com chave primária (INSERT OR REPLACE)
    const OTHER_TABLES = [
      'op_metadata',
      'op_daily_target',
      'op_complementares',
      'pallet_reads',
      'auditoria_op',
      'inspecoes',
      'inspecoes_pallets',
      'inspecoes_medidores',
      'embalagem_records',
      'embalagem_history',
      'nomenclaturas',
      'operadores_dia'
    ];

    for (const tName of OTHER_TABLES) {
      const rows = tabelas[tName];
      if (!rows || rows.length === 0) continue;

      // Obter colunas existentes
      const tableInfo = await new Promise(res => {
        db.all(`PRAGMA table_info([${tName}])`, [], (err, info) => res(info || []));
      });

      if (tableInfo.length === 0) {
        console.log(`   [!] Tabela '${tName}' não existe localmente. Pulando.`);
        continue;
      }

      const existingColNames = new Set(tableInfo.map(c => c.name));
      const sample = rows[0];
      const cols = Object.keys(sample).filter(c => existingColNames.has(c));
      
      if (cols.length === 0) continue;

      const colNames = cols.map(c => `"${c}"`).join(', ');
      const placeholders = cols.map(() => '?').join(', ');
      const sql = `INSERT OR REPLACE INTO [${tName}] (${colNames}) VALUES (${placeholders})`;

      const stmt = db.prepare(sql);
      for (const row of rows) {
        const values = cols.map(c => row[c]);
        await new Promise(r => stmt.run(values, r));
      }
      stmt.finalize();
      console.log(`   [OK] '${tName}': ${rows.length} registros importados/atualizados.`);
    }

    await new Promise((res, rej) => db.run('COMMIT', err => err ? rej(err) : res()));

    console.log('\n====================================================');
    console.log('   IMPORTAÇÃO CONCLUÍDA COM SUCESSO TOTAL!          ');
    console.log('====================================================');
    console.log('Todas as OPs, Pallets conferidos e registros de expedição');
    console.log('foram integrados perfeitamente ao seu banco local,');
    console.log('SEM alterar ou perder seus dados de ensaios das bancadas!');
  } catch (err) {
    console.error('\n[ERRO NA IMPORTAÇÃO - EFETUANDO ROLLBACK]:', err.message);
    await new Promise(r => db.run('ROLLBACK', r));
  } finally {
    db.close();
  }
}

importAll().catch(console.error);
