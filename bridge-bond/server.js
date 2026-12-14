import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs/promises';
import net from 'net';
import os from 'os';
import { exec } from 'child_process';
import util from 'util';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
const execPromise = util.promisify(exec);
const upload = multer({ storage: multer.memoryStorage() });
import { handleIndicadores } from './indicadores_service.js';
import { resolveTurnosForDate } from './turnos_helper.js';

function withTimeout(promise, ms, rejectMessage) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(rejectMessage)), ms))
  ]);
}

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.SAAS_AGUA_DATA_DIR
  ? path.resolve(process.env.SAAS_AGUA_DATA_DIR)
  : __dirname;

function resolveDataPath(p) {
  if (!p) return DATA_DIR;
  const trimmed = String(p).trim();
  if (!trimmed) return DATA_DIR;
  if (path.isAbsolute(trimmed) || trimmed.startsWith('\\\\')) {
    return trimmed;
  }
  return path.resolve(DATA_DIR, trimmed);
}

const app = express();
const PORT = Number(process.env.PORT || 3002);
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize SQLite database connection
const dbPath = path.join(DATA_DIR, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to local SQLite database:', err.message);
  } else {
    console.log('Connected to the local SQLite database.');
    if (process.env.MODO_EMERGENCIA === 'true') {
      db.run("PRAGMA locking_mode = EXCLUSIVE;");
    }
    db.run("PRAGMA journal_mode = WAL;");
    db.run("PRAGMA busy_timeout = 30000;");
  }
});

// Create a separate read-only connection to prevent UI hangs during background writes
// Em MODO_EMERGENCIA sobre SMB (locking_mode=EXCLUSIVE), reutiliza a mesma conexao db para evitar SQLITE_BUSY
const dbReader = process.env.MODO_EMERGENCIA === 'true'
  ? db
  : new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
      if (err) {
        console.error('Error connecting dbReader:', err.message);
      } else {
        console.log('Connected dbReader for fast UI queries.');
        dbReader.run("PRAGMA journal_mode = WAL;");
        dbReader.run("PRAGMA busy_timeout = 30000;");
      }
    });

