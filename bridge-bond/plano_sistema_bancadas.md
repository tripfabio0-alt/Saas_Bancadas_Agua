# Plano Completo do Sistema SaaS Bancadas
> Documento técnico para entender e recriar o sistema em outra plataforma

---

## 1. Visão Geral da Arquitetura

```
Bancadas de Ensaio          Motor de Cópia            BD Local
(PCs remotos na rede)  -->  (server.js Node)  -->  database.sqlite
  Data.accdb                  \\UNC\share\...         (SQLite)
  Full Data.accdb             → local BD\             |
                                                       ↓
Tecnicon ERP (Web)       -->  download_relatorio   /api/... (Express :3001)
  Relatorio.csv               _tecnicon.py              ↓
                           -->  sync_bridge.py       Frontend React (Vite)
                                (Python)                 Telas
```

O sistema é composto por **3 camadas principais**:
1. **Motor de Sincronização** (Python) — lê os BDs das bancadas e o CSV do ERP
2. **Backend/API** (Node.js / Express) — serve dados via REST, gerencia SQLite
3. **Frontend** (React/Vite) — exibe as telas para o usuário

---

## 2. Motor de Cópia dos BDs das Bancadas para Local

### 2.1 Configuração das Bancadas (bancadas_config.json)

Cada bancada tem:

| Campo | Exemplo | Descrição |
|---|---|---|
| `id` | `1` | ID numérico único |
| `nome` | `"Bancada 1"` | Nome exibido na UI |
| `Origem` | `\\laboratorio-gas\D\App\file\database\` | Caminho UNC de rede |
| `destino` | `C:\Users\User\Documents\BD\database1\` | Pasta local de cópia |

**Bancadas configuradas:**
- Bancada 1 → `\\laboratorio-gas\D\App\file\database\`
- Bancada 2 (Unidade D) → `\\desktop-pdmskm4\D\Small Flow\file\database\`
- Bancada 2 (Unidade E) → `\\desktop-pdmskm4\E\Small Flow\file\database\`
- Bancada 3 → `\\desktop-bancada\D\Small Flow\file\database\`
- Bancada 4 → `\\bancadagas4\D\Small Flow\file\database\`

### 2.2 Arquivos copiados de cada bancada

Para cada bancada, dois arquivos são copiados:
- `Data.accdb` — dados resumidos (uma linha por ensaio)
- `Full Data.accdb` — dados detalhados (etapas de ensaio, medições por ponto)

### 2.3 Fluxo de Cópia

```
ROTA: POST /api/sync-network
  │
  ├── Para cada bancada em bancadas_config.json:
  │     ├── Cria pasta destino se não existir
  │     ├── Copia "Data.accdb" de \\UNC → C:\...\BD\database{N}\
  │     └── Copia "Full Data.accdb" de \\UNC → C:\...\BD\database{N}\
  │
  ├── Executa download_relatorio_tecnicon.py (baixa Relatorio.csv do ERP)
  │
  ├── Executa sync_bridge.py --once (lê os .accdb copiados → SQLite)
  │
  └── Executa refreshGlobalUniaoMat() (reconstrói view materializada)
```

**Detalhes técnicos da cópia:**
- Timeout: 5 min para stat de rede (`300000ms`), 15 min para cópia (`900000ms`)
- A cópia via botão manual sempre força (não verifica mtime)
- Após a cópia do servidor, o `sync_bridge.py` faz uma segunda cópia de segurança local em `~/Documents/BD/SaaS_Bancada_{N}/` e trabalha com essa cópia

---

## 3. Motor de Leitura dos BDs (sync_bridge.py)

**Arquivo:** `sync/sync_bridge.py`

O script roda em loop infinito (ou com `--once`) a cada **5 minutos**.

```
LOOP PRINCIPAL (a cada 5 min):
  Para cada bancada em bancadas_config.json:
    sync_access_file(Data.accdb, bancada_id)
    sync_access_file(Full Data.accdb, bancada_id)
  sync_relatorio_csv(Relatorio.csv)
