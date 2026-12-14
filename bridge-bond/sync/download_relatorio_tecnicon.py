import os
import time
import json
from datetime import datetime
import logging
from selenium import webdriver
from selenium.webdriver.edge.service import Service
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.common.exceptions import TimeoutException

import argparse

logging.basicConfig(level=logging.INFO, format='%(asctime)s  %(levelname)s  %(message)s', datefmt='%H:%M:%S')
log = logging.getLogger(__name__)

parser = argparse.ArgumentParser()
parser.add_argument('--user', default="")
parser.add_argument('--pass', dest='password', default="")
parser.add_argument('--dir', default="")
args = parser.parse_args()

ERP_URL = "https://erp.zenner.com.br/Tecnicon/Portal"
USUARIO = args.user
SENHA = args.password

# Se o usuário ou senha não foram informados via linha de comando, tenta carregar diretamente da tabela de usuários do SQLite
if not USUARIO or not SENHA or SENHA in ["Luisa@2017", "TesteSenha123"]:
    try:
        import sqlite3
        db_candidates = [
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "database.sqlite"),
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "database.sqlite"),
            "database.sqlite"
        ]
        for dbp in db_candidates:
            if os.path.exists(dbp):
                conn = sqlite3.connect(dbp)
                cur = conn.cursor()
                cur.execute("SELECT password FROM usuarios WHERE UPPER(username) = 'FABIO'")
                row = cur.fetchone()
                if row and row[0]:
                    SENHA = row[0]
                    USUARIO = "FABIO"
                    log.info(f"Credenciais do usuário {USUARIO} carregadas da tabela usuarios do SQLite.")
                conn.close()
                if SENHA not in ["Luisa@2017", "TesteSenha123"]:
                    break
    except Exception as e:
        log.warning(f"Aviso ao buscar senha de usuários no SQLite: {e}")

if not USUARIO:
    USUARIO = "FABIO"
if not SENHA:
    SENHA = "Luisa@2017"

APP_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if args.dir:
    DOWNLOAD_DIR = args.dir
else:
    DOWNLOAD_DIR = os.path.join(APP_ROOT, "tecnicon_downloads")

import shutil
LOCAL_TEMP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tecnicon_temp_download")
os.makedirs(LOCAL_TEMP_DIR, exist_ok=True)

def setup_driver():
    options = EdgeOptions()
    prefs = {
        "download.default_directory": LOCAL_TEMP_DIR,
        "download.prompt_for_download": False,
        "download.directory_upgrade": True,
        "safebrowsing.enabled": True,
        "profile.default_content_settings.popups": 0
    }
    options.add_experimental_option("prefs", prefs)
    options.add_argument("--headless=new")
    options.add_argument("--window-size=1920,1080")
    options.add_argument("--disable-infobars")
    options.add_argument("--disable-extensions")
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_experimental_option("excludeSwitches", ["enable-automation"])
    options.add_experimental_option("useAutomationExtension", False)
    driver = webdriver.Edge(options=options)
    driver.execute_cdp_cmd("Page.addScriptToEvaluateOnNewDocument", {
        "source": "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
    })
    return driver

def esperar_elemento(driver, by, seletor, timeout=15):
    return WebDriverWait(driver, timeout).until(EC.presence_of_element_located((by, seletor)))

def esperar_clicavel(driver, by, seletor, timeout=15):
    return WebDriverWait(driver, timeout).until(EC.element_to_be_clickable((by, seletor)))

