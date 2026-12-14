const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const db = new sqlite3.Database('database.sqlite');
db.all(`PRAGMA table_info(data)`, (err, dataRows) => {
  db.all(`PRAGMA table_info(full_data)`, (err, fullDataRows) => {
    // Generate the exact same query as server.js
    const dataColsSet = new Set(dataRows.map(r => r.name));
    const dataColumns = dataRows.map(r => `d."${r.name}"`);
    const filteredDataCols = dataColumns.filter(c => c !== 'd."LACRE"' && c !== 'd."Meter Number"' && c !== 'd."Start Time"' && c !== 'd."Finish Time"');
    
    const fullDataAggregated = fullDataRows
      .filter(r => !dataColsSet.has(r.name) && r.name !== 'Start Time' && r.name !== 'Finish Time')
      .map(r => `MAX(f."${r.name}") AS "${r.name}"`);

    const fullDataSelect = fullDataRows
      .filter(r => !dataColsSet.has(r.name) && r.name !== 'Start Time' && r.name !== 'Finish Time')
      .map(r => `f_agg."${r.name}"`);
      
    const vinculoCols = ["LOTE PRODUTO", "DATA VINCULO", "COD. LACRE", "SEQ. LOTE", "TIPO", "COD. INMETRO", "LOTE INMETRO"];
    const vinculoSelect = vinculoCols.map(c => `COALESCE(v_lote."${c}", v_qr."${c}", v_cod."${c}") AS "${c}"`);

    const selectList = [
      ...filteredDataCols,
      `COALESCE(v_lote."LOTE PRODUTO", v_qr."LOTE PRODUTO", v_cod."LOTE PRODUTO", d."Meter Number") AS "Meter Number"`,
      `COALESCE(v_lote."LACRE", v_qr."LACRE", v_cod."LACRE", d."LACRE") AS "LACRE"`,
      `f_times."Start Time" AS "Start Time"`,
      `f_times."Finish Time" AS "Finish Time"`,
      `f_times.steps_json AS steps_json`,
      ...fullDataSelect,
      ...vinculoSelect,
      `NULL AS "Oscilação de Pressão"`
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
    
    const createTableSql = `
      CREATE TABLE global_uniao_mat_new AS
      SELECT 
        ${selectList}
      FROM data d
      LEFT JOIN (
        SELECT 
          bancada_id, "Save time", "Meter Position",
          ${fullDataAggregated.join(",\n            ")}
        FROM full_data f
        GROUP BY bancada_id, "Save time", "Meter Position"
      ) f_agg ON d.bancada_id = f_agg.bancada_id AND d."Save time" = f_agg."Save time" AND d."Meter Position" = f_agg."Meter Position"
      LEFT JOIN (
        SELECT 
          bancada_id, "Save time", "Meter Position",
          MAX(CASE WHEN "Start Time" IS NOT NULL AND TRIM("Start Time") != '' AND TRIM("Start Time") != '-' THEN "Start Time" END) AS "Start Time",
          MAX(CASE WHEN "Finish Time" IS NOT NULL AND TRIM("Finish Time") != '' AND TRIM("Finish Time") != '-' THEN "Finish Time" END) AS "Finish Time",
          json_group_array(json_object('name', NULL, 'start', "Start Time", 'finish', "Finish Time")) AS steps_json
        FROM full_data
        GROUP BY bancada_id, "Save time", "Meter Position"
      ) f_times ON d.bancada_id = f_times.bancada_id AND d."Save time" = f_times."Save time" AND d."Meter Position" = f_times."Meter Position"
      LEFT JOIN temp_lacre_agrupado v_lote ON TRIM(d."Meter Number") = v_lote."LOTE PRODUTO"
      LEFT JOIN temp_lacre_agrupado v_qr ON TRIM(d."Meter Number") = v_qr."LACRE"
      LEFT JOIN temp_lacre_agrupado v_cod ON TRIM(d."LACRE") = v_cod."COD. LACRE"
      GROUP BY d."Meter Number", d."ID Mark"
    `;

    db.run(createTempSql, (err) => {
      if (err) return console.error('Error in createTempSql:', err);
      db.run('DROP TABLE IF EXISTS global_uniao_mat_new', (err) => {
        db.run(createTableSql, (err) => {
          if (err) return console.error('Error in createTableSql:', err);
          console.log('Success!');
        });
      });
    });
  });
});