```

### 3.1 Função sync_access_file() — Passo a Passo

```
1. Verifica se o arquivo existe
2. CÓPIA DE SEGURANÇA LOCAL:
     shutil.copy2(db_path, ~/Documents/BD/SaaS_Bancada_{N}/{filename})
     db_path = cópia local (trabalha com cópia, não com rede)

3. Define target_table:
     "Full Data" no nome → target_table = "full_data"
     caso contrário      → target_table = "data"

4. Otimização por mtime:
     Lê sync_state.json para ver se mtime mudou
     Se não mudou e force=False → PULA (não relê)

5. Conecta no Access via pyodbc:
     DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ={db_path}

6. Lista todas as tabelas do arquivo Access
     Ordena em ordem decrescente (mais recentes primeiro)

7. Define "tabelas ativas" (nunca pula):
     - As 2 primeiras da lista
     - Tabela do mês atual (YYMM e YYYYMM)
     - Tabela do mês anterior
     - Tabela de hoje (YYMMDD)
     - Tabela de ontem
     - Nomes especiais: "Data", "FullData"

8. Para cada tabela:
     a. Se for histórica e já sincronizada → PULA
     b. Descobre coluna de ID: "ID Mark", "NO", "IDMark", "Mark", "ID"
     c. Descobre coluna de ordenação: "Save time", "SaveTime", "NO"
     d. Monta query:
          SELECT * FROM [{table_name}] ORDER BY [{order_col}] DESC
     e. Executa via pandas.read_sql()
     f. Mapeia colunas com map_columns()
     g. Converte tipos (numérico vs texto)
     h. Cria composite_id:
          - data: "{bancada_id}_{ID Mark}"
          - full_data: "{bancada_id}_{table}_{ID Mark}_{SEQ}_{Test point}_{row}"
     i. Adiciona bancada_id e sync_at
     j. upsert_sqlite() → INSERT OR REPLACE INTO {target_table}
     k. Salva estado em sync_state.json

