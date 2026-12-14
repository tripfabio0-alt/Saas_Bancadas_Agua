import re

with open('server.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add /api/operadores
operadores_api = """
app.get('/api/operadores', (req, res) => {
  const date = req.query.date;
  dbReader.get("SELECT quantidade FROM operadores_dia WHERE data = ?", [date], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ quantidade: row ? row.quantidade : null });
  });
});

app.post('/api/operadores', (req, res) => {
  const { date, quantidade } = req.body;
  dbWriter.run("INSERT INTO operadores_dia (data, quantidade) VALUES (?, ?) ON CONFLICT(data) DO UPDATE SET quantidade=excluded.quantidade", [date, quantidade], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.get('/api/dashboard/stats', (req, res) => {"""

content = content.replace("app.get('/api/dashboard/stats', (req, res) => {", operadores_api)

# 2. Add modelsQuery for diario
diario_block_target = """        const perfBancadas = Object.values(perfBancadasMap);

        // Fetch Embalagem Data"""
diario_block_replace = """        const perfBancadas = Object.values(perfBancadasMap);

        const models_count = {};
        (rows || []).forEach(r => {
           const m = r["G Size"] || "Desconhecido";
           if (!models_count[m]) models_count[m] = 0;
           models_count[m]++;
        });
        const modelsCountArray = Object.keys(models_count).map(k => ({ modelo: k, count: models_count[k] }));

        // Fetch Embalagem Data"""
content = content.replace(diario_block_target, diario_block_replace)

# 3. Fix res.json for diario to include models_count
diario_res_json = """          res.json({ kpis, timeline, perfBancadas, embalagemTimeline, turnos: turnos || [] });"""
diario_res_json_replace = """          res.json({ kpis, timeline, perfBancadas, embalagemTimeline, turnos: turnos || [], models_count: modelsCountArray });"""
content = content.replace(diario_res_json, diario_res_json_replace)

# 4. Add modelsQuery for non-diario
non_diario_block_target = """    const bancadasQuery = `
      SELECT 
        "Note" as bancada,"""
non_diario_block_replace = """    const modelsQuery = `
      SELECT "G Size" as modelo, COUNT(*) as count 
      FROM data WHERE ${baseWhere} GROUP BY "G Size"
    `;

    const bancadasQuery = `
      SELECT 
        "Note" as bancada,"""
content = content.replace(non_diario_block_target, non_diario_block_replace)

# 5. Fix non-diario queries nesting
non_diario_res_json_target = """        dbReader.all(bancadasQuery, params, (err, perfBancadas) => {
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
        });"""
non_diario_res_json_replace = """        dbReader.all(bancadasQuery, params, (err, perfBancadas) => {
          if (err) return res.status(500).json({ error: err.message });

          dbReader.all(modelsQuery, params, (err, models_count) => {
            if (err) return res.status(500).json({ error: err.message });

            dbReader.get(embalagemQuery, embParams, (err, embStats) => {
              if (err) console.error("Erro embalagem dashboard:", err);
              kpis.total_embalado = embStats ? embStats.total_embalado : 0;
              
              const embalagemTimeline = []; 
              
              dbReader.all("SELECT * FROM turnos_config ORDER BY effective_date ASC, hora_inicio ASC", (err, turnos) => {
                res.json({ kpis, timeline, perfBancadas, embalagemTimeline, turnos: turnos || [], models_count: models_count || [] });
              });
            });
          });
        });"""
content = content.replace(non_diario_res_json_target, non_diario_res_json_replace)

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(content)

print("server.js patched for OEE")