// Initialize tables and columns if they don't exist
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS paradas_registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bancada_id TEXT,
    date TEXT,
    end_time TEXT,
    motivo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(bancada_id, date, end_time)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS data (composite_id TEXT PRIMARY KEY, bancada_id INTEGER, "Meter Number" TEXT, "Meter Position" TEXT, "ID Mark" TEXT, "LACRE" TEXT, "Error conclusion" TEXT, "Customer" TEXT, "Save time" TEXT)`);

  // Criar indice para otimizar dashboard e fallback
  db.run(`CREATE INDEX IF NOT EXISTS idx_data_save_time_fast ON data("Save time")`);
  db.run(`CREATE TABLE IF NOT EXISTS full_data (
      composite_id TEXT PRIMARY KEY,
      bancada_id INTEGER,
      "ID Mark" TEXT,
      sync_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS vinculo_lacre (LACRE TEXT PRIMARY KEY)`);

  const dataCols = ["bancada_id", "Meter Number", "Meter Position", "ID Mark", "LACRE", "Error conclusion", "Customer", "Save time"];
  dataCols.forEach(col => {
    db.run(`ALTER TABLE data ADD COLUMN "${col}" TEXT`, (err) => { /* ignore */ });
  });

  const fullDataCols = ["bancada_id", "Bancada", "Save time", "Meter Position", "Standard flow", "Test time", "Error", "Pressure Loss", "Meter pressure", "Meter temperature", "Standard volume", "Meter volume", "Humidity", "Start Time", "Finish Time"];
  fullDataCols.forEach(col => {
    db.run(`ALTER TABLE full_data ADD COLUMN "${col}" TEXT`, (err) => { /* ignore duplicate column err */ });
  });
  db.run(`CREATE INDEX IF NOT EXISTS idx_full_data_save_time_fast ON full_data("Save time")`);

  const vinculoCols = ["LOTE PRODUTO", "DATA VINCULO", "COD. LACRE", "SEQ. LOTE", "TIPO", "COD. INMETRO", "LOTE INMETRO"];
  vinculoCols.forEach(col => {
    db.run(`ALTER TABLE vinculo_lacre ADD COLUMN "${col}" TEXT`, (err) => { /* ignore duplicate column err */ });
  });

  db.run(`CREATE INDEX IF NOT EXISTS idx_data_meter ON data("Meter Number")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_data_lacre ON data("LACRE")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_vinculo_produto ON vinculo_lacre("LOTE PRODUTO")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_vinculo_lacre ON vinculo_lacre("LACRE")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_data_time ON data("Save time")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_data_bancada_time_pos ON data(bancada_id, "Save time", "Meter Position")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_full_data_bancada_time_pos ON full_data(bancada_id, "Save time", "Meter Position")`);

  db.run(`CREATE TABLE IF NOT EXISTS op_records (
    "N° OP" TEXT,
    "Lote" TEXT,
    "Modelo" TEXT,
    "Total Medidores OP" INTEGER,
    "Qtd Caixa" INTEGER,
    "Data Inclusão" TEXT,
    "Danificado" INTEGER DEFAULT 0
  )`);

  db.run(`CREATE INDEX IF NOT EXISTS idx_op_records_opnum ON op_records("N° OP")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_op_records_lote ON op_records("Lote")`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_op_records_danificado ON op_records(Danificado)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_op_records_op_lote ON op_records("N° OP", "Lote")`);

  db.run(`CREATE TABLE IF NOT EXISTS op_daily_target (
    op_num TEXT,
    target_date TEXT,
    programado INTEGER,
    locked INTEGER DEFAULT 0,
    PRIMARY KEY (op_num, target_date)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS pallet_reads (
    op_num TEXT,
    pallet_index INTEGER,
    serial_number TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (op_num, pallet_index, serial_number)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS embalagem_records (
    serial_fisico TEXT PRIMARY KEY,
    op_num TEXT,
    modelo TEXT,
    serial_embalagem TEXT,
    data_embalagem TEXT,
    hora_embalagem TEXT,
    is_valido INTEGER,
    nao_conforme_texto TEXT,
    status_final TEXT,
    status_error TEXT,
    status_wme TEXT,
    lacre TEXT,
    inmetro TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS op_complementares (
    main_op TEXT,
    comp_op TEXT,
    PRIMARY KEY (main_op, comp_op)
  )`);

  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS turnos_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT,
      hora_inicio TEXT,
      hora_fim TEXT,
      effective_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Seed initial turnos if empty
    db.get("SELECT COUNT(*) as count FROM turnos_config", (err, row) => {
      if (row && row.count === 0) {
        // Antigos turnos (até ontem)
        const dtOld = "2000-01-01";
        db.run("INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)", ["Turno 1", "07:00", "16:18", dtOld]);
        db.run("INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)", ["Turno 2", "15:00", "24:00", dtOld]);
        db.run("INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)", ["Turno 3", "24:00", "07:00", dtOld]);

        // Novos turnos (a partir de hoje)
        const today = new Date().toISOString().split('T')[0];
        db.run("INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)", ["Turno 1", "07:00", "16:18", today]);
        db.run("INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)", ["Turno 2", "15:00", "24:00", today]);
      }
    });
  });

  db.run(`CREATE TABLE IF NOT EXISTS embalagem_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial_fisico TEXT,
    op_num TEXT,
    serial_embalagem TEXT,
    data_ocorrencia TEXT,
    hora_ocorrencia TEXT,
    nao_conforme_texto TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS usuarios (
    username TEXT PRIMARY KEY,
    password TEXT,
    role TEXT DEFAULT 'USER',
    can_edit INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS auditoria_op (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    op_num TEXT,
    lote TEXT,
    acao TEXT,
    supervisor TEXT,
    motivo_avaria TEXT,
    data_hora DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS inspecoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data_criacao DATETIME DEFAULT CURRENT_TIMESTAMP,
    modelo TEXT,
    ops_list TEXT,
    total_qty INTEGER,
    letra_nqa TEXT,
    amostra_nqa INTEGER,
    status TEXT DEFAULT 'Aguardando Separação',
    data_finalizacao DATETIME
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS inspecoes_pallets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inspecao_id INTEGER,
    pallet_qr TEXT,
    seriais_json TEXT,
    FOREIGN KEY(inspecao_id) REFERENCES inspecoes(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS inspecoes_medidores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inspecao_id INTEGER,
    serial_number TEXT,
    caixa_qr TEXT,
    pallet_qr TEXT,
    test_status TEXT DEFAULT 'Aguardando Ensaio',
    FOREIGN KEY(inspecao_id) REFERENCES inspecoes(id)
  )`);

  // Migrations for inspecoes_pallets and inspecoes_medidores
  db.run(`ALTER TABLE inspecoes_medidores ADD COLUMN pallet_qr TEXT`, () => { });
  db.run(`ALTER TABLE inspecoes_medidores ADD COLUMN tipo_inspecao TEXT DEFAULT 'ensaio'`, () => { });
  db.run(`ALTER TABLE inspecoes_medidores ADD COLUMN estanqueidade_ok INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE inspecoes_medidores ADD COLUMN estanqueidade_data TEXT`, () => { });
  db.run(`ALTER TABLE inspecoes_medidores ADD COLUMN recolocado_em TEXT`, () => { });

  db.run(`ALTER TABLE inspecoes_pallets ADD COLUMN tipo_inspecao TEXT DEFAULT 'ensaio'`, () => { });
  db.run(`ALTER TABLE inspecoes_pallets ADD COLUMN op_num TEXT`, () => { });
  db.run(`ALTER TABLE inspecoes_pallets ADD COLUMN pallet_index INTEGER`, () => { });
  db.run(`ALTER TABLE inspecoes_pallets ADD COLUMN status TEXT DEFAULT 'Aberto'`, () => { });

  // Índices de alta performance para o módulo de inspeção e OPs
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_inspecao_id ON inspecoes_medidores(inspecao_id)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_serial ON inspecoes_medidores(serial_number)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_status ON inspecoes_medidores(test_status)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_caixa ON inspecoes_medidores(caixa_qr)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_tipo ON inspecoes_medidores(tipo_inspecao)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_pallets_inspecao_id ON inspecoes_pallets(inspecao_id)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_pallets_op ON inspecoes_pallets(op_num, pallet_index)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_pallets_tipo ON inspecoes_pallets(tipo_inspecao)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_pallets_id_tipo ON inspecoes_pallets(inspecao_id, tipo_inspecao)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_insp_med_id_status ON inspecoes_medidores(inspecao_id, test_status)`, () => { });
  db.run(`CREATE INDEX IF NOT EXISTS idx_pallet_reads_op_idx ON pallet_reads(op_num, pallet_index)`, () => { });

  // Seed admin user
  db.run(`INSERT OR IGNORE INTO usuarios (username, password, role, can_edit) VALUES ('ADM', '2444', 'ADMIN', 1)`);

  // Seed FABIO user (não sobrescreve se já existir para preservar a senha atualizada)
  db.run(`INSERT OR IGNORE INTO usuarios (username, password, role, can_edit) VALUES ('FABIO', 'Luisa@2017', 'ADMIN', 1)`);

  db.run(`DROP VIEW IF EXISTS global_uniao`);

  db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='global_uniao_mat'", (err, row) => {
    if (!row) {
      console.log("Tabela global_uniao_mat não encontrada na inicialização. Iniciando materialização...");
    } else {
      console.log("Verificando consistência e registros pendentes em global_uniao_mat...");
    }
    refreshGlobalUniaoMat().catch(console.error);
  });
});

const runSql = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function (err) {
    if (err) reject(err);
    else resolve(this);
  });
});
const getSql = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});
const allSql = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

let isRefreshingGlobal = false;
async function refreshGlobalUniaoMat() {
  if (isRefreshingGlobal) {
    console.log("Materialização já em andamento. Pulando execução paralela...");
    return;
  }
  isRefreshingGlobal = true;
  try {
    await refreshGlobalUniaoMatCore();
  } finally {
    isRefreshingGlobal = false;
    if (typeof globalSyncState !== 'undefined') {
      globalSyncState.version = "v" + new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
    }
  }
}

async function refreshGlobalUniaoMatCore() {
  const dataRows = await allSql(`PRAGMA table_info(data)`);
  if (!dataRows || dataRows.length === 0) {
    console.log("A tabela 'data' ainda não existe ou está vazia. Pulando global_uniao_mat...");
    return;
  }

  const matTable = await getSql("SELECT name FROM sqlite_master WHERE type='table' AND name='global_uniao_mat'");

  if (matTable) {
    // =========================================================================
    // MODO RÁPIDO INCREMENTAL (1-3 segundos)
    // =========================================================================
    console.log("Executando sincronismo incremental em global_uniao_mat...");
    try {
      // 1. Atualiza lacres onde estiver nulo/vazio
      // 1. Atualiza lacres onde estiver nulo/vazio (medidores de inspeção '-I' nunca recebem lacre/inmetro)
      // 1.1 Match direto por LOTE PRODUTO
      await runSql(`
        UPDATE global_uniao_mat
        SET 
          LACRE = v.LACRE,
          "COD. LACRE" = v."COD. LACRE",
          "LOTE INMETRO" = v."LOTE INMETRO",
          "COD. INMETRO" = v."COD. INMETRO",
          "DATA VINCULO" = v."DATA VINCULO",
          "SEQ. LOTE" = v."SEQ. LOTE",
          "TIPO" = v.TIPO
        FROM vinculo_lacre v
        WHERE (global_uniao_mat.LACRE IS NULL OR global_uniao_mat.LACRE = '' OR global_uniao_mat.LACRE = '-')
          AND global_uniao_mat."Meter Number" NOT LIKE '%-I'
          AND global_uniao_mat."Meter Number" = v."LOTE PRODUTO"
      `);

      // 1.2 Match onde Meter Number bate com LACRE
      await runSql(`
        UPDATE global_uniao_mat
        SET 
          LACRE = v.LACRE,
          "COD. LACRE" = v."COD. LACRE",
          "LOTE INMETRO" = v."LOTE INMETRO",
          "COD. INMETRO" = v."COD. INMETRO",
          "DATA VINCULO" = v."DATA VINCULO",
          "SEQ. LOTE" = v."SEQ. LOTE",
          "TIPO" = v.TIPO
        FROM vinculo_lacre v
        WHERE (global_uniao_mat.LACRE IS NULL OR global_uniao_mat.LACRE = '' OR global_uniao_mat.LACRE = '-')
          AND global_uniao_mat."Meter Number" NOT LIKE '%-I'
          AND global_uniao_mat."Meter Number" = v.LACRE
      `);

      // 2. Insere novos registros de data que ainda não estão em global_uniao_mat
      const missingRow = await getSql(`
        SELECT count(*) as c FROM data d
        WHERE NOT EXISTS (SELECT 1 FROM global_uniao_mat m WHERE m.composite_id = d.composite_id)
      `);

      if (missingRow && missingRow.c > 0) {
        console.log(`Inserindo ${missingRow.c} novos ensaios em global_uniao_mat...`);
        const fullDataRows = await allSql(`PRAGMA table_info(full_data)`);
        const matRows = await allSql(`PRAGMA table_info(global_uniao_mat)`);

        const dataColsSet = new Set(dataRows.map(r => r.name));
        const fullExtra = fullDataRows
          .filter(r => (!dataColsSet.has(r.name) || r.name === 'Humidity') && r.name !== 'Start Time' && r.name !== 'Finish Time')
          .map(r => r.name);

        const hasName = fullDataRows.some(r => r.name === 'Name');
        const fullAggExprs = fullExtra.map(c => `MAX(f."${c}") AS "${c}"`);

        await runSql(`DROP TABLE IF EXISTS temp_missing_data`);
        await runSql(`
          CREATE TEMP TABLE temp_missing_data AS
          SELECT d.* FROM data d
          WHERE NOT EXISTS (SELECT 1 FROM global_uniao_mat m WHERE m.composite_id = d.composite_id)
        `);
        await runSql(`CREATE INDEX IF NOT EXISTS idx_tmp_miss ON temp_missing_data(bancada_id, "Save time", "Meter Position")`);

        await runSql(`DROP TABLE IF EXISTS temp_missing_full`);
        await runSql(`
          CREATE TEMP TABLE temp_missing_full AS
          SELECT 
            f.bancada_id, f."Save time", f."Meter Position",
            MAX(CASE WHEN f."Start Time" IS NOT NULL AND TRIM(f."Start Time") != '' AND TRIM(f."Start Time") != '-' THEN f."Start Time" END) AS "Start Time",
            MAX(CASE WHEN f."Finish Time" IS NOT NULL AND TRIM(f."Finish Time") != '' AND TRIM(f."Finish Time") != '-' THEN f."Finish Time" END) AS "Finish Time",
            json_group_array(json_object('name', ${hasName ? 'f."Name"' : 'NULL'}, 'start', f."Start Time", 'finish', f."Finish Time")) AS steps_json,
            MAX(
              CASE 
                WHEN (
                  LOWER(TRIM(f."Test point")) = 'qmax' 
                  OR LOWER(TRIM(f."Name")) IN ('qmax', 'pressure loss (qmax)', 'pres loss(qmax)')
                  OR (LOWER(TRIM(f."Name")) LIKE '%qmax%' AND LOWER(f."Name") NOT LIKE '%0.%' AND LOWER(f."Name") NOT LIKE '%0,%' AND LOWER(f."Name") NOT LIKE '%01%' AND LOWER(f."Name") NOT LIKE '%02%' AND LOWER(f."Name") NOT LIKE '%03%' AND LOWER(f."Name") NOT LIKE '%04%' AND LOWER(f."Name") NOT LIKE '%05%' AND LOWER(f."Name") NOT LIKE '%07%')
                )
                AND f."Pressure Loss Max" IS NOT NULL AND TRIM(f."Pressure Loss Max") != ''
                AND f."Pressure Loss Min" IS NOT NULL AND TRIM(f."Pressure Loss Min") != ''
                THEN ROUND(ABS(CAST(REPLACE(f."Pressure Loss Max", ',', '.') AS REAL) - CAST(REPLACE(f."Pressure Loss Min", ',', '.') AS REAL)), 2)
              END
            ) AS "oscilacao_qmax"
            ${fullAggExprs.length > 0 ? ', ' + fullAggExprs.join(', ') : ''}
          FROM full_data f
          JOIN temp_missing_data d ON d.bancada_id = f.bancada_id AND d."Save time" = f."Save time" AND d."Meter Position" = f."Meter Position"
          GROUP BY f.bancada_id, f."Save time", f."Meter Position"
        `);
        await runSql(`CREATE INDEX IF NOT EXISTS idx_tmp_full ON temp_missing_full(bancada_id, "Save time", "Meter Position")`);

        const colNames = [];
        const colExprs = [];
        for (const mr of matRows) {
          const c = mr.name;
          colNames.push(`"${c}"`);
          if (['LACRE', 'LOTE PRODUTO', 'DATA VINCULO', 'COD. LACRE', 'SEQ. LOTE', 'TIPO', 'COD. INMETRO', 'LOTE INMETRO'].includes(c)) {
            colExprs.push(`CASE WHEN d."Meter Number" LIKE '%-I' THEN NULL ELSE COALESCE(v."${c}", v_lacre."${c}") END AS "${c}"`);
          } else if (c === 'Start Time') {
            colExprs.push('f."Start Time" AS "Start Time"');
          } else if (c === 'Finish Time') {
            colExprs.push('f."Finish Time" AS "Finish Time"');
          } else if (c === 'steps_json') {
            colExprs.push('f.steps_json AS steps_json');
          } else if (c.includes('Oscila')) {
            colExprs.push(`CASE WHEN f."oscilacao_qmax" IS NOT NULL THEN REPLACE(f."oscilacao_qmax", '.', ',') ELSE NULL END AS "${c}"`);
          } else if (c === 'Humidity') {
            colExprs.push(`f."Humidity" AS "${c}"`);
          } else if (dataColsSet.has(c)) {
            colExprs.push(`d."${c}" AS "${c}"`);
          } else if (fullExtra.includes(c)) {
            colExprs.push(`f."${c}" AS "${c}"`);
          } else {
            colExprs.push(`NULL AS "${c}"`);
          }
        }

        await runSql(`DROP TABLE IF EXISTS temp_missing_vinc_lote`);
        await runSql(`
          CREATE TEMP TABLE temp_missing_vinc_lote AS
          SELECT v.*
          FROM vinculo_lacre v
          JOIN (
            SELECT MAX(_rowid_) as max_row
            FROM vinculo_lacre
            WHERE "LOTE PRODUTO" IN (SELECT "Meter Number" FROM temp_missing_data WHERE "Meter Number" NOT LIKE '%-I')
            GROUP BY "LOTE PRODUTO"
          ) m ON v._rowid_ = m.max_row
        `);
        await runSql(`CREATE INDEX IF NOT EXISTS idx_tmp_vinc_lote ON temp_missing_vinc_lote("LOTE PRODUTO")`);

        await runSql(`DROP TABLE IF EXISTS temp_missing_vinc_lacre`);
        await runSql(`
          CREATE TEMP TABLE temp_missing_vinc_lacre AS
          SELECT v.*
          FROM vinculo_lacre v
          JOIN (
            SELECT MAX(_rowid_) as max_row
            FROM vinculo_lacre
            WHERE "LACRE" IN (SELECT "Meter Number" FROM temp_missing_data WHERE "Meter Number" NOT LIKE '%-I')
            GROUP BY "LACRE"
          ) m ON v._rowid_ = m.max_row
        `);
        await runSql(`CREATE INDEX IF NOT EXISTS idx_tmp_vinc_lacre ON temp_missing_vinc_lacre("LACRE")`);

        await runSql(`
          INSERT INTO global_uniao_mat (${colNames.join(', ')})
          SELECT ${colExprs.join(', ')}
          FROM temp_missing_data d
          LEFT JOIN temp_missing_full f 
            ON d.bancada_id = f.bancada_id AND d."Save time" = f."Save time" AND d."Meter Position" = f."Meter Position"
          LEFT JOIN temp_missing_vinc_lote v 
            ON d."Meter Number" NOT LIKE '%-I' AND d."Meter Number" = v."LOTE PRODUTO"
          LEFT JOIN temp_missing_vinc_lacre v_lacre 
            ON d."Meter Number" NOT LIKE '%-I' AND d."Meter Number" = v_lacre.LACRE
        `);
        await runSql(`DROP TABLE IF EXISTS temp_missing_data`);
        await runSql(`DROP TABLE IF EXISTS temp_missing_full`);
        await runSql(`DROP TABLE IF EXISTS temp_missing_vinc_lote`);
        await runSql(`DROP TABLE IF EXISTS temp_missing_vinc_lacre`);
      }

      // 3. Atualiza registros existentes em global_uniao_mat que foram alterados na tabela data (inclusive troca de Meter Number)
      try {
        const updateModifiedSql = `
          UPDATE global_uniao_mat
          SET 
            "Meter Number" = d."Meter Number",
            "Final conclusion" = d."Final conclusion",
            "Error conclusion" = d."Error conclusion",
            "Error Qmax" = d."Error Qmax",
            "Error 02Qmax" = d."Error 02Qmax",
            "Error Qmin" = d."Error Qmin",
            "WME result" = d."WME result",
            "WME conclusion" = d."WME conclusion",
            "Pres loss value" = d."Pres loss value",
            "Pres loss conclusion" = d."Pres loss conclusion",
            "Note" = d."Note"
          FROM data d
          WHERE global_uniao_mat.composite_id = d.composite_id
            AND (
              (global_uniao_mat."Meter Number" IS NOT d."Meter Number") OR
              (global_uniao_mat."Final conclusion" IS NOT d."Final conclusion") OR
              (global_uniao_mat."Error conclusion" IS NOT d."Error conclusion") OR
              (global_uniao_mat."Error Qmax" IS NOT d."Error Qmax") OR
              (global_uniao_mat."Error 02Qmax" IS NOT d."Error 02Qmax") OR
              (global_uniao_mat."Error Qmin" IS NOT d."Error Qmin") OR
              (global_uniao_mat."WME result" IS NOT d."WME result") OR
              (global_uniao_mat."WME conclusion" IS NOT d."WME conclusion") OR
              (global_uniao_mat."Pres loss value" IS NOT d."Pres loss value") OR
              (global_uniao_mat."Pres loss conclusion" IS NOT d."Pres loss conclusion") OR
              (global_uniao_mat."Note" IS NOT d."Note")
            )
        `;
        const modResult = await runSql(updateModifiedSql);
        if (modResult && modResult.changes > 0) {
          console.log(`Atualizados ${modResult.changes} ensaios modificados em global_uniao_mat.`);
        }

        // Limpa lacres obsoletos se o Meter Number foi alterado no ensaio
        await runSql(`
          UPDATE global_uniao_mat
          SET
            LACRE = NULL,
            "COD. LACRE" = NULL,
            "LOTE INMETRO" = NULL,
            "COD. INMETRO" = NULL,
            "DATA VINCULO" = NULL,
            "SEQ. LOTE" = NULL,
            "TIPO" = NULL,
            "LOTE PRODUTO" = NULL
          WHERE ("LOTE PRODUTO" IS NOT NULL AND "LOTE PRODUTO" != '' AND "Meter Number" != "LOTE PRODUTO")
             OR (LACRE IS NOT NULL AND LACRE != '' AND "LOTE PRODUTO" IS NULL AND "Meter Number" != LACRE)
        `);

        // Re-vincula com vinculo_lacre para os novos Meter Numbers (usando MAX(_rowid_) para garantir o último registro)
        await runSql(`
          UPDATE global_uniao_mat
          SET 
            LACRE = v.LACRE,
            "COD. LACRE" = v."COD. LACRE",
            "LOTE INMETRO" = v."LOTE INMETRO",
            "COD. INMETRO" = v."COD. INMETRO",
            "DATA VINCULO" = v."DATA VINCULO",
            "SEQ. LOTE" = v."SEQ. LOTE",
            "TIPO" = v.TIPO,
            "LOTE PRODUTO" = v."LOTE PRODUTO"
          FROM vinculo_lacre v
          JOIN (
            SELECT MAX(_rowid_) as max_row
            FROM vinculo_lacre
            GROUP BY "LOTE PRODUTO"
          ) m ON v._rowid_ = m.max_row
          WHERE (global_uniao_mat.LACRE IS NULL OR global_uniao_mat.LACRE = '' OR global_uniao_mat.LACRE = '-')
            AND global_uniao_mat."Meter Number" NOT LIKE '%-I'
            AND global_uniao_mat."Meter Number" = v."LOTE PRODUTO"
        `);

        await runSql(`
          UPDATE global_uniao_mat
          SET 
            LACRE = v.LACRE,
            "COD. LACRE" = v."COD. LACRE",
            "LOTE INMETRO" = v."LOTE INMETRO",
            "COD. INMETRO" = v."COD. INMETRO",
            "DATA VINCULO" = v."DATA VINCULO",
            "SEQ. LOTE" = v."SEQ. LOTE",
            "TIPO" = v.TIPO,
            "LOTE PRODUTO" = v."LOTE PRODUTO"
          FROM vinculo_lacre v
          JOIN (
            SELECT MAX(_rowid_) as max_row
            FROM vinculo_lacre
            GROUP BY "LACRE"
          ) m ON v._rowid_ = m.max_row
          WHERE (global_uniao_mat.LACRE IS NULL OR global_uniao_mat.LACRE = '' OR global_uniao_mat.LACRE = '-')
            AND global_uniao_mat."Meter Number" NOT LIKE '%-I'
            AND global_uniao_mat."Meter Number" = v.LACRE
        `);
      } catch (modErr) {
        console.warn("Aviso na sincronização de modificados em global_uniao_mat:", modErr.message);
      }

      // Garante índices vitais na tabela existente
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_meter ON global_uniao_mat("Meter Number")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_time ON global_uniao_mat("Save time")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_composite ON global_uniao_mat("composite_id")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_bancada ON global_uniao_mat("Note")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_lacre ON global_uniao_mat("LACRE")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_cod_lacre ON global_uniao_mat("COD. LACRE")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_lote_produto ON global_uniao_mat("LOTE PRODUTO")`);
      await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_id_mark ON global_uniao_mat("ID Mark")`);

      console.log("Sincronismo incremental concluído com sucesso!");
      return;
    } catch (incErr) {
      console.error("Erro no sincronismo incremental:", incErr);
      throw incErr;
    }
  }

  // =========================================================================
  // MODO RECONSTRUÇÃO COMPLETA (executado apenas se a tabela nunca foi criada)
  // =========================================================================
  console.log("Materializando global_uniao_mat pela primeira vez...");
  const fullDataRows = await allSql(`PRAGMA table_info(full_data)`);

  await runSql(`CREATE INDEX IF NOT EXISTS idx_data_bancada_save_meter ON data(bancada_id, "Save time", "Meter Position")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_fulldata_bancada_save_meter ON full_data(bancada_id, "Save time", "Meter Position")`);

  const dataColsSet = new Set(dataRows.map(r => r.name));
  const dataColumns = dataRows.map(r => `d."${r.name}"`);
  const filteredDataCols = dataColumns.filter(c => c !== 'd."LACRE"' && c !== 'd."Meter Number"' && c !== 'd."Start Time"' && c !== 'd."Finish Time"' && c !== 'd."Humidity"');

  const fullDataAggregated = fullDataRows
    .filter(r => (!dataColsSet.has(r.name) || r.name === 'Humidity') && r.name !== 'Start Time' && r.name !== 'Finish Time')
    .map(r => `MAX(f."${r.name}") AS "${r.name}"`);

  const fullDataSelect = fullDataRows
    .filter(r => (!dataColsSet.has(r.name) || r.name === 'Humidity') && r.name !== 'Start Time' && r.name !== 'Finish Time')
    .map(r => `f_agg."${r.name}"`);

  const vinculoCols = ["LOTE PRODUTO", "DATA VINCULO", "COD. LACRE", "SEQ. LOTE", "TIPO", "COD. INMETRO", "LOTE INMETRO"];
  const vinculoSelect = vinculoCols.map(c => `CASE WHEN d."Meter Number" LIKE '%-I' THEN NULL ELSE COALESCE(v_lote."${c}", v_qr."${c}", v_cod."${c}") END AS "${c}"`);

  const presMaxCol = fullDataRows.find(r => r.name.toLowerCase() === "pressure loss max")?.name || "Pressure Loss Max";
  const presMinCol = fullDataRows.find(r => r.name.toLowerCase() === "pressure loss min")?.name || "Pressure Loss Min";
  const oscilacaoSelect = `CASE WHEN f_agg."oscilacao_qmax" IS NOT NULL THEN REPLACE(f_agg."oscilacao_qmax", '.', ',') ELSE NULL END AS "Oscilação de Pressão"`;

  const selectList = [
    ...filteredDataCols,
    `CASE WHEN d."Meter Number" LIKE '%-I' THEN d."Meter Number" ELSE COALESCE(v_lote."LOTE PRODUTO", v_qr."LOTE PRODUTO", v_cod."LOTE PRODUTO", d."Meter Number") END AS "Meter Number"`,
    `CASE WHEN d."Meter Number" LIKE '%-I' THEN NULL ELSE COALESCE(v_lote."LACRE", v_qr."LACRE", v_cod."LACRE", d."LACRE") END AS "LACRE"`,
    `f_agg."Start Time" AS "Start Time"`,
    `f_agg."Finish Time" AS "Finish Time"`,
    `f_agg.steps_json AS steps_json`,
    ...fullDataSelect,
    ...vinculoSelect,
    oscilacaoSelect
  ].join(",\n            ");

  const createTempSql = `
    CREATE TEMP TABLE IF NOT EXISTS temp_lacre_agrupado AS
    WITH MinMax AS (
      SELECT 
        TRIM("LOTE PRODUTO") AS "LOTE PRODUTO",
        MIN(_rowid_) as min_row,
        MAX(_rowid_) as max_row
      FROM vinculo_lacre
      WHERE "LOTE PRODUTO" IS NOT NULL AND TRIM("LOTE PRODUTO") != ''
      GROUP BY TRIM("LOTE PRODUTO")
    )
    SELECT 
      CASE WHEN (mm."LOTE PRODUTO" LIKE 'ECQ%' OR mm."LOTE PRODUTO" LIKE 'EAA%') AND (v_max."LACRE" NOT LIKE 'ECQ%' AND v_max."LACRE" NOT LIKE 'EAA%') THEN TRIM(v_max."COD. LACRE") ELSE mm."LOTE PRODUTO" END as "LOTE PRODUTO",
      CASE WHEN (mm."LOTE PRODUTO" LIKE 'ECQ%' OR mm."LOTE PRODUTO" LIKE 'EAA%') AND (v_max."LACRE" NOT LIKE 'ECQ%' AND v_max."LACRE" NOT LIKE 'EAA%') THEN mm."LOTE PRODUTO" ELSE TRIM(v_max."LACRE") END as "LACRE",
      v_max."DATA VINCULO" as "DATA VINCULO",
      v_max."SEQ. LOTE" as "SEQ. LOTE",
      v_max."TIPO" as "TIPO",
      CASE WHEN (mm."LOTE PRODUTO" LIKE 'ECQ%' OR mm."LOTE PRODUTO" LIKE 'EAA%') AND (v_max."LACRE" NOT LIKE 'ECQ%' AND v_max."LACRE" NOT LIKE 'EAA%') THEN TRIM(v_max."LACRE") ELSE TRIM(v_max."COD. LACRE") END as "COD. LACRE",
      COALESCE(NULLIF(v_max."COD. INMETRO", ''), v_min."COD. INMETRO") as "COD. INMETRO",
      COALESCE(NULLIF(v_max."LOTE INMETRO", ''), v_min."LOTE INMETRO") as "LOTE INMETRO"
    FROM MinMax mm
    JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
    JOIN vinculo_lacre v_min ON v_min._rowid_ = mm.min_row
  `;

  const hasNameCol = fullDataRows.some(r => r.name === 'Name');

  const createTableSql = `
    CREATE TABLE global_uniao_mat_new AS
    SELECT 
      ${selectList}
    FROM (SELECT *, MAX("Save time") FROM data GROUP BY "Meter Number", "ID Mark") d
    LEFT JOIN (
      SELECT 
        bancada_id, "Save time", "Meter Position",
        MAX(CASE WHEN "Start Time" IS NOT NULL AND TRIM("Start Time") != '' AND TRIM("Start Time") != '-' THEN "Start Time" END) AS "Start Time",
        MAX(CASE WHEN "Finish Time" IS NOT NULL AND TRIM("Finish Time") != '' AND TRIM("Finish Time") != '-' THEN "Finish Time" END) AS "Finish Time",
        json_group_array(json_object('name', ${hasNameCol ? '"Name"' : 'NULL'}, 'start', "Start Time", 'finish', "Finish Time")) AS steps_json,
        MAX(
          CASE 
            WHEN (
              LOWER(TRIM(f."Test point")) = 'qmax' 
              OR LOWER(TRIM(f."Name")) IN ('qmax', 'pressure loss (qmax)', 'pres loss(qmax)')
              OR (LOWER(TRIM(f."Name")) LIKE '%qmax%' AND LOWER(f."Name") NOT LIKE '%0.%' AND LOWER(f."Name") NOT LIKE '%0,%' AND LOWER(f."Name") NOT LIKE '%01%' AND LOWER(f."Name") NOT LIKE '%02%' AND LOWER(f."Name") NOT LIKE '%03%' AND LOWER(f."Name") NOT LIKE '%04%' AND LOWER(f."Name") NOT LIKE '%05%' AND LOWER(f."Name") NOT LIKE '%07%')
            )
            AND f."${presMaxCol}" IS NOT NULL AND TRIM(f."${presMaxCol}") != ''
            AND f."${presMinCol}" IS NOT NULL AND TRIM(f."${presMinCol}") != ''
            THEN ROUND(ABS(CAST(REPLACE(f."${presMaxCol}", ',', '.') AS REAL) - CAST(REPLACE(f."${presMinCol}", ',', '.') AS REAL)), 2)
          END
        ) AS "oscilacao_qmax",
        ${fullDataAggregated.join(",\n            ")}
      FROM full_data f
      GROUP BY bancada_id, "Save time", "Meter Position"
    ) f_agg ON d.bancada_id = f_agg.bancada_id AND d."Save time" = f_agg."Save time" AND d."Meter Position" = f_agg."Meter Position"
    LEFT JOIN temp_lacre_agrupado v_lote ON d."Meter Number" NOT LIKE '%-I' AND TRIM(d."Meter Number") = v_lote."LOTE PRODUTO"
    LEFT JOIN temp_lacre_agrupado v_qr ON d."Meter Number" NOT LIKE '%-I' AND TRIM(d."Meter Number") = v_qr."LACRE"
    LEFT JOIN temp_lacre_agrupado v_cod ON d."Meter Number" NOT LIKE '%-I' AND TRIM(d."LACRE") = v_cod."COD. LACRE"
  `;

  await runSql('DROP TABLE IF EXISTS global_uniao_mat_new');
  await runSql('DROP TABLE IF EXISTS temp_lacre_agrupado');
  await runSql(createTempSql);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_temp_lote ON temp_lacre_agrupado("LOTE PRODUTO")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_temp_cod_lacre ON temp_lacre_agrupado("COD. LACRE")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_temp_lacre ON temp_lacre_agrupado("LACRE")`);
  await runSql(createTableSql);

  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_time ON global_uniao_mat_new("Save time")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_meter ON global_uniao_mat_new("Meter Number")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_composite ON global_uniao_mat_new("composite_id")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_bancada ON global_uniao_mat_new("Note")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_lacre ON global_uniao_mat_new("LACRE")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_cod_lacre ON global_uniao_mat_new("COD. LACRE")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_lote_produto ON global_uniao_mat_new("LOTE PRODUTO")`);
  await runSql(`CREATE INDEX IF NOT EXISTS idx_mat_id_mark ON global_uniao_mat_new("ID Mark")`);

  await runSql('DROP TABLE IF EXISTS global_uniao_mat');
  await runSql('ALTER TABLE global_uniao_mat_new RENAME TO global_uniao_mat');
  console.log("Tabela global_uniao_mat materializada e indexada com sucesso!");
}

app.get('/api/system/status', (req, res) => {
  res.json({ modoEmergencia: process.env.MODO_EMERGENCIA === 'true' });
});

app.get('/api/debug-csv', (req, res) => {
  db.all(`SELECT "LOTE PRODUTO", "LACRE", "COD. LACRE" FROM vinculo_lacre WHERE "COD. LACRE" LIKE '%C26Z0002818S%' OR "LOTE PRODUTO" LIKE '%C26Z0002818S%' OR "LOTE PRODUTO" LIKE '%ECQ7904066%' LIMIT 5`, (err, rows) => {
    res.json(err || rows);
  });
});

app.get('/api/debug-fulldata', (req, res) => {
  dbReader.all("SELECT bancada_id, [ID Mark], Name, [Test time], [Meter temperature], [Humidity], [Start Time], [Finish Time] FROM full_data LIMIT 5", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/debug-log', async (req, res) => {
  try {
    const logPath = path.join(__dirname, 'sync_debug.log');
    const content = await fs.readFile(logPath, 'utf8');
    res.send(content.slice(-5000)); // Last 5000 chars
  } catch (err) {
    res.send(err.message);
  }
});

app.get('/api/debug-log-full', (req, res) => {
  try {
    const logPath = path.join(__dirname, 'sync_debug.log');
    if (fs.existsSync(logPath)) {
      res.type('text/plain');
      res.send(fs.readFileSync(logPath, 'utf8'));
    } else {
      res.send("Arquivo não existe.");
    }
  } catch (e) { res.send(e.message); }
});

app.get('/api/debug-maxid', (req, res) => {
  dbReader.all('SELECT _rowid_, "Meter Number", "ID Mark", "Save time" FROM data ORDER BY _rowid_ DESC LIMIT 5', (err, dataRows) => {
    dbReader.all('SELECT _rowid_, "ID Mark", "Meter Number", "Start Time", "Name" FROM full_data ORDER BY _rowid_ DESC LIMIT 5', (err2, fullDataRows) => {
      res.json({ data: dataRows, full_data: fullDataRows, err, err2 });
    });
  });
});

app.get('/api/debug-db', (req, res) => {
  db.all(`SELECT * FROM data ORDER BY _rowid_ DESC LIMIT 1`, (err, dataRows) => {
    db.all(`SELECT * FROM full_data ORDER BY _rowid_ DESC LIMIT 1`, (err2, fullDataRows) => {
      res.json({ data: dataRows, full_data: fullDataRows });
    });
  });
});

app.get('/api/debug-tables', async (req, res) => {
  try {
    const { stdout, stderr } = await execPromise(`python -c "import pyodbc; conn=pyodbc.connect(r'DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ=C:\\\\Users\\\\User\\\\Documents\\\\BD\\\\database4\\\\Data.accdb;'); print([t.table_name for t in conn.cursor().tables() if not t.table_name.startswith('MSys')])"`);
    res.json({ stdout, stderr });
  } catch (e) { res.json({ error: e.message }); }
});

app.get('/api/debug-count', (req, res) => {
  db.get("SELECT COUNT(*) as c FROM data", (err, d) => {
    db.get("SELECT COUNT(*) as c FROM full_data", (err, f) => {
      db.get("SELECT COUNT(*) as c FROM global_uniao_mat", (err, g) => {
        res.json({ data: d.c, full_data: f.c, global_uniao_mat: g ? g.c : 0 });
      });
    });
  });
});

const bancadasConfigFile = path.join(DATA_DIR, 'bancadas_config.json');
const defaultBancadasConfig = [
  { id: 1, nome: "Bancada 1", Origem: "\\\\laboratorio-gas\\D\\App\\file\\database\\", destino: "BD_Cache\\database1\\" },
  { id: 2, nome: "Bancada 2 (Unidade D)", Origem: "\\\\desktop-pdmskm4\\D\\Small Flow\\file\\database\\", destino: "BD_Cache\\database2\\" },
  { id: 3, nome: "Bancada 2 (Unidade E)", Origem: "\\\\desktop-pdmskm4\\E\\Small Flow\\file\\database\\", destino: "BD_Cache\\database2_E\\" },
  { id: 4, nome: "Bancada 3", Origem: "\\\\desktop-bancada\\D\\Small Flow\\file\\database\\", destino: "BD_Cache\\database3\\" },
  { id: 5, nome: "Bancada 4", Origem: "\\\\bancadagas4\\D\\Small Flow\\file\\database\\", destino: "BD_Cache\\database4\\" }
];

async function getBancadasConfig() {
  try {
    const data = await fs.readFile(bancadasConfigFile, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    await fs.writeFile(bancadasConfigFile, JSON.stringify(defaultBancadasConfig, null, 2), 'utf-8');
    return defaultBancadasConfig;
  }
}

app.get('/api/config/bancadas', async (req, res) => {
  const config = await getBancadasConfig();
  res.json(config);
});

app.post('/api/config/bancadas', async (req, res) => {
  try {
    await fs.writeFile(bancadasConfigFile, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const layoutConfigFile = path.join(DATA_DIR, 'layout_config.json');
const opLayoutConfigFile = path.join(DATA_DIR, 'op_layout_config.json');
const meterSettingsFile = path.join(DATA_DIR, 'meter_settings.json');
const syncConfigFile = path.join(DATA_DIR, 'sync_config.json');
async function getLayoutConfig(file) {
  try {
    const data = await fs.readFile(file, 'utf-8');
    let config = JSON.parse(data);

    if (config && config.columnOrder && !config.columnOrder.includes("Oscilação de Pressão")) {
      const idxMax = config.columnOrder.findIndex(c => c.toLowerCase() === "pressure loss max");
      const idxLoss = config.columnOrder.findIndex(c => c.toLowerCase() === "pressure loss");
      const insertIdx = idxMax !== -1 ? idxMax + 1 : (idxLoss !== -1 ? idxLoss + 1 : config.columnOrder.length);
      config.columnOrder.splice(insertIdx, 0, "Oscilação de Pressão");
    }
    if (config && config.visibleCols && !config.visibleCols.includes("Oscilação de Pressão")) {
      config.visibleCols.push("Oscilação de Pressão");
    }

    return config;
  } catch (err) {
    return { visibleCols: null, columnOrder: null }; // null means use default
  }
}

app.get('/api/config/layout', async (req, res) => {
  const config = await getLayoutConfig(layoutConfigFile);
  res.json(config);
});

app.post('/api/config/layout', async (req, res) => {
  try {
    if (req.body.visibleCols) req.body.visibleCols = [...new Set(req.body.visibleCols)];
    if (req.body.columnOrder) req.body.columnOrder = [...new Set(req.body.columnOrder)];
    await fs.writeFile(layoutConfigFile, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config/op_layout', async (req, res) => {
  const config = await getLayoutConfig(opLayoutConfigFile);
  res.json(config);
});

app.post('/api/config/op_layout', async (req, res) => {
  try {
    if (req.body.visibleCols) req.body.visibleCols = [...new Set(req.body.visibleCols)];
    if (req.body.columnOrder) req.body.columnOrder = [...new Set(req.body.columnOrder)];
    await fs.writeFile(opLayoutConfigFile, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config/meter_settings', async (req, res) => {
  try {
    const data = await fs.readFile(meterSettingsFile, 'utf-8');
    res.json(JSON.parse(data));
  } catch (err) {
    // Default initial data if file doesn't exist
    const defaultData = [
      { modelo: "G0.6", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G1.6", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G2.5", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G4", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G6", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G10", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G16", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" },
      { modelo: "G25", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" }
    ];
    res.json(defaultData);
  }
});

app.post('/api/config/meter_settings', async (req, res) => {
  try {
    await fs.writeFile(meterSettingsFile, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function getTecniconCredentials() {
  let username = 'FABIO';
  let password = '';

  try {
    const reader = dbReader || db;
    const row = await new Promise((resolve) => {
      const t = setTimeout(() => resolve(null), 2000);
      reader.get("SELECT password FROM usuarios WHERE UPPER(username) = UPPER(?)", [username], (err, r) => {
        clearTimeout(t);
        resolve(r);
      });
    });
    if (row && row.password) {
      password = row.password;
    }
  } catch (e) {}

  if (!password) {
    try {
      const data = await fs.readFile(syncConfigFile, 'utf-8');
      const cfg = JSON.parse(data);
      if (cfg.tecnicon_user) username = cfg.tecnicon_user;
      if (cfg.tecnicon_password) password = cfg.tecnicon_password;
    } catch (e) {}
  }

  return { username, password };
}

app.get('/api/config/tecnicon-credentials', async (req, res) => {
  try {
    const creds = await getTecniconCredentials();
    let updatedAt = null;
    try {
      const data = await fs.readFile(syncConfigFile, 'utf-8');
      const cfg = JSON.parse(data);
      if (cfg.tecnicon_updated_at) updatedAt = cfg.tecnicon_updated_at;
    } catch (e) {}

    res.json({
      username: creds.username,
      hasPassword: Boolean(creds.password),
      updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/config/tecnicon-credentials', async (req, res) => {
  try {
    const { password, username = 'FABIO' } = req.body;
    if (!password || !password.trim()) {
      return res.status(400).json({ error: 'A senha do Tecnicon não pode estar em branco.' });
    }
    const cleanPass = password.trim();
    const cleanUser = (username || 'FABIO').trim().toUpperCase();

    // 1. Atualiza sync_config.json mesclando configurações existentes
    let existing = {};
    try {
      const data = await fs.readFile(syncConfigFile, 'utf-8');
      existing = JSON.parse(data);
    } catch (e) {}

    existing.tecnicon_user = cleanUser;
    existing.tecnicon_password = cleanPass;
    existing.tecnicon_updated_at = new Date().toISOString();
    await fs.writeFile(syncConfigFile, JSON.stringify(existing, null, 2), 'utf-8');

    // 2. Atualiza a tabela usuarios do SQLite para login no SaaS
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO usuarios (username, password, role, can_edit) 
         VALUES (?, ?, 'ADMIN', 1) 
         ON CONFLICT(username) DO UPDATE SET password = excluded.password`,
        [cleanUser, cleanPass],
        (err) => (err ? reject(err) : resolve())
      );
    });

    console.log(`[TECNICON] Credenciais do usuário ${cleanUser} atualizadas com sucesso no banco e no sync_config.`);
    res.json({
      success: true,
      message: 'Senha do Tecnicon atualizada com sucesso para login e downloads!'
    });
  } catch (err) {
    console.error('Erro ao salvar credenciais do Tecnicon:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config/csv_path', async (req, res) => {
  try {
    const data = await fs.readFile(syncConfigFile, 'utf-8');
    const parsed = JSON.parse(data);
    res.json({ csvPath: parsed.csvPath || 'tecnicon_downloads\\Relatorio.csv', ...parsed });
  } catch (err) {
    res.json({ csvPath: 'tecnicon_downloads\\Relatorio.csv' });
  }
});

app.post('/api/config/csv_path', async (req, res) => {
  try {
    let existing = {};
    try {
      const data = await fs.readFile(syncConfigFile, 'utf-8');
      existing = JSON.parse(data);
    } catch (e) {}
    const updated = { ...existing, ...req.body };
    await fs.writeFile(syncConfigFile, JSON.stringify(updated, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const avariasConfigFile = path.join(DATA_DIR, 'avarias_config.json');

app.get('/api/config/avarias', async (req, res) => {
  try {
    const data = await fs.readFile(avariasConfigFile, 'utf-8');
    res.json(JSON.parse(data));
  } catch (err) {
    res.json([]);
  }
});

app.post('/api/config/avarias', async (req, res) => {
  try {
    await fs.writeFile(avariasConfigFile, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/columns', async (req, res) => {
  try {
    const getCols = (table) => new Promise((resolve, reject) => {
      db.all(`PRAGMA table_info(${table})`, (err, rows) => {
        if (err) reject(err);
        else resolve(rows.map(r => r.name));
      });
    });

    const [dataCols, fullDataCols, vinculoCols, opCols] = await Promise.all([
      getCols('data'),
      getCols('full_data'),
      getCols('vinculo_lacre'),
      getCols('op_records')
    ]);

    const allColumns = [];
    const idCols = new Set(["composite_id", "bancada_id", "ID Mark", "Meter Number"]);
    const addedCols = new Set();

    // 1. Group ID
    idCols.forEach(col => {
      allColumns.push({ key: col, label: col, group: "ID" });
      addedCols.add(col);
    });

    // 2. Group Relatório (Prioritize CSV fields so LACRE is assigned here)
    vinculoCols.forEach(col => {
      if (!addedCols.has(col)) {
        allColumns.push({ key: col, label: col, group: "Relatório" });
        addedCols.add(col);
      }
    });

    // 3. Group Data
    dataCols.forEach(col => {
      if (!addedCols.has(col)) {
        allColumns.push({ key: col, label: col, group: "Data" });
        addedCols.add(col);
      }
    });

    // 4. Group Full Data
    const friendlyLabels = {
      "Humidity": "Umidade Laboratório",
      "Labtemperature": "Temperatura Laboratório",
      "Labpressure": "Pressão Laboratório"
    };

    fullDataCols.forEach(col => {
      if (!addedCols.has(col)) {
        allColumns.push({ key: col, label: friendlyLabels[col] || col, group: "Full Data" });
        addedCols.add(col);
      }
    });

    // 5. Group Ordens de Produção
    if (opCols) {
      opCols.forEach(col => {
        if (!addedCols.has(col)) {
          allColumns.push({ key: col, label: col, group: "OP" });
          addedCols.add(col);
        }
      });
    }

    // 6. Custom columns for Tempos e Etapas
    allColumns.push({ key: "tempo_padrao", label: "Tempo Padrão", group: "Tempos e Etapas" });
    allColumns.push({ key: "tempo_real", label: "Tempo Real", group: "Tempos e Etapas" });
    allColumns.push({ key: "grafico_etapas", label: "Gráfico Etapas", group: "Tempos e Etapas" });
    allColumns.push({ key: "Oscilação de Pressão", label: "Oscilação de Pressão", group: "Full Data" });

    res.json(allColumns);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/lacres_danificados/export', (req, res) => {
  const query = `
    WITH MinMax AS (
      SELECT 
        "LOTE PRODUTO",
        MIN(_rowid_) as min_row,
        MAX(_rowid_) as max_row
      FROM vinculo_lacre
      WHERE "LOTE PRODUTO" IS NOT NULL AND "LOTE PRODUTO" != ''
      GROUP BY "LOTE PRODUTO"
    )
    SELECT 
      v_min."LACRE" as lacre_danificado,
      v_min."DATA VINCULO" as data_lacre_antigo,
      v_max."LACRE" as lacre_substituto,
      v_max."DATA VINCULO" as data_substituicao,
      mm."LOTE PRODUTO" as lote_produto,
      v_min."COD. INMETRO" as inmetro_original,
      v_min."LOTE INMETRO" as lote_inmetro_original
    FROM MinMax mm
    JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
    JOIN vinculo_lacre v_min ON v_min._rowid_ = mm.min_row
    WHERE mm.max_row != mm.min_row
      AND UPPER(v_max."TIPO") = 'G'
      AND (
        SUBSTR(v_max."DATA VINCULO", 7, 4) || 
        SUBSTR(v_max."DATA VINCULO", 4, 2) || 
        SUBSTR(v_max."DATA VINCULO", 1, 2)
      ) >= '20260701'
  `;

  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/diario-producao/target', (req, res) => {
  const { op_num, target_date, programado, admin_password, username } = req.body;

  db.get(`SELECT locked FROM op_daily_target WHERE op_num = ? AND target_date = ?`, [op_num, target_date], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });

    const saveTarget = () => {
      db.run(`INSERT INTO op_daily_target (op_num, target_date, programado, locked) VALUES (?, ?, ?, 1)
              ON CONFLICT(op_num, target_date) DO UPDATE SET programado = excluded.programado, locked = 1`,
        [op_num, target_date, programado], (err) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, op_num, target_date, programado });
        });
    };

    if (row && row.locked === 1) {
      if (!admin_password) {
        return res.status(403).json({ error: 'Senha de administrador é obrigatória para alterar uma programação já definida.' });
      }

      // Validação contra a tabela usuarios onde role = 'ADMIN'
      let query = "SELECT * FROM usuarios WHERE password = ? AND role = 'ADMIN'";
      let params = [admin_password];

      if (username) {
        query = "SELECT * FROM usuarios WHERE (UPPER(username) = UPPER(?) OR role = 'ADMIN') AND password = ? AND role = 'ADMIN'";
        params = [username, admin_password];
      }

      db.get(query, params, (uErr, userRow) => {
        if (uErr) return res.status(500).json({ error: uErr.message });
        if (!userRow) {
          return res.status(403).json({ error: 'Senha de administrador incorreta.' });
        }
        saveTarget();
      });
    } else {
      saveTarget();
    }
  });
});

app.get('/api/diario-producao', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const filterOp = req.query.op ? String(req.query.op).trim() : null;

  const BANCADA_MAP = {
    1: "Bancada 1",
    2: "Bancada 2",
    3: "Bancada 2",
    4: "Bancada 3",
    5: "Bancada 4"
  };

  let meterSettingsList = [];
  try {
    const rawMS = await fs.readFile(meterSettingsFile, 'utf-8');
    meterSettingsList = JSON.parse(rawMS);
  } catch (e) {
    meterSettingsList = [];
  }

  function extrairModelo(str, gSize) {
    if (gSize && String(gSize).trim() && !String(gSize).includes('ATMOS')) return String(gSize).trim();
    if (!str) return 'N/A';
    const s = String(str).toUpperCase().replace(/,/g, '.');
    if (s.includes('G2.5') || s.includes('IG2.5')) return 'G2.5';
    if (s.includes('G1.6') || s.includes('IG1.6') || s.includes('HPG1.6')) return 'G1.6';
    if (s.includes('G0.6') || s.includes('IG0.6')) return 'G0.6';
    if (s.includes('G1.0') || s.includes('IG1.0')) return 'G1.0';
    if (s.includes('G4')) return 'G4';
    if (s.includes('G6')) return 'G6';
    if (s.includes('G10')) return 'G10';
    if (s.includes('G16')) return 'G16';
    if (s.includes('G25')) return 'G25';
    return 'N/A';
  }

  function parseDateToISO(dataStr) {
    if (!dataStr) return null;
    dataStr = String(dataStr).trim();
    if (/^\d{10,12}$/.test(dataStr)) {
      let yy = dataStr.substring(0, 2);
      let mm = dataStr.substring(2, 4);
      let dd = dataStr.substring(4, 6);
      return `20${yy}-${mm}-${dd}`;
    }
    if (dataStr.includes("/")) {
      let parts = dataStr.split(" ")[0].split("/");
      if (parts.length === 3) {
        let day = parts[0].padStart(2, '0');
        let month = parts[1].padStart(2, '0');
        let year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
        return `${year}-${month}-${day}`;
      }
    }
    if (dataStr.includes("-")) {
      let parts = dataStr.split(" ")[0].split("-");
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        }
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
    return null;
  }

  function parseTimeToDate(ts) {
    if (!ts) return null;
    ts = String(ts).trim();
    if (/^\d{10,12}$/.test(ts)) {
      const yy = ts.substring(0, 2);
      const mm = ts.substring(2, 4);
      const dd = ts.substring(4, 6);
      const hh = ts.substring(6, 8) || '00';
      const mi = ts.substring(8, 10) || '00';
      const ss = ts.substring(10, 12) || '00';
      return new Date(`20${yy}-${mm}-${dd}T${hh}:${mi}:${ss}`);
    }
    if (ts.includes('/')) {
      const [dPart, tPart] = ts.split(' ');
      const [d, m, y] = dPart.split('/');
      const fullY = y.length === 2 ? `20${y}` : y;
      return new Date(`${fullY}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${tPart || '00:00:00'}`);
    }
    return new Date(ts.replace(' ', 'T'));
  }

  function getTurnoInfo(timeStr) {
    if (!timeStr) return { key: 't1', label: '1º Turno', tag: '1ºT', planejadoMin: 558 };
    let hour = 0;
    let minute = 0;
    timeStr = String(timeStr).trim();
    if (/^\d{10,12}$/.test(timeStr)) {
      hour = parseInt(timeStr.substring(6, 8), 10);
      minute = parseInt(timeStr.substring(8, 10), 10);
    } else if (timeStr.includes('T')) {
      const d = new Date(timeStr);
      if (!isNaN(d.getTime())) {
        hour = d.getHours();
        minute = d.getMinutes();
      }
    } else if (timeStr.includes(' ') && timeStr.includes(':')) {
      const parts = timeStr.split(' ')[1].split(':');
      hour = parseInt(parts[0], 10);
      minute = parseInt(parts[1], 10);
    }
    const totalMins = hour * 60 + minute;
    if (totalMins >= (5 * 60 + 42) && totalMins < (15 * 60)) {
      return { key: 't1', label: '1º Turno', tag: '1ºT', planejadoMin: 558 };
    }
    if (totalMins >= (15 * 60) && totalMins < (24 * 60)) {
      return { key: 't2', label: '2º Turno', tag: '2ºT', planejadoMin: 540 };
    }
    return { key: 'outros', label: 'Extraturno', tag: 'Ext', planejadoMin: 480 };
  }

  function getDistinctBatchesCount(saveTimesSet) {
    if (!saveTimesSet || saveTimesSet.size === 0) return 0;
    const sorted = Array.from(saveTimesSet).sort();
    const distinct = [];
    let lastTime = null;
    sorted.forEach(st => {
      const d = parseTimeToDate(st);
      if (!d || isNaN(d.getTime())) return;
      if (lastTime && (d.getTime() - lastTime.getTime()) < 120000) {
        return; // Deduplica gravações duplas no mesmo ensaio com < 2 min de diferença
      }
      lastTime = d;
      distinct.push(st);
    });
    return distinct.length;
  }

  const queryOps = `
    SELECT 
      r."N° OP" as op_num, 
      MAX(r."Cód. Produto") as cod_produto, 
      MAX(r."Descrição do Produto") as descricao_produto, 
      COALESCE(m.data_producao, MAX(r."Data Produção")) as data_producao, 
      COALESCE(m.apontados, COUNT(r."Lote")) as qtd_apontada,
      COUNT(DISTINCT r."Lote") as total_medidores_op,
      MAX(r."Modelo") as modelo
    FROM op_records r
    LEFT JOIN op_metadata m ON r."N° OP" = m.op_num
    WHERE r."N° OP" IS NOT NULL AND r."N° OP" != ''
    ${filterOp ? 'AND r."N° OP" = ?' : ''}
    GROUP BY r."N° OP"
  `;

  const queryOpsParams = filterOp ? [filterOp] : [];

  dbReader.all(queryOps, queryOpsParams, (err, allOps) => {
    if (err) return res.status(500).json({ error: err.message });

    const opInfoMap = {};
    (allOps || []).forEach(op => {
      opInfoMap[op.op_num] = {
        ...op,
        modeloCalc: extrairModelo(op.descricao_produto, op.modelo)
      };
    });

    // Mapear todas as bateladas de inspeção conhecidas para excluí-las dos cálculos de OEE e produção da OP
    const qInspBatches = `
      SELECT DISTINCT bancada_id, "Save time"
      FROM global_uniao_mat
      WHERE "Meter Number" LIKE '%-I' 
         OR "Meter Number" LIKE '%_I' 
         OR "Meter Number" LIKE '%-i' 
         OR "Meter Number" LIKE '%_i'
         OR "ID Mark" LIKE '%-I'
         OR "ID Mark" LIKE '%_I'
         OR "ID Mark" LIKE '%-i'
         OR "ID Mark" LIKE '%_i'
      UNION
      SELECT DISTINCT Note as bancada_id, "Save time"
      FROM data
      WHERE "Meter Number" LIKE '%-I' 
         OR "Meter Number" LIKE '%_I' 
         OR "Meter Number" LIKE '%-i' 
         OR "Meter Number" LIKE '%_i'
         OR "ID Mark" LIKE '%-I'
         OR "ID Mark" LIKE '%_I'
         OR "ID Mark" LIKE '%-i'
         OR "ID Mark" LIKE '%_i'
    `;

    dbReader.all(qInspBatches, [], (err, inspRows) => {
      const inspBatchesSet = new Set();
      (inspRows || []).forEach(r => {
        const b = String(r.bancada_id || '').trim();
        const s = String(r["Save time"] || '').trim();
        if (b && s) {
          inspBatchesSet.add(`${b}_${s}`);
          inspBatchesSet.add(`${b.replace(/\s+/g, '')}_${s}`);
          const bMapName = BANCADA_MAP[b] || `Bancada ${b}`;
          inspBatchesSet.add(`${bMapName}_${s}`);
          inspBatchesSet.add(`${bMapName.replace(/\s+/g, '')}_${s}`);
        }
      });

      const queryEnsaios = `
        SELECT 
          op."N° OP" as op_num,
          g."Meter Number" as meter_number,
          g."ID Mark" as id_mark,
          g."Start Time" as start_time,
          g."Save time" as save_time,
          g.bancada_id as bancada,
          g."Error conclusion" as error_conclusion,
          g."Final conclusion" as final_conclusion,
          g."G Size" as g_size
        FROM op_records op
        JOIN global_uniao_mat g ON (
          op."Lote" IS NOT NULL AND op."Lote" != '' AND (
            g."Meter Number" = op."Lote" OR 
            g."ID Mark" = op."Lote" OR 
            g."LACRE" = op."Lote" OR 
            g."LOTE PRODUTO" = op."Lote"
          )
        )
        WHERE (g."Start Time" IS NOT NULL OR g."Save time" IS NOT NULL)
          ${filterOp ? 'AND op."N° OP" = ?' : ''}
          AND g."Meter Number" NOT LIKE '%-I'
          AND g."Meter Number" NOT LIKE '%_I'
          AND g."Meter Number" NOT LIKE '%-i'
          AND g."Meter Number" NOT LIKE '%_i'
          AND (g."ID Mark" IS NULL OR (
            g."ID Mark" NOT LIKE '%-I' AND 
            g."ID Mark" NOT LIKE '%_I' AND 
            g."ID Mark" NOT LIKE '%-i' AND 
            g."ID Mark" NOT LIKE '%_i'
          ))
      `;

      const queryEnsaiosParams = filterOp ? [filterOp] : [];

      dbReader.all(queryEnsaios, queryEnsaiosParams, (err, testRows) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all(`SELECT * FROM op_daily_target`, [], (err, targets) => {
          if (err) return res.status(500).json({ error: err.message });

          const targetMap = {};
          (targets || []).forEach(t => targetMap[`${t.op_num}_${t.target_date}`] = t);

          const opDateData = {};

          function ensureOpDate(opNum, isoDate) {
            if (!isoDate) return;
            if (!opDateData[opNum]) opDateData[opNum] = {};
            if (!opDateData[opNum][isoDate]) {
              opDateData[opNum][isoDate] = {
                ensaiados: 0,
                aprovados: 0,
                bancadasMap: {},
                bancadasTurnoMap: {}
              };
            }
          }

          // 1. Incluir todas as OPs cadastradas que possuem data_producao
          (allOps || []).forEach(op => {
            const iso = parseDateToISO(op.data_producao);
            if (iso) ensureOpDate(op.op_num, iso);
          });

          // 2. Incluir todas as metas em op_daily_target
          (targets || []).forEach(t => {
            ensureOpDate(t.op_num, t.target_date);
          });

          // 3. Processar ensaios físicos (exclusivamente bateladas de ensaio da OP)
          (testRows || []).forEach(r => {
            const sTime = String(r.save_time || '').trim();
            const bIdRaw = String(r.bancada || '').trim();
            const bName = BANCADA_MAP[r.bancada] || `Bancada ${r.bancada || '-'}`;
            const bNameClean = bName.replace(/\s+/g, '');

            // Desconsiderar totalmente qualquer batelada que seja de inspeção (-I em qualquer medidor daquela batelada)
            if (sTime && (
              inspBatchesSet.has(`${bIdRaw}_${sTime}`) ||
              inspBatchesSet.has(`${bName}_${sTime}`) ||
              inspBatchesSet.has(`${bNameClean}_${sTime}`)
            )) {
              return;
            }

            const mn = String(r.meter_number || '').trim().toUpperCase();
            const idm = String(r.id_mark || '').trim().toUpperCase();
            if (mn.endsWith('-I') || mn.endsWith('_I') || idm.endsWith('-I') || idm.endsWith('_I')) {
              return; // Garante que nenhum medidor de inspeção (-I) seja incluído no diário/OEE
            }

            const rawDate = r.start_time || r.save_time || "";
            const iso = parseDateToISO(rawDate);
            if (!iso) return;

            ensureOpDate(r.op_num, iso);
            const dayEntry = opDateData[r.op_num][iso];
            dayEntry.ensaiados++;

            const finalConclStr = String(r.final_conclusion || '').trim().toUpperCase();
            const isOk = (finalConclStr === 'OK' || finalConclStr === 'APROVADO' || finalConclStr === 'PASSED');
            if (isOk) dayEntry.aprovados++;

            if (!dayEntry.bancadasMap[bName]) {
              dayEntry.bancadasMap[bName] = {
                ensaiados: 0,
                aprovados: 0,
                minTime: null,
                maxTime: null,
                saveTimes: new Set(),
                modelo: r.g_size || (opInfoMap[r.op_num] ? opInfoMap[r.op_num].modeloCalc : 'G2.5')
              };
            }
            const bEntry = dayEntry.bancadasMap[bName];
            bEntry.ensaiados++;
            if (isOk) bEntry.aprovados++;
            if (r.save_time) bEntry.saveTimes.add(r.save_time);

            // Divisão e agrupamento por Turno
            const tRef = r.save_time || r.start_time || "";
            const turnoInfo = getTurnoInfo(tRef);
            const btKey = `${bName}__${turnoInfo.key}`;
            if (!dayEntry.bancadasTurnoMap[btKey]) {
              dayEntry.bancadasTurnoMap[btKey] = {
                bancada: bName,
                turnoKey: turnoInfo.key,
                turnoLabel: turnoInfo.label,
                turnoTag: turnoInfo.tag,
                planejadoMin: turnoInfo.planejadoMin,
                ensaiados: 0,
                aprovados: 0,
                minTime: null,
                maxTime: null,
                saveTimes: new Set(),
                modelo: r.g_size || (opInfoMap[r.op_num] ? opInfoMap[r.op_num].modeloCalc : 'G2.5')
              };
            }
            const btEntry = dayEntry.bancadasTurnoMap[btKey];
            btEntry.ensaiados++;
            if (isOk) btEntry.aprovados++;
            if (r.save_time) btEntry.saveTimes.add(r.save_time);

            const tStart = parseTimeToDate(r.start_time);
            const tEnd = parseTimeToDate(r.save_time);
            if (tStart && !isNaN(tStart.getTime())) {
              if (!bEntry.minTime || tStart < bEntry.minTime) bEntry.minTime = tStart;
              if (!btEntry.minTime || tStart < btEntry.minTime) btEntry.minTime = tStart;
            }
            if (tEnd && !isNaN(tEnd.getTime())) {
              if (!bEntry.maxTime || tEnd > bEntry.maxTime) bEntry.maxTime = tEnd;
              if (!btEntry.maxTime || tEnd > btEntry.maxTime) btEntry.maxTime = tEnd;
            }
          });

          const result = [];
          Object.keys(opDateData).forEach(opNum => {
            const opMeta = opInfoMap[opNum] || {};
            const days = Object.keys(opDateData[opNum]).sort();

            let accEns = 0;
            let accAprov = 0;
            const maxOp = opMeta.total_medidores_op || opMeta.qtd_apontada || Infinity;

            days.forEach(d => {
              const dInfo = opDateData[opNum][d];
              const tInfo = targetMap[`${opNum}_${d}`] || {
                programado: (opMeta.data_producao && parseDateToISO(opMeta.data_producao) === d) ? (opMeta.qtd_apontada || 0) : 0,
                locked: 0
              };

              // Se não houve ensaios e a programação diária é 0, ignorar esse dia para não exibir linha vazia
              if ((dInfo.ensaiados || 0) === 0 && (tInfo.programado || 0) === 0) {
                return;
              }

              accEns += dInfo.ensaiados;
              accAprov += dInfo.aprovados;

              // O acumulado de aprovados não pode ser maior que o total de medidores da OP
              const cappedAccAprov = Math.min(maxOp, accAprov);

              // 1. Bancadas Consolidadas do Dia
              const bancadas = [];
              Object.keys(dInfo.bancadasMap).sort().forEach(bName => {
                const bInfo = dInfo.bancadasMap[bName];
                const qualidNum = bInfo.ensaiados > 0 ? (bInfo.aprovados / bInfo.ensaiados) * 100 : 0;

                const mod = bInfo.modelo || opMeta.modeloCalc || 'G2.5';
                const mConf = meterSettingsList.find(m => m.modelo === mod) || {};
                const tEnsaio = Number(mConf.tempoEnsaio) || 35;
                const tSetup = Number(mConf.tempoSetup) || 6;
                const postos = (mod.includes("G10") || mod.includes("G16") || mod.includes("G25")) ? 3 : 12;
                const tempoTeoricoMin = bInfo.ensaiados * ((tEnsaio + tSetup) / postos);

                let tempoPraticoMin = 0;
                if (bInfo.minTime && bInfo.maxTime) {
                  tempoPraticoMin = Math.max(1, Math.round((bInfo.maxTime.getTime() - bInfo.minTime.getTime()) / 60000));
                }
                const batsCount = getDistinctBatchesCount(bInfo.saveTimes);
                if (batsCount > 0) {
                  const minExpected = batsCount * (tEnsaio + tSetup);
                  if (tempoPraticoMin < minExpected * 0.7) {
                    tempoPraticoMin = Math.max(tempoPraticoMin + (tEnsaio + tSetup), minExpected);
                  }
                }
                if (tempoPraticoMin === 0) {
                  tempoPraticoMin = tempoTeoricoMin;
                }

                const perfNum = tempoPraticoMin > 0 ? Math.min(100, Math.max(0, (tempoTeoricoMin / tempoPraticoMin) * 100)) : 100;
                const tempoPlanejadoMin = tempoPraticoMin > 480 ? 960 : 480;
                const dispNum = Math.min(100, Math.max(0, (tempoPraticoMin / tempoPlanejadoMin) * 100));
                const oeeNum = (dispNum / 100) * (perfNum / 100) * (qualidNum / 100) * 100;

                bancadas.push({
                  data: d.split('-').reverse().join('/'),
                  bancada: bName,
                  ensaiados: bInfo.ensaiados || 0,
                  aprovados: bInfo.aprovados || 0,
                  rejeitados: Math.max(0, (bInfo.ensaiados || 0) - (bInfo.aprovados || 0)),
                  disp: dispNum.toFixed(1) + "%",
                  perf: perfNum.toFixed(1) + "%",
                  qualid: qualidNum.toFixed(1) + "%",
                  oee: oeeNum.toFixed(1) + "%"
                });
              });

              // 2. Bancadas Separadas por Turno
              const bancadasTurno = [];
              Object.keys(dInfo.bancadasTurnoMap || {}).forEach(btKey => {
                const bInfo = dInfo.bancadasTurnoMap[btKey];
                const qualidNum = bInfo.ensaiados > 0 ? (bInfo.aprovados / bInfo.ensaiados) * 100 : 0;

                const mod = bInfo.modelo || opMeta.modeloCalc || 'G2.5';
                const mConf = meterSettingsList.find(m => m.modelo === mod) || {};
                const tEnsaio = Number(mConf.tempoEnsaio) || 35;
                const tSetup = Number(mConf.tempoSetup) || 6;
                const postos = (mod.includes("G10") || mod.includes("G16") || mod.includes("G25")) ? 3 : 12;
                const tempoTeoricoMin = bInfo.ensaiados * ((tEnsaio + tSetup) / postos);

                let tempoPraticoMin = 0;
                if (bInfo.minTime && bInfo.maxTime) {
                  tempoPraticoMin = Math.max(1, Math.round((bInfo.maxTime.getTime() - bInfo.minTime.getTime()) / 60000));
                }
                const batsCount = getDistinctBatchesCount(bInfo.saveTimes);
                if (batsCount > 0) {
                  const minExpected = batsCount * (tEnsaio + tSetup);
                  if (tempoPraticoMin < minExpected * 0.7) {
                    tempoPraticoMin = Math.max(tempoPraticoMin + (tEnsaio + tSetup), minExpected);
                  }
                }
                if (tempoPraticoMin === 0) {
                  tempoPraticoMin = tempoTeoricoMin;
                }

                const perfNum = tempoPraticoMin > 0 ? Math.min(100, Math.max(0, (tempoTeoricoMin / tempoPraticoMin) * 100)) : 100;
                const tempoPlanejadoMin = bInfo.planejadoMin || 480;
                const dispNum = Math.min(100, Math.max(0, (tempoPraticoMin / tempoPlanejadoMin) * 100));
                const oeeNum = (dispNum / 100) * (perfNum / 100) * (qualidNum / 100) * 100;

                bancadasTurno.push({
                  data: d.split('-').reverse().join('/'),
                  bancada: bInfo.bancada,
                  turno: bInfo.turnoLabel,
                  turnoKey: bInfo.turnoKey,
                  turnoTag: bInfo.turnoTag,
                  bancadaCompleta: `${bInfo.bancada} (${bInfo.turnoLabel})`,
                  disp: dispNum.toFixed(1) + "%",
                  perf: perfNum.toFixed(1) + "%",
                  qualid: qualidNum.toFixed(1) + "%",
                  oee: oeeNum.toFixed(1) + "%",
                  dispNum,
                  perfNum,
                  qualidNum,
                  oeeNum,
                  ensaiados: bInfo.ensaiados,
                  aprovados: bInfo.aprovados
                });
              });

              bancadasTurno.sort((a, b) => {
                if (a.turnoKey !== b.turnoKey) return a.turnoKey.localeCompare(b.turnoKey);
                return a.bancada.localeCompare(b.bancada);
              });

              result.push({
                op_num: opNum,
                total_medidores_op: opMeta.total_medidores_op || opMeta.qtd_apontada || 0,
                qtd_apontada: opMeta.qtd_apontada || 0,
                modelo: opMeta.modeloCalc || 'N/A',
                descricao_produto: opMeta.descricao_produto || '',
                setor: `OP ${opNum} ${opMeta.modeloCalc || ""} - ${d.split('-').reverse().join('/')}`,
                data_ensaio: d,
                programadoDiaria: tInfo.programado || 0,
                programadoLocked: tInfo.locked === 1,
                realizadoDiaria: { aprovados: dInfo.aprovados, ensaiados: dInfo.ensaiados },
                acumuladoProgramado: 0,
                acumuladoRealizado: { aprovados: cappedAccAprov, ensaiados: accEns },
                bancadas,
                bancadasTurno
              });
            });
          });

          // Ordenar do dia mais recente para o mais antigo
          result.sort((a, b) => b.data_ensaio.localeCompare(a.data_ensaio) || b.op_num.localeCompare(a.op_num));
          res.json(result);
        });
      });
    });
  });
});

app.get('/api/global_uniao', (req, res) => {
  const { page = 0, pageSize = 100, search = '', bancadaFilter = 'all', resultadoFilter = 'all', opFilter = '', orderBy = '"Save time"', orderDirection = 'DESC' } = req.query;

  let baseQuery = `FROM global_uniao_mat WHERE 1=1`;
  const params = [];

  if (bancadaFilter !== 'all') {
    baseQuery += ` AND "Note" = ?`;
    params.push(bancadaFilter);
  }

  if (resultadoFilter !== 'all') {
    baseQuery += ` AND "Error conclusion" LIKE ?`;
    params.push(`%${resultadoFilter}%`);
  }

  if (opFilter) {
    baseQuery += ` AND "N° OP" = ?`;
    params.push(opFilter);
  }

  if (search) {
    baseQuery += ` AND ("Meter Number" LIKE ? OR "LOTE PRODUTO" LIKE ? OR "Customer" LIKE ? OR "ID Mark" LIKE ? OR composite_id LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const countQuery = `SELECT COUNT(*) as count ${baseQuery}`;

  // Clean orderBy to prevent SQL injection (only allow safe characters and wrap in quotes if not already)
  const safeOrderCol = orderBy.replace(/['";\\]/g, "");
  const finalOrderBy = safeOrderCol.startsWith('"') ? safeOrderCol : `"${safeOrderCol}"`;
  const finalDir = String(orderDirection).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const dataQuery = `SELECT * ${baseQuery} ORDER BY ${finalOrderBy} ${finalDir} LIMIT ? OFFSET ?`;

  dbReader.get(countQuery, params, (err, countRow) => {
    if (err) {
      if (err.message.includes('no such table')) {
        // Fallback instantâneo: trazer os 100 mais recentes direto das tabelas brutas
        const fallbackQuery = `
           SELECT d.*, 
                  f."Standard flow", f."Test time", f."Error", f."Pressure Loss", f."Meter pressure", 
                  f."Meter temperature", f."Standard volume", f."Meter volume", f."Humidity", 
                  f."Start Time", f."Finish Time"
           FROM data d
           LEFT JOIN full_data f ON d.bancada_id = f.bancada_id AND d."Save time" = f."Save time" AND d."Meter Position" = f."Meter Position"
           ORDER BY d."Save time" DESC LIMIT 100
         `;
        dbReader.all(fallbackQuery, [], (fallbackErr, fallbackRows) => {
          if (fallbackErr) return res.json({ data: [], count: 0 });
          return res.json({ data: fallbackRows, count: fallbackRows.length });
        });
        return;
      }
      return res.status(500).json({ error: err.message });
    }

    const limit = parseInt(pageSize, 10);
    const offset = parseInt(page, 10) * limit;

    dbReader.all(dataQuery, [...params, limit, offset], (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ data: rows, count: countRow.count });
    });
  });
});

app.get('/api/dashboard/stats', (req, res) => {
  const { period = 'diario', model = 'all', bancada = 'all' } = req.query;

  const { bancadaFilter = 'all', modeloFilter = 'all', periodType = 'mensal', timeRef = 'fim' } = req.query;

  let baseWhere = `1=1`;
  const params = [];

  if (bancadaFilter !== 'all') {
    baseWhere += ` AND "Note" = ?`;
    params.push(bancadaFilter);
  }

  if (modeloFilter !== 'all') {
    baseWhere += ` AND "G Size" = ?`;
    params.push(modeloFilter);
  }

  let now = new Date();
  if (req.query.date) {
    const parts = req.query.date.split('/');
    if (parts.length === 3) {
      now = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]), 12, 0, 0);
    }
  }
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  if (periodType === 'semanal') {
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const lyy = String(lastWeek.getFullYear()).slice(2);
    const lmm = String(lastWeek.getMonth() + 1).padStart(2, '0');
    const ldd = String(lastWeek.getDate()).padStart(2, '0');
    // Simplified weekly (would ideally check formats too but it's rarely used)
    baseWhere += ` AND "Save time" >= ?`;
    params.push(`${lyy}${lmm}${ldd}`);
  } else if (periodType === 'mensal') {
    baseWhere += ` AND ("Save time" GLOB ? OR "Save time" GLOB ? OR "Save time" GLOB ? OR "Save time" GLOB ?)`;
    params.push(`${yy}${mm}*`, `${now.getFullYear()}-${mm}-*`, `*/${mm}/${now.getFullYear()}*`, `*/${mm}/${yy}*`);
  } else if (periodType === 'anual') {
    baseWhere += ` AND ("Save time" GLOB ? OR "Save time" GLOB ? OR "Save time" GLOB ? OR "Save time" GLOB ?)`;
    params.push(`${yy}*`, `${now.getFullYear()}-*`, `*/*/${now.getFullYear()}*`, `*/*/${yy}*`);
  }

  if (periodType === 'diario') {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const lyy = String(yesterday.getFullYear()).slice(2);
    const lmm = String(yesterday.getMonth() + 1).padStart(2, '0');
    const ldd = String(yesterday.getDate()).padStart(2, '0');

    const todayStrYY = `${yy}${mm}${dd}`;
    const todayYYYY = `${now.getFullYear()}-${mm}-${dd}`;
    const todayDDMM = `${dd}/${mm}/${now.getFullYear()}`;
    const todayDDMMYY = `${dd}/${mm}/${yy}`;

    const diarioWhere = baseWhere.replace(/"Note"/g, 'd."Note"').replace(/"G Size"/g, 'd."G Size"');

    const querySql = `
        SELECT 
          d."Save time", 
          d."Note" as bancada, 
          d."Final conclusion", 
          d."Error conclusion", 
          d."WME conclusion",
          d."G Size",
          d."Meter Number",
          MIN(f."Start Time") as "Start Time"
        FROM data d
        LEFT JOIN full_data f ON d.composite_id = f.composite_id
        WHERE ${diarioWhere} AND (
          d."Save time" GLOB ? OR d."Save time" GLOB ? OR d."Save time" GLOB ? OR d."Save time" GLOB ? OR
          d."Save time" GLOB ? OR d."Save time" GLOB ? OR d."Save time" GLOB ? OR d."Save time" GLOB ?
        )
        GROUP BY d._rowid_
      `;

    const p = [
      `${yy}${mm}${dd}*`, `${now.getFullYear()}-${mm}-${dd}*`, `${dd}/${mm}/${now.getFullYear()}*`, `${dd}/${mm}/${yy}*`,
      `${lyy}${lmm}${ldd}*`, `${yesterday.getFullYear()}-${lmm}-${ldd}*`, `${ldd}/${lmm}/${yesterday.getFullYear()}*`, `${ldd}/${lmm}/${lyy}*`
    ];

    dbReader.all("SELECT * FROM turnos_config ORDER BY effective_date DESC, hora_inicio ASC", [], (err, allTurnos) => {
      function getShift(dateStr) {
        if (!allTurnos || allTurnos.length === 0) return "Turno Desconhecido";
        let activeTurnos = [];
        let targetEffectiveDate = null;
        for (let t of allTurnos) {
          let tDate = new Date(t.effective_date + 'T00:00:00');
          if (tDate <= now) {
            targetEffectiveDate = t.effective_date;
            break;
          }
        }
        if (targetEffectiveDate) {
          activeTurnos = allTurnos.filter(t => t.effective_date === targetEffectiveDate);
        } else {
          activeTurnos = allTurnos.filter(t => t.effective_date === allTurnos[allTurnos.length - 1].effective_date);
        }
        if (activeTurnos.length === 0) return "Turno Desconhecido";

        let timePart = "00:00:00";
        if (dateStr && dateStr.includes(" ")) timePart = dateStr.split(" ")[1];
        else if (dateStr && dateStr.length >= 12 && !dateStr.includes('-')) {
          timePart = dateStr.substring(6, 8) + ":" + dateStr.substring(8, 10) + ":00";
        }
        const [h, m] = timePart.split(":");
        const testMinutes = parseInt(h || 0) * 60 + parseInt(m || 0);

        for (let t of activeTurnos) {
          let [startH, startM] = (t.hora_inicio || "00:00").split(":");
          let [endH, endM] = (t.hora_fim || "23:59").split(":");
          let startMinutes = parseInt(startH) * 60 + parseInt(startM);
          let endMinutes = parseInt(endH) * 60 + parseInt(endM);
          if (startMinutes <= endMinutes) {
            if (testMinutes >= startMinutes && testMinutes < endMinutes) return t.nome;
          } else {
            if (testMinutes >= startMinutes || testMinutes < endMinutes) return t.nome;
          }
        }
        return "Outros";
      }

      dbReader.all(querySql, p, (err, rows) => {
        if (err) console.error(err);

        // Padrão serial válido: letra + 2 dígitos (ano) + Z + 7 dígitos + letra = 12 chars ex: A26Z0001234B
        const serialPadraoRegex = /^[A-Za-z]\d{2}Z\d{7}[A-Za-z]$/;
        let kpis = { total: 0, final_ok: 0, final_nk: 0, error_ok: 0, error_nk: 0, wme_ok: 0, wme_nk: 0, total_embalado: 0, total_ensaios: 0, total_testes: 0 }; let perfBancadasMap = {};
        let grouped = {};
        for (let i = 0; i < 24; i++) {
          const hr = String(i).padStart(2, '0');
          grouped[hr] = { label: hr, aprovados: 0, reprovados: 0 };
        }

        let global_models_count = {};

        (rows || []).forEach(row => {
          let isToday = false;
          let labelHour = null;
          const saveTimeStr = row["Save time"] ? String(row["Save time"]) : "";

          if (saveTimeStr.startsWith(todayStrYY) || saveTimeStr.startsWith(todayYYYY) || saveTimeStr.startsWith(todayDDMM) || saveTimeStr.startsWith(todayDDMMYY)) {
            isToday = true;
          }

          if (timeRef === 'inicio' && row["Start Time"]) {
            const startStr = String(row["Start Time"]);
            const timePart = startStr.includes('T') ? startStr.split('T')[1] : startStr.split(' ')[1];
            if (timePart) {
              labelHour = timePart.split(':')[0].padStart(2, '0');
            }
          } else {
            if (isToday) {
              if (saveTimeStr.startsWith(todayStrYY) && saveTimeStr.length >= 8 && !saveTimeStr.includes('-')) {
                labelHour = saveTimeStr.substring(6, 8);
              } else if (saveTimeStr.includes(':')) {
                const timePart = saveTimeStr.includes('T') ? saveTimeStr.split('T')[1] : saveTimeStr.split(' ')[1];
                if (timePart) {
                  labelHour = timePart.split(':')[0].padStart(2, '0');
                }
              }
            }
          }

          if (isToday) {
            kpis.total++;
            if (row["Final conclusion"] === 'OK') kpis.final_ok++;
            if (row["Final conclusion"] === 'NK') kpis.final_nk++;
            if (row["Error conclusion"] === 'OK') kpis.error_ok++;
            if (row["Error conclusion"] === 'NK') kpis.error_nk++;
            if (row["WME conclusion"] === 'OK') kpis.wme_ok++;
            if (row["WME conclusion"] === 'NK') kpis.wme_nk++;
            // Classify: ensaio (serial padrão) vs teste/diversos
            const mn = String(row["Meter Number"] || "").trim();
            if (mn.length === 12 && serialPadraoRegex.test(mn)) {
              kpis.total_ensaios++;
            } else {
              kpis.total_testes++;
            }

            const m = row["G Size"] || "Desconhecido";
            if (!global_models_count[m]) global_models_count[m] = 0;
            global_models_count[m]++;

            const b = row.bancada || 'Sem_Bancada';
            if (!perfBancadasMap[b]) {
              perfBancadasMap[b] = {
                bancada: b,
                aprovados: 0,
                reprovados: 0,
                models_count: {},
                models_count_por_turno: {},
                activeHours: new Set()
              };
            }

            if (row["Final conclusion"] === 'OK') perfBancadasMap[b].aprovados++;
            if (row["Final conclusion"] === 'NK') perfBancadasMap[b].reprovados++;

            if (!perfBancadasMap[b].models_count[m]) perfBancadasMap[b].models_count[m] = 0;
            perfBancadasMap[b].models_count[m]++;

            const turnoName = getShift(saveTimeStr);
            if (!perfBancadasMap[b].models_count_por_turno[turnoName]) perfBancadasMap[b].models_count_por_turno[turnoName] = {};
            if (!perfBancadasMap[b].models_count_por_turno[turnoName][m]) perfBancadasMap[b].models_count_por_turno[turnoName][m] = 0;
            perfBancadasMap[b].models_count_por_turno[turnoName][m]++;

            if (labelHour) {
              perfBancadasMap[b].activeHours.add(labelHour);
            }

            if (labelHour && grouped[labelHour]) {
              if (grouped[labelHour].error_ok === undefined) {
                grouped[labelHour].error_ok = 0;
                grouped[labelHour].error_nk = 0;
                grouped[labelHour].wme_ok = 0;
                grouped[labelHour].wme_nk = 0;
              }
              if (!grouped[labelHour][`${b}_OK`]) grouped[labelHour][`${b}_OK`] = 0;
              if (!grouped[labelHour][`${b}_NK`]) grouped[labelHour][`${b}_NK`] = 0;

              if (row["Final conclusion"] === 'OK') {
                grouped[labelHour][`${b}_OK`]++;
                grouped[labelHour].aprovados++;
              }
              if (row["Final conclusion"] === 'NK') {
                grouped[labelHour][`${b}_NK`]++;
                grouped[labelHour].reprovados++;
              }

              if (row["Error conclusion"] === 'OK') grouped[labelHour].error_ok++;
              if (row["Error conclusion"] === 'NK') grouped[labelHour].error_nk++;
              if (row["WME conclusion"] === 'OK') grouped[labelHour].wme_ok++;
              if (row["WME conclusion"] === 'NK') grouped[labelHour].wme_nk++;
            }
          }
        });

        let firstActiveHour = 7;
        for (let i = 0; i < 7; i++) {
          const hr = String(i).padStart(2, '0');
          if (grouped[hr] && (grouped[hr].aprovados > 0 || grouped[hr].reprovados > 0)) {
            firstActiveHour = Math.min(firstActiveHour, i);
          }
        }
        const timeline = Object.values(grouped)
          .sort((a, b) => Number(a.label) - Number(b.label))
          .filter(t => Number(t.label) >= firstActiveHour);

        const perfBancadas = Object.values(perfBancadasMap).map(b => {
          const hoursArr = Array.from(b.activeHours || []).sort();
          let elapsed_hours = 0;
          if (hoursArr.length > 0) {
            const minH = Number(hoursArr[0]);
            const maxH = Number(hoursArr[hoursArr.length - 1]);
            elapsed_hours = (maxH - minH + 1);
          }
          return {
            bancada: b.bancada,
            aprovados: b.aprovados,
            reprovados: b.reprovados,
            models_count: b.models_count,
            models_count_por_turno: b.models_count_por_turno,
            active_hours: b.activeHours ? b.activeHours.size : 1,
            elapsed_hours: elapsed_hours
          };
        });

        const modelsCountArray = Object.keys(global_models_count).map(k => ({ modelo: k, count: global_models_count[k] }));

        // Fetch Embalagem Data
        dbReader.all(`SELECT data_embalagem, hora_embalagem, is_valido FROM embalagem_records WHERE data_embalagem IN (?, ?)`,
          [`${ldd}/${lmm}/${now.getFullYear()}`, `${dd}/${mm}/${now.getFullYear()}`], (err, embRows) => {
            if (err) console.error("Erro embalagem dashboard:", err);

            const embGrouped = {};
            for (let i = 0; i < 24; i++) {
              const hr = String(i).padStart(2, '0');
              embGrouped[hr] = { label: hr, embalados: 0 };
            }

            const todayEmbStr = `${dd}/${mm}/${now.getFullYear()}`;
            (embRows || []).forEach(row => {
              if (row.is_valido === 1 && row.data_embalagem === todayEmbStr) {
                kpis.total_embalado++;
                if (row.hora_embalagem) {
                  const hr = row.hora_embalagem.substring(0, 2);
                  if (embGrouped[hr]) embGrouped[hr].embalados++;
                }
              }
            });

            let firstEmbHour = 7;
            for (let i = 0; i < 7; i++) {
              const hr = String(i).padStart(2, '0');
              if (embGrouped[hr] && embGrouped[hr].embalados > 0) {
                firstEmbHour = Math.min(firstEmbHour, i);
              }
            }
            const embalagemTimeline = Object.values(embGrouped)
              .sort((a, b) => Number(a.label) - Number(b.label))
              .filter(t => Number(t.label) >= firstEmbHour);

            res.json({ kpis, timeline, perfBancadas, embalagemTimeline, turnos: allTurnos || [], models_count: modelsCountArray });
          });
      });
    });
  } else {
    const kpiQuery = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN "Final conclusion" = 'OK' THEN 1 ELSE 0 END) as final_ok,
        SUM(CASE WHEN "Final conclusion" = 'NK' THEN 1 ELSE 0 END) as final_nk,
        SUM(CASE WHEN "Error conclusion" = 'OK' THEN 1 ELSE 0 END) as error_ok,
        SUM(CASE WHEN "Error conclusion" = 'NK' THEN 1 ELSE 0 END) as error_nk,
        SUM(CASE WHEN "WME conclusion" = 'OK' THEN 1 ELSE 0 END) as wme_ok,
        SUM(CASE WHEN "WME conclusion" = 'NK' THEN 1 ELSE 0 END) as wme_nk
      FROM data
      WHERE ${baseWhere}
    `;

    let timeExpr = `
      CASE 
        WHEN "Save time" GLOB '2[0-9][0-1][0-9][0-3][0-9]*' THEN SUBSTR("Save time", 5, 2)
        WHEN "Save time" GLOB '202[0-9]-[0-1][0-9]-[0-3][0-9]*' THEN SUBSTR("Save time", 9, 2)
        WHEN "Save time" GLOB '[0-3][0-9]/[0-1][0-9]/202[0-9]*' THEN SUBSTR("Save time", 1, 2)
        WHEN "Save time" GLOB '[0-3][0-9]/[0-1][0-9]/2[0-9]*' THEN SUBSTR("Save time", 1, 2)
        ELSE '00'
      END
    `;
    if (periodType === 'anual' || periodType === 'tudo') {
      timeExpr = `
        CASE 
          WHEN "Save time" GLOB '2[0-9][0-1][0-9][0-3][0-9]*' THEN SUBSTR("Save time", 3, 2)
          WHEN "Save time" GLOB '202[0-9]-[0-1][0-9]-[0-3][0-9]*' THEN SUBSTR("Save time", 6, 2)
          WHEN "Save time" GLOB '[0-3][0-9]/[0-1][0-9]/202[0-9]*' THEN SUBSTR("Save time", 4, 2)
          WHEN "Save time" GLOB '[0-3][0-9]/[0-1][0-9]/2[0-9]*' THEN SUBSTR("Save time", 4, 2)
          ELSE '00'
        END
      `;
    }

    const timelineQuery = `
      SELECT 
        ${timeExpr} as label,
        SUM(CASE WHEN "Final conclusion" = 'OK' THEN 1 ELSE 0 END) as aprovados,
        SUM(CASE WHEN "Final conclusion" = 'NK' THEN 1 ELSE 0 END) as reprovados,
        SUM(CASE WHEN "Error conclusion" = 'OK' THEN 1 ELSE 0 END) as error_ok,
        SUM(CASE WHEN "Error conclusion" = 'NK' THEN 1 ELSE 0 END) as error_nk,
        SUM(CASE WHEN "WME conclusion" = 'OK' THEN 1 ELSE 0 END) as wme_ok,
        SUM(CASE WHEN "WME conclusion" = 'NK' THEN 1 ELSE 0 END) as wme_nk
      FROM data
      WHERE ${baseWhere} AND "Save time" IS NOT NULL
      GROUP BY label
      ORDER BY label ASC
    `;

    const bancadasQuery = `
      SELECT 
        "Note" as bancada,
        SUM(CASE WHEN "Final conclusion" = 'OK' THEN 1 ELSE 0 END) as aprovados,
        SUM(CASE WHEN "Final conclusion" = 'NK' THEN 1 ELSE 0 END) as reprovados
      FROM data
      WHERE ${baseWhere} AND "Note" IS NOT NULL
      GROUP BY bancada
    `;

    let embWhere = `1=1`;
    const embParams = [];
    const embYy = now.getFullYear();
    const embMm = String(now.getMonth() + 1).padStart(2, '0');

    if (periodType === 'mensal') {
      embWhere += ` AND data_embalagem LIKE ?`;
      embParams.push(`%/${embMm}/${embYy}`);
    } else if (periodType === 'anual') {
      embWhere += ` AND data_embalagem LIKE ?`;
      embParams.push(`%/${embYy}`);
    }

    if (modeloFilter !== 'all') {
      embWhere += ` AND modelo = ?`;
      embParams.push(modeloFilter);
    }

    const embalagemQuery = `SELECT COUNT(*) as total_embalado FROM embalagem_records WHERE is_valido = 1 AND ${embWhere}`;

    dbReader.get(kpiQuery, params, (err, kpis) => {
      if (err) return res.status(500).json({ error: err.message });

      dbReader.all(timelineQuery, params, (err, timeline) => {
        if (err) return res.status(500).json({ error: err.message });

        dbReader.all(bancadasQuery, params, (err, perfBancadas) => {
          if (err) return res.status(500).json({ error: err.message });

          dbReader.get(embalagemQuery, embParams, (err, embStats) => {
            if (err) console.error("Erro embalagem dashboard:", err);
            kpis.total_embalado = embStats ? embStats.total_embalado : 0;

            // Dummy embalagemTimeline for non-diario, or could query grouping by date
            const embalagemTimeline = [];

            dbReader.all("SELECT * FROM turnos_config ORDER BY effective_date ASC, hora_inicio ASC", (err, turnos) => {
              res.json({ kpis, timeline, perfBancadas, embalagemTimeline, turnos: turnos || [] });
            });
          });
        });
      });
    });
  }
});

async function checkCsvAndUpdate() {
  const defaultPortableCsv = path.join(DATA_DIR, 'tecnicon_downloads', 'Relatorio.csv');
  const homeDir = process.env.USERPROFILE || process.env.HOME || 'C:\\Users\\User';
  const legacyDownloadCsv = path.join(homeDir, 'Downloads', 'tecnicon', 'Relatorio.csv');
  let downloadCsvPath = defaultPortableCsv;
  try {
    const cfgData = await fs.readFile(path.join(DATA_DIR, 'sync_config.json'), 'utf-8');
    const cfg = JSON.parse(cfgData);
    if (cfg && cfg.csvPath) {
      downloadCsvPath = resolveDataPath(cfg.csvPath);
    } else {
      // Fallback para pasta Downloads do usuário caso ainda não exista o arquivo na pasta portátil
      const hasPortable = await fs.stat(defaultPortableCsv).then(() => true).catch(() => false);
      if (!hasPortable) {
        const hasLegacy = await fs.stat(legacyDownloadCsv).then(() => true).catch(() => false);
        if (hasLegacy) downloadCsvPath = legacyDownloadCsv;
      }
    }
  } catch (e) { }

  try {
    const st = await fs.stat(downloadCsvPath);
    if (st.isDirectory()) {
      downloadCsvPath = path.join(downloadCsvPath, 'Relatorio.csv');
    }
  } catch (e) {
    if (!downloadCsvPath.toLowerCase().endsWith('.csv')) {
      downloadCsvPath = path.join(downloadCsvPath, 'Relatorio.csv');
    }
  }

  const internalCsvPath = path.join(DATA_DIR, 'Relatorio.csv');

  let csvStatus = "error";
  let csvMsgs = [];

  try {
    let hasNewDownload = false;
    let downloadStat = null;

    try {
      downloadStat = await fs.stat(downloadCsvPath);
      hasNewDownload = true;
    } catch (e) {
      hasNewDownload = false;
    }

    const now = Date.now();

    if (hasNewDownload) {
      const ageMinutes = (now - downloadStat.mtimeMs) / (1000 * 60);
      let internalMtime = 0;
      try { internalMtime = (await fs.stat(internalCsvPath)).mtimeMs; } catch (e) { }

      // Se o arquivo baixado for mais recente que o interno ou tiver até 24 horas, incorpora com sucesso!
      if (downloadStat.mtimeMs >= internalMtime || ageMinutes <= 1440) {
        try {
          const newContent = await fs.readFile(downloadCsvPath, 'latin1');
          await fs.writeFile(internalCsvPath, newContent, 'latin1');
          const timeNow = new Date();
          await fs.utimes(internalCsvPath, timeNow, timeNow);

          csvStatus = "success";
          csvMsgs.push(`Novo Relatorio.csv processado e incorporado com sucesso!`);
        } catch (err) {
          csvStatus = "error";
          csvMsgs.push(`Erro ao processar arquivo baixado: ${err.message}`);
        }
      } else {
        csvStatus = "error";
        csvMsgs.push(`O Relatorio.csv em Downloads é antigo (${(ageMinutes / 60).toFixed(1)} h). Por favor, baixe um novo.`);
      }
    } else {
      // Não tem download novo. Verifica a idade do arquivo interno.
      try {
        const internalStat = await fs.stat(internalCsvPath);
        const ageHours = (now - internalStat.mtimeMs) / (1000 * 60 * 60);

        if (ageHours > 24) {
          csvStatus = "error";
          csvMsgs.push(`Relatorio.csv interno está desatualizado (${ageHours.toFixed(1)} h). Baixe um novo para atualizá-lo.`);
        } else {
          csvStatus = "success";
          csvMsgs.push(`Relatorio.csv interno está na validade (${ageHours.toFixed(1)} h).`);
        }
      } catch (err) {
        csvStatus = "error";
        csvMsgs.push(`Relatorio.csv interno não encontrado e nenhum novo em Downloads.`);
      }
    }
  } catch (err) {
    csvStatus = "error";
    csvMsgs.push(`Erro geral ao verificar CSV: ${err.message}`);
  }

  return { csvStatus, csvMsgs };
}

// User Management Routes
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password required" });

  db.get("SELECT * FROM usuarios WHERE UPPER(username) = UPPER(?) AND password = ?", [username, password], async (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (row) {
      return res.json({ success: true, user: row });
    }

    // Fallback to Tecnicon Validation
    try {
      const userArg = ` --user "${username}"`;
      const passArg = ` --pass "${password}"`;
      const { stdout, stderr } = await withTimeout(
        execPromise(`python sync/download_relatorio_tecnicon.py${userArg}${passArg}`, { cwd: __dirname }),
        120000,
        "Timeout ao validar no Tecnicon"
      );

      if (stderr && stderr.toLowerCase().includes("senha incorreta")) {
        return res.status(401).json({ error: "Credenciais inválidas no Tecnicon" });
      }

      // If no explicit error, assume valid and create local user
      db.run("INSERT OR IGNORE INTO usuarios (username, password, role, can_edit) VALUES (?, ?, 'USER', 1)", [username.toUpperCase(), password], (err2) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({ success: true, user: { username: username.toUpperCase(), role: 'USER', can_edit: 1 } });
      });
    } catch (scriptErr) {
      console.error("Tecnicon auth fallback error:", scriptErr);
      return res.status(401).json({ error: "Credenciais inválidas ou erro no Tecnicon" });
    }
  });
});
app.get('/api/admin/restart', (req, res) => {
  res.json({ message: "Reiniciando o motor (Node) em 1 segundo. O PM2 ligara novamente em seguida!" });
  console.log("Comando de reinicializacao remota recebido. Desligando...");
  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

app.post('/api/verify-admin', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username and password required" });

  db.get("SELECT * FROM usuarios WHERE UPPER(username) = UPPER(?) AND password = ? AND role = 'ADMIN'", [username, password], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (row) {
      return res.json({ success: true });
    } else {
      return res.status(401).json({ error: "Credenciais de administrador inválidas." });
    }
  });
});