9. Atualiza mtime no sync_state.json
```

### 3.2 Mapeamento de Colunas (map_columns)

O Access de diferentes bancadas pode ter nomes de colunas diferentes. O sistema normaliza:

| Campo Padrão | Variações aceitas |
|---|---|
| `ID Mark` | IDMark, Mark, NO, ID, Id |
| `Meter Number` | MeterNumber, Medidor, Serial, Serie, LoteProduto |
| `Save time` | SaveTime, DataHora, Data, Time |
| `Qmax` | VazaoQmax, MaximumFlow |
| `Qmin` | VazaoQmin, MinimumFlow |
| `Customer` | Cliente, Proprietario, Destinatario |
| `Error conclusion` | ErrorConclusion, ConclusaoErro |
| `Final conclusion` | FinalConclusion, ConclusaoFinal |
| `LACRE` | LacreComercial, Selo |
| `Start Time` | StartTime, Starttime |
| `Finish Time` | FinishTime, Finishtime |

### 3.3 Tabelas SQLite criadas

**Tabela `data`** (resumo do ensaio — uma linha por medidor)

| Coluna | Tipo | Descrição |
|---|---|---|
| `composite_id` | TEXT PK | `{bancada_id}_{ID Mark}` |
| `bancada_id` | INTEGER | ID da bancada |
| `Meter Number` | TEXT | Número de série do medidor |
| `Meter Position` | TEXT | Posição na bancada |
| `ID Mark` | TEXT | Número sequencial interno do Access |
| `LACRE` | TEXT | Código do lacre comercial |
| `Error conclusion` | TEXT | OK ou NK (resultado de erro de medição) |
| `Customer` | TEXT | Cliente |
| `Save time` | TEXT | Data/hora do ensaio |
| `Note` | TEXT | Nome da bancada (campo identificador) |
| `G Size` | TEXT | Tamanho do medidor (G0.6, G1.6...) |
| `Final conclusion` | TEXT | OK ou NK (resultado final) |
| `WME conclusion` | TEXT | OK ou NK (resultado WME) |

**Tabela `full_data`** (detalhes por ponto/etapa de ensaio)

| Coluna | Tipo | Descrição |
|---|---|---|
| `composite_id` | TEXT PK | `{bancada_id}_{table}_{ID Mark}_{SEQ}_{TP}_{row}` |
| `bancada_id` | INTEGER | ID da bancada |
| `ID Mark` | TEXT | Referência ao ensaio (chave de junção com `data`) |
| `Meter Position` | TEXT | Posição na bancada |
| `Save time` | TEXT | Data/hora do ensaio |
| `Name` | TEXT | Nome da etapa de ensaio |
| `Start Time` | TEXT | Início da etapa |
| `Finish Time` | TEXT | Fim da etapa |
| `Standard flow` | REAL | Vazão padrão |
| `Test time` | REAL | Tempo de teste |
| `Error` | REAL | Erro medido |
| `Pressure Loss` | REAL | Perda de carga |
| `Meter pressure` | REAL | Pressão do medidor |
| `Meter temperature` | REAL | Temperatura do medidor |
| `Qmax`, `Qmin`, `Qt` | REAL | Pontos de vazão |

**Tabela `vinculo_lacre`** (vínculo lacre ↔ lote Tecnicon)

| Coluna | Tipo | Descrição |
|---|---|---|
| `LACRE` | TEXT PK | Código do lacre |
| `LOTE PRODUTO` | TEXT | Lote do produto no ERP |
| `DATA VINCULO` | TEXT | Data do vínculo |
| `COD. LACRE` | TEXT | Código alternativo do lacre |
| `SEQ. LOTE` | TEXT | Sequência do lote |
| `TIPO` | TEXT | Tipo (ex: G = garantia) |
| `COD. INMETRO` | TEXT | Código de aprovação Inmetro |
| `LOTE INMETRO` | TEXT | Lote Inmetro |

---

## 4. View Materializada global_uniao_mat

Esta é a **tabela mais importante** — consolida tudo para consulta rápida no frontend.

> [!IMPORTANT]
> A tabela `global_uniao_mat` é **reconstruída completamente** a cada sincronismo.
> Fluxo: `DROP TABLE global_uniao_mat_new` → `CREATE TABLE AS SELECT` → `DROP TABLE global_uniao_mat` → `RENAME global_uniao_mat_new TO global_uniao_mat`

### Query de Construção (simplificada)

```sql
-- 1. Cria tabela temporária com lacres agrupados por LOTE PRODUTO
CREATE TEMP TABLE temp_lacre_agrupado AS
WITH MinMax AS (
  SELECT TRIM("LOTE PRODUTO") AS "LOTE PRODUTO",
    MIN(_rowid_) as min_row,
    MAX(_rowid_) as max_row
  FROM vinculo_lacre
  WHERE "LOTE PRODUTO" IS NOT NULL AND TRIM("LOTE PRODUTO") != ''
  GROUP BY TRIM("LOTE PRODUTO")
)
SELECT
  -- Resolve se é lacre ECQ/EAA (trocado) ou normal
  CASE WHEN lote LIKE 'ECQ%' OR lote LIKE 'EAA%' THEN COD_LACRE ELSE lote END as "LOTE PRODUTO",
  CASE WHEN lote LIKE 'ECQ%' OR lote LIKE 'EAA%' THEN lote ELSE lacre END as "LACRE",
  ...
FROM MinMax mm
JOIN vinculo_lacre v_max ON v_max._rowid_ = mm.max_row
JOIN vinculo_lacre v_min ON v_min._rowid_ = mm.min_row;

-- 2. Cria a tabela materializada
CREATE TABLE global_uniao_mat_new AS
SELECT
  -- Colunas do data (exceto LACRE e Meter Number que serão resolvidos abaixo)
  d.*,

  -- Meter Number e LACRE resolvidos via 3 estratégias de join
  COALESCE(v_lote."LOTE PRODUTO", v_qr."LOTE PRODUTO", v_cod."LOTE PRODUTO", d."Meter Number") AS "Meter Number",
  COALESCE(v_lote."LACRE", v_qr."LACRE", v_cod."LACRE", d."LACRE") AS "LACRE",

  -- Tempos do full_data
  f_times."Start Time",
  f_times."Finish Time",
  f_times.steps_json,  -- JSON array das etapas [{name, start, finish}]

  -- Dados agregados do full_data (MAX por bancada/save_time/posição)
  f_agg."Qmax", f_agg."Qmin", f_agg."Qt", f_agg."Error", ...

  -- Campos do vinculo_lacre
  COALESCE(v_lote."LOTE PRODUTO", v_qr."LOTE PRODUTO", ...) AS "LOTE PRODUTO",
  COALESCE(v_lote."COD. INMETRO", ...) AS "COD. INMETRO",
  ...

  -- Oscilação de pressão calculada
  ROUND(ABS("Pressure Loss Max" - "Pressure Loss Min"), 2) AS "Oscilação de Pressão"

