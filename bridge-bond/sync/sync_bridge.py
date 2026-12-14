import uuid
import pyodbc
import pandas as pd
import os
import numpy as np
import warnings
warnings.filterwarnings("ignore")
from datetime import datetime
from dotenv import load_dotenv
import time
import json
import hashlib
import unicodedata
import re
import shutil
import sqlite3

# Carregar variáveis de ambiente
load_dotenv()

APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SQLITE_DB_PATH = os.path.join(APP_ROOT, "database.sqlite")

def resolve_app_path(p):
    if not p:
        return ""
    s = str(p).strip()
    if not s:
        return ""
    if os.path.isabs(s) or s.startswith("\\\\"):
        return s
    return os.path.normpath(os.path.join(APP_ROOT, s))

def get_sqlite_conn():
    conn = sqlite3.connect(SQLITE_DB_PATH, timeout=60.0)
    conn.execute('PRAGMA journal_mode=WAL;')
    return conn

def init_sqlite_db():
    conn = get_sqlite_conn()
    cursor = conn.cursor()
    # Criar as tabelas base, as colunas extras serão criadas dinamicamente
    cursor.execute('''CREATE TABLE IF NOT EXISTS data (composite_id TEXT PRIMARY KEY)''')
    cursor.execute('''CREATE TABLE IF NOT EXISTS full_data (composite_id TEXT PRIMARY KEY)''')
    cursor.execute('''CREATE TABLE IF NOT EXISTS vinculo_lacre (LACRE TEXT PRIMARY KEY)''')
    conn.commit()
    conn.close()