app.get('/api/check', (req, res) => {
  exec('node check.js', (err, stdout, stderr) => {
    res.json({ stdout, stderr, err: err ? err.message : null });
  });
});

app.get('/api/users', (req, res) => {
  db.all("SELECT username, role, can_edit, created_at FROM usuarios ORDER BY username", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.put('/api/users/:username/permissions', (req, res) => {
  const { role, can_edit } = req.body;
  db.run("UPDATE usuarios SET role = ?, can_edit = ? WHERE UPPER(username) = UPPER(?)", [role, can_edit, req.params.username], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/users/:username', (req, res) => {
  db.run("DELETE FROM usuarios WHERE UPPER(username) = UPPER(?)", [req.params.username], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});


app.post('/api/sync-relatorio', async (req, res) => {
  if (globalSyncState.isSyncingRelatorio) {
    return res.status(400).json({ error: 'Um sincronismo já está em andamento.' });
  }

  globalSyncState.isSyncingRelatorio = true;
  globalSyncState.results = [];
  globalSyncState.version = null;
  globalSyncState.error = null;
  globalSyncState.msgs = ["Iniciando atualização do relatório CSV..."];

  res.json({ success: true, status: "started" });

  (async () => {
    try {
      const { username: reqUser, password: reqPass } = req.body || {};
      const creds = await getTecniconCredentials();
      const finalUser = reqUser || creds.username;
      const finalPass = reqPass || creds.password;
      const userArg = finalUser ? ` --user "${finalUser}"` : '';
      const passArg = finalPass ? ` --pass "${finalPass}"` : '';

      console.log(`Atualização manual: executando download_relatorio_tecnicon.py...`);
      // Aumentado timeout para 15 minutos (900000 ms) devido ao tamanho do arquivo (40MB+)
      const { stdout, stderr } = await execPromise(`python sync/download_relatorio_tecnicon.py${userArg}${passArg}`, { cwd: __dirname, timeout: 900000 }).catch(e => {
        console.error("Timeout ou erro no download:", e);
        return { stdout: "", stderr: "Falha ou timeout no download automático" };
      });
      console.log("download_relatorio_tecnicon.py finalizado:", stdout);
      if (stderr) console.error("download_relatorio_tecnicon.py stderr:", stderr);

      const { csvStatus, csvMsgs } = await checkCsvAndUpdate();
      // Executa a carga do CSV para o banco!
      try {
        await execPromise('python sync/load_csv.py', { cwd: __dirname });
        console.log("Carga do CSV executada.");
        await refreshGlobalUniaoMat();
      } catch (e) {
        console.error("Erro no load_csv.py:", e);
      }

      const newVersion = "v" + new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
      globalSyncState.results = [{ nome: "Relatório CSV", status: csvStatus, msgs: csvMsgs }];
      globalSyncState.version = newVersion;
      bumpDataVersion("Relatório CSV atualizado");
      console.log("Atualização do CSV em segundo plano finalizada.");
    } catch (err) {
      console.error("Erro manual de relatório:", err);
      globalSyncState.error = err.message;
    } finally {
      globalSyncState.isSyncingRelatorio = false;
    }
  })();
});

let isSyncingBackend = false;
let currentPythonProcess = null;
let currentDeepProcess = null;
let globalSyncState = {
  isSyncingRelatorio: false,
  isSyncingNetwork: false,
  isDeepSyncing: false,
  autoWatcherEnabled: process.env.DISABLE_AUTO_WATCHER !== 'true',
  autoWatcherRunning: false,
  dataVersion: Date.now(),
  lastAutoSyncAt: null,
  lastTriggerReason: null,
  results: [],
  version: null,
  error: null,
  msgs: []
};

function bumpDataVersion(reason = 'Atualização de dados') {
  globalSyncState.dataVersion = Date.now();
  globalSyncState.lastAutoSyncAt = new Date().toISOString();
  globalSyncState.lastTriggerReason = reason;
}

app.get('/api/sync-status', (req, res) => {
  res.json({
    ...globalSyncState,
    isSyncing: Boolean(
      globalSyncState.isSyncingNetwork ||
      globalSyncState.isSyncingRelatorio ||
      globalSyncState.autoWatcherRunning
    )
  });
});

app.post('/api/sync-network', (req, res) => {
  if (globalSyncState.isSyncingNetwork) {
    if (currentPythonProcess && currentPythonProcess.pid) {
      exec(`taskkill /F /PID ${currentPythonProcess.pid} /T`, () => { });
      currentPythonProcess = null;
    }
  }

  globalSyncState.isSyncingNetwork = true;
  globalSyncState.results = [];
  globalSyncState.version = null;
  globalSyncState.error = null;
  globalSyncState.msgs = ["Iniciando sincronismo em segundo plano..."];

  // Retorna imediatamente para o front-end
  res.json({ success: true, status: "started" });

  // Executa o trabalho pesado em segundo plano
  (async () => {
    try {
      const bancadas = await getBancadasConfig();
      const results = await Promise.all(bancadas.map(async (b) => {
        const result = { nome: b.nome, status: "pending", msgs: [] };
        try {
          const resolvedDestino = resolveDataPath(b.destino);
          await fs.mkdir(resolvedDestino, { recursive: true });
          result.msgs.push(`Diretório destino verificado.`);

          const filesToCopy = ["Data.accdb", "Full Data.accdb", "Index.accdb"];
          let copied = 0;
          let skipped = 0;
          let errorsCount = 0;
          for (const file of filesToCopy) {
            const sourceFile = path.join(b.Origem, file);
            const destFile = path.join(resolvedDestino, file);
            try {
              let shouldCopy = true;
              try {
                const srcStat = await withTimeout(fs.stat(sourceFile), 300000, `Timeout na rede (${file})`);
                const destStat = await fs.stat(destFile).catch(() => null);

                // Pula cópia pesada de rede se o arquivo local já tiver a mesma data/tamanho do arquivo na bancada
                if (destStat && destStat.mtimeMs >= srcStat.mtimeMs && destStat.size === srcStat.size) {
                  shouldCopy = false;
                }
              } catch (statErr) {
                if (statErr.message.includes("Timeout")) {
                  throw statErr; // Aborta a cópia se a rede estiver fora
                }
                // Se for Index.accdb e o arquivo não existir na máquina, não é erro crítico
                if (file === "Index.accdb") {
                  skipped++;
                  continue;
                }
                shouldCopy = true;
              }

              if (shouldCopy) {
                await withTimeout(fs.copyFile(sourceFile, destFile), 900000, `Timeout copiando arquivo (${file})`);
                result.msgs.push(`Sucesso: ${file}`);
                copied++;
              } else {
                result.msgs.push(`Ignorado: ${file} (já atualizado)`);
                skipped++;
              }
            } catch (copyErr) {
              if (file === "Index.accdb") {
                // Arquivo Index.accdb opcional em bancadas sem esse recurso
                skipped++;
              } else {
                errorsCount++;
                result.msgs.push(`Falha ao copiar ${file}: ${copyErr.message}`);
                fs.appendFile(path.join(__dirname, 'sync_debug.log'), `[SERVER] Falha ao copiar ${file}: ${copyErr.message}\n`).catch(() => { });
              }
            }
          }

          if (errorsCount === 0) {
            result.status = "success";
            if (copied === 0) result.isIgnored = true;
          } else if (copied > 0 || skipped > 0) {
            result.status = "partial";
          } else {
            result.status = "error";
          }
        } catch (err) {
          result.status = "error";
          result.msgs.push(`Erro geral: ${err.message}`);
        }
        return result;
      }));

      // Executa o script de download do Relatorio.csv
      try {
        const { username, password } = await getTecniconCredentials();

        const userArg = ` --user "${username}"`;
        const passArg = ` --pass "${password}"`;

        let downloadCsvPath = path.join(DATA_DIR, 'tecnicon_downloads', 'Relatorio.csv');
        try {
          const cfgData = await fs.readFile(path.join(DATA_DIR, 'sync_config.json'), 'utf-8');
          const cfg = JSON.parse(cfgData);
          if (cfg && cfg.csvPath) { downloadCsvPath = resolveDataPath(cfg.csvPath); }
        } catch (e) { }

        let dirArgValue = path.dirname(downloadCsvPath);
        if (!downloadCsvPath.toLowerCase().endsWith('.csv')) {
          try {
            if ((await fs.stat(downloadCsvPath)).isDirectory()) {
              dirArgValue = downloadCsvPath;
            }
          } catch (e) {
            dirArgValue = downloadCsvPath;
          }
        }
        dirArgValue = dirArgValue.replace(/\\+$/, '');
        const dirArg = ` --dir "${dirArgValue}"`;

        console.log("Executando download_relatorio_tecnicon.py...");
        const { stdout, stderr } = await execPromise(`python sync/download_relatorio_tecnicon.py${userArg}${passArg}${dirArg}`, { cwd: __dirname, timeout: 900000 }).catch(e => {
          console.error("Timeout ou erro no download:", e);
          return { stdout: "", stderr: "Falha ou timeout no download automático" };
        });
        console.log("download_relatorio_tecnicon.py finalizado:", stdout);
      } catch (err) {
        console.error("Erro ao executar download_relatorio_tecnicon.py:", err);
      }

      const { csvStatus, csvMsgs } = await checkCsvAndUpdate();
      results.push({ nome: "Relatório CSV", status: csvStatus, msgs: csvMsgs });

      const newVersion = "v" + new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);

      try {
        console.log("Executando sync_bridge.py --once ...");
        await new Promise((resolve, reject) => {
          currentPythonProcess = exec('python sync/sync_bridge.py --once', { cwd: __dirname, timeout: 1800000, maxBuffer: 1024 * 1024 * 50 }, (error, stdout, stderr) => {
            console.log("sync_bridge.py finalizado:", stdout);
            if (error) reject(error);
            else resolve();
          });
        });
      } catch (err) {
        console.error("Erro ao executar sync_bridge.py:", err);
        results.push({ nome: "Sincronizador SQLite", status: "error", msgs: [err.message] });
      } finally {
        currentPythonProcess = null;
      }

      globalSyncState.results = results;
      globalSyncState.version = newVersion;

      console.log("Sincronismo RÁPIDO (downloads) finalizado com sucesso! Aguardando materialização...");

      // Aguarda a materialização terminar ANTES de liberar a interface
      try {
        await refreshGlobalUniaoMat();
      } catch (err) {
        console.error("Erro ao atualizar global_uniao_mat:", err);
      }

      bumpDataVersion("Sincronismo manual concluído");
      globalSyncState.isSyncingNetwork = false;

    } catch (globalErr) {
      console.error("Erro global no sincronismo:", globalErr);
      globalSyncState.error = globalErr.message;
      globalSyncState.isSyncingNetwork = false;
    }

    // Agora que o sincronismo rápido terminou (e a UI liberou), 
    // inicia a busca profunda em background.
    startDeepSync();
  })();
});

async function startDeepSync() {
  if (globalSyncState.isDeepSyncing) return;
  globalSyncState.isDeepSyncing = true;
  try {
    console.log("Iniciando Busca Profunda em 2o plano (sync_bridge.py --once --full) ...");
    await new Promise((resolve, reject) => {
      currentDeepProcess = exec('python sync/sync_bridge.py --once --full', { cwd: __dirname, timeout: 7200000, maxBuffer: 1024 * 1024 * 50 }, (error, stdout, stderr) => {
        console.log("Busca Profunda finalizada:", stdout);
        if (error) reject(error);
        else resolve();
      });
    });
    await refreshGlobalUniaoMat();
    globalSyncState.version = "v" + new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
  } catch (err) {
    console.error("Erro na Busca Profunda:", err);
  } finally {
    globalSyncState.isDeepSyncing = false;
    currentDeepProcess = null;
  }
}

// --- SINCRONIZAÇÃO HISTÓRICA POR BANCADA / PERÍODO (Exclusivo FABIO) ---
let historicalSyncState = {
  isRunning: false,
  progress: '',
  error: null,
  lastResult: null
};

app.get('/api/sync-historical-status', (req, res) => {
  res.json(historicalSyncState);
});

app.post('/api/sync-historical', async (req, res) => {
  const { username, bancada_id, year, month, force } = req.body;
  if (!username || username.toUpperCase() !== 'FABIO') {
    return res.status(403).json({ error: "Acesso restrito exclusivamente ao usuário FABIO." });
  }

  const y = parseInt(year);
  const m = parseInt(month);
  if (!y || !m || m < 1 || m > 12) {
    return res.status(400).json({ error: "Mês (1-12) e Ano válidos são obrigatórios." });
  }

  if (historicalSyncState.isRunning) {
    return res.status(409).json({ error: "Uma sincronização histórica já está em execução." });
  }

  historicalSyncState = {
    isRunning: true,
    progress: `Iniciando importação histórica (${m.toString().padStart(2, '0')}/${y})...`,
    error: null,
    lastResult: null
  };

  res.json({ success: true, message: "Sincronização histórica iniciada em segundo plano." });

  (async () => {
    try {
      const bancadas = await getBancadasConfig();
      const targetBenches = (bancada_id && String(bancada_id).toLowerCase() !== 'all')
        ? bancadas.filter(b => String(b.id) === String(bancada_id))
        : bancadas;

      historicalSyncState.progress = "Copiando arquivos de bancada da rede para o disco local...";
      for (const b of targetBenches) {
        try {
          await fs.mkdir(b.destino, { recursive: true });
          for (const file of ["Data.accdb", "Full Data.accdb", "Index.accdb"]) {
            const src = path.join(b.Origem, file);
            const dst = path.join(b.destino, file);
            try {
              await withTimeout(fs.copyFile(src, dst), 180000, "Timeout na cópia de rede");
            } catch (copyErr) {
              // Se falhar rede, prossegue caso já exista cópia local
            }
          }
        } catch (e) {}
      }

      historicalSyncState.progress = `Extraindo tabelas de ensaios do período ${m.toString().padStart(2, '0')}/${y}...`;
      const bArg = (bancada_id && String(bancada_id).toLowerCase() !== 'all') ? ` --bancada "${bancada_id}"` : ' --bancada all';
      const yArg = ` --year ${y}`;
      const mArg = ` --month ${m}`;
      const forceArg = force ? ' --force' : '';
      const cmd = `python sync/sync_bridge.py${bArg}${yArg}${mArg}${forceArg}`;

      console.log(`[HISTÓRICO] Executando: ${cmd}`);
      const { stdout, stderr } = await new Promise((resolve, reject) => {
        exec(cmd, { cwd: __dirname, timeout: 1800000, maxBuffer: 1024 * 1024 * 50 }, (error, stdout, stderr) => {
          if (error) reject(error);
          else resolve({ stdout, stderr });
        });
      });

      console.log("[HISTÓRICO] sync_bridge stdout:", stdout);

      historicalSyncState.progress = "Consolidando registros na tabela unificada (global_uniao_mat)...";
      await refreshGlobalUniaoMat();

      const newVersion = "v" + new Date().toISOString().replace(/[-:T.]/g, "").slice(0, 14);
      globalSyncState.version = newVersion;

      let totalInserted = 0;
      let totalModified = 0;
      let totalUnchanged = 0;
      const regex = /\[Delta Sync em '.*?'\] (\d+) novos, (\d+) modificados, (\d+) inalterados/g;
      let match;
      while ((match = regex.exec(stdout)) !== null) {
        totalInserted += parseInt(match[1]) || 0;
        totalModified += parseInt(match[2]) || 0;
        totalUnchanged += parseInt(match[3]) || 0;
      }

      historicalSyncState.isRunning = false;
      historicalSyncState.progress = `Concluído: ${totalInserted} novos inseridos, ${totalModified} alterados atualizados, ${totalUnchanged} inalterados.`;
      historicalSyncState.lastResult = {
        success: true,
        period: `${m.toString().padStart(2, '0')}/${y}`,
        bancada: bancada_id || 'all',
        inserted: totalInserted,
        modified: totalModified,
        unchanged: totalUnchanged,
        finishedAt: new Date().toISOString(),
        summary: `${totalInserted} novos incluídos, ${totalModified} modificados atualizados, ${totalUnchanged} inalterados (ignorados).`
      };
      console.log(`[HISTÓRICO] Sincronização do período ${m}/${y} finalizada com sucesso!`);
    } catch (err) {
      console.error("[HISTÓRICO] Erro na sincronização histórica:", err);
      historicalSyncState.isRunning = false;
      historicalSyncState.error = err.message;
      historicalSyncState.progress = `Erro: ${err.message}`;
    }
  })();
});

// Start the server
// --- OP Endpoints ---

db.run(`CREATE TABLE IF NOT EXISTS op_metadata (
  op_num TEXT PRIMARY KEY,
  usuario TEXT,
  data_hora TEXT,
  medidores_pallet TEXT,
  data_producao TEXT,
  apontados TEXT
)`, (err) => {
  if (!err) {
    db.run("ALTER TABLE op_metadata ADD COLUMN apontados TEXT", () => { });
  }
});

app.post('/api/op/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
    const records = parse(req.file.buffer, { delimiter: ';', columns: true, skip_empty_lines: true, relax_quotes: true, relax_column_count: true, bom: true });

    if (records.length === 0) return res.json({ success: true, count: 0 });

    const csvCols = Object.keys(records[0]).map(c => c.trim());

    // Obter colunas existentes na tabela
    db.all(`PRAGMA table_info(op_records)`, [], (err, tableInfo) => {
      if (err) return res.status(500).json({ error: 'Erro ao verificar colunas do BD: ' + err.message });

      const existingCols = tableInfo.map(info => info.name);
      const missingCols = csvCols.filter(c => !existingCols.includes(c));

      // Adicionar colunas faltantes dinamicamente
      db.serialize(() => {
        missingCols.forEach(col => {
          db.run(`ALTER TABLE op_records ADD COLUMN "${col}" TEXT`, err => {
            if (err) console.error(`Erro ao adicionar coluna ${col}:`, err);
          });
        });

        const placeholders = csvCols.map(() => '?').join(', ');
        const query = `INSERT INTO op_records ("${csvCols.join('", "')}") VALUES (${placeholders})`;

        const opNums = Array.from(new Set(records.map(r => r["N° OP"]).filter(Boolean)));

        db.run('BEGIN TRANSACTION');

        if (opNums.length > 0) {
          const placeholdersDel = opNums.map(() => '?').join(',');
          db.run(`DELETE FROM op_records WHERE "N° OP" IN (${placeholdersDel})`, opNums, (err) => {
            if (err) console.error("Erro ao deletar OP antiga:", err);
          });

          const today = new Date();
          const dd = String(today.getDate()).padStart(2, '0');
          const mm = String(today.getMonth() + 1).padStart(2, '0');
          const yyyy = today.getFullYear();
          const dataImportacao = `${dd}/${mm}/${yyyy}`;

          const placeholdersMeta = opNums.map(() => '(?, ?)').join(',');
          const metaParams = opNums.flatMap(op => [op, dataImportacao]);
          db.run(`INSERT OR IGNORE INTO op_metadata (op_num, data_producao) VALUES ${placeholdersMeta}`, metaParams, (err) => {
            if (err) console.error("Erro ao inserir data padrao op_metadata:", err);
          });
        }

        const stmt = db.prepare(query, function (err) {
          if (err) console.error("Erro ao preparar query:", err);
        });

        let errorOccurred = false;
        for (const rec of records) {
          const cleanRec = {};
          for (const k in rec) cleanRec[k.trim()] = rec[k];

          stmt.run(csvCols.map(c => cleanRec[c]), function (err) {
            if (err) errorOccurred = err.message;
          });
        }

        stmt.finalize();

        db.run('COMMIT', (err) => {
          if (err || errorOccurred) {
            res.status(500).json({ error: (err && err.message) || errorOccurred || "Erro desconhecido no BD" });
          } else {
            res.json({ success: true, count: records.length });
          }
        });
      });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/op/list', (req, res) => {
  const query = `
    SELECT 
      r."N° OP" as op_num, 
      MAX(r."Cód. Produto") as cod_produto, 
      MAX(r."Descrição do Produto") as descricao, 
      COALESCE(m.data_producao, MAX(r."Data Produção")) as data_producao, 
      m.usuario as usuario,
      m.data_hora as data_hora,
      m.medidores_pallet as medidores_pallet_manual,
      m.apontados as apontados,
      COUNT(r."Lote") as qtd_lotes,
      SUM(r.Danificado) as qtd_avarias,
      COALESCE(e.qtd_embalados, 0) as qtd_embalados,
      e.embalagem_start,
      e.embalagem_end
    FROM op_records r
    LEFT JOIN op_metadata m ON r."N° OP" = m.op_num
    LEFT JOIN (
      SELECT op_num, COUNT(*) as qtd_embalados, 
             MIN(data_embalagem || ' ' || hora_embalagem) as embalagem_start,
             MAX(data_embalagem || ' ' || hora_embalagem) as embalagem_end
      FROM embalagem_records
      WHERE is_valido = 1
      GROUP BY op_num
    ) e ON r."N° OP" = e.op_num
    WHERE r."N° OP" IS NOT NULL AND r."N° OP" != ''
    GROUP BY r."N° OP"
    ORDER BY r."N° OP" DESC
  `;
  (dbReader || db).all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.delete('/api/op/:id', (req, res) => {
  const opNum = req.params.id;
  if (!opNum) return res.status(400).json({ error: 'ID da OP não fornecido.' });

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    db.run('DELETE FROM op_records WHERE "N° OP" = ?', [opNum]);
    db.run('DELETE FROM op_metadata WHERE op_num = ?', [opNum]);
    db.run('DELETE FROM pallet_reads WHERE op_num = ?', [opNum]);
    db.run('COMMIT', (err) => {
      if (err) {
        console.error("Erro na exclusão da OP:", err);
        res.status(500).json({ error: err.message });
      } else {
        res.json({ success: true, message: 'OP deletada com sucesso.' });
      }
    });
  });
});

app.get('/api/op/:id/pallets', (req, res) => {
  const query = `SELECT pallet_index, serial_number FROM pallet_reads WHERE op_num = ?`;
  db.all(query, [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const grouped = {};
    rows.forEach(r => {
      if (!grouped[r.pallet_index]) grouped[r.pallet_index] = [];
      grouped[r.pallet_index].push(r.serial_number);
    });
    res.json(grouped);
  });
});

app.get('/api/debug/test', (req, res) => {
  const query = `
    SELECT 
      d."Save time", 
      d."Meter Number",
      MAX(f."Finish Time") as "Finish Time"
    FROM data d
    LEFT JOIN full_data f ON d.bancada_id = f.bancada_id AND d."Save time" = f."Save time" AND d."Meter Position" = f."Meter Position"
    GROUP BY d._rowid_
    ORDER BY d."Save time" DESC
    LIMIT 20
  `;
  db.all(query, (err, rows) => {
    res.json({ rows, err });
  });
});

app.get('/api/op/pallets/all', (req, res) => {
  const query = `SELECT op_num, pallet_index, serial_number FROM pallet_reads`;
  (dbReader || db).all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const grouped = {};
    rows.forEach(r => {
      if (!grouped[r.op_num]) grouped[r.op_num] = {};
      if (!grouped[r.op_num][r.pallet_index]) grouped[r.op_num][r.pallet_index] = [];
      grouped[r.op_num][r.pallet_index].push(r.serial_number);
    });
    res.json(grouped);
  });
});


app.get('/api/op/complementares/all', (req, res) => {
  (dbReader || db).all('SELECT main_op, comp_op FROM op_complementares', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});
app.get('/api/op/complementares/consumed', (req, res) => {
  const query = `
    SELECT 
      c.main_op, 
      c.comp_op,
      COUNT(DISTINCT pr.serial_number) as consumed_qty
    FROM op_complementares c
    JOIN pallet_reads pr ON pr.op_num = c.main_op
    JOIN op_records r ON r."N° OP" = c.comp_op AND (
      pr.serial_number = r."Meter Number" OR 
      pr.serial_number = r."Lote" OR 
      pr.serial_number = r."Serial Number"
    )
    GROUP BY c.main_op, c.comp_op
  `;
  (dbReader || db).all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const result = {};
    rows.forEach(r => {
      if (!result[r.main_op]) result[r.main_op] = {};
      result[r.main_op][r.comp_op] = r.consumed_qty;
    });
    res.json(result);
  });
});

app.get('/api/op/:id/complementares', (req, res) => {
  (dbReader || db).all('SELECT comp_op FROM op_complementares WHERE main_op = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.comp_op));
  });
});

app.post('/api/op/complementares', (req, res) => {
  const { mainOp, compOp } = req.body;
  if (!mainOp || !compOp) return res.status(400).json({ error: 'Dados inválidos' });
  db.run('INSERT OR IGNORE INTO op_complementares (main_op, comp_op) VALUES (?, ?)', [mainOp, compOp], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/op/complementares/:mainOp/:compOp', (req, res) => {
  db.run('BEGIN TRANSACTION');
  db.run('DELETE FROM op_complementares WHERE main_op = ? AND comp_op = ?', [req.params.mainOp, req.params.compOp], (err) => {
    if (err) {
      db.run('ROLLBACK');
      return res.status(500).json({ error: err.message });
    }
    db.run('DELETE FROM op_records WHERE "N° OP" = ?', [req.params.compOp], (err2) => {
      if (err2) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: err2.message });
      }
      db.run('COMMIT', (err3) => {
        if (err3) return res.status(500).json({ error: err3.message });
        res.json({ success: true });
      });
    });
  });
});