FROM (
  -- Pega o registro mais recente de cada medidor
  SELECT *, MAX("Save time") FROM data GROUP BY "Meter Number", "ID Mark"
) d

-- Agrega full_data por (bancada, save_time, posição)
LEFT JOIN (
  SELECT bancada_id, "Save time", "Meter Position",
    MAX(f."Qmax") AS "Qmax", MAX(f."Error") AS "Error", ...
  FROM full_data f
  GROUP BY bancada_id, "Save time", "Meter Position"
) f_agg ON d.bancada_id = f_agg.bancada_id
       AND d."Save time" = f_agg."Save time"
       AND d."Meter Position" = f_agg."Meter Position"

-- Pega Start/Finish time e steps_json do full_data
LEFT JOIN (
  SELECT bancada_id, "Save time", "Meter Position",
    MAX("Start Time") AS "Start Time",
    MAX("Finish Time") AS "Finish Time",
    json_group_array(json_object('name', "Name", 'start', "Start Time", 'finish', "Finish Time")) AS steps_json
  FROM full_data
  GROUP BY bancada_id, "Save time", "Meter Position"
) f_times ON d.bancada_id = f_times.bancada_id
          AND d."Save time" = f_times."Save time"
          AND d."Meter Position" = f_times."Meter Position"

-- Resolve LACRE via 3 estratégias de join com vinculo_lacre:
LEFT JOIN temp_lacre_agrupado v_lote ON TRIM(d."Meter Number") = v_lote."LOTE PRODUTO"
LEFT JOIN temp_lacre_agrupado v_qr   ON TRIM(d."Meter Number") = v_qr."LACRE"
LEFT JOIN temp_lacre_agrupado v_cod  ON TRIM(d."LACRE") = v_cod."COD. LACRE";
```

**Índices criados na view materializada:**
- `idx_mat_op` → coluna `"N° OP"`
- `idx_mat_time` → coluna `"Save time"`
- `idx_mat_meter` → coluna `"Meter Number"`
- `idx_mat_bancada` → coluna `"Note"`

---

## 5. Telas do Sistema — Informações, APIs e Queries

### 5.1 Login (/login)

**Arquivo:** `src/pages/Login.tsx`

**Informações exibidas:** Formulário de login simples.

**Fluxo de autenticação:**
1. Busca usuário na tabela `usuarios` do SQLite
2. Se não encontrar → chama `download_relatorio_tecnicon.py --user X --pass Y` (valida no Tecnicon)
3. Se autenticado pelo Tecnicon → cria usuário local automaticamente

**API:**
```
POST /api/login
  Body: { username, password }
  Response: { success, user: { username, role, can_edit } }