def normalize_name(text):
    if not isinstance(text, str): return str(text)
    text = unicodedata.normalize('NFD', text)
    text = ''.join(c for c in text if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', text.lower())

def map_columns(df, is_full_data=False):
    universal_map = {
        'ID Mark': ['IDMark', 'Mark', 'NO', 'ID', 'Id'],
        'Meter Number': ['MeterNumber', 'Medidor', 'Serial', 'Serie', 'LoteProduto'],
        'Save time': ['SaveTime', 'DataHora', 'Data', 'Time'],
        'Qmax': ['Qmax', 'Qmax', 'VazaoQmax', 'MaximumFlow'],
        'Qmin': ['Qmin', 'Qmin', 'VazaoQmin', 'MinimumFlow'],
        'Qt': ['Qt', 'Qt', 'VazaoQt', 'TransitionFlow'],
        'Qnom': ['Qnom', 'Qnominal', 'VazaoNominal'],
        'Error Qmax': ['ErrorQmax', 'ErroQmax', 'ErrorQmaxPercent'],
        'Error Qmin': ['ErrorQmin', 'ErroQmin', 'ErrorQminPercent'],
        'Manufacturer': ['Manufacturer', 'Fabricante', 'Marca', 'Produtor'],
        'Customer': ['Customer', 'Cliente', 'Proprietario', 'Destinatario'],
        'Order Number': ['OrderNumber', 'NumeroPedido', 'Pedido', 'Order'],
        'G Size': ['GSize', 'TamanhoG', 'VazaoG'],
        'Pres loss value': ['PresLossValue', 'PerdaCarga', 'PerdaCargaValor'],
        'Pres loss conclusion': ['PresLossConclusion', 'PerdaCargaConcl', 'PerdaCargaResultado'],
        'Final conclusion': ['FinalConclusion', 'ConclusaoFinal', 'ResultadoFinal', 'Conclusao'],
        'Error conclusion': ['ErrorConclusion', 'ConclusaoErro', 'ResultadoErro'],
        'Name': ['Name', 'Nome', 'Descricao'],
        'LACRE': ['LACRE', 'LacreComercial', 'Selo'],
        'Start Time': ['StartTime', 'Starttime', 'Start time', 'TempoInicio'],
        'Finish Time': ['FinishTime', 'Finishtime', 'Finish time', 'TempoFim']
    }
    normalization_lookup = {}
    for target, variations in universal_map.items():
        normalization_lookup[normalize_name(target)] = target
        for v in variations:
            normalization_lookup[normalize_name(v)] = target
            
    final_mapping = {}
    cols_present = df.columns.tolist()
    for col in cols_present:
        norm = normalize_name(col)
        if norm in normalization_lookup:
            target_col = normalization_lookup[norm]
            if target_col not in final_mapping.values():
                final_mapping[col] = target_col
    
    # Removido: A sobreposição do 'ID Mark' pelo 'NO' destruía a chave primária real.
    if final_mapping:
        df = df.rename(columns=final_mapping)
        
    # Remove any duplicated columns that might exist after renaming
    df = df.loc[:, ~df.columns.duplicated()]
    return df

STATE_FILE = os.path.join(os.path.dirname(__file__), "sync_state.json")

def load_state() -> dict:
    if os.path.exists(STATE_FILE):
        try:
            with open(STATE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception: pass
    return {}

def save_state(state: dict):
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(state, f)

def upsert_sqlite(conn, df, table_name):
    if df.empty: return {"inserted": 0, "modified": 0, "unchanged": 0}
    cursor = conn.cursor()
    cursor.execute(f"PRAGMA table_info({table_name})")
    existing_cols = {row[1] for row in cursor.fetchall()}
    
    for col in df.columns:
        if col not in existing_cols:
            cursor.execute(f'ALTER TABLE {table_name} ADD COLUMN "{col}" TEXT')
            existing_cols.add(col)
            
    temp_table = f"{table_name}_temp_{uuid.uuid4().hex[:8]}"
    try:
        df.to_sql(temp_table, conn, if_exists='replace', index=False, chunksize=10000)
        cursor.execute(f'CREATE INDEX IF NOT EXISTS "idx_{temp_table}_comp" ON {temp_table}("composite_id")')
        
        # 1. Identifica e Insere SOMENTE registros NOVOS (que ainda não constam no SaaS)
        cols = [f'"{c}"' for c in df.columns]
        cols_str = ', '.join(cols)
        
        insert_sql = f'''
            INSERT INTO {table_name} ({cols_str})
            SELECT {cols_str}
            FROM {temp_table} t
            WHERE NOT EXISTS (
                SELECT 1 FROM {table_name} a WHERE a.composite_id = t.composite_id
            )
        '''
        cursor.execute(insert_sql)
        inserted_count = cursor.rowcount if cursor.rowcount > 0 else 0
        
        # 2. Identifica registros EXISTENTES e atualiza SOMENTE se houver alteração de dados
        common_cols = [c for c in df.columns if c not in ('composite_id', 'sync_at', 'timestamp')]
        diff_conditions = ' OR '.join([f'({table_name}."{c}" IS NOT t."{c}")' for c in common_cols])
        update_assignments = ', '.join([f'"{c}" = t."{c}"' for c in common_cols])
        
        update_sql = f'''
            UPDATE {table_name}
            SET {update_assignments}
            FROM {temp_table} t
            WHERE {table_name}.composite_id = t.composite_id
              AND ({diff_conditions})
        '''
        cursor.execute(update_sql)
        modified_count = cursor.rowcount if cursor.rowcount > 0 else 0
        
        cursor.execute(f'DROP TABLE IF EXISTS {temp_table}')
        conn.commit()
        
        unchanged_count = len(df) - inserted_count - modified_count
        print(f"      [Delta Sync em '{table_name}'] {inserted_count} novos, {modified_count} modificados, {unchanged_count} inalterados (ignorados).")
        return {"inserted": inserted_count, "modified": modified_count, "unchanged": unchanged_count}
    except Exception as e:
        print(f"      [!] Erro crítico ao fazer upsert delta: {e}")
        try:
            cursor.execute(f'DROP TABLE IF EXISTS {temp_table}')
            conn.commit()
        except: pass
        raise e

def sync_access_file(db_path, bancada_id, force=False, force_full_read=False, target_year=None, target_month=None):
    if target_year and target_month:
        force = True
        force_full_read = True
    if not db_path or not os.path.exists(db_path):
        print(f"   [!] Arquivo inacessível ou não encontrado: {db_path}")
        return

    # --- CÓPIA DE SEGURANÇA ---
    local_dir = os.path.join(APP_ROOT, "BD_Cache", "work", f"SaaS_Bancada_{bancada_id}")
    os.makedirs(local_dir, exist_ok=True)
    
    file_name = os.path.basename(db_path)
    local_path = os.path.join(local_dir, file_name)
    
    try:
        need_copy = True
        if not (force or force_full_read) and os.path.exists(local_path):
            try:
                if os.path.getmtime(local_path) >= os.path.getmtime(db_path) and os.path.getsize(local_path) == os.path.getsize(db_path):
                    need_copy = False
            except Exception:
                need_copy = True

        if need_copy:
            print(f"   [Segurança] Copiando BD origem para local: {local_path}...")
            shutil.copy2(db_path, local_path)
        else:
            print(f"   [Segurança] Cópia local já atualizada: {local_path}")
            
        db_path = local_path  # Usa a cópia para todo o processo
    except Exception as e:
        print(f"   [ERRO] Falha ao copiar o banco de dados: {e}")
        return

    is_full_data_file = "Full Data" in db_path
    target_table = "full_data" if is_full_data_file else "data"
    state_key = f"{bancada_id}_{'full' if is_full_data_file else 'data'}"
    
    # Verificação de otimização (mtime)
    state = load_state()
    try:
        current_mtime = os.path.getmtime(db_path)
        mtime_key = f"{state_key}_mtime"
        last_mtime = state.get(mtime_key, 0)
        
        if not force and current_mtime <= last_mtime:
            print(f"   [!] Ignorando {file_name} (já processado, sem alterações recentes).")
            return
    except Exception as e:
        print(f"   [!] Aviso ao ler mtime: {e}")
    
    conn_str = r'DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ=' + db_path + ';'
    try:
        conn = pyodbc.connect(conn_str)
        cursor = conn.cursor()
        tables = [t.table_name for t in cursor.tables() if not t.table_name.startswith('MSys') and not t.table_name.startswith('~')]
        tables.sort(reverse=True)
        print(f"      [Debug] Tabelas encontradas: {tables[:10]}... (total {len(tables)})")
        
        sqlite_conn = get_sqlite_conn()
        history_key = f"{state_key}_history_tables"
        synced_history = set(state.get(history_key, []))
        
        # As primeiras 2 tabelas da lista (as mais recentes) nunca devem ser puladas
        # pois podem receber testes novos ao longo do dia/mês atual.
        # Adicionalmente, GARANTIMOS que o mês atual e o mês anterior sempre sejam ativos.
        from datetime import datetime, timedelta
        now = datetime.now()
        cm_4 = now.strftime("%y%m")
        pm_4 = f"{(now.year - 1) % 100:02d}12" if now.month == 1 else f"{now.year % 100:02d}{now.month - 1:02d}"
        cm_6 = now.strftime("%Y%m")
        pm_6 = f"{now.year - 1}12" if now.month == 1 else f"{now.year}{now.month - 1:02d}"
        
        today_6 = now.strftime("%y%m%d")
        yesterday = now - timedelta(days=1)
        yesterday_6 = yesterday.strftime("%y%m%d")
        
        active_tables = set(tables[:2]).union({cm_4, pm_4, cm_6, pm_6, today_6, yesterday_6, "Data", "FullData"})
        
        period_tables = set()
        if target_year and target_month:
            yy = str(target_year)[-2:]
            mm = f"{int(target_month):02d}"
            p_4 = f"{yy}{mm}"
            p_6 = f"{int(target_year):04d}{mm}"
            for t in tables:
                if t.startswith(p_4) or t.startswith(p_6) or t == p_4 or t == p_6:
                    period_tables.add(t)
            if not period_tables and int(target_year) == now.year and int(target_month) == now.month:
                period_tables = period_tables.union({"Data", "FullData"}.intersection(set(tables)))
            print(f"      [Período Alvo {mm}/{target_year}] Tabelas encontradas: {list(period_tables)}")

        for table_name in tables:
            is_history_table = False
            try:
                if target_year and target_month:
                    if table_name not in period_tables:
                        continue
                else:
                    is_history_table = (len(table_name) == 6 or len(table_name) == 4) and table_name.isdigit()
                    table_state_key = f"{state_key}_{table_name}"
                    
                    # Otimização CRÍTICA: pula instantaneamente se for histórica e já sincronizada
                    if is_history_table and table_name not in active_tables and (table_name in synced_history or state.get(table_state_key)):
                        if table_name not in synced_history:
                            synced_history.add(table_name)
                        continue

                    # No modo rápido (--once normal), pula tabelas históricas antigas não-ativas para terminar em segundos.
                    # A Busca Profunda (--full) em 2º plano cuidará do passado sem travar a interface!
                    if not force_full_read and is_history_table and table_name not in active_tables:
                        if table_name not in synced_history:
                            synced_history.add(table_name)
                        continue

                print(f"      [Explorando] Tabela: {table_name}")

                if is_full_data_file:
                    pass
                # Removido: O bloco elif is_history_table: continue que pulava as tabelas do Data.accdb.
                # Precisamos processar o Data.accdb (mesmo sendo tabelas de histórico mensal como 2607)
                # pois o SQLite 'data' depende disso para o frontend.
                target_table = "full_data" if is_full_data_file else "data"
                max_id = 0
                access_cols = [c.column_name for c in cursor.columns(table=table_name)]
                id_col_access = None
                
                # For incremental sync, we must use a column we actually save in SQLite.
                # 'NO' is not saved in full_data for the FullData table, so we must use 'ID Mark' if it exists.
                if 'ID Mark' in access_cols:
                    id_col_access = 'ID Mark'
                elif 'NO' in [normalize_name(x) for x in access_cols]:
                    id_col_access = 'NO'
                else:
                    possible_id_cols = ['IDMark', 'Mark', 'ID', 'Id']
                    for c in access_cols:
                        if normalize_name(c) in [normalize_name(x) for x in possible_id_cols]:
                            id_col_access = c
                            break

                order_col = None
                if 'Save time' in access_cols: order_col = 'Save time'
                elif 'SaveTime' in access_cols: order_col = 'SaveTime'
                elif 'NO' in access_cols: order_col = 'NO'

                if force_full_read or not order_col:
                    query = f"SELECT * FROM [{table_name}]"
                else:
                    # Removemos o TOP 2000 para evitar perda de dados se houver mais de 2000 registros num mes
                    query = f"SELECT * FROM [{table_name}] ORDER BY [{order_col}] DESC"
                
                # O max_id foi removido para evitar bugs caso o banco Access seja zerado e o ID volte a 1.
                max_id = 0
                
                print(f"      [Query] {query}")
                try:
                    df = pd.read_sql(query, conn)
                except Exception as query_err:
                    if max_id > 0:
                        print(f"      [!] Falha com query (talvez tipo string): {query_err}. Tentando com aspas...")
                        query_str = f"SELECT * FROM [{table_name}] WHERE [{id_col_access}] > '{max_id}'"
                        try:
                            df = pd.read_sql(query_str, conn)
                        except Exception as query_err2:
                            print(f"      [!] Falha com query com aspas: {query_err2}. Tentando sem filtro...")
                            query_fallback = f"SELECT * FROM [{table_name}]"
                            df = pd.read_sql(query_fallback, conn)
                    else:
                        print(f"      [!] Falha com query: {query_err}. Tentando sem filtro (SELECT *)...")
                        query_fallback = f"SELECT * FROM [{table_name}]"
                        df = pd.read_sql(query_fallback, conn)
                # Previne erro de colunas duplicadas no Access (se houver)
                df = df.loc[:, ~df.columns.duplicated()]
                
                if df.empty: 
                    print(f"      [!] Tabela '{table_name}' está vazia.")
                    continue

                print(f"      [OK] Lidas {len(df)} linhas. Colunas: {df.columns.tolist()[:5]}...")
                df = map_columns(df, is_full_data=is_full_data_file)
                
                if 'ID Mark' not in df.columns:
                    print(f"      [!] Pulando '{table_name}': Não encontrou ID Mark.")
                    continue
                
                for id_col in ['ID Mark', 'Meter Number', 'LACRE']:
                    if id_col in df.columns:
                        df[id_col] = df[id_col].astype(str).str.strip()

                # We now allow ALL columns from the database, no more filtering!
                # df = df[[c for c in df.columns if c in target_cols or c in ['composite_id', 'bancada_id', 'sync_at']]]
                known_text_cols = [
                    'ID Mark', 'Meter Number', 'Customer', 'Manufacturer', 'Order Number', 'Approval Number', 
                    'G Size', 'Type of connection', 'Product code', 'Meter Position', 'Type of Meter', 
                    'Tester', 'Note', 'Test procedure', 'Name', 'Type', 'Sequence', 'Test point', 'bancada_id', 
                    'composite_id', 'sync_at', 'timestamp', 'Save time', 'status', 'Final conclusion', 
                    'Error conclusion', 'StepStatus', 'Valve status', 'Test mode', 'Pulse Sensor', 'Cals Mode', 'LACRE',
                    'Pres loss conclusion', 'note', 'Test via', 'Test Index control via', 'Without index control', 'With index control',
                    'Direction', 'Error limits', 'Correction Gear Table', 'Date of Make', 'Date of Calibration',
                    'Calibration Validity', 'Unit of Measurement', 'State', 'Repeatability conclusion', 'Repeatability0 conclusion',
                    'Gear NO', 'Hole NO', 'Gear Color', 'WME conclusion', 'RejectionId', 'Additional Device', 'Mech pres loss conclusion',
                    'BenchID', 'Test bench', 'Above Error conclusion', 'Below Error conclusion', 'Intelligent meter', 'Correct TP',
                    'Verification Procedure', 'NO', 'raw_payload', 'Start Time', 'Finish Time', 'Error Correction'
                ]
                
                for col in df.columns:
                    if col not in known_text_cols:
                         df[col] = df[col].astype(str).str.replace(',', '.', regex=False).str.replace(' ', '', regex=False)
                         df[col] = pd.to_numeric(df[col], errors='coerce')

                for col in df.select_dtypes(include=['object']).columns:
                    df[col] = df[col].apply(lambda x: x.decode('utf-8', 'ignore') if isinstance(x, bytes) else x)

                df = df.replace([np.inf, -np.inf, "None", "nan", "NaN"], np.nan)
                df = df.replace({np.nan: None})
                df = df.where(pd.notnull(df), None)

                if 'composite_id' in df.columns:
                    df = df.drop_duplicates(subset=['composite_id'], keep='last')

                df['bancada_id'] = int(bancada_id)
                df['sync_at'] = datetime.utcnow().isoformat() + 'Z'
                
                if not is_full_data_file and 'Save time' in df.columns:
                    try:
                        df['timestamp'] = pd.to_datetime(df['Save time']).dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
                    except Exception:
                        df['timestamp'] = df['sync_at']
                
                if 'ID Mark' in df.columns:
                    if is_full_data_file:
                        seq_col = 'Sequence' if 'Sequence' in df.columns else ('NO' if 'NO' in df.columns else None)
                        if seq_col:
                            tp = df['Test point'].astype(str) if 'Test point' in df.columns else '0'
                            df['composite_id'] = f"{bancada_id}_{table_name}_" + df['ID Mark'].astype(str) + "_" + df[seq_col].astype(str) + "_" + tp + "_" + df.index.astype(str)
                        else:
                            df['composite_id'] = f"{bancada_id}_{table_name}_" + df['ID Mark'].astype(str) + "_" + df.index.astype(str)
                    else:
                        df['composite_id'] = df['bancada_id'].astype(str) + "_" + df['ID Mark'].astype(str)
                
                table_state_key = f"{state_key}_{table_name}"
                seen_ids = set(state.get(table_state_key, []))
                
                if 'ID Mark' in df.columns:
                    df_to_sync = df
                    if df_to_sync.empty: continue
                    
                    print(f"   [Bancada {bancada_id}] Sincronizando {len(df_to_sync)} registros no SQLite em '{table_name}'...")
                    upsert_sqlite(sqlite_conn, df_to_sync, target_table)
                    
                    state[table_state_key] = list(seen_ids.union(set(df['ID Mark'].astype(str).tolist())))
                    
            except Exception as e:
                print(f"   [!] Erro na tabela {table_name}: {e}")
            finally:
                if is_history_table and table_name not in active_tables and table_name not in synced_history:
                    synced_history.add(table_name)
        sqlite_conn.close()
        conn.close()
        
        # Salva o estado completo e atualiza o mtime UMA vez ao final do banco
        state[history_key] = list(synced_history)
        state[mtime_key] = current_mtime
        save_state(state)
        
    except Exception as e:
        print(f"   [!] Erro no banco {db_path}: {e}")

def log_debug(msg):
    with open('sync_debug.log', 'a') as f:
        f.write(msg + '\n')

def sync_relatorio_csv(csv_path):
    log_debug("Iniciando sync_relatorio_csv...")
    if not os.path.exists(csv_path):
        log_debug(f"Arquivo não encontrado: {csv_path}")
        print(f"   [!] Arquivo {csv_path} não encontrado.")
        return
    
    # Verificação de otimização (mtime)
    state = load_state()
    try:
        current_mtime = os.path.getmtime(csv_path)
        mtime_key = "relatorio_csv_mtime"
        last_mtime = state.get(mtime_key, 0)
        if current_mtime <= last_mtime:
            log_debug("CSV não alterado desde última sincronização. Pulando releitura.")
            print(f"   [CSV] Ignorando {os.path.basename(csv_path)} (já processado, sem alterações recentes).")
            return
    except Exception as e:
        log_debug(f"Erro ao checar mtime do CSV: {e}")
        print(f"   [!] Erro ao checar mtime do CSV: {e}")
        
    try:
        log_debug(f"Mtime checks passed. Lendo CSV... {csv_path}")
        allowed_cols = ["COD. LACRE", "LACRE", "DATA VINCULO", "SEQ. LOTE", "TIPO", "LOTE PRODUTO", "COD. INMETRO", "LOTE INMETRO", "EXTRA"]
        
        df = pd.read_csv(csv_path, sep=';', encoding='latin1', names=allowed_cols, on_bad_lines='skip', dtype=str)
        log_debug(f"DataFrame lido com {len(df)} linhas iniciais.")
        
        # Filtra linhas de cabeçalho que podem estar corrompidas no meio do arquivo
        # O campo 0 (LACRE) não pode ser a própria palavra 'LACRE' nem conter texto de cabeçalho
        df = df[~df.iloc[:, 0].astype(str).str.upper().str.contains('LACRE', na=False)]
        log_debug(f"DataFrame filtrado para {len(df)} linhas de dados.")
        
        if 'EXTRA' in df.columns:
            df = df.drop(columns=['EXTRA'])
            
        if 'LOTE PRODUTO' in df.columns:
            df['LOTE PRODUTO'] = df['LOTE PRODUTO'].astype(str).str.strip()
        if 'LACRE' in df.columns:
             df['LACRE'] = df['LACRE'].astype(str).str.strip()

        df = df.replace({np.nan: None})
        print(f"   [CSV] Sincronizando {len(df)} registros oficiais Zenner no SQLite...")
        log_debug(f"Registros a sincronizar: {len(df)}")
        
        conn = get_sqlite_conn()
        try:
            conn.execute('DELETE FROM vinculo_lacre')
        except Exception:
            pass
            
        records = df.to_records(index=False).tolist()
        cols = ', '.join([f'"{c}"' for c in df.columns])
        placeholders = ', '.join(['?'] * len(df.columns))
        sql = f'INSERT OR REPLACE INTO vinculo_lacre ({cols}) VALUES ({placeholders})'
        
        conn.executemany(sql, records)
        conn.commit()
        conn.close()
        
        log_debug("Sincronização no SQLite concluída.")
        state[mtime_key] = current_mtime
        save_state(state)
        log_debug("Estado mtime salvo com sucesso.")
            
        print(f"   [CSV] Sincronização Finalizada.")
    except Exception as e:
        log_debug(f"Erro processando CSV: {str(e)}")
        print(f"   [!] Erro processando CSV: {e}")

def sync_index_fallback(index_path, bancada_id, b_name):
    """
    Verifica se no Index.accdb existem bateladas que o software da bancada
    salvou no Index mas falhou em salvar no Data.accdb.
    Se encontrar bateladas ausentes no SQLite 'data', importa-as automaticamente.
    """
    if not index_path or not os.path.exists(index_path):
        return

    # Cópia local de segurança se necessário
    local_dir = os.path.join(APP_ROOT, "BD_Cache", "work", f"SaaS_Bancada_{bancada_id}")
    os.makedirs(local_dir, exist_ok=True)
    local_path = os.path.join(local_dir, "Index.accdb")
    try:
        need_copy = True
        if os.path.exists(local_path):
            if os.path.getmtime(local_path) >= os.path.getmtime(index_path) and os.path.getsize(local_path) == os.path.getsize(index_path):
                need_copy = False
        if need_copy:
            shutil.copy2(index_path, local_path)
        index_path = local_path
    except Exception as e:
        print(f"   [!] Aviso ao copiar Index.accdb: {e}")

    conn_str = r'DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};DBQ=' + index_path + ';'
    try:
        conn = pyodbc.connect(conn_str)
        cursor = conn.cursor()
        tables = [t.table_name for t in cursor.tables() if not t.table_name.startswith('MSys') and not t.table_name.startswith('~')]
        
        from datetime import datetime, timedelta
        now = datetime.now()
        cm_4 = now.strftime("%y%m")
        pm_4 = f"{(now.year - 1) % 100:02d}12" if now.month == 1 else f"{now.year % 100:02d}{now.month - 1:02d}"
        active_tables = [t for t in tables if t in (cm_4, pm_4, "Index", "Data") or (len(t) == 4 and t.isdigit())]
        if not active_tables:
            active_tables = tables[:2]

        sqlite_conn = get_sqlite_conn()
        c_sq = sqlite_conn.cursor()

        # Determinar Note padronizado para a bancada
        note_val = f"Bancada{3 if bancada_id == 4 else bancada_id}"
        if "Bancada 1" in (b_name or ""): note_val = "Bancada1"
        elif "Bancada 2" in (b_name or ""): note_val = "Bancada2"
        elif "Bancada 3" in (b_name or ""): note_val = "Bancada3"
        elif "Bancada 4" in (b_name or ""): note_val = "Bancada4"

        for table_name in active_tables:
            try:
                c_sq.execute('SELECT DISTINCT "Save time" FROM data WHERE bancada_id = ? AND "Save time" IS NOT NULL', (int(bancada_id),))
                existing_sts = set([str(r[0]).strip() for r in c_sq.fetchall()])

                cursor.execute(f'SELECT DISTINCT [Save time] FROM [{table_name}] WHERE [Save time] IS NOT NULL')
                index_sts = set([str(r[0]).strip() for r in cursor.fetchall()])

                missing_sts = [st for st in sorted(index_sts) if st and st not in existing_sts]
                if not missing_sts:
                    continue

                print(f"   [Index Fallback] {b_name} ({table_name}): Encontrada(s) {len(missing_sts)} batelada(s) salva(s) ausente(s) no Data.accdb!")
                for st in missing_sts:
                    try:
                        cursor.execute(f"SELECT * FROM [{table_name}] WHERE [Save time] = '{st}'")
                        rows = cursor.fetchall()
                        if not rows:
                            continue
                        cols = [c[0] for c in cursor.description]
                        df = pd.DataFrame.from_records(rows, columns=cols)
                        
                        df['bancada_id'] = int(bancada_id)
                        df['Note'] = note_val
                        df['sync_at'] = datetime.utcnow().isoformat() + 'Z'
                        
                        try:
                            df['timestamp'] = pd.to_datetime(df['Save time'], format='%y%m%d%H%M%S', errors='coerce').dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
                        except Exception:
                            df['timestamp'] = df['sync_at']

                        if 'ID Mark' not in df.columns or df['ID Mark'].isnull().all():
                            df['ID Mark'] = [f"{st}{i+1:02d}" for i in range(len(df))]

                        df['composite_id'] = df['bancada_id'].astype(str) + "_" + df['ID Mark'].astype(str)

                        for col in ['Error Qmax', 'Error 02Qmax', 'Error Qmin']:
                            if col in df.columns:
                                df[col] = pd.to_numeric(df[col].astype(str).str.replace(',', '.', regex=False), errors='coerce')

                        df = df.where(pd.notnull(df), None)
                        upsert_sqlite(sqlite_conn, df, 'data')
                        print(f"      -> Recuperada com sucesso: Batelada {st} ({len(df)} medidores) salva em 'data'!")
                    except Exception as b_err:
                        print(f"      [!] Erro ao recuperar batelada {st}: {b_err}")
            except Exception as t_err:
                print(f"   [!] Erro lendo tabela {table_name} no Index.accdb: {t_err}")

        sqlite_conn.close()
        conn.close()
    except Exception as e:
        print(f"   [!] Erro no Index Fallback da bancada {bancada_id}: {e}")

def main():
    import sys
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="Executa apenas uma vez e sai")
    parser.add_argument("--full", action="store_true", help="Força leitura completa de todo o histórico")
    parser.add_argument("--bancada", type=str, default=None, help="ID da bancada ou 'all'")
    parser.add_argument("--year", type=int, default=None, help="Ano alvo (ex: 2026)")
    parser.add_argument("--month", type=int, default=None, help="Mês alvo (1-12)")
    parser.add_argument("--force", action="store_true", help="Força releitura de arquivos e tabelas")
    args, unknown = parser.parse_known_args()

    run_once = args.once or bool(args.year and args.month)
    force_full_read = args.full or args.force or bool(args.year and args.month)
    target_bancada = args.bancada
    target_year = args.year
    target_month = args.month

    print("=" * 60)
    print("  Sincronizador Universal SaaS Bancadas v14.2.0 (Otimizado)")
    if target_year and target_month:
        print(f"  [MODO HISTÓRICO] Período: {target_month:02d}/{target_year} | Bancada: {target_bancada or 'Todas'}")
    print("=" * 60)
    
    init_sqlite_db()

    # Carrega as configurações de bancadas gerenciadas pela UI
    config_path = os.path.join(os.path.dirname(__file__), "..", "bancadas_config.json")
    try:
        with open(config_path, "r", encoding="utf-8") as f:
            benches = json.load(f)
    except Exception as e:
        print(f"Erro ao ler bancadas_config.json: {e}. Usando fallback vazio.")
        benches = []

    if target_bancada and str(target_bancada).lower() != 'all':
        benches = [b for b in benches if str(b.get('id')) == str(target_bancada)]

    while True:
        print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Iniciando ciclo...")
        try:
            for bench in benches:
                b_id = bench.get('id')
                b_name = bench.get('nome')
                destino = resolve_app_path(bench.get('destino'))
                print(f"\n--- {b_name} ---")
                
                if not destino:
                    continue
                
                data_path = os.path.join(destino, "Data.accdb")
                full_data_path = os.path.join(destino, "Full Data.accdb")
                index_path = os.path.join(destino, "Index.accdb")
                
                sync_access_file(data_path, b_id, force=force_full_read, force_full_read=force_full_read, target_year=target_year, target_month=target_month)
                sync_access_file(full_data_path, b_id, force=force_full_read, force_full_read=force_full_read, target_year=target_year, target_month=target_month)
                if not (target_year and target_month):
                    sync_index_fallback(index_path, b_id, b_name)
            
            sync_config_path = os.path.join(APP_ROOT, "sync_config.json")
            csv_path_configured = None
            if os.path.exists(sync_config_path):
                try:
                    with open(sync_config_path, "r", encoding="utf-8") as f:
                        cfg = json.load(f)
                        csv_path_configured = resolve_app_path(cfg.get("csvPath")) if cfg.get("csvPath") else None
                except Exception:
                    pass

            portable_csv = os.path.join(APP_ROOT, "tecnicon_downloads", "Relatorio.csv")
            user_downloads = os.path.join(os.path.expanduser('~'), 'Downloads', 'tecnicon', 'Relatorio.csv')
            fallback_csv = os.path.join(APP_ROOT, "Relatorio.csv")
            
            if csv_path_configured and os.path.exists(csv_path_configured):
                if os.path.isdir(csv_path_configured):
                    path_to_use = os.path.join(csv_path_configured, "Relatorio.csv")
                else:
                    path_to_use = csv_path_configured
            else:
                if csv_path_configured and not csv_path_configured.lower().endswith(".csv"):
                    path_to_use = os.path.join(csv_path_configured, "Relatorio.csv")
                elif csv_path_configured:
                    path_to_use = csv_path_configured
                else:
                    path_to_use = portable_csv if os.path.exists(portable_csv) else (user_downloads if os.path.exists(user_downloads) else fallback_csv)
                
            print(f"   [CSV] Buscando em: {path_to_use}")
            sync_relatorio_csv(path_to_use)

        except Exception as e:
            print(f"\n[ERRO CRÍTICO] Loop: {e}")
        
        if run_once:
            print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Sincronização (--once) finalizada.")
            break

        print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Ciclo finalizado. Aguardando 5 min...")
        time.sleep(300)

if __name__ == "__main__":
    main()