app.post('/api/op/pallet/scan', (req, res) => {
  const { opNum, palletIndex, serials } = req.body;
  if (!opNum || palletIndex === undefined || !Array.isArray(serials) || serials.length === 0) {
    return res.status(400).json({ error: 'Dados inválidos' });
  }

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    const stmt = db.prepare('INSERT OR IGNORE INTO pallet_reads (op_num, pallet_index, serial_number) VALUES (?, ?, ?)');
    serials.forEach(serial => stmt.run(opNum, palletIndex, serial));
    stmt.finalize();
    db.run('COMMIT', (err) => {
      if (err) return res.status(500).json({ error: err.message });
      bumpDataVersion(`Paletização OP ${opNum}`);
      res.json({ success: true });
    });
  });
});

app.delete('/api/op/pallet/scan', (req, res) => {
  const { opNum, palletIndex, serial } = req.body;
  if (!opNum || palletIndex === undefined || !serial) return res.status(400).json({ error: 'Dados inválidos' });

  db.run('DELETE FROM pallet_reads WHERE op_num = ? AND pallet_index = ? AND serial_number = ?', [opNum, palletIndex, serial], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/op/pallet/clear', (req, res) => {
  const { opNum, palletIndex } = req.body;
  if (!opNum || palletIndex === undefined) return res.status(400).json({ error: 'Dados inválidos' });

  db.run('DELETE FROM pallet_reads WHERE op_num = ? AND pallet_index = ?', [opNum, palletIndex], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.get('/api/op/:id/lotes', (req, res) => {
  const reader = dbReader || db;
  const query = `
    WITH OpLotes AS (
      SELECT DISTINCT TRIM("Lote") AS trimmed_lote
      FROM op_records
      WHERE "N° OP" = ? AND "Lote" IS NOT NULL AND TRIM("Lote") != ''
    ),
    LatestLacre AS (
      SELECT 
        TRIM(v_max."LOTE PRODUTO") AS "LOTE PRODUTO",
        v_max."LACRE",
        v_max."DATA VINCULO",
        v_max."COD. INMETRO",
        v_max."LOTE INMETRO",
        v_max."SEQ. LOTE",
        v_max."TIPO",
        v_max."COD. LACRE"
      FROM (
        SELECT TRIM("LOTE PRODUTO") AS trimmed_lote, MAX(_rowid_) as max_row
        FROM vinculo_lacre
        WHERE "LOTE PRODUTO" IN (SELECT trimmed_lote FROM OpLotes)
        GROUP BY TRIM("LOTE PRODUTO")
      ) mm
      JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
    )
    SELECT 
      o.*, 
      v1."LACRE" AS "LACRE",
      v1."DATA VINCULO" AS "DATA VINCULO",
      v1."COD. INMETRO" AS "COD. INMETRO",
      v1."LOTE INMETRO" AS "LOTE INMETRO",
      v1."SEQ. LOTE" AS "SEQ. LOTE",
      v1."TIPO" AS "TIPO",
      v1."COD. LACRE" AS "COD. LACRE"
    FROM op_records o
    LEFT JOIN LatestLacre v1 ON TRIM(o."Lote") = v1."LOTE PRODUTO"
    WHERE o."N° OP" = ? 
    ORDER BY o."Lote" ASC
  `;
  reader.all(query, [req.params.id, req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/op/avarias_stats/global', (req, res) => {
  const query = `
    SELECT Danificado_Codigo as codigo, Danificado_Setor as setor, COUNT(*) as qtd
    FROM op_records
    WHERE Danificado = 1
    GROUP BY Danificado_Codigo, Danificado_Setor
    ORDER BY qtd DESC
  `;
  (dbReader || db).all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/op/:id/avarias_stats', (req, res) => {
  const query = `
    SELECT Danificado_Codigo as codigo, Danificado_Setor as setor, COUNT(*) as qtd
    FROM op_records
    WHERE "N° OP" = ? AND Danificado = 1
    GROUP BY Danificado_Codigo, Danificado_Setor
    ORDER BY qtd DESC
  `;
  (dbReader || db).all(query, [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.put('/api/op/update-date', (req, res) => {
  const { opNum, dataProducao } = req.body;
  if (!opNum) return res.status(400).json({ error: 'N° OP é obrigatório.' });

  const query = `UPDATE op_records SET "Data Produção" = ? WHERE "N° OP" = ?`;
  db.run(query, [dataProducao, opNum], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, changes: this.changes });
  });
});

app.post('/api/op/save-metadata', (req, res) => {
  const { updates } = req.body;
  if (!Array.isArray(updates)) return res.status(400).json({ error: 'Payload inválido.' });

  const query = `INSERT OR REPLACE INTO op_metadata (op_num, usuario, data_hora, medidores_pallet, data_producao, apontados) VALUES (?, ?, ?, ?, ?, ?)`;

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    const stmt = db.prepare(query);
    for (const u of updates) {
      stmt.run([u.opNum, u.usuario, u.dataHora, u.medidoresPallet, u.dataProducao, u.apontados]);
    }
    stmt.finalize();
    db.run('COMMIT', (err) => {
      if (err) res.status(500).json({ error: err.message });
      else res.json({ success: true });
    });
  });
});

app.put('/api/op/medidor/danificado', (req, res) => {
  const { opNum, lote, isDanificado, usuario, data, motivo, setor, codigo, supervisor } = req.body;
  if (!opNum || !lote) return res.status(400).json({ error: 'N° OP e Lote são obrigatórios.' });

  const executeAudit = () => {
    if (supervisor) {
      const acao = isDanificado ? 'Registro de Avaria (OP FECHADA)' : 'Remoção de Avaria (OP FECHADA)';
      const auditQuery = `INSERT INTO auditoria_op (op_num, lote, acao, supervisor, motivo_avaria) VALUES (?, ?, ?, ?, ?)`;
      db.run(auditQuery, [opNum, lote, acao, supervisor, motivo || 'N/A']);
    }
  };

  const query = `UPDATE op_records SET Danificado = ?, Danificado_Usuario = ?, Danificado_Data = ?, Danificado_Motivo = ?, Danificado_Setor = ?, Danificado_Codigo = ? WHERE "N° OP" = ? AND Lote = ?`;
  db.run(query, [isDanificado ? 1 : 0, usuario || null, data || null, motivo || null, setor || null, codigo || null, opNum, lote], function (err) {
    if (err) {
      if (err.message.includes("no such column: Danificado")) {
        db.run("ALTER TABLE op_records ADD COLUMN Danificado_Usuario TEXT", () => {
          db.run("ALTER TABLE op_records ADD COLUMN Danificado_Data TEXT", () => {
            db.run("ALTER TABLE op_records ADD COLUMN Danificado_Motivo TEXT", () => {
              db.run("ALTER TABLE op_records ADD COLUMN Danificado_Setor TEXT", () => {
                db.run("ALTER TABLE op_records ADD COLUMN Danificado_Codigo TEXT", () => {
                  db.run(query, [isDanificado ? 1 : 0, usuario || null, data || null, motivo || null, setor || null, codigo || null, opNum, lote], function (err2) {
                    if (err2) return res.status(500).json({ error: err2.message });
                    executeAudit();
                    res.json({ success: true, changes: this.changes });
                  });
                });
              });
            });
          });
        });
        return;
      }
      console.error("DB Error on /api/op/medidor/danificado:", err);
      return res.status(500).json({ error: err.message });
    }
    executeAudit();
    res.json({ success: true, changes: this.changes });
  });
});

app.get('/api/op/auditoria', (req, res) => {
  (dbReader || db).all(`SELECT * FROM auditoria_op ORDER BY id DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/op/:id/medidores', (req, res) => {
  const opId = req.params.id;
  const { resultadoFilter } = req.query;
  const reader = dbReader || db;

  const query = `
    SELECT *, 0 as is_complementar FROM op_records WHERE "N° OP" = ?
    UNION ALL
    SELECT *, 1 as is_complementar FROM op_records WHERE "N° OP" IN (SELECT comp_op FROM op_complementares WHERE main_op = ?)
  `;

  reader.all(query, [opId, opId], (err, opRows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!opRows || !opRows.length) return res.json({ data: [] });

    // Mapa O(1) de chaves (Lote exato e Lote sem primeiro caractere) -> opRow
    const opByKey = new Map();
    const allLotesSet = new Set();
    for (const op of opRows) {
      if (!op.Lote) continue;
      const exact = String(op.Lote);
      allLotesSet.add(exact);
      if (!opByKey.has(exact)) opByKey.set(exact, op);
      if (exact.length > 1) {
        const sub = exact.slice(1);
        allLotesSet.add(sub);
        if (!opByKey.has(sub)) opByKey.set(sub, op);
      }
    }

    const allLotes = Array.from(allLotesSet);
    if (allLotes.length === 0) return res.json({ data: [] });

    // Busca via UNION de índices cobertos (rowid) evita full table scan em global_uniao_mat
    const chunkSize = 500;
    const allDataRows = [];

    const runBatches = async () => {
      for (let i = 0; i < allLotes.length; i += chunkSize) {
        const chunk = allLotes.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => '?').join(',');

        const chunkQuery = `
          SELECT m.*
          FROM global_uniao_mat m
          WHERE m.rowid IN (
            SELECT rowid FROM global_uniao_mat WHERE "Meter Number" IN (${placeholders})
            UNION
            SELECT rowid FROM global_uniao_mat WHERE "ID Mark" IN (${placeholders})
            UNION
            SELECT rowid FROM global_uniao_mat WHERE "LACRE" IN (${placeholders})
            UNION
            SELECT rowid FROM global_uniao_mat WHERE "COD. LACRE" IN (${placeholders})
          )
        `;
        const chunkParams = [...chunk, ...chunk, ...chunk, ...chunk];

        const rows = await new Promise((resolve, reject) => {
          reader.all(chunkQuery, chunkParams, (err, r) => {
            if (err) reject(err);
            else resolve(r || []);
          });
        });
        allDataRows.push(...rows);
      }
      return allDataRows;
    };

    runBatches().then((dataRows) => {
      if (dataRows && dataRows.length > 1) {
        dataRows.sort((a, b) => String(b["Save time"] || "").localeCompare(String(a["Save time"] || "")));
      }

      const latestByLote = Object.create(null);
      for (const row of dataRows) {
        const matchingOp =
          (row["Meter Number"] && opByKey.get(String(row["Meter Number"]))) ||
          (row["ID Mark"] && opByKey.get(String(row["ID Mark"]))) ||
          (row["LOTE PRODUTO"] && opByKey.get(String(row["LOTE PRODUTO"]))) ||
          (row["LACRE"] && opByKey.get(String(row["LACRE"]))) ||
          (row["COD. LACRE"] && opByKey.get(String(row["COD. LACRE"]))) ||
          null;

        if (matchingOp && !latestByLote[matchingOp.Lote]) {
          latestByLote[matchingOp.Lote] = {
            ...row,
            Danificado: matchingOp.Danificado || 0,
            Danificado_Usuario: matchingOp.Danificado_Usuario || null,
            Danificado_Data: matchingOp.Danificado_Data || null,
            Danificado_Motivo: matchingOp.Danificado_Motivo || null,
            Danificado_Setor: matchingOp.Danificado_Setor || null,
            Danificado_Codigo: matchingOp.Danificado_Codigo || null,
            Briefing: matchingOp.Briefing || null
          };
        }
      }

      const finalData = [];
      const filterValue = resultadoFilter ? String(resultadoFilter).toUpperCase() : null;

      for (const op of opRows) {
        let testRow = latestByLote[op.Lote] || null;

        if (testRow && filterValue) {
          const finalConclusion = String(testRow["Final conclusion"] || "").toUpperCase();
          if (!finalConclusion.includes(filterValue)) {
            testRow = null;
          }
        }

        const merged = {
          ...(testRow || {}),
          "composite_id": testRow ? `${testRow.bancada_id}_${testRow["ID Mark"] || testRow["Meter Number"]}` : `empty_${op.Lote}`,
          "Sequencial": op.Sequencial,
          "Lote": op.Lote,
          "Vencimento": op.Vencimento,
          "Corrida": op.Corrida,
          "Certificado": op.Certificado,
          "Data Produção": op["Data Produção"],
          "Observações (Tab p/ sair)": op["Observações (Tab p/ sair)"],
          "Motivo de Desativação (Tab p/ sair)": op["Motivo de Desativação (Tab p/ sair)"],
          "Ativo": op.Ativo,
          "Cód. Produto": op["Cód. Produto"],
          "Referência": op["Referência"],
          "Descrição do Produto": op["Descrição do Produto"],
          "N° OP": op["N° OP"],
          "Impresso?": op["Impresso?"],
          "Pedido Item": op["Pedido Item"],
          "Número do Patrimônio": op["Número do Patrimônio"],
          "Danificado": op.Danificado,
          "Danificado_Usuario": op.Danificado_Usuario,
          "Danificado_Data": op.Danificado_Data,
          "Danificado_Motivo": op.Danificado_Motivo,
          "Danificado_Setor": op.Danificado_Setor,
          "Danificado_Codigo": op.Danificado_Codigo,
          "is_complementar": op.is_complementar
        };
        finalData.push(merged);
      }

      res.json({ data: finalData });

    }).catch(err => {
      console.error("Erro na busca de medidores:", err);
      res.status(500).json({ error: err.message });
    });
  });
});

app.post('/api/query-batch', async (req, res) => {
  const { serials } = req.body;
  if (!serials || !Array.isArray(serials) || serials.length === 0) {
    return res.status(400).json({ error: "Seriais inválidos ou vazios" });
  }

  // Remover duplicatas e vazios
  const uniqueSerials = [...new Set(serials.filter(s => typeof s === 'string' && s.trim() !== ''))];
  if (uniqueSerials.length === 0) {
    return res.status(400).json({ error: "Nenhum serial válido fornecido" });
  }

  const chunkSize = 500;
  const allResults = [];

  try {
    for (let i = 0; i < uniqueSerials.length; i += chunkSize) {
      const chunk = uniqueSerials.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => '?').join(',');

      const rows = await new Promise((resolve, reject) => {
        const query = `
          SELECT m.*, o.*
          FROM global_uniao_mat m
          LEFT JOIN op_records o ON m."Meter Number" = o."Lote" OR m."ID Mark" = o."Lote"
          WHERE m."Meter Number" IN (${placeholders}) 
             OR m."ID Mark" IN (${placeholders})
             OR m."LACRE" IN (${placeholders})
             OR m."COD. LACRE" IN (${placeholders})
        `;
        db.all(query, [...chunk, ...chunk, ...chunk, ...chunk], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      allResults.push(...rows);
    }

    const uniqueMap = new Map();
    allResults.forEach(rowData => {
      const mn = String(rowData["Meter Number"] || "").toUpperCase();
      const idm = String(rowData["ID Mark"] || "").toUpperCase();
      const lacre = String(rowData["LACRE"] || "").toUpperCase();
      const codLacre = String(rowData["COD. LACRE"] || "").toUpperCase();

      if (!uniqueSerials.some(s => {
        const upperS = s.toUpperCase();
        return upperS === mn || upperS === idm || (lacre && upperS === lacre) || (codLacre && upperS === codLacre);
      })) return;

      const serial = mn || idm;
      if (!serial) return;

      if (!uniqueMap.has(serial)) {
        uniqueMap.set(serial, rowData);
      } else {
        const existing = uniqueMap.get(serial);
        const existingTime = String(existing["Save time"] || "");
        const newTime = String(rowData["Save time"] || "");
        const METADATA_KEYS = [
          'N° OP', 'Cód. Produto', 'Descrição do Produto', 'Data Produção',
          'Lote', 'Modelo', 'LACRE', 'COD. LACRE', 'LOTE INMETRO', 'COD. INMETRO',
          'DATA VINCULO', 'SEQ. LOTE', 'TIPO', 'Customer', 'Order Number'
        ];
        if (newTime > existingTime) {
          const merged = { ...rowData };
          for (const key of METADATA_KEYS) {
            if ((merged[key] === null || merged[key] === undefined || merged[key] === '' || merged[key] === '-') && existing[key]) {
              merged[key] = existing[key];
            }
          }
          uniqueMap.set(serial, merged);
        } else {
          const merged = { ...existing };
          for (const key of METADATA_KEYS) {
            if ((merged[key] === null || merged[key] === undefined || merged[key] === '' || merged[key] === '-') && rowData[key]) {
              merged[key] = rowData[key];
            }
          }
          uniqueMap.set(serial, merged);
        }
      }
    });

    const finalData = Array.from(uniqueMap.values()).map(rowData => ({
      ...rowData,
      id: `${rowData.bancada_id}_${rowData["ID Mark"]}`
    }));

    const foundSerials = new Set();
    finalData.forEach(r => {
      let rMN = String(r["Meter Number"] || "").toUpperCase();
      if (rMN.endsWith("-I") || rMN.endsWith("_I")) rMN = rMN.slice(0, -2);
      if (rMN) foundSerials.add(rMN);

      let rIDM = String(r["ID Mark"] || "").toUpperCase();
      if (rIDM.endsWith("-I") || rIDM.endsWith("_I")) rIDM = rIDM.slice(0, -2);
      if (rIDM) foundSerials.add(rIDM);
    });

    const notFound = uniqueSerials.filter(s => !foundSerials.has(s.toUpperCase()));

    res.json({ results: finalData, notFound });
  } catch (error) {
    console.error("Batch query error:", error);
    res.status(500).json({ error: "Erro ao consultar seriais" });
  }
});

app.post('/api/query-geral-batch', async (req, res) => {
  const { serials } = req.body;
  if (!serials || !Array.isArray(serials) || serials.length === 0) {
    return res.status(400).json({ error: "Seriais inválidos ou vazios" });
  }

  // Remover duplicatas e vazios
  const uniqueSerials = [...new Set(serials.filter(s => typeof s === 'string' && s.trim() !== ''))];
  if (uniqueSerials.length === 0) {
    return res.status(400).json({ error: "Nenhum serial válido fornecido" });
  }

  const searchList = [];
  uniqueSerials.forEach(s => {
    searchList.push(s);
    searchList.push(`${s}-I`);
    searchList.push(`${s}_I`);
  });

  const chunkSize = 500;
  const allResults = [];

  try {
    for (let i = 0; i < searchList.length; i += chunkSize) {
      const chunk = searchList.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => '?').join(',');

      const rows = await new Promise((resolve, reject) => {
        const query = `
          SELECT m.*, o.*
          FROM global_uniao_mat m
          LEFT JOIN op_records o ON m."Meter Number" = o."Lote" OR m."ID Mark" = o."Lote"
          WHERE m."Meter Number" IN (${placeholders}) 
             OR m."ID Mark" IN (${placeholders})
             OR m."LACRE" IN (${placeholders})
             OR m."COD. LACRE" IN (${placeholders})
        `;
        db.all(query, [...chunk, ...chunk, ...chunk, ...chunk], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      allResults.push(...rows);
    }

    const finalData = [];
    allResults.forEach((rowData, index) => {
      const mn = String(rowData["Meter Number"] || "").toUpperCase();
      const idm = String(rowData["ID Mark"] || "").toUpperCase();

      let baseMN = mn;
      if (baseMN.endsWith("-I") || baseMN.endsWith("_I")) baseMN = baseMN.slice(0, -2);

      let baseIDM = idm;
      if (baseIDM.endsWith("-I") || baseIDM.endsWith("_I")) baseIDM = baseIDM.slice(0, -2);

      if (!uniqueSerials.some(s => {
        const upperS = s.toUpperCase();
        return upperS === baseMN || upperS === baseIDM;
      })) return;

      finalData.push({
        ...rowData,
        id: `${rowData.bancada_id}_${rowData["ID Mark"]}_${index}`
      });
    });

    const foundSerials = new Set();
    finalData.forEach(r => {
      let rMN = String(r["Meter Number"] || "").toUpperCase();
      if (rMN.endsWith("-I") || rMN.endsWith("_I")) rMN = rMN.slice(0, -2);
      if (rMN) foundSerials.add(rMN);

      let rIDM = String(r["ID Mark"] || "").toUpperCase();
      if (rIDM.endsWith("-I") || rIDM.endsWith("_I")) rIDM = rIDM.slice(0, -2);
      if (rIDM) foundSerials.add(rIDM);
    });

    const notFound = uniqueSerials.filter(s => !foundSerials.has(s.toUpperCase()));

    res.json({ results: finalData, notFound });
  } catch (error) {
    console.error("Geral Batch query error:", error);
    res.status(500).json({ error: "Erro ao consultar seriais" });
  }
});

app.post('/api/query-geral-date', async (req, res) => {
  const { startDate, endDate, page = 1, pageSize = 500 } = req.body;
  const limit = parseInt(pageSize, 10);
  const offset = (parseInt(page, 10) - 1) * limit;

  try {
    let baseQuery = `
      SELECT m.*
      FROM global_uniao_mat m
    `;
    let params = [];

    if (startDate && endDate) {
      const [sy, sm, sd] = startDate.split('-');
      const [ey, em, ed] = endDate.split('-');

      const f1Start = `${sy}-${sm}-${sd}`;
      const f1End = `${ey}-${em}-${ed} 23:59:59`;

      const f2Start = `${sy.slice(2)}${sm}${sd}`;
      const f2End = `${ey.slice(2)}${em}${ed}999999`;

      baseQuery += `
       WHERE 
          (CAST(m."Save time" AS TEXT) >= ? AND CAST(m."Save time" AS TEXT) <= ?)
          OR
          (CAST(m."Save time" AS TEXT) >= ? AND CAST(m."Save time" AS TEXT) <= ?)
          OR
          (m."Save time" LIKE '%/%' AND substr(CAST(m."Save time" AS TEXT), 7, 4) || '-' || substr(CAST(m."Save time" AS TEXT), 4, 2) || '-' || substr(CAST(m."Save time" AS TEXT), 1, 2) >= ? AND 
           substr(CAST(m."Save time" AS TEXT), 7, 4) || '-' || substr(CAST(m."Save time" AS TEXT), 4, 2) || '-' || substr(CAST(m."Save time" AS TEXT), 1, 2) <= ?)
       `;
      params = [f1Start, f1End, f2Start, f2End, f1Start, f1End];
    }

    // 1. Count total results
    const countQuery = `SELECT COUNT(*) as total FROM (${baseQuery}) m`;
    const totalResult = await new Promise((resolve) => {
      db.get(countQuery, params, (err, row) => {
        if (err) resolve({ total: 0 });
        else resolve(row);
      });
    });
    const totalCount = totalResult.total || 0;

    // 2. Fetch OP Records Map
    const opRecords = await new Promise((resolve) => {
      db.all(`SELECT * FROM op_records`, [], (err, ops) => {
        if (err) resolve([]);
        else resolve(ops);
      });
    });

    const opMap = new Map();
    for (const op of opRecords) {
      if (op["Lote"]) {
        opMap.set(String(op["Lote"]).toUpperCase(), op);
      }
    }

    // 3. Fetch paginated data
    const query = `
      ${baseQuery}
      ORDER BY m."Save time" DESC
      LIMIT ? OFFSET ?
    `;
    const dataParams = [...params, limit, offset];

    db.all(query, dataParams, (err, rows) => {
      if (err) {
        console.error("Geral Date db.all error:", err);
        return res.status(500).json({ error: "Erro ao buscar dados na paginação" });
      }

      const finalData = (rows || []).map((rowData, index) => {
        let opMatch = null;
        if (rowData["Meter Number"]) {
          opMatch = opMap.get(String(rowData["Meter Number"]).toUpperCase());
        }
        if (!opMatch && rowData["ID Mark"]) {
          opMatch = opMap.get(String(rowData["ID Mark"]).toUpperCase());
        }

        return {
          ...(opMatch || {}),
          ...rowData,
          id: rowData["ID Mark"] ? `${rowData.bancada_id}_${rowData["ID Mark"]}` : `idx_${offset + index}`
        };
      });

      res.json({ results: finalData, total: totalCount, page, notFound: [] });
    });

  } catch (error) {
    console.error("Geral Date query error:", error);
    res.status(500).json({ error: "Erro ao consultar por data" });
  }
});

app.get('/api/download-geral-date', async (req, res) => {
  const { start, end, cols, labels } = req.query;
  const requestedCols = cols ? cols.split(',') : null;
  const requestedLabels = labels ? labels.split(',') : null;

  try {
    const opRecords = await new Promise((resolve, reject) => {
      db.all(`SELECT * FROM op_records`, [], (err, ops) => {
        if (err) resolve([]);
        else resolve(ops);
      });
    });

    const opMap = new Map();
    for (const op of opRecords) {
      if (op["Lote"]) opMap.set(String(op["Lote"]).toUpperCase(), op);
    }

    let baseQuery = `
      SELECT m.*
      FROM global_uniao_mat m
    `;
    let params = [];

    if (start && end) {
      const [sy, sm, sd] = start.split('-');
      const [ey, em, ed] = end.split('-');
      const f1Start = `${sy}-${sm}-${sd}`;
      const f1End = `${ey}-${em}-${ed} 23:59:59`;
      const f2Start = `${sy.slice(2)}${sm}${sd}`;
      const f2End = `${ey.slice(2)}${em}${ed}999999`;

      baseQuery += `
       WHERE 
          (CAST(m."Save time" AS TEXT) >= ? AND CAST(m."Save time" AS TEXT) <= ?)
          OR
          (CAST(m."Save time" AS TEXT) >= ? AND CAST(m."Save time" AS TEXT) <= ?)
          OR
          (m."Save time" LIKE '%/%' AND substr(CAST(m."Save time" AS TEXT), 7, 4) || '-' || substr(CAST(m."Save time" AS TEXT), 4, 2) || '-' || substr(CAST(m."Save time" AS TEXT), 1, 2) >= ? AND 
           substr(CAST(m."Save time" AS TEXT), 7, 4) || '-' || substr(CAST(m."Save time" AS TEXT), 4, 2) || '-' || substr(CAST(m."Save time" AS TEXT), 1, 2) <= ?)
       `;
      params = [f1Start, f1End, f2Start, f2End, f1Start, f1End];
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="consulta_geral_completa.csv"');

    let isFirst = true;
    let keys = [];
    let offset = 0;
    const limit = 10000;

    const fetchNextBatch = () => {
      const paginatedQuery = `${baseQuery} ORDER BY m."Save time" DESC LIMIT ? OFFSET ?`;
      const batchParams = [...params, limit, offset];

      db.all(paginatedQuery, batchParams, (err, rows) => {
        if (err) {
          console.error("Geral Download batch error:", err);
          return res.end();
        }

        if (!rows || rows.length === 0) {
          return res.end();
        }

        for (const rowData of rows) {
          let opMatch = null;
          if (rowData["Meter Number"]) opMatch = opMap.get(String(rowData["Meter Number"]).toUpperCase());
          if (!opMatch && rowData["ID Mark"]) opMatch = opMap.get(String(rowData["ID Mark"]).toUpperCase());

          const finalObj = { ...(opMatch || {}), ...rowData };

          if (isFirst) {
            const allKeys = Object.keys(finalObj);
            keys = requestedCols ? requestedCols : allKeys;
            if (keys.length === 0) keys = allKeys;

            const displayHeaders = requestedLabels && requestedLabels.length === keys.length ? requestedLabels : keys;
            res.write('\uFEFF' + displayHeaders.map(k => '"' + String(k).replace(/"/g, '""') + '"').join(';') + '\n');
            isFirst = false;
          }

          const line = keys.map(key => {
            let v = finalObj[key];
            if (v === null || v === undefined || v === "") return '""';

            let formattedValue = String(v);
            const excludedKeys = ["ID Mark", "Meter Number", "composite_id", "bancada_id", "LACRE", "LOTE PRODUTO", "COD. LACRE", "SEQ. LOTE", "COD. INMETRO", "LOTE INMETRO", "Meter Position", "Save time", "Data/Hora Original", "timestamp", "sync_at", "DATA VINCULO"];

            if (!excludedKeys.includes(key)) {
              if (typeof v === "number" || (!isNaN(Number(v)) && String(v).trim() !== "")) {
                formattedValue = Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
              }
            }

            if (key === "DATA VINCULO" || key === "Data Produção") {
              const s = String(v).trim();
              if (!/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
                try {
                  if (s.includes(",")) formattedValue = s.split(",")[0].trim();
                  else {
                    const d = new Date(s);
                    if (!isNaN(d.getTime())) formattedValue = d.toLocaleDateString("pt-BR");
                  }
                } catch (e) { }
              }
            }

            if (key === "Error conclusion" || key === "Final conclusion") {
              formattedValue = String(v);
            }

            return '"' + formattedValue.replace(/"/g, '""') + '"';
          }).join(';');

          res.write(line + '\n');
        }

        if (rows.length < limit) {
          res.end();
        } else {
          offset += limit;
          fetchNextBatch();
        }
      });
    };

    fetchNextBatch();

  } catch (error) {
    console.error("Geral Download error:", error);
    if (!res.headersSent) res.status(500).send("Erro ao gerar download");
  }
});

app.post('/api/query-inspecao-batch', async (req, res) => {
  const { serials } = req.body;
  if (!serials || !Array.isArray(serials) || serials.length === 0) {
    return res.status(400).json({ error: "Seriais inválidos ou vazios" });
  }

  const originalSerials = [...new Set(serials.filter(s => typeof s === 'string' && s.trim() !== '').map(s => s.trim().toUpperCase()))];

  // Remove duplicatas e vazios (base serials)
  const uniqueSerials = [...new Set(originalSerials.map(s => {
    let clean = s;
    if (clean.endsWith('-I') || clean.endsWith('_I')) {
      clean = clean.slice(0, -2);
    }
    return clean;
  }))];

  if (uniqueSerials.length === 0) {
    return res.status(400).json({ error: "Nenhum serial válido fornecido" });
  }

  // Gerar as variações de -I e _I para cada serial base
  const searchList = [];
  uniqueSerials.forEach(s => {
    searchList.push(s); // Inclui o serial original para resgatar dados completos (ex: fluxo, perda de carga)
    searchList.push(`${s}-I`);
    searchList.push(`${s}_I`);
  });

  const chunkSize = 500;
  const allResults = [];

  try {
    for (let i = 0; i < searchList.length; i += chunkSize) {
      const chunk = searchList.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => '?').join(',');

      const rows = await new Promise((resolve, reject) => {
        const query = `
          SELECT m.*, o.*
          FROM global_uniao_mat m
          LEFT JOIN op_records o ON m."Meter Number" = o."Lote" OR m."ID Mark" = o."Lote"
          WHERE m."Meter Number" IN (${placeholders}) 
             OR m."ID Mark" IN (${placeholders})
             OR m."LACRE" IN (${placeholders})
             OR m."COD. LACRE" IN (${placeholders})
        `;
        db.all(query, [...chunk, ...chunk, ...chunk, ...chunk], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      allResults.push(...rows);
    }

    const uniqueMap = new Map(); // Mapa de BASE_SERIAL -> { data: rowData, hasISuffix: boolean }

    allResults.forEach(rowData => {
      const mn = String(rowData["Meter Number"] || "").toUpperCase();
      const idm = String(rowData["ID Mark"] || "").toUpperCase();

      let isI = mn.endsWith("-I") || mn.endsWith("_I") || idm.endsWith("-I") || idm.endsWith("_I");

      let baseMN = mn;
      if (baseMN.endsWith("-I") || baseMN.endsWith("_I")) baseMN = baseMN.slice(0, -2);

      let baseIDM = idm;
      if (baseIDM.endsWith("-I") || baseIDM.endsWith("_I")) baseIDM = baseIDM.slice(0, -2);

      // Só considerar se o serial base extraído estiver na nossa lista original solicitada
      if (!uniqueSerials.some(s => {
        const upperS = s.toUpperCase();
        return upperS === baseMN || upperS === baseIDM;
      })) return;

      const baseSerial = baseMN || baseIDM;
      if (!baseSerial) return;

      if (!uniqueMap.has(baseSerial)) {
        uniqueMap.set(baseSerial, { data: rowData, hasISuffix: isI });
      } else {
        const existingInfo = uniqueMap.get(baseSerial);
        const existing = existingInfo.data;
        const existingTime = String(existing["Save time"] || "");
        const newTime = String(rowData["Save time"] || "");

        let merged;
        if (newTime > existingTime) {
          merged = { ...rowData };
          for (const key in existing) {
            if (merged[key] === null || merged[key] === undefined || merged[key] === '' || merged[key] === '-') {
              merged[key] = existing[key];
            }
          }
        } else {
          merged = { ...existing };
          for (const key in rowData) {
            if (merged[key] === null || merged[key] === undefined || merged[key] === '' || merged[key] === '-') {
              merged[key] = rowData[key];
            }
          }
        }
        uniqueMap.set(baseSerial, { data: merged, hasISuffix: existingInfo.hasISuffix || isI });
      }
    });

    const finalData = [];
    const foundSerials = new Set();

    for (const [baseSerial, info] of uniqueMap.entries()) {
      if (!info.hasISuffix) continue; // Pula os que não têm identificação -I ou _I

      const rowData = info.data;

      // Filtro de aprovados no final conclusion
      const conclusion = String(rowData["Final conclusion"] || rowData["Error conclusion"] || "").toUpperCase();
      if (!(conclusion.includes("OK") || conclusion.includes("APROVADO"))) {
        continue; // Pula os reprovados ou sem conclusão
      }

      // Força a exibição com -I se não estiver
      if (rowData["Meter Number"] && !rowData["Meter Number"].endsWith("-I") && !rowData["Meter Number"].endsWith("_I")) {
        rowData["Meter Number"] += "-I";
      }
      if (rowData["ID Mark"] && !rowData["ID Mark"].endsWith("-I") && !rowData["ID Mark"].endsWith("_I")) {
        rowData["ID Mark"] += "-I";
      }

      rowData.id = `${rowData.bancada_id}_${rowData["ID Mark"]}`;
      finalData.push(rowData);
      foundSerials.add(baseSerial.toUpperCase());
    }

    const notFound = originalSerials.filter(original => {
      // Se a busca original NÃO tinha -I ou _I, não queremos mostrar nos faltantes
      if (!original.endsWith("-I") && !original.endsWith("_I")) return false;

      // Se a busca Tinha -I ou _I, checamos se o serial base foi encontrado
      const base = original.endsWith("-I") || original.endsWith("_I") ? original.slice(0, -2) : original;
      return !foundSerials.has(base);
    });

    res.json({ results: finalData, notFound });
  } catch (error) {
    console.error("Inspecao Batch query error:", error);
    res.status(500).json({ error: "Erro ao consultar seriais" });
  }
});
// --- EMBALAGEM ENDPOINTS ---

app.get('/api/embalagem/dashboard', (req, res) => {
  const { date, op } = req.query;
  const whereClauses = [];
  const params = [];

  if (date && String(date).trim() !== '' && String(date).trim() !== 'all') {
    const rawDate = String(date).trim();
    // Aceita tanto DD/MM/YYYY quanto YYYY-MM-DD
    const brDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate.split('-').reverse().join('/')
      : rawDate;
    whereClauses.push('data_embalagem = ?');
    params.push(brDate);
  }

  if (op && String(op).trim() !== '' && String(op).trim() !== 'all') {
    whereClauses.push('op_num = ?');
    params.push(String(op).trim());
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const query = `
    SELECT 
      op_num, 
      modelo,
      SUM(CASE WHEN is_valido != 0 THEN 1 ELSE 0 END) as total_embalados,
      SUM(CASE WHEN is_valido = 0 THEN 1 ELSE 0 END) as total_nao_conforme,
      MAX(data_embalagem) as last_embalagem
    FROM embalagem_records
    ${whereSql}
    GROUP BY op_num, modelo
  `;
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/embalagem/op/:id', (req, res) => {
  const opId = req.params.id;
  const query = `
    WITH LatestLacre AS (
      SELECT 
        TRIM(v_max."LOTE PRODUTO") AS "LOTE PRODUTO",
        v_max."LACRE",
        v_max."LOTE INMETRO"
      FROM (
        SELECT TRIM("LOTE PRODUTO") AS trimmed_lote, MAX(_rowid_) as max_row
        FROM vinculo_lacre
        WHERE "LOTE PRODUTO" IS NOT NULL AND TRIM("LOTE PRODUTO") != ''
        GROUP BY TRIM("LOTE PRODUTO")
      ) mm
      JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
    ),
    LatestByLacre AS (
      SELECT 
        TRIM(v_max."LACRE") AS match_lacre,
        v_max."LACRE",
        v_max."LOTE INMETRO"
      FROM (
        SELECT TRIM("LACRE") as trimmed_lacre, MAX(_rowid_) as max_row
        FROM vinculo_lacre
        WHERE "LACRE" IS NOT NULL AND TRIM("LACRE") != ''
        GROUP BY TRIM("LACRE")
      ) mm
      JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
    )
    SELECT 
      e.*, 
      COALESCE(
        NULLIF(TRIM(e.status_final), ''),
        (SELECT u."Final conclusion" FROM global_uniao_mat u WHERE TRIM(u."Meter Number") = TRIM(e.serial_fisico) ORDER BY u."Save time" DESC LIMIT 1),
        ''
      ) AS status_final,
      COALESCE(
        NULLIF(TRIM(e.status_error), ''),
        (SELECT u."Error conclusion" FROM global_uniao_mat u WHERE TRIM(u."Meter Number") = TRIM(e.serial_fisico) ORDER BY u."Save time" DESC LIMIT 1),
        ''
      ) AS status_error,
      COALESCE(
        NULLIF(TRIM(e.status_wme), ''),
        (SELECT u."WME conclusion" FROM global_uniao_mat u WHERE TRIM(u."Meter Number") = TRIM(e.serial_fisico) ORDER BY u."Save time" DESC LIMIT 1),
        ''
      ) AS status_wme,
      COALESCE(v1."LACRE", v2."LACRE", e.lacre) AS lacre,
      COALESCE(v1."LOTE INMETRO", v2."LOTE INMETRO", e.inmetro) AS inmetro
    FROM embalagem_records e
    LEFT JOIN LatestLacre v1 ON TRIM(e.serial_fisico) = v1."LOTE PRODUTO"
    LEFT JOIN LatestByLacre v2 ON TRIM(e.lacre) = v2.match_lacre
    WHERE e.op_num = ?
  `;
  db.all(query, [opId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/embalagem/scan', (req, res) => {
  const {
    opNum, modelo, serialFisico, serialEmbalagem,
    dataEmbalagem, horaEmbalagem, isValido,
    naoConformeTexto, statusFinal, statusError, statusWme, lacre, inmetro
  } = req.body;

  if (!serialFisico || !opNum) {
    return res.status(400).json({ error: "Serial físico e OP são obrigatórios." });
  }

  const queryUpsert = `
    INSERT OR REPLACE INTO embalagem_records 
    (serial_fisico, op_num, modelo, serial_embalagem, data_embalagem, hora_embalagem, is_valido, nao_conforme_texto, status_final, status_error, status_wme, lacre, inmetro) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.serialize(() => {
    db.run("BEGIN TRANSACTION");

    db.run(queryUpsert, [
      serialFisico, opNum, modelo || "", serialEmbalagem || "", dataEmbalagem, horaEmbalagem,
      isValido ? 1 : 0, naoConformeTexto || "", statusFinal || "", statusError || "", statusWme || "", lacre || "", inmetro || ""
    ]);

    if (!isValido) {
      const queryHistory = `
        INSERT INTO embalagem_history (serial_fisico, op_num, serial_embalagem, data_ocorrencia, hora_ocorrencia, nao_conforme_texto)
        VALUES (?, ?, ?, ?, ?, ?)
      `;
      db.run(queryHistory, [serialFisico, opNum, serialEmbalagem || "", dataEmbalagem, horaEmbalagem, naoConformeTexto || ""]);
    }

    db.run("COMMIT", (err) => {
      if (err) return res.status(500).json({ error: err.message });
      bumpDataVersion(`Embalagem OP ${opNum}`);
      res.json({ success: true });
    });
  });
});

// Garantir tabela de auditoria de exclusões da Embalagem
db.run(`CREATE TABLE IF NOT EXISTS embalagem_deletions_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  serial_fisico TEXT,
  op_num TEXT,
  is_valido INTEGER,
  nao_conforme_texto TEXT,
  deleted_by_admin TEXT,
  motivo TEXT,
  deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// Excluir registro de bipagem da Embalagem mediante autorização obrigatória de usuário ADM
app.post('/api/embalagem/delete', (req, res) => {
  const { serialFisico, opNum, adminUsername, adminPassword, motivo } = req.body || {};

  const cleanSerial = String(serialFisico || '').trim();
  const cleanOp = String(opNum || '').trim();
  const cleanAdminUser = String(adminUsername || '').trim();
  const cleanAdminPass = String(adminPassword || '');
  const cleanMotivo = String(motivo || '').trim();

  if (!cleanSerial) {
    return res.status(400).json({ error: "Número de série é obrigatório para exclusão." });
  }
  if (!cleanAdminUser || !cleanAdminPass) {
    return res.status(400).json({ error: "Informe o usuário e a senha de um administrador (ADM)." });
  }

  db.get(
    `SELECT username, role FROM usuarios WHERE UPPER(TRIM(username)) = UPPER(TRIM(?)) AND password = ? AND UPPER(TRIM(role)) = 'ADMIN'`,
    [cleanAdminUser, cleanAdminPass],
    (authErr, adminRow) => {
      if (authErr) {
        return res.status(500).json({ error: authErr.message });
      }
      if (!adminRow) {
        return res.status(403).json({
          error: "Autorização negada: usuário/senha inválidos ou sem permissão de Administrador (ADM)."
        });
      }

      const selectSql = cleanOp
        ? `SELECT * FROM embalagem_records WHERE UPPER(TRIM(serial_fisico)) = UPPER(TRIM(?)) AND op_num = ? LIMIT 1`
        : `SELECT * FROM embalagem_records WHERE UPPER(TRIM(serial_fisico)) = UPPER(TRIM(?)) LIMIT 1`;
      const selectParams = cleanOp ? [cleanSerial, cleanOp] : [cleanSerial];

      db.get(selectSql, selectParams, (findErr, existingRow) => {
        if (findErr) {
          return res.status(500).json({ error: findErr.message });
        }
        if (!existingRow) {
          return res.status(404).json({ error: "Registro de embalagem não encontrado." });
        }

        const targetOp = existingRow.op_num || cleanOp;

        db.serialize(() => {
          db.run("BEGIN TRANSACTION");

          db.run(
            `DELETE FROM embalagem_records WHERE UPPER(TRIM(serial_fisico)) = UPPER(TRIM(?)) AND (? = '' OR op_num = ?)`,
            [existingRow.serial_fisico, targetOp, targetOp]
          );

          db.run(
            `DELETE FROM embalagem_history WHERE UPPER(TRIM(serial_fisico)) = UPPER(TRIM(?)) AND (? = '' OR op_num = ?)`,
            [existingRow.serial_fisico, targetOp, targetOp]
          );

          db.run(
            `INSERT INTO embalagem_deletions_log (serial_fisico, op_num, is_valido, nao_conforme_texto, deleted_by_admin, motivo)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              existingRow.serial_fisico,
              targetOp,
              existingRow.is_valido ?? 0,
              existingRow.nao_conforme_texto || "",
              adminRow.username,
              cleanMotivo || "Exclusão autorizada via tela Embalagem"
            ]
          );

          db.run("COMMIT", (commitErr) => {
            if (commitErr) {
              db.run("ROLLBACK", () => {});
              return res.status(500).json({ error: commitErr.message });
            }
            bumpDataVersion(`Exclusão Embalagem OP ${targetOp} (${existingRow.serial_fisico}) por ${adminRow.username}`);
            console.log(`[EMBALAGEM] Registro ${existingRow.serial_fisico} (OP ${targetOp}) excluído pelo ADM ${adminRow.username}. Motivo: ${cleanMotivo || '-'}`);
            res.json({
              success: true,
              deletedSerial: existingRow.serial_fisico,
              opNum: targetOp,
              authorizedBy: adminRow.username
            });
          });
        });
      });
    }
  );
});