```

---

### 5.2 Dashboard (/dashboard)

**Arquivo:** `src/pages/Dashboard.tsx`

**Informações exibidas:**
- KPIs do dia: total ensaiado, aprovados (OK), reprovados (NK)
- KPIs de Error conclusion e WME conclusion
- Timeline de produção por hora (barras empilhadas OK/NK)
- Distribuição por modelo (G0.6, G1.6, G2.5...)
- OEE calculado no frontend (Disponibilidade × Performance × Qualidade)
- Quantidade de operadores por dia (editável)
- Timeline de embalagem por hora
- Performance por bancada (aprovados/reprovados)

**Filtros disponíveis:** Bancada, Modelo, Período (Diário/Semanal/Mensal/Anual/Tudo), Referência de tempo (início/fim do ensaio)

**API:**
```
GET /api/dashboard/stats?bancadaFilter=all&modeloFilter=all&periodType=diario&timeRef=fim
```

**Query no servidor (periodType=diario):**
```sql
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
WHERE {filtros_bancada_modelo} AND (
  d."Save time" GLOB '{yy}{mm}{dd}*' OR
  d."Save time" GLOB '{yyyy}-{mm}-{dd}*' OR
  d."Save time" GLOB '{dd}/{mm}/{yyyy}*' OR
  -- + padrões de ontem
)
GROUP BY d._rowid_
```

**Resposta:**
```json
{
  "kpis": { "total": 150, "final_ok": 140, "final_nk": 10, "error_ok": 142,
            "total_embalado": 120, "total_ensaios": 130, "total_testes": 20 },
  "timeline": [{ "label": "07", "aprovados": 30, "reprovados": 2 }],
  "perfBancadas": [{ "bancada": "Bancada 1", "aprovados": 80, "models_count": {...} }],
  "embalagemTimeline": [...],
  "turnos": [...],
  "models_count": [{ "modelo": "G1.6", "count": 80 }]
}
```

---

### 5.3 Ensaios / Tabela Geral (/ensaios)

**Arquivo:** `src/pages/Ensaios.tsx`

**Informações exibidas:**
- Tabela paginada com todos os ensaios (`global_uniao_mat`)
- Colunas configuráveis (visibilidade e ordem, salvas em `layout_config.json`)
- Busca por texto (serial, cliente, lote, ID Mark)
- Filtro por bancada, resultado (OK/NK), OP
- Ordenação por qualquer coluna
- Export para Excel

**Colunas especiais calculadas no frontend:**
- `tempo_padrao` — vindo de `meter_settings.json` por modelo
- `tempo_real` — `Finish Time - Start Time`
- `grafico_etapas` — barra visual das etapas de ensaio (usa `steps_json`)
- `Oscilação de Pressão` — calculado no servidor durante a materialização

**API:**
```
GET /api/global_uniao?page=0&pageSize=100&search=&bancadaFilter=all
                       &resultadoFilter=all&opFilter=&orderBy="Save time"&orderDirection=DESC
```

**Query executada:**
```sql
SELECT * FROM global_uniao_mat
WHERE 1=1
  [AND "Note" = ?]                -- bancadaFilter
  [AND "Error conclusion" LIKE ?] -- resultadoFilter
  [AND "N° OP" = ?]               -- opFilter
  [AND "Meter Number" LIKE ? OR "LOTE PRODUTO" LIKE ? OR
       "Customer" LIKE ? OR "ID Mark" LIKE ? OR composite_id LIKE ?]  -- search