def main():
    log.info("="*55)
    log.info("  Iniciando download automático - ERP TECNICON")
    log.info("="*55)
    try:
        os.makedirs(DOWNLOAD_DIR, exist_ok=True)
    except Exception as e:
        log.warning(f"Aviso ao criar DOWNLOAD_DIR (talvez falta de permissao): {e}")
    arquivo_antigo = os.path.join(DOWNLOAD_DIR, "Relatorio.csv")
    if os.path.exists(arquivo_antigo):
        try:
            os.remove(arquivo_antigo)
            log.info("Arquivo Relatorio.csv anterior removido.")
        except Exception as e:
            log.warning(f"Não foi possível remover o Relatorio.csv anterior: {e}")
    driver = setup_driver()
    driver.execute_cdp_cmd('Page.setDownloadBehavior', {'behavior': 'allow', 'downloadPath': LOCAL_TEMP_DIR})
    
    try:
        log.info(f"Acessando: {ERP_URL}")
        driver.get(ERP_URL)
        time.sleep(5)
        
        log.info("Preenchendo credenciais...")
        js_login = f"""
        function findInShadows(selector, root = document) {{
            let el = root.querySelector(selector);
            if (el) return el;
            let all = root.querySelectorAll('*');
            for (let node of all) {{
                if (node.shadowRoot) {{
                    let res = findInShadows(selector, node.shadowRoot);
                    if (res) return res;
                }}
            }}
            return null;
        }}
        let u = findInShadows('#usuario') || findInShadows('input[name="usuario"]') || findInShadows('input[name="USER"]');
        let p = findInShadows('#senha') || findInShadows('input[type="password"]');
        let btn = findInShadows('#btnLoginHome') || findInShadows('.btn-logar') || findInShadows('input[value="Entrar"]');
        if (u && p && btn) {{
            u.value = {json.dumps(USUARIO)};
            u.dispatchEvent(new Event('input', {{ bubbles: true }}));
            u.dispatchEvent(new Event('change', {{ bubbles: true }}));
            p.value = {json.dumps(SENHA)};
            p.dispatchEvent(new Event('input', {{ bubbles: true }}));
            p.dispatchEvent(new Event('change', {{ bubbles: true }}));
            btn.click();
            return true;
        }}
        return false;
        """
        
        login_sucesso = False
        for _ in range(10):
            if driver.execute_script(js_login):
                log.info("Credenciais preenchidas e botão Entrar acionado via JS!")
                login_sucesso = True
                break
            time.sleep(1)
            
        if not login_sucesso:
            log.info("Formulário de login não detectado (sessão pode já estar ativa).")
            
        time.sleep(6)
        
        # 1. Sessões Abertas (se aparecer)
        js_excluir_sessoes = """
        function getNodes(root) {
            let nodes = Array.from(root.querySelectorAll('*'));
            let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
            let res = [];
            for(let n of nodes) res.push(n);
            for(let sr of shadowRoots) res = res.concat(getNodes(sr));
            return res;
        }
        let allNodes = getNodes(document);
        for(let n of allNodes) {
            if (n.id === 'btnDeleteSessao' || (n.value && n.value.includes('Excluir Sessões Abertas')) || (n.textContent && n.textContent.includes('Excluir Sessões Abertas'))) {
                n.click();
                return true;
            }
        }
        return false;
        """
        try:
            log.info("Verificando se há Sessões Abertas...")
            time.sleep(2)
            if driver.execute_script(js_excluir_sessoes):
                log.info("Sessões abertas excluídas via JS.")
                time.sleep(4)
        except Exception as e:
            pass
            
        # 3. Empresa, Filial e Local
        js_selecionar = """
        function getNodes(root) {
            let nodes = Array.from(root.querySelectorAll('*'));
            let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
            let res = [];
            for(let n of nodes) res.push(n);
            for(let sr of shadowRoots) res = res.concat(getNodes(sr));
            return res;
        }
        let allNodes = getNodes(document);
        
        // Find visible grids
        let grids = allNodes.filter(n => n.getAttribute('role') === 'grid' && n.getBoundingClientRect().width > 0);
        if(grids.length > 0) {
            let grid = grids[0]; // first visible grid
            // Click first row
            let rows = Array.from(grid.querySelectorAll('tr, .row, [role="row"]')).filter(r => r.getBoundingClientRect().width > 0);
            let rowToSelect = null;
            
            for (let r of rows) {
                if (r.textContent && r.textContent.includes('ZENNER DO BRASIL')) {
                    rowToSelect = r;
                    break;
                }
            }
            
            if (!rowToSelect) {
                if(rows.length > 1) { // Skip header
                    rowToSelect = rows[1]; 
                } else if(rows.length === 1) {
                    rowToSelect = rows[0];
                }
            }
            
            if (rowToSelect) {
                rowToSelect.click();
                rowToSelect.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
            }
            
            // Find and click Selecionar button within the closest visible dialog or just globally
            let visibleDialogs = allNodes.filter(n => (n.classList && n.classList.contains('div-dados-extended')) && n.getBoundingClientRect().width > 0);
            let container = visibleDialogs.length > 0 ? visibleDialogs[visibleDialogs.length - 1] : document;
            let buttons = Array.from(container.querySelectorAll('button, input')).filter(n => n.getBoundingClientRect().width > 0);
            
            for(let b of buttons) {
                if((b.value && b.value.includes('Selecionar')) || (b.textContent && b.textContent.includes('Selecionar'))) {
                    b.click();
                    return true;
                }
            }
        }
        return false;
        """

        try:
            log.info("Aguardando tela de Empresa...")
            time.sleep(4)
            if driver.execute_script(js_selecionar):
                log.info("Empresa selecionada via JS.")
            else:
                ActionChains(driver).send_keys(Keys.ENTER).perform()
            time.sleep(3)
            
            log.info("Aguardando tela de Filial...")
            time.sleep(4)
            if driver.execute_script(js_selecionar):
                log.info("Filial selecionada via JS.")
            else:
                ActionChains(driver).send_keys(Keys.ENTER).perform()
            time.sleep(3)
            
            log.info("Aguardando tela de Local...")
            time.sleep(4)
            if driver.execute_script(js_selecionar):
                log.info("Local selecionado via JS.")
            else:
                ActionChains(driver).send_keys(Keys.ENTER).perform()
            time.sleep(5) # Extra wait to ensure modal completely closes
        except Exception as e:
            log.warning(f"Erro ao selecionar empresa/filial/local: {e}")

        try:
            log.info("Abrindo o My System...")
            driver.execute_script("""
                let mySys = document.getElementById('dvMySystem') || document.querySelector('[title="My System"]');
                if(mySys) mySys.click();
            """)
            time.sleep(5)
        except Exception as e:
            log.warning(f"Erro ao abrir My System: {e}")

        # 5. Barra de Pesquisa (My System)
        try:
            log.info("Buscando barra de pesquisa no My System...")
            
            # Tenta achar o botão de busca caso esteja fechado
            driver.execute_script("""
                function findInShadows(selector) {
                    function getRootNodes(root) {
                        let nodes = Array.from(root.querySelectorAll('*'));
                        let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
                        for(let sr of shadowRoots) {
                            let found = sr.querySelector(selector);
                            if(found) return found;
                            let result = getRootNodes(sr);
                            if(result) return result;
                        }
                        return null;
                    }
                    let found = document.querySelector(selector);
                    if(found) return found;
                    return getRootNodes(document);
                }
                let btn = findInShadows('input[on-click="abreBusca"]') || findInShadows('[value="@"]') || findInShadows('.lupa');
                if(btn) btn.click();
            """)
            time.sleep(2)

            target = driver.execute_script("""
                function findInShadows(selector) {
                    function getRootNodes(root) {
                        let nodes = Array.from(root.querySelectorAll('*'));
                        let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
                        for(let sr of shadowRoots) {
                            let found = sr.querySelector(selector);
                            if(found) return found;
                            let result = getRootNodes(sr);
                            if(result) return result;
                        }
                        return null;
                    }
                    let found = document.querySelector(selector);
                    if(found) return found;
                    return getRootNodes(document);
                }
                
                return findInShadows('#comboSearch') || findInShadows('#txtPesquisa') || findInShadows('#txtConsulta') || findInShadows('input[name="txbBusca"]');
            """)
            
            if target:
                log.info("Busca encontrada! Inserindo texto via Selenium...")
                target.click()
                time.sleep(1)
                target.clear()
                target.send_keys("Vínculo de Lacre com o Lote")
                time.sleep(2)
                target.send_keys(Keys.ENTER)
                time.sleep(2)
                # O usuário informou que é necessário escolher a opção do balão e dar outro enter
                target.send_keys(Keys.ARROW_DOWN)
                time.sleep(1)
                target.send_keys(Keys.ENTER)
                time.sleep(3)
            else:
                log.warning("Campo de pesquisa não encontrado. Tentando digitar direto na tela...")
                ActionChains(driver).send_keys("Vínculo de Lacre com o Lote").perform()
                time.sleep(2)
                ActionChains(driver).send_keys(Keys.ENTER).perform()
                time.sleep(2)
                ActionChains(driver).send_keys(Keys.ARROW_DOWN).perform()
                time.sleep(1)
                ActionChains(driver).send_keys(Keys.ENTER).perform()
                time.sleep(3)
                
            driver.execute_script("""
                function clickByText(text) {
                    function getNodes(root) {
                        let nodes = Array.from(root.querySelectorAll('*'));
                        let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
                        for(let n of nodes) {
                            if(n.textContent.trim() === text && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE' && n.tagName !== 'DIV' && n.tagName !== 'BODY') {
                                n.click();
                            }
                        }
                        for(let sr of shadowRoots) {
                            getNodes(sr);
                        }
                    }
                    getNodes(document);
                }
                clickByText('Vínculo de Lacre com o Lote');
            """)
            log.info("Tentou clicar no resultado da busca!")
            time.sleep(5)
            
        except Exception as e:
            log.warning(f"Erro ao pesquisar: {e}, tentando URL direta...")
            driver.get(f"{ERP_URL}#4448")
            time.sleep(10)

        # 6. Procurar e clicar em Imprimir
        log.info("Limpando as datas e procurando botão 'Imprimir'...")
        time.sleep(5) # Espera a tela carregar
        
        # Pode estar em um iframe
        frames = driver.find_elements(By.TAG_NAME, "iframe")
        for f in frames:
            if f.is_displayed():
                driver.switch_to.frame(f)
                log.info(f"Trocado para iframe: {f.get_attribute('id')} - src: {f.get_attribute('src')}")
                break
                
        # Limpar Data Inicial (cp0-) e Data Final (cp1-)
        for input_id in ['cp0-', 'cp1-']:
            try:
                # Limpa via jQuery Datepicker (se existir)
                driver.execute_script(f"""
                    try {{
                        if (typeof jQuery !== 'undefined') {{
                            jQuery('#{input_id}').datepicker('setDate', null);
                            jQuery('#{input_id}').val('').trigger('change');
                        }}
                    }} catch(e) {{}}
                """)
                time.sleep(1)
                
                # Foca o elemento via JS e apaga fisicamente usando o teclado global
                driver.execute_script(f"document.getElementById('{input_id}').focus();")
                time.sleep(0.5)
                ActionChains(driver).send_keys(Keys.END).perform()
                ActionChains(driver).send_keys(Keys.BACKSPACE * 15).perform()
                
                # Pausa reduzida já que roda em background
                time.sleep(0.5)
                
                # Força o disparo de eventos caso ainda tenha ficado algo
                driver.execute_script(f"""
                    let el = document.getElementById('{input_id}');
                    if(el) {{
                        el.value = '';
                        el.setAttribute('value', '');
                        el.dispatchEvent(new Event('input', {{bubbles:true}}));
                        el.dispatchEvent(new Event('change', {{bubbles:true}}));
                    }}
                """)
            except Exception as e:
                log.warning(f"Erro ao tentar limpar fisicamente a data {input_id}: {e}")

        # Pausa reduzida
        time.sleep(0.5)
        
        js_click = """
        function findInShadows(selector) {
            function getRootNodes(root) {
                let nodes = Array.from(root.querySelectorAll('*'));
                let shadowRoots = nodes.filter(n => n.shadowRoot).map(n => n.shadowRoot);
                for(let sr of shadowRoots) {
                    let found = sr.querySelector(selector);
                    if(found) return found;
                    let result = getRootNodes(sr);
                    if(result) return result;
                }
                return null;
            }
            let found = document.querySelector(selector);
            if(found) return found;
            return getRootNodes(document);
        }
        let btn = findInShadows(arguments[0]);
        if(btn) { btn.click(); return true; }
        return false;
        """
        
        clicou_imprimir = False
        for _ in range(10):
            if driver.execute_script(js_click, "#btnPreview") or driver.execute_script(js_click, "input[value='Imprimir']"):
                log.info("Clicou em 'Imprimir' via JS!")
                clicou_imprimir = True
                break
            time.sleep(2)
            
        if not clicou_imprimir:
            log.warning("Não encontrou o botão Imprimir!")
            
        if not clicou_imprimir:
            log.error("Não encontrou o botão Imprimir nem no Shadow DOM!")
            try:
                driver.save_screenshot(os.path.join(DOWNLOAD_DIR, "erro_tela_imprimir.png"))
            except:
                pass
            
        # Pausa reduzida
        time.sleep(1)
        
        # 7. Selecionar CSV e Visualizar
        log.info("Procurando opções CSV e Visualizar...")
        # Clica em CSV se existir o input radio ou label correspondente
        js_csv = """
        let csvRadio = document.querySelector("input[value='CSV']") || document.querySelector("#rbCsv");
        if(csvRadio) { csvRadio.click(); return true; }
        // procura por texto
        let labels = Array.from(document.querySelectorAll('label'));
        for(let l of labels) {
            if(l.textContent.includes('CSV')) { l.click(); return true; }
        }
        return false;
        """
        if driver.execute_script(js_csv):
            log.info("Tentou selecionar CSV.")
        
        # Pausa reduzida
        time.sleep(0.5)

        clicou_visualizar = False
        for _ in range(5):
            if driver.execute_script(js_click, "#btnGerarRelatorio") or driver.execute_script(js_click, "#btnVisualizar") or driver.execute_script(js_click, "[title='Visualizar']") or driver.execute_script(js_click, "[value='Visualizar']"):
                log.info("Clicou em 'Visualizar' via JS! Iniciando o download...")
                clicou_visualizar = True
                break
            time.sleep(2)
            
        if not clicou_visualizar:
            log.error("Não encontrou o botão Visualizar nem no Shadow DOM!")
            try:
                driver.save_screenshot(os.path.join(DOWNLOAD_DIR, "erro_tela_visualizar.png"))
            except:
                pass
        
        # 8. Aguardar o arquivo e renomear
        log.info("Aguardando o download terminar...")
        csv_baixado = None
        for _ in range(30):
            files = [f for f in os.listdir(LOCAL_TEMP_DIR) if f.endswith('.csv')]
            # Filtra os que não são '.crdownload' e nem os velhos
            files = [f for f in files if "crdownload" not in f]
            
            if files:
                # Pega o arquivo mais recente
                paths = [os.path.join(LOCAL_TEMP_DIR, basename) for basename in files]
                newest_file = max(paths, key=os.path.getctime)
                
                # Se for recente (criado nos últimos 2 minutos) e tem tamanho > 0
                if time.time() - os.path.getctime(newest_file) < 120:
                    try:
                        tamanho = os.path.getsize(newest_file)
                        if tamanho > 0:
                            # Vamos dar um tempinho extra só para garantir que o navegador terminou de escrever
                            time.sleep(1)
                            csv_baixado = newest_file
                            break
                    except:
                        pass
            time.sleep(2)

        if csv_baixado:
            novo_nome = os.path.join(DOWNLOAD_DIR, "Relatorio.csv")
            try:
                try:
                    os.makedirs(DOWNLOAD_DIR, exist_ok=True)
                except:
                    pass
                if os.path.exists(novo_nome):
                    try:
                        os.remove(novo_nome)
                    except:
                        pass
                shutil.move(csv_baixado, novo_nome)
                log.info(f"Download finalizado com sucesso! Arquivo salvo como: {novo_nome}")
            except Exception as e:
                log.warning(f"Erro ao mover o arquivo baixado para a rede: {e}")
                try:
                    shutil.copy2(csv_baixado, novo_nome)
                    os.remove(csv_baixado)
                    log.info(f"Cópia alternativa bem-sucedida! Arquivo salvo como: {novo_nome}")
                except Exception as e2:
                    log.error(f"Falha na cópia alternativa: {e2}")
        else:
            log.error("O arquivo CSV não apareceu na pasta de downloads no tempo esperado!")
        
    except Exception as e:
        log.exception(f"Erro inesperado: {e}")
        screenshot = os.path.join(DOWNLOAD_DIR, "erro_screenshot.png")
        html_dump = os.path.join(DOWNLOAD_DIR, "erro_page.html")
        driver.save_screenshot(screenshot)
        log.info(f"Screenshot salvo em: {screenshot}")
        try:
            with open(html_dump, "w", encoding="utf-8") as f:
                f.write(driver.page_source)
            log.info(f"HTML salvo em: {html_dump}")
        except:
            pass
    finally:
        driver.quit()
        log.info("Navegador fechado.")
        import sys
        sys.exit(0)

if __name__ == "__main__":
    main()