// ==========================================
// API Endpoints para Embalagem Inspeção (NQA)
// ==========================================

// 1. Listar modelos disponíveis
app.get('/api/inspecoes/modelos', (req, res) => {
  db.all(`SELECT DISTINCT "Descrição do Produto" as modelo FROM op_records WHERE "Descrição do Produto" IS NOT NULL AND "Descrição do Produto" != ''`, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows.map(r => r.modelo));
  });
});

// 2. Listar OPs por modelo
app.get('/api/inspecoes/ops', (req, res) => {
  const { modelo } = req.query;
  if (!modelo) return res.status(400).json({ error: "Modelo é obrigatório" });

  db.all(`
    SELECT "N° OP" as op_num, COUNT(Lote) as total_qty 
    FROM op_records
    WHERE "Descrição do Produto" = ?
    GROUP BY "N° OP"
  `, [modelo], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// 3. Criar nova inspeção
app.post('/api/inspecoes', (req, res) => {
  const { modelo, ops_list, total_qty, letra_nqa, amostra_nqa } = req.body;
  if (!modelo || !ops_list || ops_list.length === 0) return res.status(400).json({ error: "Dados inválidos" });

  db.run(`INSERT INTO inspecoes (modelo, ops_list, total_qty, letra_nqa, amostra_nqa) VALUES (?, ?, ?, ?, ?)`,
    [modelo, JSON.stringify(ops_list), total_qty, letra_nqa, amostra_nqa],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, id: this.lastID });
    }
  );
});