ORDER BY "Save time" DESC
LIMIT {pageSize} OFFSET {page * pageSize}
```

---

### 5.4 Detalhe do Ensaio (/ensaio/:id)

**Arquivo:** `src/pages/EnsaioDetalhe.tsx`

**Informações exibidas:**
- Todos os campos do medidor selecionado
- Tabela de etapas de ensaio com Start/Finish time
- Dados do full_data: vazão, temperatura, pressão por etapa

---

### 5.5 Ordens de Produção — OP (/op)

**Arquivo:** `src/pages/Op.tsx` (2389 linhas)

**Informações exibidas:**
- Lista de OPs com progresso (ensaiados vs total da OP)
- Status de avaria, complementares de OP
- Detalhamento: medidores apontados, data de produção
- Gráfico de performance por modelo/turno
- Export para Excel

**Tabelas usadas:**
- `op_records` — lista de OPs com total de medidores
- `op_complementares` — OPs relacionadas/complementares
- `global_uniao_mat` — quantidade já ensaiada por OP
- `embalagem_records` — quantidade já embalada por OP
- `pallet_reads` — leituras de pallet por OP
- `op_metadata` — metadados da OP (operador, data)
- `auditoria_op` — log de ações de avaria

**APIs usadas:**
```
GET  /api/op
GET  /api/op/:op_num/details
POST /api/op                    -- cria/atualiza OP
POST /api/op/upload             -- importa CSV de OPs
POST /api/op/:op_num/complementar
GET  /api/op_counts             -- contagem de ensaiados por OP
GET  /api/embalagem_counts      -- contagem de embalados por OP
GET  /api/pallet_reads/:op_num
POST /api/pallet_reads
GET  /api/op_metadata/:op_num
POST /api/op_metadata
GET  /api/auditoria_op
POST /api/auditoria_op
```

**Query principal (contagem de ensaiados por OP):**
```sql
SELECT "N° OP", COUNT(DISTINCT "Meter Number") as ensaiados
FROM global_uniao_mat
WHERE "N° OP" IS NOT NULL AND "N° OP" != ''
GROUP BY "N° OP"
```

---

### 5.6 Embalagem (/embalagem)

**Arquivo:** `src/pages/Embalagem.tsx`

**Informações exibidas:**
- Leitura de serial físico para embalagem (scan/teclado)
- Validação: verifica se o serial foi ensaiado e aprovado
- Verifica se o lacre é válido (vínculo com Tecnicon)
- Status visual por serial (aprovado, pendente, avaria, etc.)
- Histórico de embalagens e não conformidades por OP

**Tabelas usadas:**
- `embalagem_records` — registro de cada medidor embalado
- `embalagem_history` — histórico de não conformidades
- `global_uniao_mat` — verifica resultado do ensaio do serial

**APIs:**
```
GET  /api/embalagem/:op_num
POST /api/embalagem
PUT  /api/embalagem/:serial_fisico
GET  /api/embalagem_history/:op_num
```

---

### 5.7 Inspeção (/inspecao)

**Arquivo:** `src/pages/Inspecao.tsx`

**Informações exibidas:**
- Criação de inspeções por OP (amostragem NQA)
- Separação de pallets por inspeção
- Leitura de seriais por caixa/pallet
- Status de ensaio por medidor da amostra

**Tabelas usadas:**
- `inspecoes` — cabeçalho da inspeção (modelo, OP, amostra NQA)
- `inspecoes_pallets` — pallets associados
- `inspecoes_medidores` — medidores sorteados para inspeção
- `global_uniao_mat` — resultado de ensaio de cada serial

**APIs:**
```
GET  /api/inspecoes
POST /api/inspecoes
GET  /api/inspecoes/:id
POST /api/inspecoes/:id/pallets
GET  /api/inspecoes/:id/medidores
PUT  /api/inspecoes_medidores/:id
```

---

### 5.8 Consulta por Serial (/consulta-serial)

**Arquivo:** `src/pages/ConsultaLote.tsx`

**Informações exibidas:**
- Busca por serial/número de medidor
- Retorna todos os ensaios históricos do serial
- Dados de lacre, lote, Inmetro

**Query:**
```sql
SELECT * FROM global_uniao_mat
WHERE "Meter Number" LIKE ? OR "LACRE" LIKE ? OR "ID Mark" LIKE ?
ORDER BY "Save time" DESC
```

---

### 5.9 Consulta de Inspeção (/consulta-inspecao)

**Arquivo:** `src/pages/ConsultaInspecao.tsx`

**Informações exibidas:** Consulta de inspeções por OP ou lote, status de cada inspeção.

---

### 5.10 Consulta Geral (/consulta-geral)

**Arquivo:** `src/pages/ConsultaGeral.tsx`

**Informações exibidas:** Consulta avançada com múltiplos filtros e exportação de resultados.

---

### 5.11 Engenharia (/engenharia)

**Arquivo:** `src/pages/Engenharia.tsx` (1410 linhas)

**Abas disponíveis:**
1. **Configuração de Bancadas** — edita `bancadas_config.json` (origem/destino UNC)
2. **Layout de Colunas** — define colunas visíveis e ordem (tabela ensaios)
3. **Layout OP** — define layout da tela de OP
4. **Configurações de Medidores** — tempo de ensaio e setup por modelo (G0.6, G1.6...)
5. **Turnos** — configura horários de turno com data de vigência
6. **Nomenclaturas** — padrões GLOB para reconhecimento de seriais
7. **Usuários** — gerencia usuários, roles e permissões
8. **Auditoria** — log de ações de avaria nas OPs
9. **Lacres Danificados** — lista lacres trocados (substituição de lacre)
10. **Configuração CSV** — define caminho do Relatorio.csv do ERP

**APIs usadas:**
```
GET/POST /api/config/bancadas
GET/POST /api/config/layout
GET/POST /api/config/op_layout
GET/POST /api/config/meter_settings
GET/POST /api/config/csv_path
GET/POST /api/config/avarias
GET/POST /api/turnos
GET/POST /api/nomenclaturas
GET/PUT/DELETE /api/users/{username}
GET  /api/lacres_danificados/export
GET  /api/auditoria_op
```

---

### 5.12 Ajuda (/ajuda)

**Arquivo:** `src/pages/Ajuda.tsx`

**Informações exibidas:**
- Documentação de uso do sistema
- Status atual do sincronismo (isSyncingNetwork, isDeepSyncing, results)
- Botões para disparar sincronismo manual de rede e de CSV

**APIs:**
```
GET  /api/sync-status     -- retorna globalSyncState
POST /api/sync-network    -- inicia sincronismo completo
POST /api/sync-relatorio  -- inicia só o CSV do Tecnicon
```

---

## 6. Fluxo Completo de Sincronização — Passo a Passo

```
Usuário clica "Sincronizar" na tela de Ajuda
  ↓
POST /api/sync-network
  ↓
[SERVER] Para cada bancada em bancadas_config.json:
  fs.copyFile(\\UNC\Data.accdb → C:\...\BD\database{N}\Data.accdb)       [timeout: 15min]
  fs.copyFile(\\UNC\Full Data.accdb → C:\...\BD\database{N}\Full Data.accdb)
  ↓
[SERVER] python sync/download_relatorio_tecnicon.py --user FABIO --pass ...
  → Faz login no Tecnicon (selenium/requests)
  → Baixa Relatorio.csv para ~/Downloads/tecnicon/Relatorio.csv
  → server.js move para bridge-bond/Relatorio.csv (substitui)
  ↓
[SERVER] python sync/sync_bridge.py --once
  → Para cada bancada:
      shutil.copy2(Data.accdb → ~/Documents/BD/SaaS_Bancada_{N}/)   [cópia de segurança]
      pyodbc.connect(Data.accdb)
      Para cada tabela do Access (ordenadas decrescente):
        pd.read_sql("SELECT * FROM [{table}] ORDER BY [Save time] DESC")
        map_columns(df)        [normaliza nomes de colunas]
        df["composite_id"] = "{bancada_id}_{ID Mark}"
        upsert_sqlite(conn, df, "data")   [INSERT OR REPLACE]
      pyodbc.connect(Full Data.accdb)
      Para cada tabela:
        pd.read_sql(...)
        upsert_sqlite(conn, df, "full_data")
  → sync_relatorio_csv(Relatorio.csv)
      pd.read_csv(sep=';', encoding='latin1')
      DELETE FROM vinculo_lacre    [recarga total]
      INSERT OR REPLACE INTO vinculo_lacre ...
  ↓
[SERVER] refreshGlobalUniaoMat()
  DROP TABLE IF EXISTS global_uniao_mat_new
  CREATE TABLE global_uniao_mat_new AS
    SELECT ... FROM data d
    LEFT JOIN full_data f_agg ON (bancada + save_time + posição)
    LEFT JOIN full_data f_times ON (bancada + save_time + posição)
    LEFT JOIN temp_lacre_agrupado v_lote ON Meter Number = LOTE PRODUTO
    LEFT JOIN temp_lacre_agrupado v_qr   ON Meter Number = LACRE
    LEFT JOIN temp_lacre_agrupado v_cod  ON LACRE = COD. LACRE
  DROP TABLE IF EXISTS global_uniao_mat
  ALTER TABLE global_uniao_mat_new RENAME TO global_uniao_mat
  CREATE INDEX idx_mat_op, idx_mat_time, idx_mat_meter, idx_mat_bancada
  ↓
[BACKGROUND] startDeepSync()
  python sync/sync_bridge.py --once --full
  (relê TODAS as tabelas históricas, sem pular — timeout: 2 horas)
  refreshGlobalUniaoMat() novamente