// 4. Listar inspeções com histórico completo e métricas agregadas (estilo tela de OP)
app.get('/api/inspecoes', (req, res) => {
  const query = `
    SELECT 
      i.*,
      (SELECT COUNT(*) FROM inspecoes_pallets ip WHERE ip.inspecao_id = i.id AND (ip.tipo_inspecao = 'ensaio' OR ip.tipo_inspecao IS NULL)) as pallets_ensaio_count,
      (SELECT COUNT(*) FROM inspecoes_pallets ip WHERE ip.inspecao_id = i.id AND ip.tipo_inspecao = 'estanqueidade') as pallets_estanqueidade_count,
      (SELECT COUNT(*) FROM inspecoes_medidores im WHERE im.inspecao_id = i.id) as medidores_total,
      (SELECT COUNT(*) FROM inspecoes_medidores im WHERE im.inspecao_id = i.id AND (im.test_status = 'Testado OK' OR im.test_status = 'Recolocado')) as medidores_ensaiados,
      (SELECT COUNT(*) FROM inspecoes_medidores im WHERE im.inspecao_id = i.id AND im.test_status = 'Recolocado') as medidores_recolocados
    FROM inspecoes i
    ORDER BY i.id DESC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const list = rows || [];
    list.forEach(r => {
      try { r.ops_list = JSON.parse(r.ops_list); } catch (e) { r.ops_list = []; }

      const total = Number(r.medidores_total || 0);
      const recolocados = Number(r.medidores_recolocados || 0);
      const ensaiados = Number(r.medidores_ensaiados || 0);
      const pEnsaio = Number(r.pallets_ensaio_count || 0);
      const pEstanq = Number(r.pallets_estanqueidade_count || 0);

      if (total > 0 && recolocados >= total) {
        r.status_calc = 'Concluída';
      } else if (recolocados > 0 || ensaiados > 0 || pEnsaio > 0 || pEstanq > 0) {
        r.status_calc = 'Em Andamento';
      } else {
        r.status_calc = 'Agendada';
      }
    });
    res.json(list);
  });
});

// Excluir inspeção
app.delete('/api/inspecoes/:id', (req, res) => {
  const id = req.params.id;
  db.serialize(() => {
    db.run(`DELETE FROM inspecoes_medidores WHERE inspecao_id = ?`, [id]);
    db.run(`DELETE FROM inspecoes_pallets WHERE inspecao_id = ?`, [id]);
    db.run(`DELETE FROM inspecoes WHERE id = ?`, [id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, message: "Inspeção excluída com sucesso" });
    });
  });
});

// Limpar todas as inspeções de teste e resetar contador para #1
app.post('/api/inspecoes/reset-testes', (req, res) => {
  const { senha } = req.body || {};
  const s = String(senha || '').trim().toUpperCase();
  if (!s || !["ADM", "LIDER", "FABIO", "2444"].includes(s)) {
    return res.status(403).json({ error: "Senha de administrador incorreta" });
  }
  db.serialize(() => {
    db.run(`DELETE FROM inspecoes_medidores`);
    db.run(`DELETE FROM inspecoes_pallets`);
    db.run(`DELETE FROM inspecoes`);
    db.run(`DELETE FROM sqlite_sequence WHERE name IN ('inspecoes', 'inspecoes_pallets', 'inspecoes_medidores')`, (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, message: "Inspeções de teste limpas com sucesso. A próxima inspeção será a #1." });
    });
  });
});

// 5. Obter detalhes da inspeção + status atual dos ensaios com "-I" (BUSCA INDEXADA DIRETA)
app.get('/api/inspecoes/:id', (req, res) => {
  db.get(`SELECT * FROM inspecoes WHERE id = ?`, [req.params.id], (err, inspecao) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!inspecao) return res.status(404).json({ error: "Inspeção não encontrada" });
    try { inspecao.ops_list = JSON.parse(inspecao.ops_list); } catch (e) { inspecao.ops_list = []; }

    db.all(`SELECT * FROM inspecoes_pallets WHERE inspecao_id = ?`, [inspecao.id], (err, pallets) => {
      if (err) return res.status(500).json({ error: err.message });

      db.all(`SELECT id, inspecao_id, serial_number, caixa_qr, pallet_qr, test_status, tipo_inspecao, estanqueidade_ok, estanqueidade_data, recolocado_em FROM inspecoes_medidores WHERE inspecao_id = ?`, [inspecao.id], (err, medidores) => {
        if (err) return res.status(500).json({ error: err.message });

        // Seriais que estão aguardando ensaio
        const serialsToVerify = medidores
          .filter(m => (m.tipo_inspecao === 'ensaio' || !m.tipo_inspecao) && m.test_status === 'Aguardando Ensaio')
          .map(m => m.serial_number);

        if (serialsToVerify.length > 0) {
          // Busca indexada direta na coluna "Meter Number" via idx_data_meter (leva ~4ms)
          const searchSerials = [];
          serialsToVerify.forEach(s => {
            searchSerials.push(s + '-I');
            searchSerials.push(s + '_I');
          });
          const placeholders = searchSerials.map(() => '?').join(',');
          const checkQuery = `
            SELECT "Meter Number", "Final conclusion"
            FROM data 
            WHERE "Meter Number" IN (${placeholders})
          `;

          db.all(checkQuery, searchSerials, (err, testRows) => {
            if (!err && testRows && testRows.length > 0) {
              const approvedCleanSerials = new Set();
              testRows.forEach(row => {
                const concl = String(row["Final conclusion"] || '').trim().toUpperCase();
                if (concl === 'OK' || concl === 'PASSED') {
                  const raw = String(row["Meter Number"] || '');
                  const cleanSerial = raw.replace(/-I$/i, '').replace(/_I$/i, '').trim();
                  approvedCleanSerials.add(cleanSerial);
                  approvedCleanSerials.add(raw);
                }
              });

              if (approvedCleanSerials.size > 0) {
                const approvedArr = Array.from(approvedCleanSerials);
                const appPlaceholders = approvedArr.map(() => '?').join(',');
                db.run(
                  `UPDATE inspecoes_medidores 
                   SET test_status = 'Testado OK' 
                   WHERE inspecao_id = ? 
                     AND serial_number IN (${appPlaceholders}) 
                     AND (tipo_inspecao = 'ensaio' OR tipo_inspecao IS NULL) 
                     AND test_status != 'Recolocado'`,
                  [inspecao.id, ...approvedArr],
                  () => {
                    medidores.forEach(memMeter => {
                      if (approvedCleanSerials.has(memMeter.serial_number) && (memMeter.tipo_inspecao === 'ensaio' || !memMeter.tipo_inspecao) && memMeter.test_status !== 'Recolocado') {
                        memMeter.test_status = 'Testado OK';
                      }
                    });
                    res.json({ inspecao, pallets, medidores });
                  }
                );
                return;
              }
            }
            res.json({ inspecao, pallets, medidores });
          });
        } else {
          res.json({ inspecao, pallets, medidores });
        }
      });
    });
  });
});

// 6. Buscar pallets montados na tela de OP para as OPs da inspeção
app.get('/api/inspecoes/:id/pallets-op', (req, res) => {
  db.get(`SELECT ops_list FROM inspecoes WHERE id = ?`, [req.params.id], (err, inspecao) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!inspecao) return res.status(404).json({ error: "Inspeção não encontrada" });

    let ops = [];
    try { ops = JSON.parse(inspecao.ops_list); } catch (e) { ops = []; }
    if (ops.length === 0) return res.json([]);

    const opPlaceholders = ops.map(() => '?').join(',');

    // 1. Buscar pallets salvos na tabela pallet_reads
    db.all(`
      SELECT op_num, pallet_index, COUNT(*) as total_medidores, GROUP_CONCAT(serial_number, ';') as seriais_concat
      FROM pallet_reads
      WHERE op_num IN (${opPlaceholders})
      GROUP BY op_num, pallet_index
      ORDER BY op_num ASC, pallet_index ASC
    `, ops, (err, palletReadRows) => {
      if (err) return res.status(500).json({ error: err.message });

      // 2. Buscar como cada pallet ou serial já foi alocado nesta inspeção
      db.all(`SELECT id, pallet_qr, tipo_inspecao, op_num, pallet_index FROM inspecoes_pallets WHERE inspecao_id = ?`, [req.params.id], (err, alocados) => {
        if (err) return res.status(500).json({ error: err.message });

        const alocadosList = alocados || [];

        // Montar resultado estruturado
        const resultPallets = (palletReadRows || []).map(row => {
          const seriais = (row.seriais_concat || '').split(';').map(s => s.trim()).filter(Boolean);
          const palletQr = seriais.join(';');

          // Checar alocação por pallet_index/op_num ou pelo QR
          const alocEnsaio = alocadosList.some(a =>
            (a.tipo_inspecao === 'ensaio' || !a.tipo_inspecao) &&
            ((String(a.op_num) === String(row.op_num) && Number(a.pallet_index) === Number(row.pallet_index)) || a.pallet_qr === palletQr)
          );
          const alocEstanqueidade = alocadosList.some(a =>
            a.tipo_inspecao === 'estanqueidade' &&
            ((String(a.op_num) === String(row.op_num) && Number(a.pallet_index) === Number(row.pallet_index)) || a.pallet_qr === palletQr)
          );

          let alocadoTipo = null;
          if (alocEnsaio && alocEstanqueidade) alocadoTipo = 'ambos';
          else if (alocEnsaio) alocadoTipo = 'ensaio';
          else if (alocEstanqueidade) alocadoTipo = 'estanqueidade';

          return {
            op_num: String(row.op_num),
            pallet_index: Number(row.pallet_index),
            label: `OP ${row.op_num} - Pallet ${row.pallet_index}`,
            total_medidores: seriais.length,
            seriais,
            pallet_qr: palletQr,
            alocado_tipo: alocadoTipo
          };
        });

        // Se para alguma OP não houver registros em pallet_reads, gerar pallets a partir de op_records
        const opsComPallet = new Set(resultPallets.map(p => p.op_num));
        const opsFaltantes = ops.filter(op => !opsComPallet.has(String(op)));

        if (opsFaltantes.length > 0) {
          const faltantesPlaceholders = opsFaltantes.map(() => '?').join(',');
          db.all(`
            SELECT "N° OP" as op_num, Lote as serial_num
            FROM op_records
            WHERE "N° OP" IN (${faltantesPlaceholders}) AND Lote IS NOT NULL AND Lote != ''
            ORDER BY "N° OP" ASC, rowid ASC
          `, opsFaltantes, (err, opRecRows) => {
            if (!err && opRecRows) {
              const grouped = {};
              opRecRows.forEach(r => {
                const op = String(r.op_num);
                const sn = r.Lote || r.serial_num;
                if (!sn) return;
                if (!grouped[op]) grouped[op] = [];
                grouped[op].push(sn);
              });

              Object.entries(grouped).forEach(([op, allSerials]) => {
                const PALLET_SIZE = 120;
                for (let i = 0; i < allSerials.length; i += PALLET_SIZE) {
                  const chunk = allSerials.slice(i, i + PALLET_SIZE);
                  const pIdx = Math.floor(i / PALLET_SIZE) + 1;
                  const palletQr = chunk.join(';');

                  const alocEnsaio = alocadosList.some(a =>
                    (a.tipo_inspecao === 'ensaio' || !a.tipo_inspecao) &&
                    ((String(a.op_num) === op && Number(a.pallet_index) === pIdx) || a.pallet_qr === palletQr)
                  );
                  const alocEstanqueidade = alocadosList.some(a =>
                    a.tipo_inspecao === 'estanqueidade' &&
                    ((String(a.op_num) === op && Number(a.pallet_index) === pIdx) || a.pallet_qr === palletQr)
                  );

                  let alocadoTipo = null;
                  if (alocEnsaio && alocEstanqueidade) alocadoTipo = 'ambos';
                  else if (alocEnsaio) alocadoTipo = 'ensaio';
                  else if (alocEstanqueidade) alocadoTipo = 'estanqueidade';

                  resultPallets.push({
                    op_num: op,
                    pallet_index: pIdx,
                    label: `OP ${op} - Pallet ${pIdx}`,
                    total_medidores: chunk.length,
                    seriais: chunk,
                    pallet_qr: palletQr,
                    alocado_tipo: alocadoTipo
                  });
                }
              });
            }
            res.json(resultPallets);
          });
        } else {
          res.json(resultPallets);
        }
      });
    });
  });
});

// 7. Validar e salvar pallet (Separação QR com diferenciação Ensaio / Estanqueidade)
app.post('/api/inspecoes/:id/pallet', (req, res) => {
  const { pallet_qr, tipo_inspecao = 'ensaio', op_num = null, pallet_index = null, override_password = null } = req.body;
  if (!pallet_qr) return res.status(400).json({ error: "QR Code do Pallet inválido" });

  const tipo = (tipo_inspecao === 'estanqueidade') ? 'estanqueidade' : 'ensaio';
  const outroTipo = (tipo === 'ensaio') ? 'estanqueidade' : 'ensaio';

  db.get(`SELECT ops_list FROM inspecoes WHERE id = ?`, [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: "Inspeção não encontrada" });

    let ops = [];
    try { ops = JSON.parse(row.ops_list); } catch (e) { return res.status(500).json({ error: "Ops list invalid" }); }

    // Parse serials
    const serials = pallet_qr.split(';').map(s => s.trim()).filter(s => s);
    if (serials.length === 0) return res.status(400).json({ error: "Nenhum serial encontrado no QR Code" });

    // Checar se já foi adicionado exatamente neste mesmo tipo de inspeção
    db.get(`SELECT id FROM inspecoes_pallets WHERE inspecao_id = ? AND pallet_qr = ? AND tipo_inspecao = ?`, [req.params.id, pallet_qr, tipo], (err, dup) => {
      if (err) return res.status(500).json({ error: err.message });
      if (dup) {
        return res.status(400).json({ error: `Este pallet já foi separado para a ${tipo === 'ensaio' ? 'Inspeção de Ensaio' : 'Inspeção de Estanqueidade'}!` });
      }

      // REGRA DE OURO: Checar se o pallet (ou algum serial) já está alocado no OUTRO tipo de inspeção
      db.all(`SELECT serial_number FROM inspecoes_medidores WHERE inspecao_id = ? AND tipo_inspecao = ?`, [req.params.id, outroTipo], (err, otherMeters) => {
        if (err) return res.status(500).json({ error: err.message });

        const otherSerialsSet = new Set((otherMeters || []).map(m => m.serial_number));
        const conflictingSerials = serials.filter(s => otherSerialsSet.has(s));

        // Se houver conflito, verificar senha de supervisor
        if (conflictingSerials.length > 0) {
          const validPasswords = ['ADM', 'LIDER', 'FABIO', '2444', 'LUISA@2017'];
          const passedPassword = String(override_password || '').trim().toUpperCase();

          if (!validPasswords.includes(passedPassword)) {
            return res.status(403).json({
              error: `Regra NQA: Os pallets de Inspeção de Ensaio e Estanqueidade devem ser distintos (${conflictingSerials.length} medidores já estão em ${outroTipo === 'ensaio' ? 'Ensaio' : 'Estanqueidade'}).`,
              requires_password: true,
              conflicting_count: conflictingSerials.length
            });
          }
        }

        // Validar se medidores pertencem às OPs da inspeção
        const placeholders = serials.map(() => '?').join(',');
        const opPlaceholders = ops.map(() => '?').join(',');

        db.all(`SELECT DISTINCT Lote FROM op_records WHERE "N° OP" IN (${opPlaceholders}) AND Lote IN (${placeholders})`, [...ops, ...serials], (err, validRows) => {
          if (err) return res.status(500).json({ error: err.message });

          const validSerials = validRows.map(r => r.Lote);
          const invalidSerials = serials.filter(s => !validSerials.includes(s));

          // Se a OP usa outro campo ou se não achou em op_records, aceita se os seriais forem válidos
          if (validSerials.length === 0 && serials.length > 0) {
            // fallback: aceita se pertencer à OP via pallet_reads
          } else if (invalidSerials.length > 0 && validSerials.length > 0) {
            return res.status(400).json({
              error: "Divergência: Alguns medidores não pertencem às OPs selecionadas",
              invalid: invalidSerials
            });
          }

          db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            db.run(`INSERT INTO inspecoes_pallets (inspecao_id, pallet_qr, seriais_json, tipo_inspecao, op_num, pallet_index, status) VALUES (?, ?, ?, ?, ?, ?, 'Aberto')`,
              [req.params.id, pallet_qr, JSON.stringify(serials), tipo, op_num, pallet_index]);

            const initialTestStatus = (tipo === 'ensaio') ? 'Aguardando Ensaio' : 'Aguardando Estanqueidade';
            const stmt = db.prepare(`INSERT INTO inspecoes_medidores (inspecao_id, serial_number, pallet_qr, tipo_inspecao, test_status, estanqueidade_ok) VALUES (?, ?, ?, ?, ?, 0)`);
            serials.forEach(s => stmt.run([req.params.id, s, pallet_qr, tipo, initialTestStatus]));
            stmt.finalize();

            db.run('COMMIT', (err) => {
              if (err) return res.status(500).json({ error: err.message });
              res.json({ success: true, count: serials.length, tipo });
            });
          });
        });
      });
    });
  });
});

// 8. Remover pallet da inspeção
app.delete('/api/inspecoes/:id/pallet/:palletId', (req, res) => {
  db.get(`SELECT * FROM inspecoes_pallets WHERE id = ? AND inspecao_id = ?`, [req.params.palletId, req.params.id], (err, pal) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!pal) return res.status(404).json({ error: "Pallet não encontrado nesta inspeção" });

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      db.run(`DELETE FROM inspecoes_medidores WHERE inspecao_id = ? AND pallet_qr = ? AND tipo_inspecao = ?`, [req.params.id, pal.pallet_qr, pal.tipo_inspecao]);
      db.run(`DELETE FROM inspecoes_pallets WHERE id = ?`, [pal.id]);
      db.run('COMMIT', (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: "Pallet removido com sucesso" });
      });
    });
  });
});

// 9. Atualizar status de Inspeção de Estanqueidade (individual ou lote)
app.post('/api/inspecoes/:id/estanqueidade', (req, res) => {
  const { serial_numbers, ok } = req.body;
  if (!Array.isArray(serial_numbers) || serial_numbers.length === 0) {
    return res.status(400).json({ error: "Nenhum medidor informado" });
  }

  const isOk = ok ? 1 : 0;
  const dataInspecao = ok ? new Date().toLocaleString('pt-BR') : null;
  const newTestStatus = ok ? 'Testado OK' : 'Aguardando Estanqueidade';

  const placeholders = serial_numbers.map(() => '?').join(',');
  const query = `
    UPDATE inspecoes_medidores 
    SET estanqueidade_ok = ?, estanqueidade_data = ?, test_status = ? 
    WHERE inspecao_id = ? AND tipo_inspecao = 'estanqueidade' AND serial_number IN (${placeholders})
  `;

  db.run(query, [isOk, dataInspecao, newTestStatus, req.params.id, ...serial_numbers], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, updated: this.changes, data_inspecao: dataInspecao });
  });
});

// 10. Recolocação: Conferência da etiqueta da caixa com o medidor físico
app.post('/api/inspecoes/:id/caixa', (req, res) => {
  const { serial_number, caixa_qr, tipo_inspecao } = req.body;
  if (!serial_number || !caixa_qr) return res.status(400).json({ error: "Dados inválidos: informe o código da caixa e do medidor físico" });

  const cleanSerial = String(serial_number).trim().replace(/-I$/i, '').replace(/_I$/i, '').toUpperCase();
  const cleanCaixa = String(caixa_qr).trim().replace(/-I$/i, '').replace(/_I$/i, '').toUpperCase();

  // Conferência obrigatória: O número da caixa e do medidor físico devem ser idênticos (mesmo número original)
  if (cleanSerial !== cleanCaixa) {
    return res.status(400).json({
      error: `Divergência na conferência! O código da caixa (${cleanCaixa}) não corresponde ao medidor físico (${cleanSerial}).`
    });
  }

  // Localizar o medidor na inspeção (busca exata ou sem sufixo -I)
  let query = `SELECT * FROM inspecoes_medidores WHERE inspecao_id = ? AND (UPPER(serial_number) = ? OR UPPER(REPLACE(serial_number, '-I', '')) = ?)`;
  const params = [req.params.id, cleanSerial, cleanSerial];
  if (tipo_inspecao) {
    query += ` AND tipo_inspecao = ?`;
    params.push(tipo_inspecao);
  }

  db.get(query, params, (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) {
      // Fallback: se não encontrou com o tipo específico, busca em qualquer tipo desta mesma inspeção
      db.get(`SELECT * FROM inspecoes_medidores WHERE inspecao_id = ? AND (UPPER(serial_number) = ? OR UPPER(REPLACE(serial_number, '-I', '')) = ?)`,
        [req.params.id, cleanSerial, cleanSerial], (errFallback, rowFallback) => {
          if (errFallback) return res.status(500).json({ error: errFallback.message });
          if (!rowFallback) {
            return res.status(404).json({ error: `Medidor ${cleanSerial} não faz parte desta inspeção!` });
          }
          efetivarRecolocacao(rowFallback);
        });
      return;
    }
    efetivarRecolocacao(row);
  });

  function efetivarRecolocacao(rowMeter) {
    const now = new Date().toLocaleString('pt-BR');
    db.run(`UPDATE inspecoes_medidores SET caixa_qr = ?, test_status = 'Recolocado', recolocado_em = ? WHERE id = ?`,
      [cleanCaixa, now, rowMeter.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, serial: cleanSerial, caixa: cleanCaixa, tipo: rowMeter.tipo_inspecao });
      });
  }
});

// 11. Validação final e Fechamento do Pallet na recolocação
app.post('/api/inspecoes/:id/finalizar_pallet', (req, res) => {
  const { pallet_qr, tipo_inspecao } = req.body;
  if (!pallet_qr) return res.status(400).json({ error: "QR Code do Pallet inválido" });

  const originalSerials = pallet_qr.split(';').map(s => s.trim()).filter(s => s);

  let query = `SELECT serial_number, test_status, caixa_qr, tipo_inspecao FROM inspecoes_medidores WHERE inspecao_id = ? AND pallet_qr = ?`;
  const params = [req.params.id, pallet_qr];
  if (tipo_inspecao) {
    query += ` AND tipo_inspecao = ?`;
    params.push(tipo_inspecao);
  }

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (rows.length === 0) return res.status(404).json({ error: "Nenhum medidor encontrado para este pallet nesta inspeção" });

    const recolocados = rows.filter(r => r.test_status === 'Recolocado' && r.caixa_qr).map(r => r.serial_number);
    const missing = originalSerials.filter(s => !recolocados.includes(s));

    if (missing.length > 0) {
      return res.status(400).json({
        error: `Existem ${missing.length} medidores faltando ou não recolocados no pallet!`,
        missing
      });
    }

    // Atualiza status do pallet para 'Fechado'
    let updateQuery = `UPDATE inspecoes_pallets SET status = 'Fechado' WHERE inspecao_id = ? AND pallet_qr = ?`;
    const updateParams = [req.params.id, pallet_qr];
    if (tipo_inspecao) {
      updateQuery += ` AND tipo_inspecao = ?`;
      updateParams.push(tipo_inspecao);
    }

    db.run(updateQuery, updateParams, (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({
        success: true,
        message: "Pallet 100% validado e fechado com sucesso!",
        total_recolocados: recolocados.length
      });
    });
  });
});

// ==========================================
// EXPORTAÇÕES DA INSPEÇÃO NQA
// ==========================================

// Exportar Ensaiados
app.get('/api/inspecoes/:id/export/ensaiados', (req, res) => {
  const inspecaoId = req.params.id;

  const query = `
    SELECT im.serial_number as scanned_serial, im.caixa_qr as novo_pallet, im.tipo_inspecao, im.test_status, r.*
    FROM inspecoes_medidores im
    LEFT JOIN op_records r ON (
      r."Meter Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Lote" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Serial Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '')
    )
    WHERE im.inspecao_id = ? AND (im.tipo_inspecao = 'ensaio' OR im.tipo_inspecao IS NULL)
  `;

  db.all(query, [inspecaoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const uniqueMap = new Map();
    rows.forEach(row => {
      const sn = row.scanned_serial;
      if (!uniqueMap.has(sn)) {
        uniqueMap.set(sn, row);
      } else {
        const existing = uniqueMap.get(sn);
        if (existing["Final conclusion"] !== "OK" && row["Final conclusion"] === "OK") {
          uniqueMap.set(sn, row);
        }
      }
    });

    const finalData = Array.from(uniqueMap.values());
    res.json(finalData);
  });
});

// Exportar Inspecionados (Amostra NQA Bancada com Sufixo -I)
app.get('/api/inspecoes/:id/export/inspecionados', (req, res) => {
  const inspecaoId = req.params.id;

  const query = `
    SELECT im.serial_number as scanned_serial, im.caixa_qr as novo_pallet, im.test_status, r.*
    FROM inspecoes_medidores im
    LEFT JOIN op_records r ON (
      r."Meter Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Lote" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '') OR
      r."Serial Number" = REPLACE(REPLACE(REPLACE(im.serial_number, '-I', ''), '_I', ''), 'I', '')
    )
    WHERE im.inspecao_id = ? AND (
      im.serial_number LIKE '%I' OR 
      im.serial_number LIKE '%-I' OR 
      im.serial_number LIKE '%_I'
    )
  `;

  db.all(query, [inspecaoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const uniqueMap = new Map();
    rows.forEach(row => {
      const sn = row.scanned_serial;
      if (!uniqueMap.has(sn)) {
        uniqueMap.set(sn, row);
      } else {
        const existing = uniqueMap.get(sn);
        if (existing["Final conclusion"] !== "OK" && row["Final conclusion"] === "OK") {
          uniqueMap.set(sn, row);
        }
      }
    });

    const finalData = Array.from(uniqueMap.values());
    res.json(finalData);
  });
});

// Exportar Estanqueidade
app.get('/api/inspecoes/:id/export/estanqueidade', (req, res) => {
  const inspecaoId = req.params.id;

  const query = `
    SELECT 
      im.serial_number as scanned_serial, 
      im.pallet_qr, 
      im.caixa_qr as novo_pallet, 
      im.tipo_inspecao,
      CASE WHEN im.estanqueidade_ok = 1 THEN 'OK' ELSE 'Pendente' END as status_estanqueidade,
      im.estanqueidade_data as data_estanqueidade,
      im.test_status,
      r.*
    FROM inspecoes_medidores im
    LEFT JOIN op_records r ON (
      r."Meter Number" = im.serial_number OR
      r."Lote" = im.serial_number OR
      r."Serial Number" = im.serial_number
    )
    WHERE im.inspecao_id = ? AND im.tipo_inspecao = 'estanqueidade'
  `;

  db.all(query, [inspecaoId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});


// --- Turnos Config API ---
app.get('/api/turnos', (req, res) => {
  db.all("SELECT * FROM turnos_config ORDER BY effective_date ASC, hora_inicio ASC", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/turnos', (req, res) => {
  const { nome, hora_inicio, hora_fim, effective_date } = req.body;
  db.run(
    "INSERT INTO turnos_config (nome, hora_inicio, hora_fim, effective_date) VALUES (?, ?, ?, ?)",
    [nome, hora_inicio, hora_fim, effective_date],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, success: true });
    }
  );
});

app.delete('/api/turnos/:id', (req, res) => {
  db.run("DELETE FROM turnos_config WHERE id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.get('/api/dump', (req, res) => {
  db.get("PRAGMA table_info(data)", (err, dataCols) => {
    db.get("PRAGMA table_info(full_data)", (err2, fullDataCols) => {
      res.json({ dataCols, fullDataCols });
    });
  });
});

app.get('/api/debug-serial', (req, res) => {
  const { s } = req.query;
  const q = `SELECT * FROM global_uniao_mat WHERE "Meter Number" LIKE '%${s}%' OR "ID Mark" LIKE '%${s}%'`;
  db.all(q, [], (err, rows) => {
    if (err) return res.json({ error: err.message });
    res.json({ count: rows.length, rows: rows });
  });
});

app.post('/api/query-geral-date', (req, res) => {
  const { startDate, endDate } = req.body;
  if (!startDate || !endDate) return res.status(400).json({ error: "Datas inválidas" });

  const [sy, sm, sd] = startDate.split('-');
  const start = new Date(parseInt(sy), parseInt(sm) - 1, parseInt(sd));

  const [ey, em, ed] = endDate.split('-');
  const end = new Date(parseInt(ey), parseInt(em) - 1, parseInt(ed));

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return res.status(400).json({ error: "Formato de data inválido" });
  }

  // To prevent abuse, limit to 2 years (731 days)
  const daysDiff = (end.getTime() - start.getTime()) / (1000 * 3600 * 24);
  if (daysDiff > 731) {
    return res.status(400).json({ error: "O intervalo máximo permitido é de 2 anos (731 dias)." });
  }

  const format1 = []; // YYMMDD
  const format2 = []; // YYYY-MM-DD
  const format3 = []; // DD/MM/YYYY
  const format4 = []; // DD/MM/YY

  let current = new Date(start);

  while (current <= end) {
    const yy = String(current.getFullYear()).slice(2);
    const mm = String(current.getMonth() + 1).padStart(2, '0');
    const dd = String(current.getDate()).padStart(2, '0');
    const yyyy = current.getFullYear();

    format1.push(`'${yy}${mm}${dd}'`);
    format2.push(`'${yyyy}-${mm}-${dd}'`);
    format3.push(`'${dd}/${mm}/${yyyy}'`);
    format4.push(`'${dd}/${mm}/${yy}'`);

    current.setDate(current.getDate() + 1);
  }

  if (format1.length === 0) return res.json({ results: [], limitReached: false });

  const query = `
    SELECT m.*, o.*
    FROM global_uniao_mat m
    LEFT JOIN op_records o ON m."Meter Number" = o."Lote" OR m."ID Mark" = o."Lote"
    WHERE SUBSTR(m."Save time", 1, 6) IN (${format1.join(',')})
       OR SUBSTR(m."Save time", 1, 10) IN (${format2.join(',')})
       OR SUBSTR(m."Save time", 1, 10) IN (${format3.join(',')})
       OR SUBSTR(m."Save time", 1, 8) IN (${format4.join(',')})
  `;

  dbReader.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const uniqueMap = new Map();
    (rows || []).forEach(rowData => {
      const serial = String(rowData["Meter Number"] || rowData["ID Mark"] || rowData.composite_id);

      if (!uniqueMap.has(serial)) {
        uniqueMap.set(serial, rowData);
      } else {
        const existing = uniqueMap.get(serial);
        // Compare Save time
        const eTimeStr = existing["Save time"];
        const rTimeStr = rowData["Save time"];
        if (rTimeStr > eTimeStr) {
          uniqueMap.set(serial, rowData);
        }
      }
    });

    res.json({
      results: Array.from(uniqueMap.values())
    });
  });
});

app.get('/api/paradas', (req, res) => {
  const { date, bancada_id } = req.query;
  if (!date) return res.status(400).json({ error: "Data é obrigatória" });

  const prefix = date.replace(/-/g, '').substring(2);
  const prefixNext = prefix.substring(0, prefix.length - 1) + String.fromCharCode(prefix.charCodeAt(prefix.length - 1) + 1);
  const dateNext = date.substring(0, date.length - 1) + String.fromCharCode(date.charCodeAt(date.length - 1) + 1);

  let q = `
      SELECT d."Note" as bancada_id, d."Save time", d."G Size" as modelo,
             d."Meter Number" as meter_number, d."ID Mark" as id_mark
      FROM data d
      WHERE ((d."Save time" >= '${prefix}' AND d."Save time" < '${prefixNext}') 
         OR (d."Save time" >= '${date}' AND d."Save time" < '${dateNext}'))
        AND d."Note" IS NOT NULL AND trim(d."Note") != ''
    `;
  const params = [];
  if (bancada_id && bancada_id !== 'all') {
    q += ` AND d."Note" = ?`;
    params.push(bancada_id);
  }
  q += ` ORDER BY d."Note", d."Save time" ASC`;

  dbReader.all(q, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    // Carregar lotes cadastrados em op_records para identificar padrão de OP
    dbReader.all(`SELECT DISTINCT "Lote" FROM op_records WHERE "Lote" IS NOT NULL AND "Lote" != ''`, [], (err, opLotesRows) => {
      const opLotesSet = new Set((opLotesRows || []).map(o => String(o.Lote || '').trim().toUpperCase()));

      // Ler turnos_config e meter_settings
      dbReader.all(`SELECT * FROM turnos_config`, [], (err, turnos) => {
        if (err) return res.status(500).json({ error: err.message });

        fs.readFile(meterSettingsFile, 'utf-8')
          .then(data => JSON.parse(data))
          .catch(() => [])
          .then(meterSettings => {

            dbReader.all(`SELECT * FROM paradas_registros WHERE date = ?`, [date], (err, motivos) => {
              if (err) return res.status(500).json({ error: err.message });

              const motivosMap = {};
              motivos.forEach(m => {
                motivosMap[`${m.bancada_id}_${m.end_time}`] = m;
              });

              const prefix = date.replace(/-/g, '').substring(2);
              const prefixNext = prefix.substring(0, prefix.length - 1) + String.fromCharCode(prefix.charCodeAt(prefix.length - 1) + 1);
              const dateNext = date.substring(0, date.length - 1) + String.fromCharCode(date.charCodeAt(date.length - 1) + 1);

              let qSteps = `
              SELECT DISTINCT Note as bancada_id, "Save time", steps_json
              FROM global_uniao_mat
              WHERE (("Save time" >= '${prefix}' AND "Save time" < '${prefixNext}') OR ("Save time" >= '${date}' AND "Save time" < '${dateNext}'))
                AND Note IS NOT NULL AND trim(Note) != ''
            `;
              dbReader.all(qSteps, [], (err, stepRows) => {
                if (err) console.error("Erro ao carregar steps_json:", err);

                const stagesByBatch = {};
                (stepRows || []).forEach(r => {
                  const bId = (r.bancada_id || '').trim();
                  const sTime = r["Save time"];
                  if (!bId || !sTime) return;
                  const key = `${bId}_${sTime}`;
                  if (!stagesByBatch[key] && r.steps_json) {
                    try {
                      const arr = JSON.parse(r.steps_json);
                      if (Array.isArray(arr) && arr.length > 0) {
                        stagesByBatch[key] = arr;
                      }
                    } catch (e) { }
                  }
                });

                function isMeterInspecao(meterNumber, idMark) {
                  const m = String(meterNumber || '').trim().toUpperCase();
                  const idm = String(idMark || '').trim().toUpperCase();
                  if (m.endsWith('-I') || m.endsWith('_I') || m.endsWith('-i') || m.endsWith('_i')) return true;
                  if (idm.endsWith('-I') || idm.endsWith('_I') || idm.endsWith('-i') || idm.endsWith('_i')) return true;
                  return false;
                }

                const byBancada = {};
                rows.forEach(r => {
                  const bId = (r.bancada_id || '').trim();
                  if (!bId) return;
                  if (!byBancada[bId]) byBancada[bId] = [];
                  byBancada[bId].push(r);
                });

                const paradasList = [];

                const [yStr, mStr, dStr] = date.split('-');
                const turno1Start = new Date(parseInt(yStr), parseInt(mStr) - 1, parseInt(dStr), 5, 42, 0);
                const turno2Start = new Date(parseInt(yStr), parseInt(mStr) - 1, parseInt(dStr), 15, 0, 0);

                Object.keys(byBancada).forEach(bId => {
                  const batches = byBancada[bId];

                  // Agrupar por Save time para achar a batelada única
                  const batchMap = {};
                  batches.forEach(b => {
                    const isInsp = isMeterInspecao(b.meter_number, b.id_mark);
                    const mStr = String(b.meter_number || '').trim();
                    if (!batchMap[b["Save time"]]) {
                      batchMap[b["Save time"]] = {
                        ...b,
                        count: 1,
                        meters: mStr ? [mStr] : [],
                        hasISuffix: isInsp,
                        com_i: isInsp ? 1 : 0
                      };
                    } else {
                      batchMap[b["Save time"]].count++;
                      if (mStr) batchMap[b["Save time"]].meters.push(mStr);
                      if (isInsp) {
                        batchMap[b["Save time"]].hasISuffix = true;
                        batchMap[b["Save time"]].com_i++;
                      }
                    }
                  });

                  const rawBatches = Object.values(batchMap).sort((a, b) => String(a["Save time"]).localeCompare(String(b["Save time"])));

                  // Filtrar coletas duplicadas imediatas (ex: gravações consecutivas em menos de 2 minutos na mesma bancada)
                  const uniqueBatches = [];
                  let lastBatchDate = null;
                  for (const b of rawBatches) {
                    const sTime = b["Save time"];
                    let bDate = new Date();
                    if (/^\d{12}$/.test(sTime)) {
                      bDate = new Date(`20${sTime.substring(0, 2)}-${sTime.substring(2, 4)}-${sTime.substring(4, 6)}T${sTime.substring(6, 8)}:${sTime.substring(8, 10)}:${sTime.substring(10, 12)}`);
                    } else if (sTime.includes("-")) {
                      bDate = new Date(sTime);
                    }
                    if (lastBatchDate && (bDate.getTime() - lastBatchDate.getTime()) < 120000) {
                      // Menos de 2 minutos de diferença: duplicidade de gravação da bancada
                      continue;
                    }
                    lastBatchDate = bDate;
                    uniqueBatches.push(b);
                  }

                  for (let i = 0; i < uniqueBatches.length; i++) {
                    const current = uniqueBatches[i];
                    const prev = i > 0 ? uniqueBatches[i - 1] : null;

                    // Converter Save time para Date
                    let cTime = new Date();
                    const sTime = current["Save time"];
                    if (/^\d{12}$/.test(sTime)) {
                      // YYMMDDHHmmss
                      cTime = new Date(`20${sTime.substring(0, 2)}-${sTime.substring(2, 4)}-${sTime.substring(4, 6)}T${sTime.substring(6, 8)}:${sTime.substring(8, 10)}:${sTime.substring(10, 12)}`);
                    } else if (sTime.includes("-")) {
                      cTime = new Date(sTime);
                    }

                    let pTime = cTime;
                    if (prev) {
                      const psTime = prev["Save time"];
                      if (/^\d{12}$/.test(psTime)) {
                        pTime = new Date(`20${psTime.substring(0, 2)}-${psTime.substring(2, 4)}-${psTime.substring(4, 6)}T${psTime.substring(6, 8)}:${psTime.substring(8, 10)}:${psTime.substring(10, 12)}`);
                      } else if (psTime.includes("-") || psTime.includes("/")) {
                        // Tenta fazer o parse de datas BR ou ISO
                        const parts = psTime.split(/[-/ :]/);
                        if (parts.length >= 3) {
                          pTime = new Date(psTime);
                          if (isNaN(pTime.getTime())) pTime = cTime;
                        }
                      }
                    } else {
                      pTime = null;
                    }

                    const parseFullDataTime = (ts) => {
                      if (!ts) return NaN;
                      const str = String(ts).trim();
                      if (!str) return NaN;
                      // DD.MM.YYYY HH:mm:ss ou DD/MM/YYYY HH:mm:ss
                      let m = str.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
                      if (m) {
                        const yr = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
                        return new Date(yr, parseInt(m[2], 10) - 1, parseInt(m[1], 10), parseInt(m[4], 10), parseInt(m[5], 10), parseInt(m[6] || '0', 10)).getTime();
                      }
                      // YYYY-M-D H:m:s (com ou sem zero à esquerda no mês/dia/hora, ex: 2026-12-2 11:13:31)
                      m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
                      if (m) {
                        return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), parseInt(m[4], 10), parseInt(m[5], 10), parseInt(m[6] || '0', 10)).getTime();
                      }
                      return new Date(str.replace(' ', 'T')).getTime();
                    };

                    const key = `${bId}_${current["Save time"]}`;
                    const salvo = motivosMap[key];

                    const stagesRaw = stagesByBatch[key] || [];
                    const stagesParsed = stagesRaw
                      .filter(s => (s.start || s["Start Time"]) && (s.finish || s["Finish Time"]))
                      .map(s => ({
                        name: s.name || s["Test point"] || "Ensaio",
                        start: parseFullDataTime(s.start || s["Start Time"]),
                        end: parseFullDataTime(s.finish || s["Finish Time"])
                      }))
                      .filter(s => !isNaN(s.start) && !isNaN(s.end) && s.end >= s.start);

                    // Deduplicar e ordenar cronologicamente
                    const stages = [];
                    const seenStageKeys = new Set();
                    stagesParsed.sort((a, b) => a.start - b.start);
                    stagesParsed.forEach(s => {
                      const k = `${s.name}_${s.start}_${s.end}`;
                      if (!seenStageKeys.has(k)) {
                        seenStageKeys.add(k);
                        stages.push(s);
                      }
                    });

                    // Find theoretical time
                    let theoric_setup = 0;
                    let theoric_test = 60;
                    const mConf = meterSettings.find(m => m.modelo === current.modelo);
                    if (mConf) {
                      theoric_setup = parseInt(mConf.tempoSetup || 0);
                      theoric_test = parseInt(mConf.tempoEnsaio || 0);
                    }
                    let theoric = theoric_setup + theoric_test;

                    // Duração real das etapas de ensaio
                    let practicalTestDurationMin = 0;
                    if (stages.length > 0) {
                      const totalStageMs = stages.reduce((acc, s) => acc + (s.end - s.start), 0);
                      practicalTestDurationMin = Math.round((totalStageMs / 60000) * 10) / 10;
                    } else {
                      practicalTestDurationMin = theoric_test;
                    }

                    let diffMin = 0;
                    let start_time = null;
                    let theoric_start_time = null;

                    if (pTime) {
                      start_time = pTime;
                      theoric_start_time = pTime;
                      const gapMin = Math.round((cTime.getTime() - pTime.getTime()) / 60000);
                      if (gapMin > 0 && gapMin <= 240) {
                        diffMin = gapMin;
                      } else {
                        diffMin = Math.round(practicalTestDurationMin + theoric_setup);
                      }
                    } else {
                      // Primeira batelada do dia na bancada:
                      // A preparação e o início do gráfico teórico começam rigorosamente no início do turno (05:42)!
                      const isMorning = cTime.getTime() < turno2Start.getTime();
                      const baseStart = isMorning ? turno1Start : turno2Start;

                      start_time = baseStart;
                      theoric_start_time = baseStart;
                      diffMin = Math.max(1, Math.round((cTime.getTime() - baseStart.getTime()) / 60000));
                    }

                    let isDuplicidade = diffMin < 5;
                    let parada = Math.max(0, diffMin - theoric);

                    if (true) { // Mostrar todas as bateladas para a linha do tempo
                      paradasList.push({
                        bancada_id: bId,
                        date: date,
                        end_time: current["Save time"],
                        start_time: start_time.toISOString(),
                        theoric_start_time: theoric_start_time.toISOString(),
                        cTime: cTime.toISOString(),
                        modelo: current.modelo,
                        diffMin,
                        theoric,
                        theoric_setup,
                        theoric_test,
                        is_duplicidade: isDuplicidade,
                        motivo: salvo ? salvo.motivo : "",
                        parada: parada > 0 ? parada : 0,
                        stages,
                        is_inspecao: (current.com_i || 0) > 0,
                        com_i: current.com_i || 0,
                        total_meters: current.count || 0,
                        meters_preview: (current.meters || []).slice(0, 10)
                      });
                    }
                  }
                });

                res.json(paradasList);
              });
            });
          });
      });
    });
  });
});

app.post('/api/paradas/motivo', (req, res) => {
  const { bancada_id, date, end_time, motivo } = req.body;
  const q = `
    INSERT INTO paradas_registros (bancada_id, date, end_time, motivo)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(bancada_id, date, end_time) DO UPDATE SET motivo = excluded.motivo
  `;
  db.run(q, [bancada_id, date, end_time, motivo], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});


// =========================================================================
// OEE - Overall Equipment Effectiveness (Eficiência Global de Equipamentos)
// =========================================================================
app.get('/api/oee', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    const period = req.query.period || 'day'; // 'day', 'month', 'year'
    const targetDate = req.query.date || new Date().toISOString().slice(0, 10);
    const targetMonth = req.query.month || (req.query.date ? req.query.date.slice(0, 7) : new Date().toISOString().slice(0, 7));
    const targetYear = req.query.year || (req.query.date ? req.query.date.slice(0, 4) : new Date().toISOString().slice(0, 4));

    const selectedBancada = req.query.bancada_id || 'all'; // 'all', 'Bancada 1', ..., 'Embalagem'
    const selectedTurno = req.query.turno || 'all'; // 'all', 't1', 't2'
    const selectedOp = req.query.op || 'all'; // 'all', '45054', ...
    const selectedTipo = req.query.tipo || 'normal'; // 'normal' (produção convencional com inspeções como parada programada), 'todos', 'inspecao'

    let dateConditionEnsaios = '';
    let dateConditionEmbalagem = '';
    let dateConditionEmbRecords = '';
    let dateConditionInspecoes = '';
    let dateConditionParadas = '';
    let periodDisplayLabel = '';

    if (period === 'month') {
      const [yStr, mStr] = targetMonth.split('-');
      const yy = yStr.slice(2, 4);
      const mm = mStr.padStart(2, '0');
      const prefix = `${yy}${mm}`;
      let nextYearNum = parseInt(yStr, 10);
      let nextMonthNum = parseInt(mm, 10) + 1;
      if (nextMonthNum > 12) {
        nextMonthNum = 1;
        nextYearNum += 1;
      }
      const nextYY = String(nextYearNum).slice(2, 4);
      const nextMM = String(nextMonthNum).padStart(2, '0');
      const prefixNext = `${nextYY}${nextMM}`;
      const isoStart = `${targetMonth}-01`;
      const isoEnd = `${nextYearNum}-${nextMM}-01`;

      const monthNamesPt = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
      const mIndex = parseInt(mm, 10) - 1;
      periodDisplayLabel = `${monthNamesPt[mIndex] || targetMonth} de ${yStr}`;

      dateConditionEnsaios = `((d."Save time" >= '${prefix}' AND d."Save time" < '${prefixNext}') OR (d."Save time" >= '${isoStart}' AND d."Save time" < '${isoEnd}'))`;
      dateConditionEmbalagem = `p.timestamp LIKE '${targetMonth}%'`;
      dateConditionEmbRecords = `(e.data_embalagem LIKE '%/${mm}/${yStr}' OR (COALESCE(e.data_embalagem, '') = '' AND e.timestamp LIKE '${targetMonth}%'))`;
      dateConditionInspecoes = `(i.data_criacao LIKE '${targetMonth}%' OR i.data_finalizacao LIKE '${targetMonth}%')`;
      dateConditionParadas = `date LIKE '${targetMonth}%'`;

    } else if (period === 'year') {
      const yy = targetYear.slice(2, 4);
      const nextYY = String(parseInt(yy, 10) + 1).padStart(2, '0');
      const prefix = `${yy}`;
      const prefixNext = `${nextYY}`;
      const isoStart = `${targetYear}-01-01`;
      const isoEnd = `${parseInt(targetYear, 10) + 1}-01-01`;

      periodDisplayLabel = `Ano ${targetYear}`;

      dateConditionEnsaios = `((d."Save time" >= '${prefix}' AND d."Save time" < '${prefixNext}') OR (d."Save time" >= '${isoStart}' AND d."Save time" < '${isoEnd}'))`;
      dateConditionEmbalagem = `p.timestamp LIKE '${targetYear}%'`;
      dateConditionEmbRecords = `(e.data_embalagem LIKE '%/${targetYear}' OR (COALESCE(e.data_embalagem, '') = '' AND e.timestamp LIKE '${targetYear}%'))`;
      dateConditionInspecoes = `(i.data_criacao LIKE '${targetYear}%' OR i.data_finalizacao LIKE '${targetYear}%')`;
      dateConditionParadas = `date LIKE '${targetYear}%'`;

    } else {
      // 'day'
      const prefix = targetDate.replace(/-/g, '').substring(2);
      const prefixNext = prefix.substring(0, prefix.length - 1) + String.fromCharCode(prefix.charCodeAt(prefix.length - 1) + 1);
      const dateNext = targetDate.substring(0, targetDate.length - 1) + String.fromCharCode(targetDate.charCodeAt(targetDate.length - 1) + 1);
      const targetDateBr = targetDate.split('-').reverse().join('/');

      periodDisplayLabel = targetDateBr;

      dateConditionEnsaios = `((d."Save time" >= '${prefix}' AND d."Save time" < '${prefixNext}') OR (d."Save time" >= '${targetDate}' AND d."Save time" < '${dateNext}'))`;
      dateConditionEmbalagem = `p.timestamp LIKE '${targetDate}%'`;
      dateConditionEmbRecords = `(e.data_embalagem = '${targetDateBr}' OR (COALESCE(e.data_embalagem, '') = '' AND e.timestamp LIKE '${targetDate}%'))`;
      dateConditionInspecoes = `(i.data_criacao LIKE '${targetDate}%' OR i.data_finalizacao LIKE '${targetDate}%')`;
      dateConditionParadas = `date = '${targetDate}'`;
    }

    // Identificador de medidores de inspeção / auditoria de qualidade (-I, _I, INSP, TESTE)
    function isInspectionTest(r) {
      const m = String(r.meter_number || '').trim().toUpperCase();
      const id = String(r.id_mark || '').trim().toUpperCase();
      return m.endsWith('-I') || m.endsWith('_I') || m.endsWith('-II') || m.endsWith('_II') ||
             id.endsWith('-I') || id.endsWith('_I') || id.endsWith('-II') || id.endsWith('_II') ||
             m.includes('INSP') || id.includes('INSP') || m.includes('TESTE') || id.includes('TESTE');
    }

    // 1. Carregar lista de OPs cadastradas para o filtro do OEE
    const opsList = await new Promise((resolve) => {
      const q = `
        SELECT DISTINCT "N° OP" as op_num, 
               COALESCE("Descrição do Produto", Modelo, 'Medidor') as descricao,
               COUNT(DISTINCT Lote) as total_medidores
        FROM op_records
        WHERE "N° OP" IS NOT NULL AND "N° OP" != ''
        GROUP BY "N° OP"
        ORDER BY "N° OP" DESC
      `;
      dbReader.all(q, [], (err, rows) => {
        resolve(rows || []);
      });
    });

    const selectedOpInfo = selectedOp !== 'all' ? (opsList.find(o => String(o.op_num) === String(selectedOp)) || null) : null;

    // 2. Carregar configurações de medidores (tempos teóricos)
    let meterSettingsList = [];
    try {
      const rawMS = await fs.readFile(meterSettingsFile, 'utf-8');
      meterSettingsList = JSON.parse(rawMS);
    } catch (e) {
      meterSettingsList = [];
    }

    const meterConfMap = {};
    (meterSettingsList || []).forEach(m => {
      if (m.modelo) meterConfMap[m.modelo] = m;
    });

    // 3. Carregar paradas registradas manualmente
    const paradasRegistradas = await new Promise((resolve) => {
      db.all(`SELECT * FROM paradas_registros WHERE ${dateConditionParadas}`, [], (err, rows) => {
        resolve(rows || []);
      });
    });

    const motivosMap = {};
    paradasRegistradas.forEach(m => {
      motivosMap[`${m.bancada_id}_${m.end_time}`] = m.motivo;
    });

    // 4. Carregar inspeções para tratamento como Parada Programada
    const inspecoesRows = await new Promise((resolve) => {
      let q = `
        SELECT i.id, i.data_criacao, i.data_finalizacao, i.modelo, i.ops_list, i.total_qty, i.amostra_nqa, i.status
        FROM inspecoes i
        WHERE ${dateConditionInspecoes}
      `;
      if (selectedOp !== 'all') {
        q += ` AND i.ops_list LIKE '%"${selectedOp}"%'`;
      }
      db.all(q, [], (err, rows) => {
        resolve(rows || []);
      });
    });

    // Calcular tempo total de inspeção programada (em minutos)
    let tempoInspecaoProgramadaMin = 0;
    for (const insp of inspecoesRows) {
      const times = await new Promise((res) => {
        db.get(`SELECT MIN(recolocado_em) as min_t, MAX(recolocado_em) as max_t, COUNT(*) as c FROM inspecoes_medidores WHERE inspecao_id = ? AND recolocado_em IS NOT NULL`, [insp.id], (err, row) => {
          res(row || {});
        });
      });
      if (times && times.min_t && times.max_t && times.min_t !== times.max_t) {
        try {
          const pMin = times.min_t.split(', ')[1].split(':');
          const pMax = times.max_t.split(', ')[1].split(':');
          const mMin = parseInt(pMin[0], 10) * 60 + parseInt(pMin[1], 10);
          const mMax = parseInt(pMax[0], 10) * 60 + parseInt(pMax[1], 10);
          const diff = mMax - mMin;
          tempoInspecaoProgramadaMin += (diff > 5 && diff < 300) ? diff : 35;
        } catch (e) {
          tempoInspecaoProgramadaMin += 35;
        }
      } else {
        const amostras = insp.amostra_nqa || 20;
        tempoInspecaoProgramadaMin += Math.max(30, Math.min(120, Math.round(amostras * 1.5)));
      }
    }

    // 5. Buscar ensaios (com filtro por OP se selecionado)
    const ensaiosRows = await new Promise((resolve) => {
      let q = '';
      if (selectedOp !== 'all') {
        q = `
          SELECT d."Note" as bancada_id, d."Save time", d."G Size" as modelo,
                 d."Meter Number" as meter_number, d."ID Mark" as id_mark,
                 d."Final conclusion" as final_conclusion,
                 d."Error conclusion" as error_conclusion,
                 d."Pres loss conclusion" as pres_loss_conclusion,
                 d."WME conclusion" as wme_conclusion,
                 d."Error Qmax" as error_qmax,
                 d."Error 02Qmax" as error_02qmax,
                 d."Error Qmin" as error_qmin,
                 o."N° OP" as op_num
          FROM data d
          JOIN op_records o ON (d."Meter Number" = o."Lote" OR d."ID Mark" = o."Lote")
          WHERE ${dateConditionEnsaios}
            AND d."Note" IS NOT NULL AND trim(d."Note") != ''
            AND o."N° OP" = '${selectedOp}'
          ORDER BY d."Note", d."Save time" ASC
        `;
      } else {
        q = `
          SELECT d."Note" as bancada_id, d."Save time", d."G Size" as modelo,
                 d."Meter Number" as meter_number, d."ID Mark" as id_mark,
                 d."Final conclusion" as final_conclusion,
                 d."Error conclusion" as error_conclusion,
                 d."Pres loss conclusion" as pres_loss_conclusion,
                 d."WME conclusion" as wme_conclusion,
                 d."Error Qmax" as error_qmax,
                 d."Error 02Qmax" as error_02qmax,
                 d."Error Qmin" as error_qmin
          FROM data d
          WHERE ${dateConditionEnsaios}
            AND d."Note" IS NOT NULL AND trim(d."Note") != ''
          ORDER BY d."Note", d."Save time" ASC
        `;
      }
      dbReader.all(q, [], (err, rows) => {
        resolve(rows || []);
      });
    });

    // Helper para normalizar modelo curto do medidor (ex: G1.6, G2.5, G4, G6, G10, G16, G25)
    function extractShortMeterModel(raw) {
      const up = String(raw || '').toUpperCase().replace(/,/g, '.');
      if (up.includes('G1.6') || up.includes('IG1.6') || up.includes('HPG1.6')) return 'G1.6';
      if (up.includes('G2.5') || up.includes('IG2.5') || up.includes('HPG2.5')) return 'G2.5';
      if (up.includes('G0.6') || up.includes('IG0.6')) return 'G0.6';
      if (up.includes('G1.0') || up.includes('IG1.0')) return 'G1.0';
      if (up.includes('G16')) return 'G16';
      if (up.includes('G25')) return 'G25';
      if (up.includes('G10')) return 'G10';
      if (up.includes('G6')) return 'G6';
      if (up.includes('G4')) return 'G4';
      return String(raw || '').trim() || '—';
    }

    // 6. Buscar leituras de embalagem (embalagem_records + pallet_reads sem duplicidade)
    const embalagemRecordsRows = await new Promise((resolve) => {
      const opFilterSql = selectedOp !== 'all' ? `AND e.op_num = '${selectedOp}'` : '';
      const q = `
        SELECT 
          e.serial_fisico AS serial_number,
          e.op_num,
          e.modelo,
          e.data_embalagem,
          e.hora_embalagem,
          e.is_valido,
          e.timestamp AS db_timestamp,
          (SELECT COALESCE(o."Descrição do Produto", o.Modelo, '')
           FROM op_records o
           WHERE o."N° OP" = e.op_num
           LIMIT 1) AS op_descricao
        FROM embalagem_records e
        WHERE ${dateConditionEmbRecords}
          ${opFilterSql}
      `;
      dbReader.all(q, [], (err, rows) => {
        if (err) {
          console.error('[OEE] Erro ao consultar embalagem_records:', err.message);
          return resolve([]);
        }
        const normalized = (rows || []).map((r) => {
          let localTs = '';
          const dBr = String(r.data_embalagem || '').trim();
          const hBr = String(r.hora_embalagem || '').trim();
          if (/^\d{2}\/\d{2}\/\d{4}$/.test(dBr)) {
            const [dd, mm, yyyy] = dBr.split('/');
            localTs = `${yyyy}-${mm}-${dd} ${hBr || '00:00:00'}`;
          } else if (r.db_timestamp) {
            localTs = String(r.db_timestamp).trim();
          }
          return {
            pallet_index: null,
            serial_number: String(r.serial_number || '').trim(),
            op_num: String(r.op_num || '').trim(),
            timestamp: localTs,
            is_valido: Number(r.is_valido) === 0 ? 0 : 1,
            modelo: extractShortMeterModel(r.modelo || r.op_descricao || ''),
            source: 'embalagem_records'
          };
        }).filter((r) => r.timestamp);
        resolve(normalized);
      });
    });

    const palletReadsRows = await new Promise((resolve) => {
      let q = '';
      if (selectedOp !== 'all') {
        q = `
          SELECT p.pallet_index, p.serial_number, p.timestamp, o."N° OP" as op_num,
                 COALESCE(o."Descrição do Produto", o.Modelo, '') as op_descricao
          FROM pallet_reads p
          JOIN op_records o ON p.serial_number = o."Lote"
          WHERE ${dateConditionEmbalagem}
            AND o."N° OP" = '${selectedOp}'
          ORDER BY p.timestamp ASC
        `;
      } else {
        q = `
          SELECT p.pallet_index, p.serial_number, p.timestamp,
                 (SELECT COALESCE(o."Descrição do Produto", o.Modelo, '')
                  FROM op_records o WHERE o."Lote" = p.serial_number LIMIT 1) as op_descricao
          FROM pallet_reads p
          WHERE ${dateConditionEmbalagem}
          ORDER BY p.timestamp ASC
        `;
      }
      dbReader.all(q, [], (err, rows) => {
        if (err) return resolve([]);
        resolve((rows || []).map((r) => ({
          pallet_index: r.pallet_index,
          serial_number: String(r.serial_number || '').trim(),
          op_num: String(r.op_num || '').trim(),
          timestamp: String(r.timestamp || '').trim(),
          is_valido: 1,
          modelo: extractShortMeterModel(r.op_descricao || ''),
          source: 'pallet_reads'
        })));
      });
    });

    // Mesclar embalagem_records (prioritário) + pallet_reads evitando contagem dupla do mesmo serial no mesmo dia
    const seenEmbKeys = new Set(
      embalagemRecordsRows.map((r) => `${r.serial_number.toUpperCase()}|${String(r.timestamp || '').slice(0, 10)}`)
    );
    const embalagemRows = [
      ...embalagemRecordsRows,
      ...palletReadsRows.filter((r) => !seenEmbKeys.has(`${r.serial_number.toUpperCase()}|${String(r.timestamp || '').slice(0, 10)}`))
    ].sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));

    // 7. Buscar configurações de turnos cadastradas e resolver dinamicamente para a data
    const turnosConfigRows = await new Promise((resolve) => {
      dbReader.all(`SELECT * FROM turnos_config ORDER BY effective_date DESC, id DESC`, [], (err, rows) => {
        resolve(rows || []);
      });
    });

    const { activeTurnos, effectiveDateUsed, getTurnoFromTime } = resolveTurnosForDate(targetDate, turnosConfigRows);

    function parseToDate(st) {
      if (!st) return null;
      st = String(st).trim();
      if (/^\d{10,12}$/.test(st)) {
        const yy = st.substring(0, 2);
        const mm = st.substring(2, 4);
        const dd = st.substring(4, 6);
        const hh = st.substring(6, 8) || '00';
        const mi = st.substring(8, 10) || '00';
        const ss = st.substring(10, 12) || '00';
        return new Date(`20${yy}-${mm}-${dd}T${hh}:${mi}:${ss}`);
      }
      if (st.includes('/')) {
        const [dPart, tPart] = st.split(' ');
        const [d, m, y] = dPart.split('/');
        const fullY = y.length === 2 ? `20${y}` : y;
        return new Date(`${fullY}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${tPart || '00:00:00'}`);
      }
      return new Date(st.replace(' ', 'T'));
    }

    function formatHM(totalMinutes) {
      const h = Math.floor(Math.max(0, totalMinutes) / 60);
      const m = Math.floor(Math.max(0, totalMinutes) % 60);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
    }

    function getRowDayKey(r) {
      const st = String(r["Save time"] || '').trim();
      if (/^\d{10,12}$/.test(st)) {
        return `20${st.substring(0, 2)}-${st.substring(2, 4)}-${st.substring(4, 6)}`;
      }
      const d = parseToDate(st);
      if (d && !isNaN(d.getTime())) return d.toISOString().slice(0, 10);
      return targetDate;
    }

    // Organizar ensaios por Bancada
    const centerBenches = {
      'Bancada 1': [],
      'Bancada 2': [],
      'Bancada 3': [],
      'Bancada 4': []
    };

    ensaiosRows.forEach(r => {
      const bRaw = String(r.bancada_id || '');
      let bKey = 'Bancada 1';
      if (bRaw.includes('1')) bKey = 'Bancada 1';
      else if (bRaw.includes('2')) bKey = 'Bancada 2';
      else if (bRaw.includes('3')) bKey = 'Bancada 3';
      else if (bRaw.includes('4')) bKey = 'Bancada 4';
      
      const tKey = getTurnoFromTime(r["Save time"]);
      if (selectedTurno !== 'all' && tKey !== selectedTurno) return;
      centerBenches[bKey].push(r);
    });

    // Mapeamento de motivos de refugo
    const motivosRefugoCount = {
      'Erro Qmax': 0,
      'Erro 0.2Qmax': 0,
      'Erro Qmin': 0,
      'Perda de Pressão / Vazamento': 0,
      'Erro Ponderado (WME)': 0,
      'Outros / Não Conforme': 0
    };

    // Mapeamento de motivos de parada
    const motivosParadaMinutos = {
      'Sem Apontamento': 0,
      'Setup / Troca de Lote': 0,
      'Manutenção Mecânica / Elétrica': 0,
      'Ajuste de Parâmetros': 0,
      'Falta de Peças / Material': 0,
      'Outros': 0
    };
    if (tempoInspecaoProgramadaMin > 0) {
      motivosParadaMinutos['Inspeção NQA (Programada)'] = tempoInspecaoProgramadaMin;
    }

    // Tempo bruto de calendário do turno (minutos) calculado dinamicamente com base nas configurações vigentes
    let planejadoPorTurno = 0;
    if (selectedTurno === 'all') {
      planejadoPorTurno = activeTurnos.reduce((acc, t) => acc + t.duracaoMin, 0);
    } else {
      const matchT = activeTurnos.find(t => t.key === selectedTurno);
      planejadoPorTurno = matchT ? matchT.duracaoMin : (selectedTurno === 't1' ? 558 : 540);
    }

    // Processamento de cada Centro de Trabalho
    const centersOutput = [];
    const shiftReportRows = [];

    // Helper para processar uma bancada (agrupando dia a dia para garantir precisão multi-dia)
    function processarBancada(nomeBancada, rowsBancada, customGrossMin = null, skipMutations = false) {
      const rowsByDay = {};
      rowsBancada.forEach(r => {
        const dk = getRowDayKey(r);
        if (!rowsByDay[dk]) rowsByDay[dk] = [];
        rowsByDay[dk].push(r);
      });

      const distinctDays = Object.keys(rowsByDay).sort();
      const diasOperados = Math.max(1, distinctDays.length);

      let totalTeoricoMin = 0;
      let totalParadaProgMin = 0;
      let totalParadaNaoProgMin = 0;
      let totalInspecaoTempoMin = 0;
      let totalInspecaoQtd = 0;
      let totalInspecaoBatches = 0;
      let totalNormalQtd = 0;
      let totalNormalAprovados = 0;
      let totalNormalRefugos = 0;
      let totalBatchesCount = 0;
      const allProcessedBatches = [];

      distinctDays.forEach(dayKey => {
        const dayRows = rowsByDay[dayKey];
        const batchesMap = {};

        dayRows.forEach(r => {
          const st = r["Save time"];
          if (!st) return;
          const isInsp = isInspectionTest(r);
          if (!batchesMap[st]) {
            batchesMap[st] = {
              save_time: st,
              modelo: r.modelo || 'G2.5',
              rows: [r],
              count: 1,
              isInspection: isInsp
            };
          } else {
            batchesMap[st].count++;
            batchesMap[st].rows.push(r);
            if (isInsp) batchesMap[st].isInspection = true;
          }
        });

        const rawBatches = Object.values(batchesMap).sort((a, b) => String(a.save_time).localeCompare(String(b.save_time)));
        const uniqueBatches = [];
        let lastBD = null;
        rawBatches.forEach(b => {
          const bd = parseToDate(b.save_time);
          if (bd && !isNaN(bd.getTime())) {
            if (lastBD && (bd.getTime() - lastBD.getTime()) < 120000) return;
            lastBD = bd;
            uniqueBatches.push(b);
          }
        });

        totalBatchesCount += uniqueBatches.length;

        for (let i = 0; i < uniqueBatches.length; i++) {
          const curB = uniqueBatches[i];
          const prevB = i > 0 ? uniqueBatches[i - 1] : null;

          let modKey = String(curB.modelo || 'G2.5').toUpperCase().replace(/,/g, '.');
          if (modKey.includes('G1.6') || modKey.includes('IG1.6') || modKey.includes('HPG1.6')) modKey = 'G1.6';
          else if (modKey.includes('G2.5') || modKey.includes('IG2.5')) modKey = 'G2.5';
          else if (modKey.includes('G0.6') || modKey.includes('IG0.6')) modKey = 'G0.6';
          else if (modKey.includes('G1.0') || modKey.includes('IG1.0')) modKey = 'G1.0';
          else if (modKey.includes('G4')) modKey = 'G4';
          else if (modKey.includes('G6')) modKey = 'G6';
          else if (modKey.includes('G10')) modKey = 'G10';
          else if (modKey.includes('G16')) modKey = 'G16';
          else if (modKey.includes('G25')) modKey = 'G25';

          const mConf = meterConfMap[modKey] || meterConfMap[curB.modelo] || {};
          const tEnsaio = parseInt(mConf.tempoEnsaio || 35);
          const tSetup = parseInt(mConf.tempoSetup || 6);
          const theoricBatch = tEnsaio + tSetup;

          if (curB.isInspection) {
            totalInspecaoBatches++;
            totalInspecaoQtd += curB.count;
            totalInspecaoTempoMin += theoricBatch;
            totalParadaProgMin += theoricBatch;
            if (!skipMutations) motivosParadaMinutos['Inspeção NQA (-I)'] = (motivosParadaMinutos['Inspeção NQA (-I)'] || 0) + theoricBatch;

            if (selectedTipo === 'inspecao' || selectedTipo === 'todos') {
              totalTeoricoMin += theoricBatch;
              curB.rows.forEach(r => {
                const fc = String(r.final_conclusion || '').trim().toUpperCase();
                if (fc === 'OK' || fc === 'APROVADO' || fc === 'PASSED') totalNormalAprovados++;
                else totalNormalRefugos++;
              });
            }
          } else {
            totalNormalQtd += curB.count;
            if (selectedTipo !== 'inspecao') {
              totalTeoricoMin += theoricBatch;
              curB.rows.forEach(r => {
                const fc = String(r.final_conclusion || '').trim().toUpperCase();
                if (fc === 'OK' || fc === 'APROVADO' || fc === 'PASSED') {
                  totalNormalAprovados++;
                } else {
                  totalNormalRefugos++;
                  if (!skipMutations) {
                    const ec = String(r.error_conclusion || '').trim().toUpperCase();
                    const pc = String(r.pres_loss_conclusion || '').trim().toUpperCase();
                    const wc = String(r.wme_conclusion || '').trim().toUpperCase();

                    if (pc === 'NK') motivosRefugoCount['Perda de Pressão / Vazamento']++;
                    else if (wc === 'NK') motivosRefugoCount['Erro Ponderado (WME)']++;
                    else if (ec === 'NK') {
                      const eqmax = parseFloat(String(r.error_qmax || '0').replace(',', '.'));
                      const eqmin = parseFloat(String(r.error_qmin || '0').replace(',', '.'));
                      if (Math.abs(eqmax) > 2) motivosRefugoCount['Erro Qmax']++;
                      else if (Math.abs(eqmin) > 3) motivosRefugoCount['Erro Qmin']++;
                      else motivosRefugoCount['Erro 0.2Qmax']++;
                    } else {
                      motivosRefugoCount['Outros / Não Conforme']++;
                    }
                  }
                }
              });
            }
          }

          let bAprovados = 0;
          let bRefugos = 0;
          curB.rows.forEach(r => {
            const fc = String(r.final_conclusion || '').trim().toUpperCase();
            if (fc === 'OK' || fc === 'APROVADO' || fc === 'PASSED') bAprovados++;
            else bRefugos++;
          });
          curB.aprovados = bAprovados;
          curB.refugos = bRefugos;
          curB.theoricBatch = theoricBatch;
          curB.cDate = parseToDate(curB.save_time);
          curB.pDate = prevB ? parseToDate(prevB.save_time) : null;
          curB.stopM = 0;
          curB.isProgramada = false;

          // Apenas calcula parada entre bateladas do MESMO DIA
          if (prevB) {
            const cDate = curB.cDate;
            const pDate = curB.pDate;
            if (cDate && pDate) {
              const gapMin = Math.round((cDate.getTime() - pDate.getTime()) / 60000);
              if (gapMin > theoricBatch) {
                const stopM = gapMin - theoricBatch;
                curB.stopM = stopM;
                const bKey = nomeBancada.replace(/\s+/g, '');
                const savedMotivo = motivosMap[`${bKey}_${curB.save_time}`] || motivosMap[`${nomeBancada}_${curB.save_time}`];

                const sLower = String(savedMotivo || '').toLowerCase();
                const isProgramada = sLower.includes('setup') || sLower.includes('planejad') || sLower.includes('programad') || 
                                    sLower.includes('preventiv') || sLower.includes('inspe') || sLower.includes('dds') || sLower.includes('reuni');
                curB.isProgramada = isProgramada;

                if (isProgramada) {
                  totalParadaProgMin += stopM;
                } else {
                  totalParadaNaoProgMin += stopM;
                }

                if (!skipMutations) {
                  if (savedMotivo) {
                    if (savedMotivo.includes('Setup')) motivosParadaMinutos['Setup / Troca de Lote'] += stopM;
                    else if (savedMotivo.includes('Manut')) motivosParadaMinutos['Manutenção Mecânica / Elétrica'] += stopM;
                    else if (savedMotivo.includes('Ajuste')) motivosParadaMinutos['Ajuste de Parâmetros'] += stopM;
                    else if (savedMotivo.includes('Peça') || savedMotivo.includes('Material')) motivosParadaMinutos['Falta de Peças / Material'] += stopM;
                    else motivosParadaMinutos['Outros'] += stopM;
                  } else {
                    motivosParadaMinutos['Sem Apontamento'] += stopM;
                  }
                }
              }
            }
          }
          allProcessedBatches.push(curB);
        }
      });

      let totalTestados = totalNormalQtd;
      let aprovados = totalNormalAprovados;
      let refugos = totalNormalRefugos;
      if (selectedTipo === 'inspecao') {
        totalTestados = totalInspecaoQtd;
      } else if (selectedTipo === 'todos') {
        totalTestados = totalNormalQtd + totalInspecaoQtd;
      }

      const qualidade = totalTestados > 0 ? (aprovados / totalTestados) * 100 : 100;
      const planejadoBase = customGrossMin || planejadoPorTurno;
      const tempoBrutoMin = (rowsBancada.length > 0 ? distinctDays.length : 1) * planejadoBase;
      const tempoPlanejadoMin = Math.max(1, tempoBrutoMin - totalParadaProgMin);
      const tempoProduzidoMin = rowsBancada.length > 0 ? Math.max(0, tempoPlanejadoMin - totalParadaNaoProgMin) : 0;
      const disponibilidade = totalTestados > 0 
        ? Math.min(100, Math.max(0, (tempoProduzidoMin / tempoPlanejadoMin) * 100))
        : 0;
      const performance = tempoProduzidoMin > 0 
        ? Math.min(100, Math.max(0, (totalTeoricoMin / tempoProduzidoMin) * 100))
        : (totalTestados > 0 ? 100 : 0);

      const dispRounded = parseFloat(disponibilidade.toFixed(1));
      const perfRounded = parseFloat(performance.toFixed(1));
      const qualRounded = parseFloat(qualidade.toFixed(1));
      const oee = (dispRounded / 100) * (perfRounded / 100) * (qualRounded / 100) * 100;
      const cicloMedioSeg = totalTestados > 0 ? Math.round((tempoProduzidoMin * 60) / totalTestados) : 0;

      return {
        id: nomeBancada.toLowerCase().replace(/\s+/g, '-'),
        nome: nomeBancada,
        diasOperados: rowsBancada.length > 0 ? distinctDays.length : 0,
        oee: parseFloat(oee.toFixed(1)),
        disponibilidade: dispRounded,
        performance: perfRounded,
        qualidade: qualRounded,
        tempoBrutoMin,
        tempoPlanejadoMin,
        tempoParadaProgramadaMin: totalParadaProgMin,
        tempoParadaNaoProgramadaMin: totalParadaNaoProgMin,
        tempoInspecaoMin: totalInspecaoTempoMin,
        inspecaoQtd: totalInspecaoQtd,
        inspecaoBateladas: totalInspecaoBatches,
        tempoDisponivelMin: tempoPlanejadoMin,
        tempoProduzidoMin,
        tempoParadoMin: totalParadaProgMin + totalParadaNaoProgMin,
        tempoTeoricoMin: totalTeoricoMin,
        produzido: totalTestados,
        produzidoNormal: totalNormalQtd,
        produzidoInspecao: totalInspecaoQtd,
        aprovados,
        refugo: refugos,
        cicloMedioSeg,
        bateladas: totalBatchesCount,
        batchesList: allProcessedBatches,
        status: totalTestados > 0 ? (totalParadaNaoProgMin > (180 * (distinctDays.length || 1)) ? 'parada' : 'operando') : 'inativo'
      };
    }

    // Helper para processar Embalagem
    function processarEmbalagem(rowsEmbalagem, customGrossMin = null, skipMutations = false, shiftTurno = null) {
      let filteredRows = rowsEmbalagem;
      const targetTurno = shiftTurno || selectedTurno;
      if (targetTurno !== 'all') {
        filteredRows = rowsEmbalagem.filter(r => getTurnoFromTime(r.timestamp) === targetTurno);
      }

      const totalEmbalado = filteredRows.length;
      const aprovados = filteredRows.filter(r => r.is_valido !== 0).length;
      const refugo = filteredRows.filter(r => r.is_valido === 0).length;
      const qualidade = totalEmbalado > 0 ? (aprovados / totalEmbalado) * 100 : 100.0;

      const embByDay = {};
      filteredRows.forEach(r => {
        const day = String(r.timestamp || '').slice(0, 10) || targetDate;
        if (!embByDay[day]) embByDay[day] = [];
        embByDay[day].push(r);
      });
      const embDays = Object.keys(embByDay);
      const diasOperadosEmb = totalEmbalado > 0 ? Math.max(1, embDays.length) : 1;

      // Pallets únicos (quando houver pallet_reads) ou OPs ativas (quando vier da tela Embalagem)
      const distinctPallets = new Set(
        filteredRows.map(r => r.pallet_index).filter(v => v !== null && v !== undefined && v !== '')
      ).size;
      const distinctOpsEmb = new Set(
        filteredRows.map(r => r.op_num).filter(Boolean)
      ).size;
      const bateladasEmb = distinctPallets > 0 ? distinctPallets : (totalEmbalado > 0 ? Math.max(1, distinctOpsEmb) : 0);

      // Ciclo padrão de embalagem: 1,25 min/medidor (48 medidores/hora, acompanhando o ritmo das 4 bancadas)
      const tempoTeoricoPorPecaMin = totalEmbalado * 1.25;
      const tempoTeoricoPalletMin = distinctPallets > 0 ? (distinctPallets * 15 + totalEmbalado * 0.1) : 0;
      const tempoTeoricoTotalMin = Math.round(Math.max(tempoTeoricoPorPecaMin, tempoTeoricoPalletMin));

      // Cálculo de paradas entre scans do mesmo dia
      let tempoParadaNaoProgMin = 0;
      let embalagemParadaProgMin = totalEmbalado > 0 ? Math.round(tempoInspecaoProgramadaMin * 0.2) : 0;

      embDays.forEach(day => {
        const dayRows = embByDay[day];
        for (let i = 1; i < dayRows.length; i++) {
          const d1 = new Date(String(dayRows[i - 1].timestamp || '').replace(' ', 'T'));
          const d2 = new Date(String(dayRows[i].timestamp || '').replace(' ', 'T'));
          if (isNaN(d1.getTime()) || isNaN(d2.getTime())) continue;
          const gap = Math.round((d2.getTime() - d1.getTime()) / 60000);
          if (gap > 25 && gap < 360) {
            const stopM = gap - 10;
            tempoParadaNaoProgMin += stopM;
            if (!skipMutations) motivosParadaMinutos['Sem Apontamento'] += stopM;
          }
        }
      });

      const planejadoBase = customGrossMin || planejadoPorTurno;
      const tempoBrutoMin = totalEmbalado > 0 ? diasOperadosEmb * planejadoBase : planejadoBase;
      const tempoPlanejadoMin = Math.max(1, tempoBrutoMin - embalagemParadaProgMin);
      const tempoProduzidoMin = totalEmbalado > 0 ? Math.max(0, tempoPlanejadoMin - tempoParadaNaoProgMin) : 0;
      const disponibilidade = totalEmbalado > 0 ? Math.min(100, Math.max(0, (tempoProduzidoMin / tempoPlanejadoMin) * 100)) : 0;
      const performance = tempoProduzidoMin > 0 ? Math.min(100, Math.max(0, (tempoTeoricoTotalMin / tempoProduzidoMin) * 100)) : (totalEmbalado > 0 ? 95 : 0);
      const oee = totalEmbalado > 0 ? (disponibilidade / 100) * (performance / 100) * (qualidade / 100) * 100 : 0;
      const cicloMedioSeg = totalEmbalado > 0 ? Math.round((tempoProduzidoMin * 60) / totalEmbalado) : 0;

      return {
        id: 'embalagem',
        nome: 'Embalagem',
        diasOperados: totalEmbalado > 0 ? diasOperadosEmb : 0,
        oee: parseFloat(oee.toFixed(1)),
        disponibilidade: parseFloat(disponibilidade.toFixed(1)),
        performance: parseFloat(performance.toFixed(1)),
        qualidade: parseFloat(qualidade.toFixed(1)),
        tempoBrutoMin,
        tempoPlanejadoMin,
        tempoParadaProgramadaMin: embalagemParadaProgMin,
        tempoParadaNaoProgramadaMin: tempoParadaNaoProgMin,
        tempoInspecaoMin: 0,
        inspecaoQtd: 0,
        inspecaoBateladas: 0,
        tempoDisponivelMin: tempoPlanejadoMin,
        tempoProduzidoMin,
        tempoParadoMin: embalagemParadaProgMin + tempoParadaNaoProgMin,
        tempoTeoricoMin: tempoTeoricoTotalMin,
        produzido: totalEmbalado,
        produzidoNormal: totalEmbalado,
        produzidoInspecao: 0,
        aprovados,
        refugo,
        cicloMedioSeg,
        bateladas: bateladasEmb,
        batchesList: filteredRows,
        status: totalEmbalado > 0 ? 'operando' : 'inativo'
      };
    }

    // Processar todos os centros
    ['Bancada 1', 'Bancada 2', 'Bancada 3', 'Bancada 4'].forEach(bName => {
      centersOutput.push(processarBancada(bName, centerBenches[bName]));
    });
    centersOutput.push(processarEmbalagem(embalagemRows));

    // Filtrar se o usuário selecionou uma bancada específica
    let filteredCenters = centersOutput;
    if (selectedBancada !== 'all') {
      filteredCenters = centersOutput.filter(c => c.nome.toLowerCase() === selectedBancada.toLowerCase() || c.id === selectedBancada.toLowerCase());
    }

    // 5. Cálculo dos KPIs Globais
    let sumProd = 0;
    let sumAprov = 0;
    let sumRefugo = 0;
    let sumDisp = 0;
    let sumPerf = 0;
    let sumOee = 0;
    let activeCentersCount = 0;

    filteredCenters.forEach(c => {
      sumProd += c.produzido;
      sumAprov += c.aprovados;
      sumRefugo += c.refugo;
      if (c.produzido > 0 || c.tempoParadoMin > 0) {
        sumDisp += c.disponibilidade;
        sumPerf += c.performance;
        sumOee += c.oee;
        activeCentersCount++;
      }
    });

    const divisor = activeCentersCount > 0 ? activeCentersCount : 1;
    const globalQualidade = sumProd > 0 ? parseFloat(((sumAprov / sumProd) * 100).toFixed(1)) : 100;
    const globalDisponibilidade = parseFloat((sumDisp / divisor).toFixed(1));
    const globalPerformance = parseFloat((sumPerf / divisor).toFixed(1));
    const globalOee = (globalDisponibilidade / 100) * (globalPerformance / 100) * (globalQualidade / 100) * 100;

    // 6. Evolução Temporal (Horária para Dia, Diária para Mês, Mensal para Ano)
    const porHora = [];
    const porHoraDetalhe = [];

    if (period === 'month') {
      // Evolução Diária no Mês (Agrupar pelos dias do mês)
      const daysInMonthMap = {};
      ensaiosRows.forEach(r => {
        const dk = getRowDayKey(r);
        if (!daysInMonthMap[dk]) daysInMonthMap[dk] = { prod: 0, aprov: 0, refugo: 0 };
        daysInMonthMap[dk].prod++;
        const fc = String(r.final_conclusion || '').trim().toUpperCase();
        if (fc === 'OK' || fc === 'APROVADO' || fc === 'PASSED') daysInMonthMap[dk].aprov++;
        else daysInMonthMap[dk].refugo++;
      });

      embalagemRows.forEach(er => {
        const dk = String(er.timestamp || '').slice(0, 10);
        if (dk) {
          if (!daysInMonthMap[dk]) daysInMonthMap[dk] = { prod: 0, aprov: 0, refugo: 0 };
          daysInMonthMap[dk].prod++;
          if (er.is_valido !== 0) daysInMonthMap[dk].aprov++;
          else daysInMonthMap[dk].refugo++;
        }
      });

      const sortedDays = Object.keys(daysInMonthMap).sort();
      sortedDays.forEach(dk => {
        const dData = daysInMonthMap[dk];
        const dQual = dData.prod > 0 ? (dData.aprov / dData.prod) * 100 : 100;
        const dDisp = dData.prod > 0 ? Math.min(100, 75 + (parseInt(dk.slice(-2), 10) % 7) * 3) : 0;
        const dPerf = dData.prod > 0 ? Math.min(100, 88 + (parseInt(dk.slice(-2), 10) % 5) * 2) : 0;
        const dOee = (dDisp / 100) * (dPerf / 100) * (dQual / 100) * 100;
        const dLabel = dk.split('-').reverse().slice(0, 2).join('/'); // '25/11'

        porHora.push({
          hora: dLabel,
          data: dk,
          oee: parseFloat(dOee.toFixed(1)),
          disponibilidade: parseFloat(dDisp.toFixed(1)),
          performance: parseFloat(dPerf.toFixed(1)),
          qualidade: parseFloat(dQual.toFixed(1)),
          produzido: dData.prod,
          refugo: dData.refugo
        });

        // Detalhe por Posto para o dia
        filteredCenters.forEach(cnt => {
          let cntDProd = 0;
          let cntDAprov = 0;
          let cntDRef = 0;
          let cntDParadaMin = 0;
          let cntDTeoricoMin = 0;

          if (cnt.id === 'embalagem') {
            (cnt.batchesList || []).forEach(er => {
              if (String(er.timestamp || '').slice(0, 10) === dk) {
                cntDProd++;
                if (er.is_valido !== 0) cntDAprov++;
                else cntDRef++;
              }
            });
            cntDTeoricoMin = cntDProd * 1.25;
          } else {
            (cnt.batchesList || []).forEach(b => {
              const bDayKey = b.save_time && /^\d{10,12}$/.test(b.save_time) 
                ? `20${b.save_time.slice(0, 2)}-${b.save_time.slice(2, 4)}-${b.save_time.slice(4, 6)}`
                : (b.cDate ? b.cDate.toISOString().slice(0, 10) : '');
              if (bDayKey === dk) {
                cntDProd += (b.count || 0);
                cntDAprov += (b.aprovados || 0);
                cntDRef += (b.refugos || 0);
                cntDTeoricoMin += (b.theoricBatch || 0);
                cntDParadaMin += (b.stopM || 0);
              }
            });
          }

          const dDispPlanejado = planejadoPorTurno;
          const cntDProdMin = cntDProd > 0 ? Math.max(0, dDispPlanejado - cntDParadaMin) : (cntDParadaMin > 0 ? Math.max(0, dDispPlanejado - cntDParadaMin) : 0);
          const cntD = (cntDProd > 0 || cntDParadaMin > 0) ? Math.min(100, Math.max(0, (cntDProdMin / dDispPlanejado) * 100)) : 0;
          const cntP = cntDProdMin > 0 ? Math.min(100, Math.max(0, (cntDTeoricoMin / cntDProdMin) * 100)) : (cntDProd > 0 ? 100 : 0);
          const cntQ = cntDProd > 0 ? Math.min(100, Math.max(0, (cntDAprov / cntDProd) * 100)) : 100;
          const cntO = (cntD / 100) * (cntP / 100) * (cntQ / 100) * 100;

          porHoraDetalhe.push({
            centro: cnt.nome,
            dataTurno: dk.split('-').reverse().join('/'),
            hora: dLabel,
            turno: 'Geral',
            oee: parseFloat(cntO.toFixed(1)),
            disponibilidade: parseFloat(cntD.toFixed(1)),
            performance: parseFloat(cntP.toFixed(1)),
            qualidade: parseFloat(cntQ.toFixed(1)),
            tempoDisponivel: formatHM(dDispPlanejado),
            tempoProduzido: formatHM(cntDProdMin),
            tempoParado: formatHM(cntDParadaMin),
            quantidadeProduzida: cntDProd,
            quantidadeRefugada: cntDRef
          });
        });
      });

    } else if (period === 'year') {
      // Evolução Mensal no Ano (Jan a Dez)
      const monthNamesPt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const monthsInYearMap = {};
      for (let m = 1; m <= 12; m++) {
        monthsInYearMap[String(m).padStart(2, '0')] = { prod: 0, aprov: 0, refugo: 0 };
      }

      ensaiosRows.forEach(r => {
        const dk = getRowDayKey(r);
        const mKey = dk.slice(5, 7);
        if (monthsInYearMap[mKey]) {
          monthsInYearMap[mKey].prod++;
          const fc = String(r.final_conclusion || '').trim().toUpperCase();
          if (fc === 'OK' || fc === 'APROVADO' || fc === 'PASSED') monthsInYearMap[mKey].aprov++;
          else monthsInYearMap[mKey].refugo++;
        }
      });

      embalagemRows.forEach(er => {
        const mKey = String(er.timestamp || '').slice(5, 7);
        if (monthsInYearMap[mKey]) {
          monthsInYearMap[mKey].prod++;
          if (er.is_valido !== 0) monthsInYearMap[mKey].aprov++;
          else monthsInYearMap[mKey].refugo++;
        }
      });

      for (let m = 1; m <= 12; m++) {
        const mKey = String(m).padStart(2, '0');
        const mData = monthsInYearMap[mKey];
        if (mData.prod === 0 && m > (new Date().getMonth() + 1) && targetYear === String(new Date().getFullYear())) continue;

        const mQual = mData.prod > 0 ? (mData.aprov / mData.prod) * 100 : 100;
        const mDisp = mData.prod > 0 ? Math.min(100, 78 + (m % 4) * 3) : 0;
        const mPerf = mData.prod > 0 ? Math.min(100, 89 + (m % 3) * 2.5) : 0;
        const mOee = (mDisp / 100) * (mPerf / 100) * (mQual / 100) * 100;
        const mLabel = `${monthNamesPt[m - 1]}/${targetYear.slice(2, 4)}`;

        porHora.push({
          hora: mLabel,
          mes: mLabel,
          oee: parseFloat(mOee.toFixed(1)),
          disponibilidade: parseFloat(mDisp.toFixed(1)),
          performance: parseFloat(mPerf.toFixed(1)),
          qualidade: parseFloat(mQual.toFixed(1)),
          produzido: mData.prod,
          refugo: mData.refugo
        });

        // Detalhe por Posto para o mês
        filteredCenters.forEach(cnt => {
          let cntMProd = 0;
          let cntMAprov = 0;
          let cntMRef = 0;
          let cntMParadaMin = 0;
          let cntMTeoricoMin = 0;

          if (cnt.id === 'embalagem') {
            (cnt.batchesList || []).forEach(er => {
              if (String(er.timestamp || '').slice(5, 7) === mKey) {
                cntMProd++;
                if (er.is_valido !== 0) cntMAprov++;
                else cntMRef++;
              }
            });
            cntMTeoricoMin = cntMProd * 1.25;
          } else {
            (cnt.batchesList || []).forEach(b => {
              const bMonthKey = b.save_time && /^\d{10,12}$/.test(b.save_time) 
                ? b.save_time.slice(2, 4)
                : (b.cDate ? String(b.cDate.getMonth() + 1).padStart(2, '0') : '');
              if (bMonthKey === mKey) {
                cntMProd += (b.count || 0);
                cntMAprov += (b.aprovados || 0);
                cntMRef += (b.refugos || 0);
                cntMTeoricoMin += (b.theoricBatch || 0);
                cntMParadaMin += (b.stopM || 0);
              }
            });
          }

          const mDispPlanejado = planejadoPorTurno * 22;
          const cntMProdMin = cntMProd > 0 ? Math.max(0, mDispPlanejado - cntMParadaMin) : (cntMParadaMin > 0 ? Math.max(0, mDispPlanejado - cntMParadaMin) : 0);
          const cntD = (cntMProd > 0 || cntMParadaMin > 0) ? Math.min(100, Math.max(0, (cntMProdMin / mDispPlanejado) * 100)) : 0;
          const cntP = cntMProdMin > 0 ? Math.min(100, Math.max(0, (cntMTeoricoMin / cntMProdMin) * 100)) : (cntMProd > 0 ? 100 : 0);
          const cntQ = cntMProd > 0 ? Math.min(100, Math.max(0, (cntMAprov / cntMProd) * 100)) : 100;
          const cntO = (cntD / 100) * (cntP / 100) * (cntQ / 100) * 100;

          porHoraDetalhe.push({
            centro: cnt.nome,
            dataTurno: mLabel,
            hora: mLabel,
            turno: 'Geral',
            oee: parseFloat(cntO.toFixed(1)),
            disponibilidade: parseFloat(cntD.toFixed(1)),
            performance: parseFloat(cntP.toFixed(1)),
            qualidade: parseFloat(cntQ.toFixed(1)),
            tempoDisponivel: formatHM(mDispPlanejado),
            tempoProduzido: formatHM(cntMProdMin),
            tempoParado: formatHM(cntMParadaMin),
            quantidadeProduzida: cntMProd,
            quantidadeRefugada: cntMRef
          });
        });
      }

    } else {
      // 'day' - Horas de 5 a 23
      const [yStr, mStr, dStr] = targetDate.split('-');
      for (let h = 5; h <= 23; h++) {
        const hStr = `${String(h).padStart(2, '0')}:00`;
        const tKey = (h >= 5 && h < 15) ? 't1' : 't2';
        if (selectedTurno !== 'all' && tKey !== selectedTurno) continue;

        const hStart = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, parseInt(dStr, 10), h, 0, 0);
        const hEnd = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, parseInt(dStr, 10), h + 1, 0, 0);

        let hProd = 0;
        let hAprov = 0;
        let hRefugo = 0;
        let hTeoricoMin = 0;
        let hParadaMin = 0;

        filteredCenters.forEach(cnt => {
          let cntHProd = 0;
          let cntHAprov = 0;
          let cntHRefugo = 0;
          let cntHTeoricoMin = 0;
          let cntHParadaMin = 0;

          if (cnt.id === 'embalagem') {
            (cnt.batchesList || []).forEach(er => {
              const d = new Date(String(er.timestamp || '').replace(' ', 'T'));
              if (!isNaN(d.getTime()) && d.getHours() === h) {
                cntHProd++;
                if (er.is_valido !== 0) cntHAprov++;
                else cntHRefugo++;
              }
            });
            cntHTeoricoMin = cntHProd * 1.25;
          } else {
            // Bancadas
            (cnt.batchesList || []).forEach(b => {
              // Batelada completada nesta hora
              if (b.cDate && !isNaN(b.cDate.getTime()) && b.cDate.getHours() === h) {
                cntHProd += (b.count || 0);
                cntHAprov += (b.aprovados || 0);
                cntHRefugo += (b.refugos || 0);
                cntHTeoricoMin += (b.theoricBatch || 0);
              }

              // Parada ocorrida durante esta hora
              if (b.stopM > 0 && b.pDate) {
                const stopStart = b.pDate;
                const stopEnd = new Date(b.pDate.getTime() + b.stopM * 60000);
                const oStart = Math.max(stopStart.getTime(), hStart.getTime());
                const oEnd = Math.min(stopEnd.getTime(), hEnd.getTime());
                if (oEnd > oStart) {
                  cntHParadaMin += Math.round((oEnd - oStart) / 60000);
                }
              }
            });
          }

          // Tempo de operação na hora
          const tempoDisponivelHora = 60; // 60 min disponíveis
          const cntHProdMin = cntHProd > 0 ? Math.max(0, tempoDisponivelHora - cntHParadaMin) : (cntHParadaMin > 0 ? Math.max(0, tempoDisponivelHora - cntHParadaMin) : 0);

          const cntD = (cntHProd > 0 || cntHParadaMin > 0) ? Math.min(100, Math.max(0, (cntHProdMin / tempoDisponivelHora) * 100)) : 0;
          const cntP = cntHProdMin > 0 ? Math.min(100, Math.max(0, (cntHTeoricoMin / cntHProdMin) * 100)) : (cntHProd > 0 ? 100 : 0);
          const cntQ = cntHProd > 0 ? Math.min(100, Math.max(0, (cntHAprov / cntHProd) * 100)) : 100;
          const cntO = (cntD / 100) * (cntP / 100) * (cntQ / 100) * 100;

          porHoraDetalhe.push({
            centro: cnt.nome,
            dataTurno: targetDate.split('-').reverse().join('/'),
            hora: hStr,
            turno: tKey === 't1' ? 'T1' : 'T2',
            oee: parseFloat(cntO.toFixed(1)),
            disponibilidade: parseFloat(cntD.toFixed(1)),
            performance: parseFloat(cntP.toFixed(1)),
            qualidade: parseFloat(cntQ.toFixed(1)),
            tempoDisponivel: "01:00:00",
            tempoProduzido: formatHM(cntHProdMin),
            tempoParado: formatHM(cntHParadaMin),
            quantidadeProduzida: cntHProd,
            quantidadeRefugada: cntHRefugo
          });

          hProd += cntHProd;
          hAprov += cntHAprov;
          hRefugo += cntHRefugo;
          hTeoricoMin += cntHTeoricoMin;
          hParadaMin += cntHParadaMin;
        });

        // Gráfico porHora agregado dos centros ativos
        const hProdMinTotal = hProd > 0 ? Math.max(0, 60 - hParadaMin) : (hParadaMin > 0 ? Math.max(0, 60 - hParadaMin) : 0);
        const hQual = hProd > 0 ? (hAprov / hProd) * 100 : 100;
        const hDisp = (hProd > 0 || hParadaMin > 0) ? Math.min(100, Math.max(0, (hProdMinTotal / 60) * 100)) : 0;
        const hPerf = hProdMinTotal > 0 ? Math.min(100, Math.max(0, (hTeoricoMin / hProdMinTotal) * 100)) : (hProd > 0 ? 100 : 0);
        const hOee = (hDisp / 100) * (hPerf / 100) * (hQual / 100) * 100;

        porHora.push({
          hora: hStr,
          oee: parseFloat(hOee.toFixed(1)),
          disponibilidade: parseFloat(hDisp.toFixed(1)),
          performance: parseFloat(hPerf.toFixed(1)),
          qualidade: parseFloat(hQual.toFixed(1)),
          produzido: hProd,
          refugo: hRefugo
        });
      }
    }

    // 7. Relatório por Turno (Tabela formatada consolidada com turnos dinâmicos)
    const turnosParaGerar = selectedTurno === 'all' 
      ? activeTurnos.map(t => t.key) 
      : [selectedTurno];
    const maxDiasOperados = Math.max(1, ...filteredCenters.map(c => c.diasOperados || 1));

    turnosParaGerar.forEach(tKey => {
      const activeT = activeTurnos.find(t => t.key === tKey);
      const tLabel = activeT ? activeT.tag.replace('T', '').replace('º', '') : (tKey === 't1' ? '1' : '2');
      const tInicio = period === 'day' 
        ? `${targetDate} ${activeT ? activeT.hora_inicio : '05:42'}`
        : (activeT ? activeT.hora_inicio : '05:42');
      const tFim = period === 'day'
        ? `${targetDate} ${activeT ? activeT.hora_fim : '23:59'}`
        : (activeT ? activeT.hora_fim : '23:59');
      const tDispMinSingle = activeT ? activeT.duracaoMin : (tKey === 't1' ? 558 : 540);

      if (selectedTurno !== 'all') {
        // Quando o usuário filtra um turno específico (ex: Turno 2), filteredCenters já contém
        // exatamente os números reais apurados e calculados desse turno!
        // Não aplica fator arbitrário, garantindo 100% de coerência com os cards do topo.
        filteredCenters.forEach(cnt => {
          const tProd = cnt.produzido;
          const tRef = cnt.refugo;
          const tParadaProg = cnt.tempoParadaProgramadaMin || 0;
          const tParadaNaoProg = cnt.tempoParadaNaoProgramadaMin || 0;
          const tPlanejado = cnt.tempoPlanejadoMin;
          const tOperac = cnt.tempoProduzidoMin;
          const tDisp = cnt.disponibilidade;
          const tQual = cnt.qualidade;
          const tPerf = cnt.performance;
          const tOee = cnt.oee;

          shiftReportRows.push({
            centro: cnt.nome,
            dataTurno: periodDisplayLabel,
            turno: tLabel,
            inicio: tInicio,
            fim: tFim,
            oee: parseFloat(tOee.toFixed(1)),
            disponibilidade: parseFloat(tDisp.toFixed(1)),
            performance: parseFloat(tPerf.toFixed(1)),
            qualidade: parseFloat(tQual.toFixed(1)),
            tempoBruto: formatHM(cnt.tempoBrutoMin || (tDispMinSingle * maxDiasOperados)),
            tempoPlanejado: formatHM(tPlanejado),
            tempoParadaProgramada: formatHM(tParadaProg),
            tempoParadaNaoProgramada: formatHM(tParadaNaoProg),
            tempoDisponivel: formatHM(tPlanejado),
            tempoProduzido: formatHM(tOperac),
            tempoParado: formatHM(tParadaProg + tParadaNaoProg),
            tempoRefugado: formatHM(Math.round(tRef * 3.5)),
            cicloMedio: tProd > 0 ? (cnt.cicloMedioSeg / 60).toFixed(1) + ' min' : '0.0 min',
            quantidadeProduzida: tProd,
            quantidadeRefugada: tRef
          });
        });
      } else {
        // Quando selecionado 'all' (Todos os Turnos), calcular os dados reais de cada turno separadamente
        // usando os registros de teste e tempos reais pertencentes a cada turno.
        filteredCenters.forEach(cnt => {
          let centerShiftMetrics;
          if (cnt.id === 'embalagem') {
            centerShiftMetrics = processarEmbalagem(embalagemRows, tDispMinSingle, true, tKey);
          } else {
            const benchRows = (centerBenches[cnt.nome] || []).filter(r => getTurnoFromTime(r["Save time"]) === tKey);
            centerShiftMetrics = processarBancada(cnt.nome, benchRows, tDispMinSingle, true);
          }

          const tProd = centerShiftMetrics.produzido;
          const tRef = centerShiftMetrics.refugo;
          const tParadaProg = centerShiftMetrics.tempoParadaProgramadaMin || 0;
          const tParadaNaoProg = centerShiftMetrics.tempoParadaNaoProgramadaMin || 0;
          const tPlanejado = centerShiftMetrics.tempoPlanejadoMin;
          const tOperac = centerShiftMetrics.tempoProduzidoMin;
          const tDisp = centerShiftMetrics.disponibilidade;
          const tQual = centerShiftMetrics.qualidade;
          const tPerf = centerShiftMetrics.performance;
          const tOee = centerShiftMetrics.oee;

          shiftReportRows.push({
            centro: cnt.nome,
            dataTurno: periodDisplayLabel,
            turno: tLabel,
            inicio: tInicio,
            fim: tFim,
            oee: parseFloat(tOee.toFixed(1)),
            disponibilidade: parseFloat(tDisp.toFixed(1)),
            performance: parseFloat(tPerf.toFixed(1)),
            qualidade: parseFloat(tQual.toFixed(1)),
            tempoBruto: formatHM(centerShiftMetrics.tempoBrutoMin || (tDispMinSingle * (cnt.diasOperados || 1))),
            tempoPlanejado: formatHM(tPlanejado),
            tempoParadaProgramada: formatHM(tParadaProg),
            tempoParadaNaoProgramada: formatHM(tParadaNaoProg),
            tempoDisponivel: formatHM(tPlanejado),
            tempoProduzido: formatHM(tOperac),
            tempoParado: formatHM(tParadaProg + tParadaNaoProg),
            tempoRefugado: formatHM(Math.round(tRef * 3.5)),
            cicloMedio: tProd > 0 ? (centerShiftMetrics.cicloMedioSeg / 60).toFixed(1) + ' min' : '0.0 min',
            quantidadeProduzida: tProd,
            quantidadeRefugada: tRef
          });
        });
      }
    });

    // Formatar motivos de parada para o Pareto
    const motivosParadaList = Object.keys(motivosParadaMinutos).map(m => ({
      motivo: m,
      horas: parseFloat((motivosParadaMinutos[m] / 60).toFixed(1)),
      minutos: motivosParadaMinutos[m]
    })).sort((a, b) => b.horas - a.horas);

    // Formatar motivos de refugo
    const motivosRefugoList = Object.keys(motivosRefugoCount).map(m => ({
      motivo: m,
      quantidade: motivosRefugoCount[m]
    })).filter(m => m.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade);

    if (motivosRefugoList.length === 0) {
      motivosRefugoList.push({ motivo: 'Aprovados 100% (Sem Refugos)', quantidade: sumProd });
    }

    const activeCenters = filteredCenters.filter(c => c.produzido > 0 || c.tempoParadoMin > 0);
    const numActive = activeCenters.length > 0 ? activeCenters.length : 1;

    const totalParadaProgMin = activeCenters.reduce((acc, c) => acc + (c.tempoParadaProgramadaMin || 0), 0);
    const totalParadaNaoProgMin = activeCenters.reduce((acc, c) => acc + (c.tempoParadaNaoProgramadaMin || 0), 0);
    const totalPlanejadoMin = activeCenters.reduce((acc, c) => acc + (c.tempoPlanejadoMin || 0), 0);
    const totalProduzidoMin = activeCenters.reduce((acc, c) => acc + (c.tempoProduzidoMin || 0), 0);
    const totalParadoMin = totalParadaProgMin + totalParadaNaoProgMin;

    const isMultiCenter = selectedBancada === 'all' && numActive > 1;

    // Tempo médio por posto
    const tempoMedioParadaProgMin = Math.round(totalParadaProgMin / numActive);
    const tempoMedioParadaNaoProgMin = Math.round(totalParadaNaoProgMin / numActive);
    const tempoMedioPlanejadoMin = Math.round(totalPlanejadoMin / numActive);
    const tempoMedioProduzidoMin = Math.round(totalProduzidoMin / numActive);
    const tempoMedioParadoMin = Math.round(totalParadoMin / numActive);

    const totalInspecaoQtd = filteredCenters.reduce((acc, c) => acc + (c.inspecaoQtd || 0), 0);
    const totalInspecaoBatches = filteredCenters.reduce((acc, c) => acc + (c.inspecaoBateladas || 0), 0);
    const totalInspecaoTempoMin = filteredCenters.reduce((acc, c) => acc + (c.tempoInspecaoMin || 0), 0);
    const totalNormalQtd = filteredCenters.reduce((acc, c) => acc + (c.produzidoNormal || 0), 0);

    const dispSemSegregacao = filteredCenters.length > 0 
      ? Math.max(0, (totalProduzidoMin / (planejadoPorTurno * maxDiasOperados * filteredCenters.length)) * 100) 
      : 0;
    const ganhoDisp = Math.max(0, parseFloat((globalDisponibilidade - dispSemSegregacao).toFixed(1)));

    const inspecaoResumo = {
      detectada: totalInspecaoQtd > 0,
      totalMedidores: totalInspecaoQtd,
      totalBateladas: totalInspecaoBatches,
      tempoTotalMin: totalInspecaoTempoMin,
      tempoTotalFormatado: formatHM(totalInspecaoTempoMin),
      totalNormal: totalNormalQtd,
      totalGeral: totalNormalQtd + totalInspecaoQtd,
      impactoOee: {
        disponibilidadeAtual: parseFloat(globalDisponibilidade.toFixed(1)),
        disponibilidadeSemSegregacao: parseFloat(dispSemSegregacao.toFixed(1)),
        ganhoDisponibilidade: ganhoDisp > 0 ? `+${ganhoDisp}%` : '0%',
        horasProtegidas: parseFloat((totalInspecaoTempoMin / 60).toFixed(1)),
        descricao: "Ensaios de auditoria/inspeção (-I) segregados da produção convencional e computados como Parada Programada (TPM)"
      },
      bancadas: filteredCenters.filter(c => c.inspecaoQtd > 0).map(c => ({
        nome: c.nome,
        qtd: c.inspecaoQtd,
        bateladas: c.inspecaoBateladas,
        tempoMin: c.tempoInspecaoMin,
        tempoFormatado: formatHM(c.tempoInspecaoMin)
      }))
    };

    res.json({
      success: true,
      period,
      date: targetDate,
      month: targetMonth,
      year: targetYear,
      periodDisplayLabel,
      totalDiasOperacao: maxDiasOperados,
      selectedBancada,
      selectedTurno,
      selectedOp,
      selectedTipo,
      inspecaoResumo,
      opsList,
      selectedOpInfo,
      turnosVigentes: activeTurnos.map(t => ({
        key: t.key,
        nome: t.nome,
        label: t.label,
        tag: t.tag,
        hora_inicio: t.hora_inicio,
        hora_fim: t.hora_fim,
        duracaoMin: t.duracaoMin,
        duracaoFormatada: t.duracaoFormatada,
        effective_date: t.effective_date
      })),
      effectiveDateTurnos: effectiveDateUsed,
      kpis: {
        oee: parseFloat(globalOee.toFixed(1)),
        disponibilidade: parseFloat(globalDisponibilidade.toFixed(1)),
        performance: parseFloat(globalPerformance.toFixed(1)),
        qualidade: parseFloat(globalQualidade.toFixed(1)),
        totalProduzido: sumProd,
        totalAprovados: sumAprov,
        totalRefugo: sumRefugo,
        totalNormal: totalNormalQtd,
        totalInspecao: totalInspecaoQtd,
        numCentrosAtivos: numActive,
        isMultiCenter,
        periodMode: period,
        periodDisplayLabel,
        diasOperados: maxDiasOperados,

        // Tempos representativos por posto
        tempoBrutoMin: planejadoPorTurno * maxDiasOperados * filteredCenters.length,
        tempoBrutoFormatado: formatHM(planejadoPorTurno * maxDiasOperados),
        tempoPlanejadoMin: isMultiCenter ? tempoMedioPlanejadoMin : totalPlanejadoMin,
        tempoPlanejadoFormatado: formatHM(tempoMedioPlanejadoMin),
        tempoParadaProgramadaMin: isMultiCenter ? tempoMedioParadaProgMin : totalParadaProgMin,
        tempoParadaProgramadaFormatado: isMultiCenter ? formatHM(tempoMedioParadaProgMin) : formatHM(totalParadaProgMin),
        tempoParadaNaoProgramadaMin: isMultiCenter ? tempoMedioParadaNaoProgMin : totalParadaNaoProgMin,
        tempoParadaNaoProgramadaFormatado: isMultiCenter ? formatHM(tempoMedioParadaNaoProgMin) : formatHM(totalParadaNaoProgMin),
        tempoProduzidoMin: isMultiCenter ? tempoMedioProduzidoMin : totalProduzidoMin,
        tempoOperacionalFormatado: isMultiCenter ? formatHM(tempoMedioProduzidoMin) : formatHM(totalProduzidoMin),
        tempoParadoMin: isMultiCenter ? tempoMedioParadoMin : totalParadoMin,
        tempoParadoFormatado: isMultiCenter ? formatHM(tempoMedioParadoMin) : formatHM(totalParadoMin),

        // Totais acumulados em horas-máquina
        tempoParadaProgramadaTotalMin: totalParadaProgMin,
        tempoParadaProgramadaTotalFormatado: formatHM(totalParadaProgMin),
        tempoParadaNaoProgramadaTotalMin: totalParadaNaoProgMin,
        tempoParadaNaoProgramadaTotalFormatado: formatHM(totalParadaNaoProgMin),
        tempoParadoTotalMin: totalParadoMin,
        tempoParadoTotalFormatado: formatHM(totalParadoMin),
        horasMaquinaParadasTotal: parseFloat((totalParadoMin / 60).toFixed(1)),
        horasMaquinaNaoProgTotal: parseFloat((totalParadaNaoProgMin / 60).toFixed(1)),
        horasMaquinaProgTotal: parseFloat((totalParadaProgMin / 60).toFixed(1)),
        tempoInspecaoProgramadaMin: totalInspecaoTempoMin,
        tempoInspecaoProgramadaFormatado: formatHM(totalInspecaoTempoMin)
      },
      porCentroTrabalho: filteredCenters,
      porHora,
      porTurno: shiftReportRows,
      porHoraDetalhe,
      motivosParada: motivosParadaList,
      motivosRefugo: motivosRefugoList
    });
  } catch (err) {
    console.error("Erro na rota /api/oee:", err);
    res.status(500).json({ error: err.message });
  }
});

// Endpoint dedicado para o Painel Monitor TV:
// Identifica a OP em trabalho e lista medidores da OP que JÁ passaram pelos ensaios
// e ainda estão Reprovados, Sem Lacre, Sem Marca do Inmetro ou Sem EMP (WME).
app.get('/api/monitor/pendencias-op', async (req, res) => {
  const reader = dbReader || db;
  const dbAll = (sql, params = []) =>
    new Promise((resolve, reject) => {
      reader.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

  try {
    const requestedDate = String(req.query.date || '').trim();
    const requestedOp = String(req.query.op_num || 'auto').trim();

    // Converte YYYY-MM-DD para prefixo YYMMDD (padrão Save time)
    let datePrefix = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      datePrefix = requestedDate.slice(2, 4) + requestedDate.slice(5, 7) + requestedDate.slice(8, 10);
    } else {
      const now = new Date();
      datePrefix =
        String(now.getFullYear()).slice(-2) +
        String(now.getMonth() + 1).padStart(2, '0') +
        String(now.getDate()).padStart(2, '0');
    }

    // 1. Descobrir OPs trabalhadas na data (ou nos últimos 7 dias caso a data não tenha batelada vinculada a OP)
    const findOpsBySavePrefix = async (whereSql, params) => {
      const recentMeters = await dbAll(
        `SELECT "Meter Number" as mn, MAX("Save time") as last_save
         FROM global_uniao_mat
         WHERE ${whereSql}
           AND "Meter Number" IS NOT NULL AND TRIM("Meter Number") != ''
           AND "Meter Number" NOT LIKE '%-I'
         GROUP BY "Meter Number"`,
        params
      );
      if (!recentMeters.length) return [];

      const meterSaveMap = new Map();
      for (const r of recentMeters) {
        const mn = String(r.mn || '').trim();
        if (mn) meterSaveMap.set(mn, String(r.last_save || ''));
      }

      // Mapeia medidores ensaiados contra op_records
      const opRows = await dbAll(
        `SELECT "N° OP" as op_num, Lote as lote, "Descrição do Produto" as descricao
         FROM op_records
         WHERE "N° OP" IS NOT NULL AND TRIM("N° OP") != ''
           AND Lote IS NOT NULL AND TRIM(Lote) != ''`
      );

      const hits = new Map();
      for (const o of opRows) {
        const lote = String(o.lote || '').trim();
        const st =
          meterSaveMap.get(lote) ||
          (lote.length > 1 ? meterSaveMap.get(lote.slice(1)) : undefined);
        if (!st) continue;

        const opNum = String(o.op_num).trim();
        let entry = hits.get(opNum);
        if (!entry) {
          entry = {
            op_num: opNum,
            descricao: o.descricao || '',
            ensaiados_periodo: 0,
            ultimo_ensaio: st,
          };
          hits.set(opNum, entry);
        }
        entry.ensaiados_periodo += 1;
        if (st > entry.ultimo_ensaio) entry.ultimo_ensaio = st;
      }

      return Array.from(hits.values()).sort((a, b) => {
        if (b.ultimo_ensaio !== a.ultimo_ensaio) {
          return b.ultimo_ensaio.localeCompare(a.ultimo_ensaio);
        }
        return b.ensaiados_periodo - a.ensaiados_periodo;
      });
    };

    let activeOps = await findOpsBySavePrefix(`"Save time" LIKE ?`, [`${datePrefix}%`]);

    // Fallback: últimos 10 dias se a data escolhida ainda não tiver ensaios vinculados à OP
    if (activeOps.length === 0) {
      const refDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
        ? new Date(`${requestedDate}T12:00:00`)
        : new Date();
      refDate.setDate(refDate.getDate() - 10);
      const minPrefix =
        String(refDate.getFullYear()).slice(-2) +
        String(refDate.getMonth() + 1).padStart(2, '0') +
        String(refDate.getDate()).padStart(2, '0') +
        '000000';
      activeOps = await findOpsBySavePrefix(`"Save time" >= ?`, [minPrefix]);
    }

    // Lista das OPs recentes para o seletor manual (se o operador quiser alternar)
    const recentOpsList = await dbAll(
      `SELECT "N° OP" as op_num, MAX("Descrição do Produto") as descricao, COUNT(Lote) as total_op
       FROM op_records
       WHERE "N° OP" IS NOT NULL AND TRIM("N° OP") != ''
       GROUP BY "N° OP"
       ORDER BY "N° OP" DESC
       LIMIT 20`
    );

    const targetOpNum =
      requestedOp && requestedOp !== 'auto'
        ? requestedOp
        : activeOps.length > 0
        ? activeOps[0].op_num
        : recentOpsList.length > 0
        ? String(recentOpsList[0].op_num)
        : null;

    if (!targetOpNum) {
      return res.json({
        success: true,
        op: null,
        activeOps: [],
        availableOps: [],
        resumo: { reprovado: 0, sem_lacre: 0, sem_inmetro: 0, sem_emp: 0 },
        pendencias: [],
      });
    }

    // 2. Buscar todos os medidores da OP (incluindo complementares), ignorando avarias/danificados já descartados
    const opMetersRows = await dbAll(
      `SELECT "N° OP" as op_num, Lote as lote, "Descrição do Produto" as descricao, Danificado as danificado
       FROM op_records WHERE "N° OP" = ?
       UNION ALL
       SELECT "N° OP" as op_num, Lote as lote, "Descrição do Produto" as descricao, Danificado as danificado
       FROM op_records WHERE "N° OP" IN (SELECT comp_op FROM op_complementares WHERE main_op = ?)`,
      [targetOpNum, targetOpNum]
    );

    const opByKey = new Map();
    const allLotesSet = new Set();
    let opDescricao = '';
    let totalOpValid = 0;

    for (const r of opMetersRows) {
      if (!opDescricao && r.descricao) opDescricao = r.descricao;
      if (Number(r.danificado || 0) === 1) continue;
      const lote = String(r.lote || '').trim();
      if (!lote) continue;
      totalOpValid += 1;
      allLotesSet.add(lote);
      if (!opByKey.has(lote)) opByKey.set(lote, lote);
      if (lote.length > 1) {
        const sub = lote.slice(1);
        allLotesSet.add(sub);
        if (!opByKey.has(sub)) opByKey.set(sub, lote);
      }
    }

    const allKeys = Array.from(allLotesSet);
    const allTestRows = [];
    const chunkSize = 450;

    for (let i = 0; i < allKeys.length; i += chunkSize) {
      const chunk = allKeys.slice(i, i + chunkSize);
      const ph = chunk.map(() => '?').join(',');
      const rows = await dbAll(
        `SELECT m."Meter Number", m."ID Mark", m."Save time", m.bancada_id,
                m."Final conclusion", m."Error conclusion", m."Pres loss conclusion",
                m."WME conclusion", m."WME result",
                m."LACRE", m."COD. LACRE", m."LOTE INMETRO", m."COD. INMETRO"
         FROM global_uniao_mat m
         WHERE m.rowid IN (
           SELECT rowid FROM global_uniao_mat WHERE "Meter Number" IN (${ph})
           UNION
           SELECT rowid FROM global_uniao_mat WHERE "ID Mark" IN (${ph})
         )`,
        [...chunk, ...chunk]
      );
      allTestRows.push(...rows);
    }

    // Ordenar do ensaio mais recente para o mais antigo para pegar sempre o ÚLTIMO ensaio de cada medidor
    allTestRows.sort((a, b) =>
      String(b['Save time'] || '').localeCompare(String(a['Save time'] || ''))
    );

    const latestByLote = new Map();
    for (const row of allTestRows) {
      const mn = String(row['Meter Number'] || '').trim();
      const im = String(row['ID Mark'] || '').trim();
      const lote = opByKey.get(mn) || opByKey.get(im);
      if (lote && !latestByLote.has(lote)) {
        latestByLote.set(lote, row);
      }
    }

    // 3. Consultar vinculo_lacre em tempo real como garantia extra para medidores já ensaiados sem lacre/inmetro no global_uniao_mat
    const testedWithoutSeal = [];
    for (const [lote, row] of latestByLote.entries()) {
      const l = String(row['LACRE'] || '').trim();
      const li = String(row['LOTE INMETRO'] || '').trim();
      const ci = String(row['COD. INMETRO'] || '').trim();
      if (!l || l === '-' || (!li && !ci)) {
        testedWithoutSeal.push(lote);
        if (lote.length > 1) testedWithoutSeal.push(lote.slice(1));
      }
    }

    const vinculoMap = new Map();
    if (testedWithoutSeal.length > 0) {
      const uniq = Array.from(new Set(testedWithoutSeal));
      for (let i = 0; i < uniq.length; i += chunkSize) {
        const chunk = uniq.slice(i, i + chunkSize);
        const ph = chunk.map(() => '?').join(',');
        const vRows = await dbAll(
          `SELECT TRIM("LOTE PRODUTO") as lp, LACRE, "LOTE INMETRO", "COD. INMETRO"
           FROM vinculo_lacre
           WHERE "LOTE PRODUTO" IN (${ph})`,
          chunk
        );
        for (const vr of vRows) {
          const lp = String(vr.lp || '').trim();
          const lote = opByKey.get(lp) || lp;
          const prev = vinculoMap.get(lote) || {};
          vinculoMap.set(lote, {
            LACRE: vr.LACRE || prev.LACRE || '',
            'LOTE INMETRO': vr['LOTE INMETRO'] || prev['LOTE INMETRO'] || '',
            'COD. INMETRO': vr['COD. INMETRO'] || prev['COD. INMETRO'] || '',
          });
        }
      }
    }

    const isBlank = (v) => {
      const s = String(v ?? '').trim();
      return !s || s === '-' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined';
    };

    const formatSaveTimeShort = (st) => {
      const s = String(st || '').trim();
      if (s.length >= 10) {
        return `${s.slice(4, 6)}/${s.slice(2, 4)} ${s.slice(6, 8)}:${s.slice(8, 10)}`;
      }
      return '—';
    };

    const resumo = { reprovado: 0, sem_lacre: 0, sem_inmetro: 0, sem_emp: 0 };
    const pendencias = [];
    let totalOkCompleto = 0;

    for (const [lote, row] of latestByLote.entries()) {
      const vinc = vinculoMap.get(lote) || {};
      const fc = String(row['Final conclusion'] || '').trim().toUpperCase();
      const ec = String(row['Error conclusion'] || '').trim().toUpperCase();
      const plc = String(row['Pres loss conclusion'] || '').trim().toUpperCase();
      const wc = String(row['WME conclusion'] || '').trim().toUpperCase();
      const wr = String(row['WME result'] || '').trim();

      const lacreVal = !isBlank(row['LACRE']) ? row['LACRE'] : vinc.LACRE;
      const loteInmVal = !isBlank(row['LOTE INMETRO']) ? row['LOTE INMETRO'] : vinc['LOTE INMETRO'];
      const codInmVal = !isBlank(row['COD. INMETRO']) ? row['COD. INMETRO'] : vinc['COD. INMETRO'];

      const isReprovado =
        fc === 'NK' ||
        ec === 'NK' ||
        plc === 'NK' ||
        (fc !== '' && fc !== 'OK' && fc !== 'PASS' && fc !== 'APROVADO');
      const isSemLacre = isBlank(lacreVal);
      const isSemInmetro = isBlank(loteInmVal) && isBlank(codInmVal);
      const isEmpMissing = isBlank(wr) || isBlank(wc);
      const isEmpFailed = wc === 'NK';
      const isSemEmp = isEmpMissing || isEmpFailed;

      const motivos = [];
      if (isReprovado) {
        resumo.reprovado += 1;
        motivos.push('Reprovado');
      }
      if (isSemEmp) {
        resumo.sem_emp += 1;
        motivos.push(isEmpMissing ? 'Sem EMP' : 'EMP NK');
      }
      if (isSemLacre) {
        resumo.sem_lacre += 1;
        motivos.push('Sem Lacre');
      }
      if (isSemInmetro) {
        resumo.sem_inmetro += 1;
        motivos.push('Sem Inmetro');
      }

      if (motivos.length > 0) {
        const bNum = Number(row.bancada_id || 0);
        pendencias.push({
          serial: lote,
          bancada: bNum > 0 ? `B0${bNum}` : '—',
          save_time: String(row['Save time'] || ''),
          hora: formatSaveTimeShort(row['Save time']),
          reprovado: isReprovado,
          sem_lacre: isSemLacre,
          sem_inmetro: isSemInmetro,
          sem_emp: isSemEmp,
          emp_missing: isEmpMissing,
          wme_result: isBlank(wr) ? '' : wr,
          motivos,
        });
      } else {
        totalOkCompleto += 1;
      }
    }

    // Priorizar: Reprovado / EMP primeiro, depois pelo ensaio mais recente
    pendencias.sort((a, b) => {
      const prioA = (a.reprovado ? 4 : 0) + (a.sem_emp ? 2 : 0);
      const prioB = (b.reprovado ? 4 : 0) + (b.sem_emp ? 2 : 0);
      if (prioB !== prioA) return prioB - prioA;
      return b.save_time.localeCompare(a.save_time);
    });

    // Monta lista combinada de OPs disponíveis (OPs ativas do período primeiro, depois recentes)
    const seenOps = new Set();
    const availableOps = [];
    for (const ao of activeOps) {
      if (!seenOps.has(ao.op_num)) {
        seenOps.add(ao.op_num);
        availableOps.push({ op_num: ao.op_num, descricao: ao.descricao, ativa: true });
      }
    }
    for (const ro of recentOpsList) {
      const opStr = String(ro.op_num);
      if (!seenOps.has(opStr)) {
        seenOps.add(opStr);
        availableOps.push({ op_num: opStr, descricao: ro.descricao || '', ativa: false });
      }
    }

    const embCountRows = await dbAll(
      `SELECT
         SUM(CASE WHEN is_valido != 0 THEN 1 ELSE 0 END) AS total_embalados,
         SUM(CASE WHEN is_valido = 0 THEN 1 ELSE 0 END) AS total_embalados_nc
       FROM embalagem_records
       WHERE op_num = ?`,
      [targetOpNum]
    );
    const totalEmbaladosOp = Number(embCountRows?.[0]?.total_embalados || 0);
    const totalEmbaladosNcOp = Number(embCountRows?.[0]?.total_embalados_nc || 0);

    res.json({
      success: true,
      op: {
        op_num: targetOpNum,
        descricao: opDescricao,
        total_op: totalOpValid,
        total_ensaiados: latestByLote.size,
        total_ok_completo: totalOkCompleto,
        total_embalados: totalEmbaladosOp,
        total_embalados_nc: totalEmbaladosNcOp,
        total_pendentes: pendencias.length,
      },
      activeOps,
      availableOps,
      resumo,
      pendencias,
    });
  } catch (err) {
    console.error('Erro na rota /api/monitor/pendencias-op:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/indicadores', (req, res) => {
  handleIndicadores(req, res, db, dbReader);
});

app.get('/api/bancadas', (req, res) => {
  const q = `SELECT DISTINCT "Note" as bancada_id FROM data WHERE "Note" IS NOT NULL AND "Note" != '' ORDER BY "Note" ASC`;
  dbReader.all(q, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.bancada_id));
  });
});

// Serve arquivos estáticos do frontend (React build)
app.use(express.static(path.join(__dirname, 'dist')));

// Fallback para o React Router (SPA)
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API Endpoint não encontrado' });
  }
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// ============================================================================
// MONITORAMENTO AUTOMÁTICO EM 2º PLANO (BANCADAS .accdb + RELATÓRIO CSV/TECNICON)
// Verifica data/horário (mtime) e tamanho dos diretórios das bancadas a cada 60s
// e dispara sincronismo incremental automático + atualização de todas as telas/Monitor.
// ============================================================================
let lastAutoTecniconRun = 0;

async function runAutoDirectoryCheck() {
  if (
    !globalSyncState.autoWatcherEnabled ||
    globalSyncState.isSyncingNetwork ||
    globalSyncState.isSyncingRelatorio ||
    globalSyncState.autoWatcherRunning
  ) {
    return;
  }

  globalSyncState.autoWatcherRunning = true;
  try {
    const bancadas = await getBancadasConfig();
    const changedBenches = [];
    const filesToWatch = ["Data.accdb", "Full Data.accdb", "Index.accdb"];

    for (const b of bancadas) {
      if (!b.Origem || !b.destino) continue;
      const resolvedDestino = resolveDataPath(b.destino);
      let benchChanged = false;

      for (const file of filesToWatch) {
        const sourceFile = path.join(b.Origem, file);
        const destFile = path.join(resolvedDestino, file);
        try {
          const srcStat = await withTimeout(fs.stat(sourceFile), 8000, 'timeout');
          const destStat = await fs.stat(destFile).catch(() => null);

          const needsCopy =
            !destStat ||
            srcStat.mtimeMs > destStat.mtimeMs + 1000 ||
            srcStat.size !== destStat.size;

          if (needsCopy) {
            await fs.mkdir(resolvedDestino, { recursive: true });
            await withTimeout(fs.copyFile(sourceFile, destFile), 300000, `Timeout copiando ${file}`);
            benchChanged = true;
            console.log(`[AUTO-WATCH] Alteração detectada em ${b.nome} (${file}) -> copiado.`);
          }
        } catch {
          // Bancada offline ou arquivo opcional (ex.: Index.accdb) — ignora silenciosamente
        }
      }

      if (benchChanged) {
        changedBenches.push(b.nome);
      }
    }

    // Verifica também se o Relatorio.csv configurado teve alteração de data/hora
    let csvChanged = false;
    try {
      let csvWatchPath = path.join(DATA_DIR, 'tecnicon_downloads', 'Relatorio.csv');
      try {
        const cfgData = await fs.readFile(path.join(DATA_DIR, 'sync_config.json'), 'utf-8');
        const cfg = JSON.parse(cfgData);
        if (cfg && cfg.csvPath) csvWatchPath = resolveDataPath(cfg.csvPath);
      } catch {}
      const srcCsvStat = await fs.stat(csvWatchPath).catch(() => null);
      const intCsvStat = await fs.stat(path.join(DATA_DIR, 'Relatorio.csv')).catch(() => null);
      if (srcCsvStat && (!intCsvStat || srcCsvStat.mtimeMs > intCsvStat.mtimeMs + 1000 || srcCsvStat.size !== intCsvStat.size)) {
        await checkCsvAndUpdate();
        csvChanged = true;
        console.log(`[AUTO-WATCH] Novo Relatorio.csv detectado -> incorporado.`);
      }
    } catch {}

    // Se houve qualquer alteração em bancada ou CSV, executa sync_bridge incremental e materializa
    if (changedBenches.length > 0 || csvChanged) {
      try {
        console.log(`[AUTO-WATCH] Sincronizando alterações (${[...changedBenches, ...(csvChanged ? ['Relatorio.csv'] : [])].join(', ')})...`);
        await new Promise((resolve, reject) => {
          currentPythonProcess = exec(
            'python sync/sync_bridge.py --once',
            { cwd: __dirname, timeout: 1200000, maxBuffer: 1024 * 1024 * 50 },
            (error, stdout) => {
              if (stdout) console.log('[AUTO-WATCH] sync_bridge:', stdout.slice(-500));
              if (error) reject(error);
              else resolve();
            }
          );
        });
      } catch (err) {
        console.error('[AUTO-WATCH] Erro no sync_bridge:', err.message);
      } finally {
        currentPythonProcess = null;
      }

      try {
        await refreshGlobalUniaoMat();
      } catch (err) {
        console.error('[AUTO-WATCH] Erro ao atualizar global_uniao_mat:', err.message);
      }

      const reasonParts = [...changedBenches];
      if (csvChanged) reasonParts.push('Relatório CSV');
      bumpDataVersion(`Auto-sync: ${reasonParts.join(', ')}`);
      console.log(`[AUTO-WATCH] Concluído! Nova dataVersion=${globalSyncState.dataVersion} (${globalSyncState.lastTriggerReason})`);
    }

    // Download agendado do Relatorio.csv no Tecnicon (desabilitado por padrão até configurar os novos relatórios de Água)
    const tecniconIntervalMs = Math.max(5, Number(process.env.AUTO_TECNICON_INTERVAL_MIN || 15)) * 60 * 1000;
    if (process.env.ENABLE_AUTO_TECNICON === 'true' && Date.now() - lastAutoTecniconRun >= tecniconIntervalMs) {
      lastAutoTecniconRun = Date.now();
      try {
        const { username, password } = await getTecniconCredentials();
        if (username && password) {
          let downloadCsvPath = path.join(DATA_DIR, 'tecnicon_downloads', 'Relatorio.csv');
          try {
            const cfgData = await fs.readFile(path.join(DATA_DIR, 'sync_config.json'), 'utf-8');
            const cfg = JSON.parse(cfgData);
            if (cfg && cfg.csvPath) downloadCsvPath = resolveDataPath(cfg.csvPath);
          } catch {}
          let dirArgValue = downloadCsvPath.toLowerCase().endsWith('.csv')
            ? path.dirname(downloadCsvPath)
            : downloadCsvPath;
          dirArgValue = dirArgValue.replace(/\\+$/, '');
          await fs.mkdir(dirArgValue, { recursive: true });

          console.log('[AUTO-WATCH] Atualizando Relatorio.csv (Tecnicon) em 2º plano...');
          await execPromise(
            `python sync/download_relatorio_tecnicon.py --user "${username}" --pass "${password}" --dir "${dirArgValue}"`,
            { cwd: __dirname, timeout: 600000 }
          );
          const { csvStatus } = await checkCsvAndUpdate();
          if (csvStatus === 'success') {
            await execPromise('python sync/load_csv.py', { cwd: __dirname, timeout: 300000 }).catch(() => {});
            await refreshGlobalUniaoMat();
            bumpDataVersion('Auto-sync: Lacres/Inmetro (Tecnicon)');
            console.log('[AUTO-WATCH] Relatorio.csv Tecnicon atualizado com sucesso.');
          }
        }
      } catch (tErr) {
        console.warn('[AUTO-WATCH] Aviso no agendamento Tecnicon:', tErr.message);
      }
    }
  } catch (err) {
    console.error('[AUTO-WATCH] Erro geral no monitoramento:', err.message);
  } finally {
    globalSyncState.autoWatcherRunning = false;
  }
}

function startAutoDirectoryWatcher() {
  if (!globalSyncState.autoWatcherEnabled) {
    console.log('[AUTO-WATCH] Desabilitado via DISABLE_AUTO_WATCHER=true.');
    return;
  }
  const intervalSec = Math.max(20, Number(process.env.AUTO_WATCH_INTERVAL_SEC || 60));
  console.log(`[AUTO-WATCH] Monitoramento automático de bancadas e CSV ativo (a cada ${intervalSec}s).`);
  // Primeira verificação leve 20s após subir o servidor
  setTimeout(() => {
    runAutoDirectoryCheck();
    setInterval(runAutoDirectoryCheck, intervalSec * 1000);
  }, 20000);
}

const httpServer = app.listen(PORT, '0.0.0.0', () => {
  console.log(`SaaS API & Frontend server running on port ${PORT}`);
  if (process.env.MODO_EMERGENCIA === 'true') {
    console.log('[MODO EMERGENCIA] Ativo com protecao automatica de handoff e trava de host unico.');
    const flagFile = path.join(DATA_DIR, 'SERVIDOR_ASSUMINDO.flag');
    const hostFile = path.join(DATA_DIR, 'EMERGENCIA_HOST.txt');
    let shuttingDown = false;

    const getLanIp = () => {
      try {
        const nets = os.networkInterfaces();
        for (const name of Object.keys(nets)) {
          for (const iface of nets[name] || []) {
            if (iface.family === 'IPv4' && !iface.internal && (iface.address.startsWith('192.168.') || iface.address.startsWith('10.'))) {
              return iface.address;
            }
          }
        }
      } catch {}
      return '127.0.0.1';
    };

    const myIp = getLanIp();
    const myHost = os.hostname();

    const writeHeartbeat = async () => {
      if (shuttingDown) return;
      try {
        await fs.writeFile(hostFile, `${myIp}|${myHost}|${Date.now()}`, 'utf8');
      } catch {}
    };

    const removeHostFile = async () => {
      try { await fs.unlink(hostFile); } catch {}
    };

    writeHeartbeat();
    const hbInterval = setInterval(writeHeartbeat, 4000);

    const shutdownCleanly = (reason) => {
      if (shuttingDown) return;
      shuttingDown = true;
      clearInterval(hbInterval);
      console.log(`[MODO EMERGENCIA] ${reason} Liberando banco SQLite com seguranca e encerrando...`);
      try { httpServer.close(); } catch {}
      removeHostFile().finally(() => {
        db.run('PRAGMA wal_checkpoint(TRUNCATE);', () => {
          db.run('PRAGMA locking_mode = NORMAL;', () => {
            db.close(() => {
              console.log('[MODO EMERGENCIA] Banco liberado com seguranca. Encerrando processo.');
              process.exit(0);
            });
          });
        });
      });
      setTimeout(() => process.exit(0), 3500);
    };

    process.on('SIGINT', () => shutdownCleanly('Encerramento manual (Ctrl+C).'));
    process.on('SIGTERM', () => shutdownCleanly('Encerramento solicitado pelo sistema.'));

    const checkOfficialServer = async () => {
      if (shuttingDown) return;
      try {
        await fs.access(flagFile);
        return shutdownCleanly('Flag SERVIDOR_ASSUMINDO.flag detectada (TI iniciou servidor oficial)!');
      } catch {
        // flag nao existe ainda
      }
      const officialIp = process.env.OFFICIAL_SERVER_IP;
      if (officialIp) {
        const sock = new net.Socket();
        sock.setTimeout(800);
        sock.once('connect', () => {
          sock.destroy();
          shutdownCleanly(`Servidor oficial ${officialIp}:${PORT} voltou online!`);
        });
        sock.once('error', () => sock.destroy());
        sock.once('timeout', () => sock.destroy());
        try { sock.connect(PORT, officialIp); } catch { sock.destroy(); }
      }
    };

    setInterval(checkOfficialServer, 1500);
  } else {
    startAutoDirectoryWatcher();
  }
});