```

---

## 7. Tabelas do SQLite — Resumo Completo

| Tabela | Origem dos Dados | Propósito |
|---|---|---|
| `data` | sync_bridge.py ← Data.accdb | Ensaios (uma linha por medidor por ensaio) |
| `full_data` | sync_bridge.py ← Full Data.accdb | Detalhes de cada etapa de ensaio |
| `vinculo_lacre` | sync_bridge.py ← Relatorio.csv | Vínculo Lacre → Lote/Inmetro (Tecnicon) |
| `global_uniao_mat` | refreshGlobalUniaoMat() (JOIN das 3 acima) | View materializada — principal para consultas UI |
| `op_records` | POST /api/op/upload (CSV) | Ordens de Produção |
| `op_complementares` | POST /api/op/:num/complementar | OPs complementares/relacionadas |
| `op_metadata` | POST /api/op_metadata | Metadados manuais de OP (operador, data) |
| `pallet_reads` | POST /api/pallet_reads | Leituras de pallet por OP |
| `embalagem_records` | POST /api/embalagem | Registros de embalagem |
| `embalagem_history` | POST /api/embalagem | Histórico de não conformidades |
| `inspecoes` | POST /api/inspecoes | Cabeçalho de inspeção NQA |
| `inspecoes_pallets` | POST /api/inspecoes/:id/pallets | Pallets por inspeção |
| `inspecoes_medidores` | POST /api/inspecoes/:id | Medidores sorteados para amostra |
| `turnos_config` | POST /api/turnos | Configuração de turnos com vigência |
| `usuarios` | POST /api/users (ou auto via Tecnicon) | Usuários do sistema |
| `auditoria_op` | POST /api/auditoria_op | Log de ações de avaria |
| `nomenclaturas` | POST /api/nomenclaturas | Padrões GLOB para reconhecimento de serial |

---

## 8. Pontos de Melhoria para Nova Plataforma

> [!TIP]
> **Sugestões de otimização ao recriar em outra plataforma:**

### Motor de Leitura (sync_bridge.py)
- **Leitura incremental real**: guardar `MAX(Save time)` por bancada/tabela e filtrar no Access: `WHERE [Save time] > ?` evitando releitura total
- **Paralelizar bancadas**: usar `asyncio` ou `concurrent.futures.ThreadPoolExecutor` para ler múltiplas bancadas ao mesmo tempo
- **Eliminar cópia dupla**: unificar a cópia UNC → local (a cópia extra do `sync_bridge.py` é redundante)
- **Substituir pyodbc por mdb-reader**: biblioteca cross-platform que não precisa do driver ODBC Windows instalado

### View Materializada
- **Reconstrução incremental**: ao invés de `DROP + CREATE` completo, fazer UPSERT apenas dos registros alterados
- **Triggers SQLite**: atualizar automaticamente quando inserir em `data` ou `full_data`
- **Coluna desnormalizada**: adicionar `lote_produto` e `lacre_resolvido` diretamente na tabela `data` para evitar o JOIN pesado a cada materialização

### Backend/API
- **WebSockets (SSE)**: notificar o frontend em tempo real quando o sincronismo terminar (substituir polling)
- **Cache de dashboard**: cachear resultados por período (Redis ou Map em memória com TTL)
- **Paginação por cursor**: substituir `LIMIT/OFFSET` por `WHERE _rowid_ < {last_id}` para melhor performance com bases de milhões de registros

### Frontend
- **Virtualização de tabelas**: `@tanstack/react-virtual` para renderizar apenas linhas visíveis na viewport
- **Filtros server-side**: todos os filtros sempre no servidor, nunca filtrar array no JS
- **React Query com staleTime**: aproveitar cache do react-query para não refazer requests desnecessários

### Banco de Dados
- **DuckDB**: alternativa ao SQLite otimizada para queries analíticas (GROUP BY, aggregates pesados)
- **PostgreSQL**: para múltiplos usuários simultâneos e queries mais complexas
- **Índice composto em `data`**: `(bancada_id, "Save time", "Meter Position", "Meter Number")` cobre a maioria das queries de junção
