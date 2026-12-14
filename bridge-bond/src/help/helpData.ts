export interface ModuleDoc {
  id: string;
  route: string;
  category: 'producao' | 'laboratorio' | 'qualidade' | 'consultas' | 'configuracao';
  title: { pt: string; en: string };
  subtitle: { pt: string; en: string };
  badge: { pt: string; en: string };
  objective: { pt: string; en: string };
  features: Array<{ title: { pt: string; en: string }; desc: { pt: string; en: string } }>;
  fields: Array<{ name: { pt: string; en: string }; type: string; desc: { pt: string; en: string } }>;
  buttons: Array<{ label: { pt: string; en: string }; action: { pt: string; en: string }; role?: string }>;
  filters: Array<{ name: { pt: string; en: string }; desc: { pt: string; en: string } }>;
  tableColumns: Array<{ col: string; title: { pt: string; en: string }; desc: { pt: string; en: string } }>;
  workflow: Array<{ step: number; title: { pt: string; en: string }; desc: { pt: string; en: string } }>;
  troubleshooting: Array<{ error: { pt: string; en: string }; solution: { pt: string; en: string } }>;
  calculationAddendum?: {
    title: { pt: string; en: string };
    summary: { pt: string; en: string };
    formulas: Array<{
      label: { pt: string; en: string };
      formula: string;
      note: { pt: string; en: string };
    }>;
    exampleTitle: { pt: string; en: string };
    exampleIntro: { pt: string; en: string };
    exampleRows: Array<{
      batch: string;
      model: string;
      start: string;
      end: string;
      theoric: string;
      actual: string;
      stop: string;
      highlight?: boolean;
      note?: { pt: string; en: string };
    }>;
    exampleTotals: {
      theoric: string;
      actual: string;
      stop: string;
      oeeNote: { pt: string; en: string };
    };
    futureNotes: { pt: string[]; en: string[] };
  };
  tourSteps: Array<{
    element?: string;
    title: { pt: string; en: string };
    description: { pt: string; en: string };
    side?: 'top' | 'bottom' | 'left' | 'right';
    align?: 'start' | 'center' | 'end';
  }>;
}

export interface GlossaryTerm {
  term: string;
  category: string;
  definition: { pt: string; en: string };
  context: { pt: string; en: string };
}

export interface FAQItem {
  id: string;
  category: string;
  question: { pt: string; en: string };
  answer: { pt: string; en: string };
}

export interface ChangelogItem {
  version: string;
  date: string;
  highlights: { pt: string[]; en: string[] };
}

export const MODULES_DOC: ModuleDoc[] = [
  {
    id: "dashboard",
    route: "/dashboard",
    category: "producao",
    title: { pt: "Dashboard Geral", en: "General Dashboard" },
    subtitle: {
      pt: "Painel de controle em tempo real para acompanhamento de produção, aprovações, metas e eficiência.",
      en: "Real-time control panel for monitoring production, approvals, targets, and efficiency."
    },
    badge: { pt: "Métricas & KPIs", en: "Metrics & KPIs" },
    objective: {
      pt: "Centralizar todos os indicadores-chave de produção (diária e mensal), permitindo à liderança e operadores visualizar taxas de aprovação, perdas e rendimento de cada bancada.",
      en: "Centralize all key production indicators (daily and monthly), allowing leadership and operators to monitor pass rates, losses, and bench throughput."
    },
    features: [
      {
        title: { pt: "Visão Mensal e Diária", en: "Monthly and Daily Views" },
        desc: { pt: "Alterne instantaneamente entre o consolidado do mês corrente e a medição detalhada do dia.", en: "Switch instantly between the current month's consolidation and detailed daily measurements." }
      },
      {
        title: { pt: "Taxa de Aprovação vs Reprovação", en: "Approval vs Failure Rate" },
        desc: { pt: "Gráficos circulares que detalham a porcentagem exata de medidores aprovados no ensaio metrológico.", en: "Circular charts detailing the exact percentage of water meters passed in metrological testing." }
      },
      {
        title: { pt: "Pareto de Avarias e Defeitos", en: "Pareto Chart of Defects" },
        desc: { pt: "Identificação rápida das principais causas de reprovação e peças danificadas.", en: "Quick identification of main failure causes and damaged pieces." }
      },
      {
        title: { pt: "Monitor de OEE por Bancada", en: "Bench OEE Monitor" },
        desc: { pt: "Cálculo automático de disponibilidade, performance e qualidade das bancadas 1 a 4.", en: "Automatic calculation of availability, performance, and quality for test benches 1 through 4." }
      }
    ],
    fields: [
      { name: { pt: "Seletor de Período", en: "Period Selector" }, type: "Tabs", desc: { pt: "Escolha entre 'Mensal' e 'Diária'.", en: "Select between 'Monthly' and 'Daily'." } },
      { name: { pt: "Filtro de Bancada", en: "Bench Filter" }, type: "Select", desc: { pt: "Filtra métricas por Bancada 1, 2, 3, 4 ou Todas.", en: "Filters metrics by Bench 1, 2, 3, 4, or All." } },
      { name: { pt: "Filtro de G-Size", en: "G-Size Filter" }, type: "Select", desc: { pt: "Refina por vazão nominal do medidor (G0.6, G1.6, G2.5, G4).", en: "Refines by meter nominal size (G0.6, G1.6, G2.5, G4)." } }
    ],
    buttons: [
      { label: { pt: "Mensal / Diária", en: "Monthly / Daily" }, action: { pt: "Alterna o agrupamento cronológico dos dados.", en: "Switches the chronological data grouping." } },
      { label: { pt: "Limpar Filtros", en: "Clear Filters" }, action: { pt: "Restaura os filtros de bancada e tamanho para o padrão geral.", en: "Resets bench and size filters to default." } }
    ],
    filters: [
      { name: { pt: "Bancadas", en: "Benches" }, desc: { pt: "Permite isolar o desempenho de uma bancada laboratorial específica.", en: "Allows isolating the performance of a specific laboratory bench." } },
      { name: { pt: "G-Size", en: "G-Size" }, desc: { pt: "Segmenta medidores por volume construtivo e capacidade volumétrica.", en: "Segments meters by construction volume and volumetric capacity." } }
    ],
    tableColumns: [
      { col: "Bancada", title: { pt: "Bancada", en: "Bench" }, desc: { pt: "Nome ou identificador da linha laboratorial.", en: "Name or identifier of the laboratory line." } },
      { col: "Total Testado", title: { pt: "Total Testado", en: "Total Tested" }, desc: { pt: "Quantidade de ensaios processados no período.", en: "Number of tests processed in the selected period." } },
      { col: "Aprovados", title: { pt: "Aprovados (%)", en: "Passed (%)" }, desc: { pt: "Percentual de conformidade metrológica.", en: "Metrological compliance percentage." } },
      { col: "OEE", title: { pt: "OEE Global", en: "Overall OEE" }, desc: { pt: "Índice de Eficiência Global do Equipamento.", en: "Overall Equipment Effectiveness Index." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Acesse o Dashboard no início do turno", en: "Access Dashboard at shift start" }, desc: { pt: "Verifique o status de sincronização e a contagem de medidores do dia.", en: "Check sync status and today's total meter count." } },
      { step: 2, title: { pt: "Filtre por bancada", en: "Filter by bench" }, desc: { pt: "Monitore se alguma bancada específica apresenta taxa anormal de reprovações.", en: "Monitor if any specific bench exhibits an abnormal failure rate." } },
      { step: 3, title: { pt: "Analise o Pareto", en: "Analyze Pareto chart" }, desc: { pt: "Identifique se defeitos mecânicos ou de estanqueidade estão afetando o lote.", en: "Identify whether mechanical or leak defects are impacting the batch." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Dados do Dashboard parecem desatualizados", en: "Dashboard data appears outdated" },
        solution: { pt: "Verifique na barra superior se a sincronização com as bancadas está ativa ou acesse Engenharia para forçar a sincronização.", en: "Check the top bar to verify bench sync is active or visit Engineering to force a manual sync." }
      }
    ],
    tourSteps: [
      {
        element: "header, .flex.items-center.justify-between",
        title: { pt: "Barra Superior de Controle", en: "Top Control Bar" },
        description: { pt: "Aqui você acompanha o status de sincronização em tempo real com as bancadas, alterna o idioma (PT/EN) e acessa seu perfil.", en: "Here you monitor real-time sync status with benches, switch language (PT/EN), and access your profile." },
        side: "bottom",
        align: "center"
      },
      {
        element: '[role="radiogroup"], .flex.items-center.space-x-2',
        title: { pt: "Seleção de Período", en: "Period Selection" },
        description: { pt: "Alterne entre os dados acumulados do Mês, Anual, Tudo ou o monitoramento minuto a minuto do Dia.", en: "Switch between Monthly cumulative metrics, Annual, Total, or Day-by-day minute monitoring." },
        side: "bottom",
        align: "start"
      },
      {
        element: 'button[role="combobox"], select',
        title: { pt: "Filtros de Bancada e G-Size", en: "Bench & G-Size Filters" },
        description: { pt: "Refine a exibição escolhendo apenas a bancada desejada ou o tamanho do medidor.", en: "Refine metrics by selecting a specific bench or meter capacity size." },
        side: "bottom",
        align: "center"
      },
      {
        element: '.grid.grid-cols-1.gap-4.sm\\:grid-cols-2.lg\\:grid-cols-5, .gradient-card',
        title: { pt: "Taxa de Aprovação & OEE", en: "Pass Rate & OEE" },
        description: { pt: "Gráficos de aprovação e cartões com a Eficiência Global (OEE) de cada linha de ensaio.", en: "Approval percentage charts and cards displaying Overall Equipment Effectiveness (OEE)." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "monitor",
    route: "/monitor",
    category: "producao",
    title: { pt: "Monitor (Painel TV SCADA)", en: "Monitor (SCADA TV Panel)" },
    subtitle: {
      pt: "Painel visual em tempo real desenvolvido para televisões de chão de fábrica, com OEE, linha do tempo do turno e matriz visual de pendências da OP em trabalho.",
      en: "Real-time shop-floor television dashboard displaying live OEE metrics, shift timeline, and a visual pending-meters matrix for the active Production Order."
    },
    badge: { pt: "TV Produção · Tempo Real", en: "Shop-Floor TV · Real-Time" },
    objective: {
      pt: "Exibir de forma limpa, intuitiva e sem necessidade de leitura extensa o ritmo atual das bancadas (verde dentro da meta ≥ 65% / vermelho suave abaixo da meta), o gráfico Referência da Indústria OEE ao vivo, balões explicativos acionáveis pelo botão '?' e a matriz visual de pendências da OP ativa (idioma padrão Inglês com alternância EN/PT).",
      en: "Provide an instant, glanceable shop-floor display of bench performance (green on-target >= 65% / soft red off-target), live Industry Benchmark OEE gauge, toggleable '?' help callouts, and visual active PO pending matrix (English default with instant EN/PT toggle)."
    },
    features: [
      {
        title: { pt: "Modo TV em Tela Cheia (?tv=1)", en: "Full-Screen TV Mode (?tv=1)" },
        desc: { pt: "Oculta o menu lateral e a barra superior para ocupar 100% da TV no padrão azul corporativo ZENNER (#018AD2), com atualização automática a cada 30 segundos.", en: "Hides sidebar and top chrome to fill 100% of a TV display in corporate ZENNER blue (#018AD2), auto-refreshing every 30 seconds." }
      },
      {
        title: { pt: "Status do Turno Hoje & Gráficos Interativos", en: "Shift Timeline & Interactive Charts" },
        desc: { pt: "Linha do tempo segmentada (Produzindo, Setup/Ajuste, Parada), 3 medidores de Pilares do OEE, Tendência OEE (%), comparativo OEE por Bancada (%) clicável e Produção por Hora (un) vs Meta/Hora.", en: "Segmented timeline (Producing, Setup, Downtime), 3 OEE Pillar gauges, hourly OEE Trend (%), clickable Bench OEE (%) comparison, and Hourly Output vs Target." }
      },
      {
        title: { pt: "Painel Lateral 'Pendências da OP' (Matriz Visual 1–4)", en: "Right-Side 'Active PO Pending Meters' (1–4 Visual Matrix)" },
        desc: { pt: "Detecta automaticamente a OP em trabalho e exibe somente medidores já ensaiados que ainda apresentam pendência em 4 colunas numeradas por cor e ícone (1-Reprovado, 2-Sem Lacre, 3-Sem Inmetro, 4-Sem/Erro EMP), com rolagem automática para TV.", en: "Automatically detects the active PO and lists only tested meters still requiring correction across 4 color-coded icon columns (1-Failed, 2-No Seal, 3-No INMETRO, 4-No/Failed EMP), with smooth TV auto-scroll." }
      }
    ],
    fields: [
      { name: { pt: "Data", en: "Date" }, type: "Date", desc: { pt: "Seleciona o dia exibido no painel (padrão: hoje).", en: "Selects the date displayed on the panel (default: today)." } },
      { name: { pt: "Turno", en: "Shift" }, type: "Select", desc: { pt: "Inicia por padrão em 'Dia Completo (Todos)', podendo filtrar por 1º Turno (05:42–15:00) ou 2º Turno (15:00–23:59).", en: "Defaults to 'Full Day (All)', with quick switching to 1st Shift (05:42–15:00) or 2nd Shift (15:00–23:59)." } },
      { name: { pt: "Equipamento Atual", en: "Active Equipment" }, type: "Select", desc: { pt: "Filtra os gráficos de OEE, tendência e produção horária por Todas as Bancadas ou por uma bancada específica.", en: "Filters OEE, trend, and hourly output charts across All Benches or a specific bench." } },
      { name: { pt: "OP Ativa (Painel Direito)", en: "Active PO (Right Panel)" }, type: "Select", desc: { pt: "Seleciona automaticamente a OP que está sendo trabalhada nas bancadas ou permite consultar manualmente outra OP.", en: "Automatically detects the active PO on the test benches or allows switching manually to another PO." } }
    ],
    buttons: [
      { label: { pt: "Modo TV / Sair TV", en: "TV Mode / Exit TV" }, action: { pt: "Expande o Monitor em tela cheia sem menus (pressione ESC para sair).", en: "Expands Monitor to full screen without chrome (press ESC to exit)." } },
      { label: { pt: "Filtros Numerados 1–4", en: "Numbered Filters 1–4" }, action: { pt: "Filtra instantaneamente a matriz de pendências por Reprovado (1), Sem Lacre (2), Sem Inmetro (3) ou Sem/Erro EMP (4).", en: "Instantly filters the pending matrix by Failed (1), No Seal (2), No INMETRO (3), or No/Failed EMP (4)." } },
      { label: { pt: "Pausar / Retomar Rolagem TV", en: "Pause / Resume TV Auto-Scroll" }, action: { pt: "Controla a rolagem automática da tabela de pendências (também pausa automaticamente ao passar o mouse).", en: "Toggles automatic scrolling of the pending meters table (also auto-pauses on mouse hover)." } }
    ],
    filters: [
      { name: { pt: "Dia Completo / Turno", en: "Full Day / Shift" }, desc: { pt: "Alterna o recorte de cálculo entre o dia completo, 1º Turno ou 2º Turno.", en: "Switches calculation window between Full Day, 1st Shift, or 2nd Shift." } },
      { name: { pt: "Bancada (Clique na Barra ou Tabela)", en: "Bench (Click Bar or Table)" }, desc: { pt: "Clicar em uma barra do gráfico OEE por Bancada ou linha da tabela isola os indicadores daquela bancada.", en: "Clicking any bar in Bench OEE or row in the table isolates metrics for that bench." } }
    ],
    tableColumns: [
      { col: "Medidor", title: { pt: "Medidor (Serial)", en: "Meter Serial" }, desc: { pt: "Número de série do medidor da OP ativa, acompanhado da bancada e hora do último ensaio.", en: "Serial number of the active PO meter with bench and latest test timestamp." } },
      { col: "1", title: { pt: "1 · Reprovado (Vermelho)", en: "1 · Failed (Red)" }, desc: { pt: "Indica que o último ensaio do medidor foi reprovado (NK) e requer reensaio/ajuste.", en: "Indicates the meter's latest test failed (NK) and requires adjustment/retest." } },
      { col: "2", title: { pt: "2 · Sem Lacre (Laranja)", en: "2 · Missing Seal (Orange)" }, desc: { pt: "Medidor já ensaiado ainda sem lacre vinculado no sistema.", en: "Tested meter still missing a linked security seal." } },
      { col: "3", title: { pt: "3 · Sem Inmetro (Amarelo)", en: "3 · Missing INMETRO (Yellow)" }, desc: { pt: "Medidor já ensaiado ainda sem Marca/Lote do INMETRO vinculado.", en: "Tested meter still missing INMETRO mark/batch linkage." } },
      { col: "4", title: { pt: "4 · Sem / Erro EMP (Lilás)", en: "4 · Missing/Failed EMP (Lilac)" }, desc: { pt: "Erro Médio Ponderado (WME/EMP) ausente ou fora do limite (NK).", en: "Weighted Mean Error (WME/EMP) missing or out of tolerance (NK)." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Abra o Monitor na TV", en: "Open Monitor on TV" }, desc: { pt: "Acesse /monitor (ou /monitor?tv=1) e clique em 'Modo TV' para exibição em tela cheia.", en: "Navigate to /monitor (or /monitor?tv=1) and click 'TV Mode' for full-screen display." } },
      { step: 2, title: { pt: "Acompanhe Verde vs. Vermelho", en: "Track Green vs. Red" }, desc: { pt: "Verifique de longe os gauges, cartões, Referência da Indústria e barras: verde indica meta atingida (≥ 65% / ≥ Meta/Hora) e vermelho suave sinaliza desvio.", en: "Spot status from afar across gauges, cards, Industry Benchmark, and bars: green indicates target met (>= 65% / >= Hourly Target) and soft red flags deviations." } },
      { step: 3, title: { pt: "Corrija as Pendências da OP (1–4)", en: "Resolve Active PO Issues (1–4)" }, desc: { pt: "Consulte os ícones coloridos na tabela lateral direita; assim que o medidor é reensaiado/aprovado e vinculado com lacre e INMETRO, ele some automaticamente da lista.", en: "Check the colored icons in the right-side matrix; once retested/approved and sealed with INMETRO mark, the meter disappears automatically." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Um medidor já foi corrigido mas ainda aparece na lista lateral", en: "A corrected meter still appears in the side panel" },
        solution: { pt: "Aguarde a sincronização automática (até 1 min para bancadas / CSV de lacres) ou clique no botão de atualizar no topo do Monitor.", en: "Wait for the automatic background sync (up to 1 min for benches/seals CSV) or click the refresh button in the Monitor header." }
      }
    ],
    tourSteps: [
      {
        element: "[data-tour='monitor-header']",
        title: { pt: "Cabeçalho SCADA & Modo TV", en: "SCADA Header & TV Mode" },
        description: { pt: "Ajuste data e turno (padrão Dia Completo), ative o Modo TV em tela cheia e acompanhe o relógio e status Tempo Real.", en: "Adjust date and shift (default Full Day), toggle Full-Screen TV Mode, and monitor live clock and real-time status." },
        side: "bottom",
        align: "start"
      },
      {
        element: "[data-tour='monitor-timeline']",
        title: { pt: "Status do Turno Hoje", en: "Today's Shift Timeline" },
        description: { pt: "Linha do tempo segmentada pelas bateladas reais das bancadas (Produzindo, Setup e Parada) com marcador do horário atual.", en: "Segmented timeline built from real bench batches (Producing, Setup, Downtime) with a live current-time marker." },
        side: "bottom",
        align: "center"
      },
      {
        element: "[data-tour='monitor-oee']",
        title: { pt: "Pilares, Tendência e OEE por Bancada", en: "OEE Pillars, Trend & Bench Comparison" },
        description: { pt: "Acompanhe Disponibilidade, Performance, Qualidade e clique em qualquer bancada para filtrar os gráficos em tempo real.", en: "Monitor Availability, Performance, Quality, and click any bench bar to cross-filter charts live." },
        side: "top",
        align: "center"
      },
      {
        element: "[data-tour='monitor-pendencias']",
        title: { pt: "Matriz Visual de Pendências da OP (1–4)", en: "Active PO Pending Meters Matrix (1–4)" },
        description: { pt: "Lista em tempo real apenas medidores já ensaiados da OP ativa que ainda precisam de correção nas colunas 1 (Reprovado), 2 (Sem Lacre), 3 (Sem Inmetro) e 4 (Sem/Erro EMP).", en: "Lists in real time only tested meters from the active PO that still require correction across columns 1 (Failed), 2 (No Seal), 3 (No INMETRO), and 4 (No/Failed EMP)." },
        side: "left",
        align: "start"
      }
    ]
  },
  {
    id: "op",
    route: "/op",
    category: "producao",
    title: { pt: "Ordens de Produção (O.P.)", en: "Production Orders (P.O.)" },
    subtitle: {
      pt: "Gestão completa de OPs, montagem de pallets via leitor de código de barras e apontamento de avarias.",
      en: "Full P.O. management, pallet assembly via barcode scanner, and defect registration."
    },
    badge: { pt: "Chão de Fábrica", en: "Shop Floor" },
    objective: {
      pt: "Vincular a produção física do chão de fábrica aos registros laboratoriais, permitindo montar pallets de caixas bipadas e registrar peças danificadas.",
      en: "Connect shop-floor physical assembly with lab test records, assembling pallets of scanned meters and noting defective pieces."
    },
    features: [
      {
        title: { pt: "Seleção Rápida de OP", en: "Quick P.O. Selection" },
        desc: { pt: "Carregamento instantâneo de lotes, datas de fabricação e modelo a partir do número da OP.", en: "Instant loading of lots, manufacture dates, and model from P.O. number." }
      },
      {
        title: { pt: "Leitor de Código de Barras (Palletizer)", en: "Barcode Palletizer Scanner" },
        desc: { pt: "Bipagem de caixas ou medidores para montagem e fechamento de pallets conforme a capacidade configurada.", en: "Scan meter boxes to build and complete pallets according to configured capacity." }
      },
      {
        title: { pt: "Registro de Peças Danificadas", en: "Damaged Meter Registration" },
        desc: { pt: "Apontamento detalhado de motivo, setor e observações para peças com avaria.", en: "Detailed logging of defect reasons, sector, and notes for rejected pieces." }
      }
    ],
    fields: [
      { name: { pt: "Número da OP", en: "P.O. Number" }, type: "Select / Input", desc: { pt: "Selecione a Ordem de Produção ativa.", en: "Select the active Production Order." } },
      { name: { pt: "Código de Barras", en: "Barcode Input" }, type: "Text Scanner", desc: { pt: "Campo com autofoco para bipar o serial do medidor.", en: "Autofocused field to scan piece barcodes." } }
    ],
    buttons: [
      { label: { pt: "Fechar Pallet", en: "Close Pallet" }, action: { pt: "Finaliza o pallet atual quando atinge a cota configurada.", en: "Finalizes current pallet once configured quota is met." } },
      { label: { pt: "Apontar Avaria", en: "Report Defect" }, action: { pt: "Abre o modal para registrar dano na peça selecionada.", en: "Opens modal to record defect on selected meter." } }
    ],
    filters: [
      { name: { pt: "Filtro de Lote", en: "Batch Filter" }, desc: { pt: "Permite filtrar a listagem de medidores da OP por lote específico.", en: "Filters P.O. meter list by specific batch." } }
    ],
    tableColumns: [
      { col: "Lote", title: { pt: "Lote / Serial", en: "Batch / Serial" }, desc: { pt: "Identificação única da peça.", en: "Unique piece identification." } },
      { col: "Status", title: { pt: "Situação", en: "Status" }, desc: { pt: "Testado OK, Danificado ou Pendente.", en: "Tested OK, Damaged, or Pending." } },
      { col: "Pallet", title: { pt: "Pallet", en: "Pallet" }, desc: { pt: "Número do pallet no qual o medidor foi alocado.", en: "Pallet number where the meter was packed." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Selecione a OP ativa", en: "Select active P.O." }, desc: { pt: "Escolha a OP no menu superior.", en: "Choose the P.O. from the top selector." } },
      { step: 2, title: { pt: "Bipe os medidores", en: "Scan meters" }, desc: { pt: "Use o leitor de código de barras para preencher o pallet.", en: "Use barcode scanner to fill the pallet." } },
      { step: 3, title: { pt: "Feche o pallet", en: "Seal the pallet" }, desc: { pt: "Quando o pallet atingir a quantidade limite, confirme o fechamento.", en: "When pallet reaches maximum capacity, confirm closing." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Medidor bipado não pertence à OP", en: "Scanned meter does not belong to P.O." },
        solution: { pt: "O sistema emite alerta sonoro. Verifique se o leitor leu a etiqueta correta ou se a peça pertence a outra OP.", en: "An audible alarm sounds. Check if correct barcode was scanned or if meter belongs to another P.O." }
      }
    ],
    tourSteps: [
      {
        element: "h1, .flex.items-center.gap-3",
        title: { pt: "Ordens de Produção (O.P.)", en: "Production Orders (P.O.)" },
        description: { pt: "Painel de controle para gerenciar OPs ativas, volumes planejados e vínculo com os ensaios laboratoriais.", en: "Control panel to manage active P.O.s, planned volumes, and link with laboratory tests." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button:has(svg.lucide-save), label[for='csv-upload'], .gradient-primary",
        title: { pt: "Importação e Salvamento de OPs", en: "P.O. Import and Saving" },
        description: { pt: "Importe o arquivo CSV gerado pelo ERP Tecnicon ou salve alterações de apontamentos da fábrica.", en: "Import CSV files generated from Tecnicon ERP or save shop floor order updates." },
        side: "bottom",
        align: "center"
      },
      {
        element: "table, .gradient-card",
        title: { pt: "Tabela de Medidores da OP", en: "P.O. Meter Table" },
        description: { pt: "Visualize todos os medidores, status de ensaio, alocação em pallets e aponte avarias quando necessário.", en: "View all pieces, lab testing status, pallet allocation, and record defects when needed." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "ensaios",
    route: "/ensaios",
    category: "laboratorio",
    title: { pt: "Tabela Mestra de Ensaios", en: "Master Test Bench Table" },
    subtitle: {
      pt: "Histórico completo com mais de 350.000 ensaios, colunas customizáveis e busca profunda.",
      en: "Full historical test database with over 350,000 tests, customizable columns, and deep search."
    },
    badge: { pt: "Big Data & Metrologia", en: "Big Data & Metrology" },
    objective: {
      pt: "Permitir consulta ultra-rápida a qualquer ensaio realizado nas bancadas laboratoriais, inspecionando erros de vazão (Qmax, Qmed, Qmin), oscilação de pressão, umidade e temperatura.",
      en: "Provide ultra-fast queries for any laboratory bench test, inspecting flow errors (Qmax, Qmed, Qmin), pressure fluctuation, humidity, and temperature."
    },
    features: [
      {
        title: { pt: "Monitor de Bancadas no Topo", en: "Top Bench Status Bar" },
        desc: { pt: "Visualização rápida de bancadas ativas, unidade, horário do último ensaio e registros sincronizados.", en: "Live status of active benches, unit, last test timestamp, and synced records." }
      },
      {
        title: { pt: "Busca Profunda Multicampo", en: "Deep Multi-field Search" },
        desc: { pt: "Pesquise por Número do Medidor, ID Mark, Lacre, OP ou Código do Lacre com busca instantânea.", en: "Search by Meter Number, ID Mark, Seal, P.O., or Seal Code with instant response." }
      },
      {
        title: { pt: "Colunas Dinâmicas e Reordenáveis", en: "Dynamic & Reorderable Columns" },
        desc: { pt: "Oculte, exiba e arraste colunas na ordem que preferir, salvando seu layout personalizado no navegador.", en: "Show, hide, and drag table headers to reorder, saving your personalized layout in browser." }
      },
      {
        title: { pt: "Alerta de Medidores Retestados (Duplicatas)", en: "Retested Meters (Duplicate Alerts)" },
        desc: { pt: "Destaque visual em amarelo/laranja quando um medidor foi ensaiado mais de uma vez na fábrica.", en: "Visual highlighting in amber when a meter was tested multiple times in the factory." }
      }
    ],
    fields: [
      { name: { pt: "Campo de Busca", en: "Search Input" }, type: "Text", desc: { pt: "Digite serial, ID Mark, lacre ou lote.", en: "Enter serial, ID Mark, seal, or batch." } }
    ],
    buttons: [
      { label: { pt: "Colunas", en: "Columns" }, action: { pt: "Abre o painel de seleção de colunas visíveis.", en: "Opens the visible column selection dropdown." } },
      { label: { pt: "Exportar CSV", en: "Export CSV" }, action: { pt: "Exporta as linhas visíveis filtradas para CSV.", en: "Exports filtered visible rows to CSV." } }
    ],
    filters: [
      { name: { pt: "Filtro de Texto", en: "Text Filter" }, desc: { pt: "Filtra por qualquer coluna em tempo real.", en: "Filters by any column in real time." } }
    ],
    tableColumns: [
      { col: "Meter Number", title: { pt: "Nº do Medidor", en: "Meter Number" }, desc: { pt: "Identificador serial primário gravado.", en: "Primary serial identifier recorded." } },
      { col: "Error Qmax / Qmed / Qmin", title: { pt: "Erros de Vazão (%)", en: "Flow Errors (%)" }, desc: { pt: "Erros percentuais obtidos nas vazões máxima, média e mínima.", en: "Percentage errors obtained across max, medium, and min flow rates." } },
      { col: "Temperatura / Umidade", title: { pt: "Temp. / Umidade Lab.", en: "Temp. / Lab Humidity" }, desc: { pt: "Condições termohigrométricas do laboratório no momento do ensaio.", en: "Laboratory thermohygrometric conditions during test." } },
      { col: "Oscilação de Pressão", title: { pt: "Oscilação de Pressão", en: "Pressure Fluctuation" }, desc: { pt: "Estabilidade de pressão pneumática/hidráulica medida durante a passagem do fluxo.", en: "Pneumatic/hydraulic pressure stability measured during flow passage." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Digite o serial", en: "Type the serial" }, desc: { pt: "Insira o número da peça no campo de busca.", en: "Type piece number into search field." } },
      { step: 2, title: { pt: "Inspecione os erros", en: "Inspect errors" }, desc: { pt: "Verifique se os erros estão dentro dos limites metrológicos regulamentares.", en: "Verify whether errors are within legal metrological tolerances." } },
      { step: 3, title: { pt: "Exporte o relatório", en: "Export report" }, desc: { pt: "Clique em Exportar se precisar anexar a uma auditoria.", en: "Click Export if needed for auditing or customer records." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Um ensaio recente não aparece na lista", en: "A recent test does not show up" },
        solution: { pt: "Aguarde a próxima sincronização automática (intervalo de 1 minuto) ou force a sincronização na aba Engenharia.", en: "Wait for the next automatic sync (1-min interval) or trigger manual sync in Engineering." }
      }
    ],
    tourSteps: [
      {
        element: ".flex.items-center.gap-1\\.5.flex-wrap, button:has(svg.lucide-refresh-cw)",
        title: { pt: "Status das Bancadas Laboratoriais", en: "Laboratory Bench Status" },
        description: { pt: "Monitore a atividade das bancadas 1, 2, 3 e 4, horário do último teste e botão para sincronizar a rede.", en: "Monitor benches 1, 2, 3, and 4 activity, last test time, and button to trigger network sync." },
        side: "bottom",
        align: "start"
      },
      {
        element: "input[type='text'], .gradient-card input",
        title: { pt: "Busca Profunda Multicampo", en: "Deep Multi-field Search" },
        description: { pt: "Digite um serial, ID Mark, lacre ou lote para localizar qualquer medidor entre centenas de milhares de testes.", en: "Type a serial, ID Mark, seal, or batch to locate any meter among hundreds of thousands of tests." },
        side: "bottom",
        align: "center"
      },
      {
        element: "button:has(svg.lucide-columns)",
        title: { pt: "Configurador de Colunas", en: "Column Customizer" },
        description: { pt: "Personalize sua visualização: oculte colunas desnecessárias ou arraste para ordenar conforme sua preferência.", en: "Customize your view: hide unneeded columns or drag headers to reorder as desired." },
        side: "bottom",
        align: "end"
      },
      {
        element: "table, .overflow-auto",
        title: { pt: "Tabela Mestra de Ensaios", en: "Master Test Bench Table" },
        description: { pt: "Dados completos de cada ensaio: erros Qmax, Qmed, Qmin, temperatura, umidade e oscilação de pressão.", en: "Complete test records: Qmax, Qmed, Qmin errors, temperature, humidity, and pressure fluctuation." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "consulta-lote",
    route: "/consulta-serial",
    category: "consultas",
    title: { pt: "Consulta Ensaio (Em Lote)", en: "Test Query (Batch Serials)" },
    subtitle: {
      pt: "Validação em massa de listas de seriais colados, com contadores de faltantes e duplicados.",
      en: "Bulk validation for pasted serial lists, with missing and duplicate counters."
    },
    badge: { pt: "Auditoria em Massa", en: "Bulk Auditing" },
    objective: {
      pt: "Permitir que a equipe cole centenas ou milhares de seriais de uma só vez (vindo de Excel, e-mail ou ERP) e saiba imediatamente quais foram testados, quais faltam e quais possuem duplicatas.",
      en: "Enable team to paste hundreds of serials at once (from Excel, email, or ERP) and immediately identify which tested OK, which are missing, and which are duplicated."
    },
    features: [
      {
        title: { pt: "Área de Colagem Flexível", en: "Flexible Paste Textarea" },
        desc: { pt: "Aceita seriais separados por quebra de linha, espaço ou vírgula.", en: "Accepts serials separated by line breaks, spaces, or commas." }
      },
      {
        title: { pt: "Contadores Dinâmicos", en: "Dynamic Counters" },
        desc: { pt: "Badges no topo com contagem em tempo real de Encontrados, Faltantes e Duplicados.", en: "Top badges displaying live counts of Found, Missing, and Duplicates." }
      },
      {
        title: { pt: "Alertas de Não Conformidade", en: "Non-Compliance Alerts" },
        desc: { pt: "Quadro amarelo com a lista exata dos seriais não encontrados ou com problemas.", en: "Amber warning card listing all serials not found or with issues." }
      }
    ],
    fields: [
      { name: { pt: "Lista de Seriais", en: "Serials List" }, type: "Textarea", desc: { pt: "Cole a lista de números de medidores.", en: "Paste list of meter serial numbers." } }
    ],
    buttons: [
      { label: { pt: "Buscar Seriais", en: "Search Serials" }, action: { pt: "Processa a busca cruzada no banco de dados.", en: "Executes cross-database query." } },
      { label: { pt: "Exportar", en: "Export" }, action: { pt: "Baixa os dados encontrados em formato CSV.", en: "Downloads found test data as CSV." } }
    ],
    filters: [],
    tableColumns: [
      { col: "Serial", title: { pt: "Serial Consultado", en: "Queried Serial" }, desc: { pt: "Número pesquisado.", en: "Searched number." } },
      { col: "Data / Hora", title: { pt: "Data / Hora Ensaio", en: "Test Date / Time" }, desc: { pt: "Momento exato da medição.", en: "Exact measurement timestamp." } },
      { col: "Resultado", title: { pt: "Resultado", en: "Result" }, desc: { pt: "Aprovado ou Reprovado.", en: "Passed or Failed." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Copie os seriais da sua planilha", en: "Copy serials from spreadsheet" }, desc: { pt: "Selecione a coluna de seriais no Excel e copie.", en: "Select the serial column in Excel and copy." } },
      { step: 2, title: { pt: "Cole na caixa de texto", en: "Paste into textarea" }, desc: { pt: "Cole na tela de Consulta Ensaio e clique em Buscar Seriais.", en: "Paste in Test Query screen and click Search Serials." } },
      { step: 3, title: { pt: "Analise o relatório", en: "Analyze results" }, desc: { pt: "Verifique os faltantes e exporte o CSV com os resultados.", en: "Check missing units and export CSV with findings." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Muitos seriais aparecem como 'Faltantes'", en: "Many serials listed as 'Missing'" },
        solution: { pt: "Verifique se os seriais possuem sufixos (como -I) ou se os ensaios foram realizados recentemente e ainda aguardam sincronização.", en: "Verify if serials contain suffixes (such as -I) or if tests were conducted recently and are pending sync." }
      }
    ],
    tourSteps: [
      {
        element: "textarea, .gradient-card textarea",
        title: { pt: "Área de Entrada em Massa", en: "Bulk Serial Input" },
        description: { pt: "Cole aqui uma lista com dezenas ou centenas de seriais copiados de qualquer planilha.", en: "Paste dozens or hundreds of serials copied from spreadsheets here." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button:has(svg.lucide-search), .gradient-primary",
        title: { pt: "Botão Buscar Seriais", en: "Search Serials Button" },
        description: { pt: "Processa a busca paralela em alta velocidade cruzando todos os bancos de ensaios.", en: "Executes ultra-fast parallel query across all test bench databases." },
        side: "bottom",
        align: "center"
      },
      {
        element: ".flex-1, table",
        title: { pt: "Contadores de Auditoria e Tabela", en: "Audit Counters & Results Table" },
        description: { pt: "Veja instantaneamente quantos foram encontrados, quantos faltam e a lista completa com data e resultado.", en: "See instantly how many were found, how many are missing, and full list with test date and result." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "inspecao",
    route: "/inspecao",
    category: "qualidade",
    title: { pt: "Embalagem Inspeção (NQA 2.5)", en: "Packaging Inspection (AQL 2.5)" },
    subtitle: {
      pt: "Gestão completa da amostragem normativa NQA, segregação de pallets de ensaio/estanqueidade e recolocação.",
      en: "Full management of regulatory AQL sampling, test/leakage pallet segregation, and repackaging."
    },
    badge: { pt: "Garantia da Qualidade", en: "Quality Assurance" },
    objective: {
      pt: "Garantir a conformidade com as normas ABNT/INMETRO de amostragem por lote (NQA 2.5 - Nível Geral II). Controla a separação obrigatória de pallets, ensaios laboratoriais e a conferência final na recolocação para fechamento seguro.",
      en: "Ensure full compliance with AQL 2.5 (General Level II) lot sampling standards. Enforces mandatory separation of pallets for testing vs leakage, and validates repackaging before final sealing."
    },
    features: [
      {
        title: { pt: "Cálculo Automático da Amostragem NQA", en: "Automatic AQL Sampling Calculation" },
        desc: { pt: "Soma automática do tamanho do lote das OPs selecionadas, determinando a Letra Código e o tamanho da amostra.", en: "Automatic summation of batch size for selected P.O.s, determining Code Letter and sample size." }
      },
      {
        title: { pt: "Regra Estrita de Pallets Segregados", en: "Strict Segregated Pallets Rule" },
        desc: { pt: "Bloqueio automático caso o operador tente selecionar o mesmo pallet para Inspeção de Ensaio e de Estanqueidade (exige senha de supervisor para liberação excepcional).", en: "Automatic blockage if operator attempts to select the same pallet for Test and Leakage (requires supervisor password for override)." }
      },
      {
        title: { pt: "Monitoramento em Tempo Real dos Ensaios", en: "Real-time Test Progress Monitoring" },
        desc: { pt: "Acompanhamento visual com status de cada medidor sorteado (Aguardando Ensaio, Testado OK, Recolocado).", en: "Visual monitoring showing status of each sampled piece (Waiting Test, Tested OK, Repackaged)." }
      },
      {
        title: { pt: "Conferência Dupla na Recolocação", en: "Double Validation at Repackaging" },
        desc: { pt: "Exige bipar a etiqueta da caixa e o medidor físico; emite alarme sonoro caso haja divergência de número ou a peça não pertença à inspeção.", en: "Requires scanning both box and physical meter; triggers loud audible alarm on mismatch or foreign meter." }
      },
      {
        title: { pt: "Impressão da Etiqueta Oficial de Pallet", en: "Official Pallet Label Printing" },
        desc: { pt: "Gera etiqueta completa com QR Code, OPs, amostragem e visto do inspetor para colar no pallet validado.", en: "Generates full label with QR Code, P.O.s, sample size, and inspector signature block." }
      }
    ],
    fields: [
      { name: { pt: "Modelo do Produto", en: "Product Model" }, type: "Select", desc: { pt: "Modelo comercial para agrupar as OPs correspondentes.", en: "Commercial model to group related P.O.s." } },
      { name: { pt: "OPs Participantes", en: "Participating P.O.s" }, type: "Checkbox List", desc: { pt: "Selecione as OPs que farão parte do lote NQA.", en: "Select the P.O.s included in the AQL batch." } },
      { name: { pt: "Leitor de Caixa", en: "Box Scanner" }, type: "Barcode Scanner", desc: { pt: "Código de barras da caixa na recolocação.", en: "Barcode of the box during repackaging." } },
      { name: { pt: "Leitor do Medidor", en: "Meter Scanner" }, type: "Barcode Scanner", desc: { pt: "Código de barras do medidor físico na recolocação.", en: "Barcode of the physical meter during repackaging." } }
    ],
    buttons: [
      { label: { pt: "Agendar Inspeção", en: "Schedule Inspection" }, action: { pt: "Cria e registra o lote oficial no arquivo de inspeções.", en: "Creates and records the official lot in the archive." } },
      { label: { pt: "Continuar", en: "Continue" }, action: { pt: "Abre os detalhes e abas de trabalho da inspeção.", en: "Opens details and workflow tabs of the inspection." } },
      { label: { pt: "Excluir (Lixeira)", en: "Delete (Trash)" }, action: { pt: "Exclui a inspeção mediante confirmação com senha de Administrador.", en: "Deletes inspection requiring Administrator password confirmation." } },
      { label: { pt: "Imprimir Etiqueta", en: "Print Label" }, action: { pt: "Dispara a impressão da etiqueta oficial do pallet 100% validado.", en: "Triggers printing of the official label for validated pallet." } }
    ],
    filters: [
      { name: { pt: "Status da Inspeção", en: "Inspection Status" }, desc: { pt: "Agendada, Em Andamento, Concluída.", en: "Scheduled, In Progress, Completed." } }
    ],
    tableColumns: [
      { col: "ID", title: { pt: "Código / ID", en: "Code / ID" }, desc: { pt: "Número único da inspeção.", en: "Unique inspection code." } },
      { col: "Modelo", title: { pt: "Modelo de Produto", en: "Product Model" }, desc: { pt: "Descrição do produto do lote.", en: "Product description of batch." } },
      { col: "Amostra NQA", title: { pt: "Amostra NQA", en: "AQL Sample" }, desc: { pt: "Letra código e quantidade requerida de medidores.", en: "Code letter and required sampling quantity." } },
      { col: "Pallets", title: { pt: "Pallets Separados", en: "Separated Pallets" }, desc: { pt: "Contagem de pallets para Ensaio (⚡) e Estanqueidade (💧).", en: "Pallet count for Test (⚡) and Leakage (💧)." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Agende a Nova Inspeção", en: "Schedule New Inspection" }, desc: { pt: "Escolha o modelo de produto e selecione as OPs. O sistema calcula a letra NQA automaticamente.", en: "Pick product model and select P.O.s. The system calculates the AQL letter automatically." } },
      { step: 2, title: { pt: "Separe os Pallets", en: "Separate Pallets" }, desc: { pt: "Selecione quais pallets serão destinados ao ensaio de bancada e quais à estanqueidade.", en: "Select which pallets go to bench testing and which to leak tightness." } },
      { step: 3, title: { pt: "Monitore os Ensaios", en: "Monitor Testing" }, desc: { pt: "Acompanhe na aba Ensaio os testes sendo realizados pelo laboratório.", en: "Track laboratory test progress on the Test tab." } },
      { step: 4, title: { pt: "Recolocação e Validação", en: "Repackaging & Validation" }, desc: { pt: "Bipe cada caixa e seu medidor correspondente. O sistema valida 100% da integridade.", en: "Scan each box and corresponding meter. System ensures 100% integrity." } },
      { step: 5, title: { pt: "Emita a Etiqueta", en: "Print Official Label" }, desc: { pt: "Feche o pallet e imprima a etiqueta oficial com QR Code.", en: "Seal the pallet and print official label with QR Code." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Alerta Vermelho: Medidor não pertence à inspeção", en: "Red Alert: Meter does not belong to inspection" },
        solution: { pt: "O leitor capturou um serial que não está na lista de amostras NQA desta inspeção. Isole a peça e confira o pallet correto.", en: "Scanner captured a serial not on this inspection's AQL list. Quarantine piece and verify correct pallet." }
      },
      {
        error: { pt: "Alerta: Divergência entre caixa e medidor físico", en: "Alert: Box and physical meter serial mismatch" },
        solution: { pt: "O código da caixa é diferente do medidor interno. Troque a caixa ou localize a embalagem original correta.", en: "Box code differs from internal meter. Swap box or locate matching original packaging." }
      }
    ],
    tourSteps: [
      {
        element: "h1, .flex.items-center.gap-2",
        title: { pt: "Histórico de Inspeções NQA", en: "AQL Inspection History" },
        description: { pt: "Todas as inspeções de amostragem NQA 2.5 ficam arquivadas permanentemente para auditoria.", en: "All AQL 2.5 sampling inspections remain permanently archived for auditing." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button:has(svg.lucide-plus)",
        title: { pt: "Configurar Nova Inspeção", en: "Configure New Inspection" },
        description: { pt: "Clique em Nova Inspeção para somar OPs do mesmo modelo e calcular a amostragem NQA normativa.", en: "Click New Inspection to combine P.O.s of the same model and calculate regulatory AQL sample." },
        side: "bottom",
        align: "end"
      },
      {
        element: "table, .border-border\\/60",
        title: { pt: "Tabela de Lotes Inspecionados", en: "Inspected Batches Table" },
        description: { pt: "Visualize os lotes, letra-código NQA, contagem de pallets para Ensaio e Estanqueidade e status de aprovação.", en: "View batches, AQL code letters, pallet counts for Testing and Leakage, and approval status." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "embalagem",
    route: "/embalagem",
    category: "qualidade",
    title: { pt: "Validação de Embalagem (Peça / Caixa)", en: "Packaging Validation (Piece / Box)" },
    subtitle: {
      pt: "Leitura dupla para conferência metrológica de selos, lacres, erros de WME e integridade de caixa.",
      en: "Dual barcode scanning for metrological seal, WME errors, and box integrity validation."
    },
    badge: { pt: "Linha Final", en: "Final Packaging Line" },
    objective: {
      pt: "Impedir que qualquer medidor seja embalado em caixa trocada ou com dados metrológicos divergentes do ensaio aprovado.",
      en: "Prevent any meter from being packaged in the wrong box or with metrological data diverging from approved test."
    },
    features: [
      {
        title: { pt: "Painel de Validação em Dupla Leitura", en: "Dual Scan Validation Panel" },
        desc: { pt: "Campo 1 (Leitor Peça) e Campo 2 (Leitor Caixa) com validação cruzada instantânea.", en: "Field 1 (Piece Scanner) and Field 2 (Box Scanner) with instant cross-validation." }
      },
      {
        title: { pt: "Conferência WME e Lacre", en: "WME and Seal Verification" },
        desc: { pt: "Checa se o erro médio ponderado (WME) e o lacre INMETRO estão em total conformidade.", en: "Checks if weighted mean error (WME) and INMETRO seal comply fully." }
      },
      {
        title: { pt: "Histórico de Bipagens Recentes", en: "Recent Scan History" },
        desc: { pt: "Lista em tempo real as últimas peças validadas no posto de embalagem.", en: "Real-time list of recent pieces validated at the packing station." }
      }
    ],
    fields: [
      { name: { pt: "Scanner Peça", en: "Piece Scanner" }, type: "Barcode", desc: { pt: "Bipagem do medidor físico.", en: "Physical meter scan." } },
      { name: { pt: "Scanner Caixa", en: "Box Scanner" }, type: "Barcode", desc: { pt: "Bipagem da etiqueta externa da caixa.", en: "External box label scan." } }
    ],
    buttons: [
      { label: { pt: "Validar", en: "Validate" }, action: { pt: "Confirma a vinculação física entre medidor e caixa.", en: "Confirms physical link between meter and box." } }
    ],
    filters: [],
    tableColumns: [
      { col: "Serial Peça", title: { pt: "Serial Peça", en: "Piece Serial" }, desc: { pt: "Identificador do medidor.", en: "Meter identifier." } },
      { col: "Serial Caixa", title: { pt: "Serial Caixa", en: "Box Serial" }, desc: { pt: "Identificador da caixa.", en: "Box identifier." } },
      { col: "WME", title: { pt: "WME (%)", en: "WME (%)" }, desc: { pt: "Erro médio ponderado calculado.", en: "Calculated weighted mean error." } },
      { col: "Status", title: { pt: "Status", en: "Status" }, desc: { pt: "Válido ou Não Conforme.", en: "Valid or Non-Compliant." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Bipe o medidor", en: "Scan meter" }, desc: { pt: "Posicione o leitor na etiqueta do medidor físico.", en: "Aim scanner at physical meter barcode." } },
      { step: 2, title: { pt: "Bipe a caixa", en: "Scan box" }, desc: { pt: "Bipe a etiqueta da embalagem individual.", en: "Scan the individual package box barcode." } },
      { step: 3, title: { pt: "Confira a luz verde", en: "Check green indicator" }, desc: { pt: "O sistema confirma o vínculo e incrementa os medidores embalados.", en: "System validates match and increments packaged meter count." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Erro: Não Conformidade de WME", en: "Error: WME Non-Compliance" },
        solution: { pt: "O medidor ultrapassou os limites regulamentares de erro ponderado. Não embale a peça e envie para análise do laboratório.", en: "Meter exceeded regulatory weighted mean error limits. Do not pack piece; send to lab for review." }
      }
    ],
    tourSteps: [
      {
        element: ".grid.grid-cols-1.md\\:grid-cols-4, .gradient-card",
        title: { pt: "Contadores de Embalagem", en: "Packaging Counters" },
        description: { pt: "Acompanhe peças embaladas hoje, não conformidades identificadas e ritmo da linha em tempo real.", en: "Track units packaged today, non-conformities identified, and packaging pace in real time." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button[role='combobox']",
        title: { pt: "Seletor de OP Ativa", en: "Active P.O. Selector" },
        description: { pt: "Escolha a Ordem de Produção que está sendo encaixotada para carregar a lista de medidores aprovados.", en: "Select the Production Order being packaged to load the approved meter list." },
        side: "bottom",
        align: "center"
      },
      {
        element: "input, .gradient-card input",
        title: { pt: "Posto de Dupla Bipagem", en: "Dual Scan Validation Station" },
        description: { pt: "Bipe sequencialmente o medidor físico e a caixa para validação metrológica e integridade.", en: "Sequentially scan physical meter and box for metrological and integrity validation." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "engenharia",
    route: "/engenharia",
    category: "configuracao",
    title: { pt: "Engenharia & Configurações", en: "Engineering & Settings" },
    subtitle: {
      pt: "Área administrativa para sincronização de bancadas laboratoriais, carga Tecnicon e regras fabris.",
      en: "Administrative area for laboratory bench sync, Tecnicon data loads, and factory rules."
    },
    badge: { pt: "Acesso Administrativo", en: "Administrative Access" },
    objective: {
      pt: "Gerenciar a conectividade com as bancadas em rede, forçar atualizações de bancos de dados Access (.accdb) e calibrar parâmetros de pallets e avarias.",
      en: "Manage network connectivity with lab benches, force Access (.accdb) database synchronization, and calibrate pallet and defect rules."
    },
    features: [
      {
        title: { pt: "Sincronização de Bancadas", en: "Bench Synchronization" },
        desc: { pt: "Varre os compartilhamentos de rede dos Laboratórios 1 ao 4 e importa novos ensaios para o SQLite.", en: "Scans network shares across Labs 1 to 4 and imports new tests into SQLite." }
      },
      {
        title: { pt: "Integração Tecnicon", en: "Tecnicon Integration" },
        desc: { pt: "Importa o arquivo CSV de apontamentos e OPs do ERP Tecnicon.", en: "Imports P.O. and work-order CSV reports from Tecnicon ERP." }
      },
      {
        title: { pt: "Parâmetros por G-Size", en: "Parameters by G-Size" },
        desc: { pt: "Define quantos medidores cabem em cada pallet de acordo com o tamanho volumétrico.", en: "Configures how many meters fit per pallet according to volumetric size." }
      }
    ],
    fields: [
      { name: { pt: "Caminho do CSV Tecnicon", en: "Tecnicon CSV Path" }, type: "File Path", desc: { pt: "Local do arquivo de apontamentos na máquina.", en: "Location of the shop floor report file." } }
    ],
    buttons: [
      { label: { pt: "Sincronizar Bancadas", en: "Sync Benches" }, action: { pt: "Dispara o processo de extração e gravação dos ensaios.", en: "Triggers bench test extraction and ingestion." }, role: "ADMIN" },
      { label: { pt: "Baixar Tecnicon", en: "Download Tecnicon" }, action: { pt: "Processa os dados de OPs do ERP.", en: "Processes ERP manufacturing orders." }, role: "ADMIN" }
    ],
    filters: [],
    tableColumns: [
      { col: "Bancada", title: { pt: "Bancada", en: "Bench" }, desc: { pt: "Identificação da bancada.", en: "Bench identity." } },
      { col: "IP / Caminho", title: { pt: "Endereço de Rede", en: "Network Address" }, desc: { pt: "Caminho de rede do arquivo .accdb.", en: "Network share path of .accdb file." } },
      { col: "Status", title: { pt: "Conexão", en: "Connection" }, desc: { pt: "Online ou Offline.", en: "Online or Offline." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Autentique como Administrador", en: "Authenticate as Admin" }, desc: { pt: "Informe usuário e senha de liderança.", en: "Enter leadership user and password." } },
      { step: 2, title: { pt: "Verifique os IPs das Bancadas", en: "Verify Bench IPs" }, desc: { pt: "Certifique-se de que os computadores das bancadas estão acessíveis na rede.", en: "Ensure bench PCs are accessible over local network." } },
      { step: 3, title: { pt: "Execute a Sincronização", en: "Run Synchronization" }, desc: { pt: "Clique em Sincronizar Bancadas e acompanhe a barra de progresso.", en: "Click Sync Benches and follow the progress bar." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Falha ao conectar com Bancada X", en: "Failed to connect to Bench X" },
        solution: { pt: "Verifique se o computador daquela bancada está ligado e se o cabo de rede ou compartilhamento de pasta no Windows está ativo.", en: "Verify that the bench PC is powered on and Windows network share is reachable." }
      }
    ],
    tourSteps: [
      {
        element: "[role='tablist'], .bg-card-elevated",
        title: { pt: "Abas de Configuração Técnica", en: "Technical Settings Tabs" },
        description: { pt: "Navegue entre Infraestrutura de Bancadas, Filtros de Nomenclatura, Usuários, Avarias e Turnos.", en: "Navigate between Bench Infrastructure, Naming Filters, Users, Defects, and Shifts." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button:has(svg.lucide-refresh-cw), .gradient-card",
        title: { pt: "Sincronização Central e Infraestrutura", en: "Central Synchronization & Infrastructure" },
        description: { pt: "Configure caminhos de rede dos bancos Access (.accdb) e force a atualização manual de ensaios.", en: "Configure network paths for Access databases (.accdb) and trigger manual test sync." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "diario-producao",
    route: "/diario-producao",
    category: "producao",
    title: { pt: "Diário de Produção & Turnos", en: "Production Diary & Shifts" },
    subtitle: {
      pt: "Acompanhamento diário da fábrica segmentado por turnos de trabalho e análise de OEE.",
      en: "Daily manufacturing tracking segmented by work shifts and OEE analysis."
    },
    badge: { pt: "Produtividade por Turno", en: "Shift Productivity" },
    objective: {
      pt: "Apresentar a quantidade de medidores produzidos em cada um dos três turnos diários, medindo o cumprimento de metas de volume e ritmo operacional.",
      en: "Display total meters produced across each of the three daily work shifts, tracking volume target compliance and operational tempo."
    },
    features: [
      {
        title: { pt: "Segmentação por Turnos", en: "Shift Segmentation" },
        desc: { pt: "Visualização individual do 1º Turno (06h-14h), 2º Turno (14h-22h) e 3º Turno (22h-06h).", en: "Distinct views for 1st Shift (06h-14h), 2nd Shift (14h-22h), and 3rd Shift (22h-06h)." }
      },
      {
        title: { pt: "Comparativo de Metas", en: "Target Benchmarking" },
        desc: { pt: "Barras de progresso comparando o volume realizado contra a meta estabelecida para o dia.", en: "Progress bars comparing completed volume against the daily target." }
      }
    ],
    fields: [
      { name: { pt: "Data de Referência", en: "Reference Date" }, type: "Date Picker", desc: { pt: "Data de consulta da produção diária.", en: "Daily production query date." } }
    ],
    buttons: [
      { label: { pt: "Filtrar Data", en: "Filter Date" }, action: { pt: "Atualiza os gráficos para o dia escolhido.", en: "Updates charts for selected day." } }
    ],
    filters: [
      { name: { pt: "Seletor de Data", en: "Date Selector" }, desc: { pt: "Permite retroceder a dias anteriores para auditoria.", en: "Allows navigating to previous dates for auditing." } }
    ],
    tableColumns: [
      { col: "Turno", title: { pt: "Turno", en: "Shift" }, desc: { pt: "Identificação do turno de trabalho.", en: "Work shift identity." } },
      { col: "Produção", title: { pt: "Produção (Peças)", en: "Output (Units)" }, desc: { pt: "Total de peças testadas no turno.", en: "Total units tested during shift." } },
      { col: "Aprovados", title: { pt: "% Aprovados", en: "% Approved" }, desc: { pt: "Qualidade de saída do turno.", en: "Shift output quality rate." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Selecione o dia", en: "Pick the day" }, desc: { pt: "Escolha a data no calendário.", en: "Select date on calendar." } },
      { step: 2, title: { pt: "Compare os turnos", en: "Compare shifts" }, desc: { pt: "Veja o rendimento de cada equipe de operadores.", en: "View throughput of each operator crew." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Turno 3 não exibe medições", en: "Shift 3 shows no measurements" },
        solution: { pt: "O 3º turno cruza a meia-noite (22h às 06h). O sistema calcula os dados ponderando as horas do dia anterior e seguinte.", en: "Shift 3 crosses midnight (22h-06h). The system computes data spanning both days." }
      }
    ],
    tourSteps: [
      {
        element: "button:has(svg.lucide-calendar)",
        title: { pt: "Seletor de Mês e Ano", en: "Month & Year Selector" },
        description: { pt: "Selecione o mês e ano para carregar o histórico consolidado de produção e OEE diário.", en: "Select month and year to load consolidated daily production and OEE history." },
        side: "bottom",
        align: "start"
      },
      {
        element: ".bg-card, .grid",
        title: { pt: "Resumo de Produção por Turnos", en: "Shift Production Summary" },
        description: { pt: "Acompanhe o rendimento e a quantidade de medidores testados no 1º, 2º e 3º turnos.", en: "Track throughput and quantity of meters tested in 1st, 2nd, and 3rd shifts." },
        side: "bottom",
        align: "center"
      },
      {
        element: "table, .gradient-card",
        title: { pt: "Tabela Consolidada de OPs", en: "Consolidated P.O. Table" },
        description: { pt: "Detalhamento dia a dia com volume planejado, realizado, perdas e índice de OEE.", en: "Day-by-day breakdown showing planned vs actual volume, defects, and OEE index." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "paradas",
    route: "/paradas",
    category: "producao",
    title: { pt: "Fluxo de Ensaios & Paradas", en: "Test Flow & Downtime" },
    subtitle: {
      pt: "Monitoramento de ritmo de trabalho, tempo de ciclo e identificação de ociosidade das bancadas.",
      en: "Work tempo tracking, cycle times, and bench downtime/idle time identification."
    },
    badge: { pt: "OEE & Disponibilidade", en: "OEE & Availability" },
    objective: {
      pt: "Acompanhar os intervalos entre bateladas nas bancadas, identificando momentos de parada, troca de modelo ou espera por material.",
      en: "Monitor intervals between test batches on benches, identifying downtimes, model changeovers, or waiting for material."
    },
    features: [
      {
        title: { pt: "Cronômetro de Batelada", en: "Batch Stopwatch" },
        desc: { pt: "Mede o tempo decorrido em cada ciclo de ensaio.", en: "Measures elapsed time in each testing cycle." }
      },
      {
        title: { pt: "Registro de Paradas", en: "Downtime Log" },
        desc: { pt: "Classifica paradas programadas e não programadas para cálculo de OEE.", en: "Classifies planned and unplanned downtime for OEE calculations." }
      }
    ],
    fields: [
      { name: { pt: "Motivo da Parada", en: "Downtime Reason" }, type: "Select", desc: { pt: "Manutenção, Troca de Lote, Falta de Água/Ar, etc.", en: "Maintenance, Batch Changeover, Air/Water Shortage, etc." } }
    ],
    buttons: [
      { label: { pt: "Apontar Parada", en: "Log Downtime" }, action: { pt: "Registra o início ou término de uma interrupção.", en: "Records start or end of an interruption." } }
    ],
    filters: [],
    tableColumns: [
      { col: "Bancada", title: { pt: "Bancada", en: "Bench" }, desc: { pt: "Linha laboratorial.", en: "Laboratory line." } },
      { col: "Duração", title: { pt: "Duração da Parada", en: "Downtime Duration" }, desc: { pt: "Minutos sem ensaiar.", en: "Minutes without testing." } },
      { col: "Motivo", title: { pt: "Motivo", en: "Reason" }, desc: { pt: "Causa informada.", en: "Reported cause." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Identifique a ociosidade", en: "Identify idle time" }, desc: { pt: "Monitore o gráfico de fluxo para localizar gargalos.", en: "Monitor flow chart to locate bottlenecks." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Bancada parada não gera alerta", en: "Idle bench does not trigger alert" },
        solution: { pt: "O alerta de ociosidade é acionado após 20 minutos consecutivos sem registro de batelada.", en: "Idle alert is triggered after 20 consecutive minutes without a logged batch." }
      },
      {
        error: { pt: "Soma T. Teórico acima da duração do turno (ex.: 560 min no 2º Turno de 540 min)", en: "Sum of Theoretical Time exceeds shift length (e.g., 560 min in a 540 min 2nd Shift)" },
        solution: { pt: "A Soma T. Teórico soma os tempos teóricos das bateladas listadas no turno (não é o tempo do relógio). Quando uma batelada inicia no turno anterior e salva após a virada (ex.: 14:11 -> 15:05), seu tempo entra integralmente no turno de término. Consulte o Adendo de Cálculo abaixo.", en: "Sum of Theoretical Time totals the standard cycle times of all listed batches (not clock shift duration). When a batch starts in the previous shift and finishes after handover (e.g., 14:11 -> 15:05), it is assigned to the finishing shift. See the Calculation Addendum below." }
      }
    ],
    calculationAddendum: {
      title: {
        pt: "Adendo Técnico: Cálculo Atual do Fluxo de Ensaios, Virada de Turno e Paradas",
        en: "Technical Addendum: Current Test Flow, Shift Handover & Downtime Calculation"
      },
      summary: {
        pt: "Documenta exatamente as fórmulas utilizadas hoje pela tela Fluxo de Ensaios e sua relação com o OEE, servindo de referência para auditoria e eventuais ajustes futuros de regra operacional.",
        en: "Documents the exact formulas currently used by the Test Flow screen and their link to OEE, serving as a reference for auditing and future operational rule adjustments."
      },
      formulas: [
        {
          label: { pt: "SOMA T. TEÓRICO (Rodapé)", en: "SUM THEORETICAL TIME (Footer)" },
          formula: "Σ (Tempo Ensaio + Tempo Setup) das bateladas filtradas",
          note: {
            pt: "Não representa a duração de calendário do turno (540 min no 2ºT / 558 min no 1ºT), e sim a soma do tempo teórico cadastrado de cada batelada listada.",
            en: "Does not represent shift calendar duration (540 min in 2nd Shift / 558 min in 1st Shift), but the sum of registered theoretical cycle times of each listed batch."
          }
        },
        {
          label: { pt: "SOMA T. PRÁTICO (diffMin)", en: "SUM ACTUAL TIME (diffMin)" },
          formula: "Σ (Save time atual − Save time da batelada anterior)",
          note: {
            pt: "Na 1ª batelada do dia, o início é ancorado na abertura do turno (05:42 ou 15:00). Nas demais, mede o intervalo real entre salvamentos consecutivos.",
            en: "On the first batch of the day, start is anchored at shift start (05:42 or 15:00). On subsequent batches, it measures the elapsed interval between consecutive saves."
          }
        },
        {
          label: { pt: "TEMPO TOTAL PARADO", en: "TOTAL STOPPAGE TIME" },
          formula: "Σ max(0, diffMin − Tempo Teórico da Batelada)",
          note: {
            pt: "Contabiliza exclusivamente atrasos entre bateladas consecutivas (ou antes da 1ª batelada). O tempo livre após a última batelada até o fim do turno não é somado como parada na regra atual.",
            en: "Counts only delays between consecutive batches (or before the 1st batch). Idle time after the last batch until shift end is not counted as downtime under the current rule."
          }
        },
        {
          label: { pt: "CLASSIFICAÇÃO DE TURNO ATUAL", en: "CURRENT SHIFT ATTRIBUTION RULE" },
          formula: "Turno da Batelada = Turno do horário de término (Save time)",
          note: {
            pt: "Uma batelada iniciada no fim do 1º Turno (ex.: 14:11) e salva no início do 2º Turno (ex.: 15:05) é atribuída integralmente ao 2º Turno.",
            en: "A batch started near the end of 1st Shift (e.g., 14:11) and saved at the start of 2nd Shift (e.g., 15:05) is attributed entirely to 2nd Shift."
          }
        },
        {
          label: { pt: "RELAÇÃO COM OEE & DISPONIBILIDADE", en: "LINK TO OEE & AVAILABILITY" },
          formula: "Disp = (Planejado − Paradas) / Planejado  |  Perf = min(100%, Teórico / Produzido)",
          note: {
            pt: "No OEE, o Tempo Planejado usa rigorosamente o calendário do turno (1ºT = 558 min; 2ºT = 540 min), descontando paradas programadas (-I).",
            en: "In OEE, Planned Time strictly uses the shift calendar (1st Shift = 558 min; 2nd Shift = 540 min), minus planned stoppages (-I)."
          }
        }
      ],
      exampleTitle: {
        pt: "Exemplo Real Documentado — Bancada 3 | 02/12/2026 | 2º Turno (15:00 às 00:00 = 540 min)",
        en: "Documented Real Example — Bench 3 | 12/02/2026 | 2nd Shift (15:00 to 00:00 = 540 min)"
      },
      exampleIntro: {
        pt: "Por que a tela exibiu 560 min teóricos e 559 min práticos dentro de um turno de 540 min? Porque a Batelada #1 iniciou às 14:11:25 (ainda no 1º Turno) e salvou às 15:05:51 (já no 2º Turno), levando 48,5 min do 1º Turno para o acumulado das 10 bateladas listadas no 2º Turno (10 × 56 min de G1.6 = 560 min):",
        en: "Why did the screen show 560 theoretical min and 559 actual min inside a 540-min shift? Because Batch #1 started at 14:11:25 (during 1st Shift) and saved at 15:05:51 (during 2nd Shift), carrying 48.5 min from 1st Shift into the 10 batches listed under 2nd Shift (10 × 56 min for G1.6 = 560 min):"
      },
      exampleRows: [
        { batch: "#1", model: "G1.6", start: "14:11:25", end: "15:05:51", theoric: "56 min", actual: "54 min", stop: "0 min", highlight: true, note: { pt: "Virada de turno (48,5m no 1ºT + 5,5m no 2ºT)", en: "Shift handover (48.5m in 1st + 5.5m in 2nd)" } },
        { batch: "#2", model: "G1.6", start: "15:05:51", end: "16:02:27", theoric: "56 min", actual: "57 min", stop: "1 min" },
        { batch: "#3", model: "G1.6", start: "16:02:27", end: "16:58:00", theoric: "56 min", actual: "56 min", stop: "0 min" },
        { batch: "#4", model: "G1.6", start: "16:58:00", end: "17:51:15", theoric: "56 min", actual: "53 min", stop: "0 min" },
        { batch: "#5", model: "G1.6", start: "17:51:15", end: "18:44:51", theoric: "56 min", actual: "54 min", stop: "0 min" },
        { batch: "#6", model: "G1.6", start: "18:44:51", end: "19:38:26", theoric: "56 min", actual: "54 min", stop: "0 min" },
        { batch: "#7", model: "G1.6", start: "19:38:26", end: "20:41:23", theoric: "56 min", actual: "63 min", stop: "7 min" },
        { batch: "#8", model: "G1.6", start: "20:41:23", end: "21:47:41", theoric: "56 min", actual: "66 min", stop: "10 min" },
        { batch: "#9", model: "G1.6", start: "21:47:41", end: "22:38:20", theoric: "56 min", actual: "51 min", stop: "0 min" },
        { batch: "#10", model: "G1.6", start: "22:38:20", end: "23:29:40", theoric: "56 min", actual: "51 min", stop: "0 min", note: { pt: "30 min livres até 00:00 (não somados como parada)", en: "30 idle min until 00:00 (not counted as stop)" } }
      ],
      exampleTotals: {
        theoric: "560 min (10 × 56)",
        actual: "559 min",
        stop: "18 min (1+7+10)",
        oeeNote: {
          pt: "Reflexo no OEE (2º Turno): Tempo Planejado = 540 min (correto: 9h × 60) | Paradas = 18 min | Tempo Produzido = 522 min | Disponibilidade = 522 / 540 = 96,7% | Performance = min(100%, 560 / 522 = 107,3%) = 100,0%.",
          en: "Impact on OEE (2nd Shift): Planned Time = 540 min (exact: 9h × 60) | Stoppages = 18 min | Operating Time = 522 min | Availability = 522 / 540 = 96.7% | Performance = min(100%, 560 / 522 = 107.3%) = 100.0%."
        }
      },
      futureNotes: {
        pt: [
          "Ajuste Futuro Opcional #1 (Virada de Turno — Padrão ISO 22400): Alterar a classificação de turno de 'horário de término' para 'ponto médio / maioria do tempo (>50%)' — assim a batelada 14:11 -> 15:05 (ponto médio 14:38) ficaria no 1º Turno, deixando o 2º Turno com 9 bateladas (504 min teóricos dentro de 540 min).",
          "Ajuste Futuro Opcional #2 (Calibração do Tempo Teórico G1.6): Avaliar na tela Engenharia o ajuste do ciclo padrão da G1.6 (atualmente 56 min) para o melhor tempo sustentável real (~51–53 min), evitando mascarar perdas de ritmo com Performance travada em 100%.",
          "Ajuste Futuro Opcional #3 (Ociosidade de Fim de Turno): Definir se o intervalo entre a última batelada (23:29) e o fim do turno (00:00) deve ser contabilizado como Parada Não Programada ou Encerramento Programado (5S / passagem de turno)."
        ],
        en: [
          "Optional Future Adjustment #1 (Shift Handover — ISO 22400 Standard): Switch shift attribution from 'finish timestamp' to 'midpoint / majority of execution time (>50%)' — placing batch 14:11 -> 15:05 (midpoint 14:38) in 1st Shift and leaving 2nd Shift with 9 batches (504 theoretical min within 540 min).",
          "Optional Future Adjustment #2 (Theoretical Cycle Calibration for G1.6): Review the standard G1.6 cycle time in Engineering (currently 56 min) against the real sustainable best time (~51–53 min) so Performance isn't capped at 100%.",
          "Optional Future Adjustment #3 (End-of-Shift Idle Time): Decide whether the gap between the last batch (23:29) and shift end (00:00) counts as Unplanned Downtime or Planned Handover/5S."
        ]
      }
    },
    tourSteps: [
      {
        element: ".flex.flex-wrap.items-center.gap-3.bg-card, select",
        title: { pt: "Filtros de Turno e Bancada", en: "Shift & Bench Filters" },
        description: { pt: "Filtre a linha do tempo por turno de trabalho, bancada específica (1 a 4) ou bateladas normais vs inspeção (-I).", en: "Filter timeline by work shift, specific bench (1 to 4), or regular batches vs inspection (-I)." },
        side: "bottom",
        align: "start"
      },
      {
        element: ".gradient-card, table",
        title: { pt: "Gráfico de Linha do Tempo e Paradas", en: "Timeline Chart & Downtime Log" },
        description: { pt: "Identifique visualmente os intervalos ociosos (gaps), paradas de bancada e ritmo de produção.", en: "Visually detect idle intervals (gaps), bench stoppages, and production rhythm." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "consulta-geral",
    route: "/consulta-geral",
    category: "consultas",
    title: { pt: "Consulta Geral (Seriais ou Datas)", en: "General Query (Serials or Dates)" },
    subtitle: {
      pt: "Busca global flexível por lote de seriais ou por intervalo de datas com paginação e exportação.",
      en: "Flexible global query by serial list or date range with pagination and CSV export."
    },
    badge: { pt: "Busca Ampla", en: "Broad Search" },
    objective: {
      pt: "Oferecer uma ferramenta de pesquisa irrestrita para localizar medidores tanto por lista de códigos quanto por período de calendário (data inicial e final).",
      en: "Provide an unrestricted search tool to locate meters either by serial list or by calendar date range (start and end date)."
    },
    features: [
      {
        title: { pt: "Duas Abas Especializadas", en: "Two Specialized Tabs" },
        desc: { pt: "Aba 'Seriais' (para colar lista) e Aba 'Datas' (para selecionar período no calendário).", en: "'Serials' tab (to paste list) and 'Dates' tab (to pick calendar date range)." }
      },
      {
        title: { pt: "Filtro com Calendário Formatado", en: "Formatted Calendar Picker" },
        desc: { pt: "Suporta formato brasileiro (dd/MM/yyyy) e americano (MM/dd/yyyy) automaticamente.", en: "Supports Brazilian (dd/MM/yyyy) and US format (MM/dd/yyyy) automatically." }
      },
      {
        title: { pt: "Exportação Completa", en: "Full CSV Export" },
        desc: { pt: "Permite exportar milhares de registros encontrados para relatórios de auditoria.", en: "Exports thousands of matched records for audit reports." }
      }
    ],
    fields: [
      { name: { pt: "Data Inicial / Final", en: "Start / End Date" }, type: "Date Picker", desc: { pt: "Intervalo temporal da busca.", en: "Time interval for search." } },
      { name: { pt: "Seriais", en: "Serials" }, type: "Textarea", desc: { pt: "Lista de números a serem consultados.", en: "List of numbers to query." } }
    ],
    buttons: [
      { label: { pt: "Buscar por Data", en: "Search by Date" }, action: { pt: "Consulta os registros do intervalo.", en: "Queries records in date range." } },
      { label: { pt: "Exportar CSV", en: "Export CSV" }, action: { pt: "Exporta os dados encontrados.", en: "Exports found records." } }
    ],
    filters: [
      { name: { pt: "Data Inicial", en: "Start Date" }, desc: { pt: "Primeiro dia do período pesquisado.", en: "First day of queried period." } },
      { name: { pt: "Data Final", en: "End Date" }, desc: { pt: "Último dia do período pesquisado.", en: "Last day of queried period." } }
    ],
    tableColumns: [
      { col: "Save Time", title: { pt: "Data / Hora", en: "Date / Time" }, desc: { pt: "Momento da gravação.", en: "Recording timestamp." } },
      { col: "Meter Number", title: { pt: "Nº Medidor", en: "Meter Number" }, desc: { pt: "Código serial.", en: "Serial code." } },
      { col: "Qmax/Qmed/Qmin", title: { pt: "Erros de Vazão", en: "Flow Errors" }, desc: { pt: "Resultados metrológicos.", en: "Metrological test results." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Escolha a aba", en: "Choose tab" }, desc: { pt: "Clique em Seriais ou Datas.", en: "Click Serials or Dates." } },
      { step: 2, title: { pt: "Execute a consulta", en: "Run query" }, desc: { pt: "Clique no botão de busca e aguarde o retorno.", en: "Click search button and await results." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Intervalos muito longos demoram para responder", en: "Very broad date ranges take longer" },
        solution: { pt: "Para períodos superiores a 3 meses com centenas de milhares de linhas, refine por semanas para maior agilidade.", en: "For periods exceeding 3 months with hundreds of thousands of lines, refine by weeks for maximum speed." }
      }
    ],
    tourSteps: [
      {
        element: "[role='tablist'], .grid.grid-cols-2",
        title: { pt: "Abas de Modo de Busca", en: "Search Mode Tabs" },
        description: { pt: "Escolha entre pesquisar colando uma lista de Seriais ou selecionando um intervalo de Datas.", en: "Choose between searching by pasting a list of Serials or selecting a Date range." },
        side: "bottom",
        align: "start"
      },
      {
        element: "textarea, input, button:has(svg.lucide-search)",
        title: { pt: "Área de Entrada e Botão Buscar", en: "Input Field & Search Button" },
        description: { pt: "Insira os parâmetros desejados e clique para consultar centenas de milhares de ensaios com paginação.", en: "Enter desired parameters and click to query hundreds of thousands of tests with pagination." },
        side: "bottom",
        align: "center"
      },
      {
        element: ".flex-1, table",
        title: { pt: "Tabela de Resultados e Exportação", en: "Results Table & Export" },
        description: { pt: "Visualize os ensaios retornados, erros de calibração e exporte os dados para CSV.", en: "View returned tests, calibration errors, and export records to CSV." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "consulta-inspecao",
    route: "/consulta-inspecao",
    category: "consultas",
    title: { pt: "Consulta Inspeção (Rastreio NQA)", en: "Inspection Query (AQL Tracking)" },
    subtitle: {
      pt: "Verificação rápida para identificar se medidores participaram de lotes de inspeção da qualidade.",
      en: "Fast verification to check whether meters participated in quality AQL inspection lots."
    },
    badge: { pt: "Auditoria de Lote", en: "Lot Audit" },
    objective: {
      pt: "Rastrear em segundos a qual inspeção NQA um medidor foi submetido, identificando se foi aprovado, recolocado na caixa e liberado.",
      en: "Trace in seconds which AQL inspection lot a meter underwent, checking if approved, repackaged, and released."
    },
    features: [
      {
        title: { pt: "Cruzamento com Lotes NQA", en: "Cross-matching with AQL Batches" },
        desc: { pt: "Cruza a numeração do medidor com os registros de inspeção arquivados.", en: "Matches meter numbers with archived inspection batch records." }
      }
    ],
    fields: [
      { name: { pt: "Seriais a Consultar", en: "Serials to Query" }, type: "Textarea", desc: { pt: "Cole a lista de seriais.", en: "Paste list of serials." } }
    ],
    buttons: [
      { label: { pt: "Buscar Inspeções", en: "Search Inspections" }, action: { pt: "Executa a busca de histórico NQA.", en: "Executes AQL history search." } }
    ],
    filters: [],
    tableColumns: [
      { col: "Serial", title: { pt: "Serial", en: "Serial" }, desc: { pt: "Número do medidor.", en: "Meter number." } },
      { col: "Inspeção ID", title: { pt: "Nº Inspeção", en: "Inspection ID" }, desc: { pt: "Lote NQA correspondente.", en: "Corresponding AQL lot." } },
      { col: "Status", title: { pt: "Status", en: "Status" }, desc: { pt: "Recolocado, Testado OK ou Pendente.", en: "Repackaged, Tested OK, or Pending." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Cole os seriais", en: "Paste serials" }, desc: { pt: "Insira os medidores que deseja auditar.", en: "Enter the meters you want to audit." } },
      { step: 2, title: { pt: "Verifique a aprovação", en: "Verify approval" }, desc: { pt: "Confirme se o lote NQA foi finalizado com sucesso.", en: "Confirm whether AQL lot concluded successfully." } }
    ],
    troubleshooting: [
      {
        error: { pt: "Medidor não encontrado em nenhuma inspeção", en: "Meter not found in any inspection" },
        solution: { pt: "Pode ser que o medidor faça parte de uma OP que não passou por amostragem NQA ou foi testado antes da ativação do módulo.", en: "The meter may belong to a P.O. that was not sampled under AQL or tested prior to module rollout." }
      }
    ],
    tourSteps: [
      {
        element: "textarea, .gradient-card textarea",
        title: { pt: "Campo de Entrada de Seriais NQA", en: "AQL Serial Input Field" },
        description: { pt: "Cole a lista de seriais que deseja verificar se participaram de auditorias da qualidade.", en: "Paste the list of serials to check whether they underwent quality audits." },
        side: "bottom",
        align: "start"
      },
      {
        element: "button:has(svg.lucide-search)",
        title: { pt: "Botão Buscar Inspeções", en: "Search Inspections Button" },
        description: { pt: "Cruza instantaneamente com os lotes arquivados e indica se a peça foi aprovada e recolocada.", en: "Cross-references with archived batches and confirms whether piece was approved and repackaged." },
        side: "bottom",
        align: "center"
      },
      {
        element: ".flex-1, table",
        title: { pt: "Resultados da Rastreabilidade", en: "Traceability Results" },
        description: { pt: "Tabela com número de inspeção, status e data para certificação do lote.", en: "Table detailing inspection number, status, and date for batch certification." },
        side: "top",
        align: "center"
      }
    ]
  },
  {
    id: "oee",
    route: "/indicadores",
    category: "producao",
    title: { pt: "Indicadores & OEE Operacional", en: "KPI Indicators & Operational OEE" },
    subtitle: {
      pt: "Central hierárquica com 17 indicadores industriais (Produção, Qualidade, Processo e Manutenção) e gestão executiva do OEE por Dia, Mês e Ano.",
      en: "Hierarchical center featuring 17 industrial KPIs (Production, Quality, Process, Maintenance) and executive OEE tracking across Day, Month, and Year."
    },
    badge: { pt: "TPM & Indústria 4.0", en: "TPM & Industry 4.0" },
    objective: {
      pt: "Medir, auditar e maximizar o rendimento operacional dos postos de ensaio e embalagem através da métrica internacional TPM (Total Productive Maintenance), identificando gargalos, perdas de ritmo, micro-paradas e causas raízes de refugos.",
      en: "Measure, audit, and maximize the operational throughput of testing stations and packaging line using international TPM standards, pinpointing bottlenecks, speed losses, micro-stoppages, and defect root causes."
    },
    features: [
      {
        title: { pt: "Decomposição dos 3 Pilares do OEE", en: "3 OEE Pillars Breakdown" },
        desc: { pt: "Cálculo matemático rigoroso: OEE = Disponibilidade × Performance × Qualidade, com meta operacional de planta em 65% (e referência Classe Mundial em 85%).", en: "Rigorous mathematical formulation: OEE = Availability × Performance × Quality, with plant operational target set to 65% (and World Class benchmark at 85%)." }
      },
      {
        title: { pt: "Visão por Centro de Trabalho", en: "Work Center View" },
        desc: { pt: "Gauges circulares exclusivos para Bancada 1, Bancada 2, Bancada 3, Bancada 4 e Linha de Embalagem com status em tempo real.", en: "Dedicated circular gauges for Bench 1, 2, 3, 4, and Packaging line with live operational status." }
      },
      {
        title: { pt: "Painel Gestão & Painel Operacional", en: "Management & Operational Dashboards" },
        desc: { pt: "Gráficos de Donut/Colunas, comparativos entre bancadas, Pareto de paradas e curvas horárias de evolução ao longo dos turnos.", en: "Donut/Column charts, cross-bench benchmarking, downtime Pareto, and hourly operational curves across shifts." }
      },
      {
        title: { pt: "Relatórios por Turno e por Hora com CSV", en: "Shift and Hourly Reports with CSV" },
        desc: { pt: "Matrizes consolidadas e auditoria minuciosa minuto a minuto com botão de exportação direta para Excel (.csv).", en: "Consolidated matrices and detailed minute-by-minute audits with one-click Excel (.csv) export." }
      }
    ],
    fields: [
      { name: { pt: "Data do Ensaio", en: "Test Date" }, type: "Date", desc: { pt: "Seleciona o dia a ser analisado para consolidação dos tempos e volumes.", en: "Selects the target date to calculate operational times and output volumes." } },
      { name: { pt: "Centro de Trabalho", en: "Work Center" }, type: "Select", desc: { pt: "Filtra métricas por Todos os Centros, Bancadas 1..4 ou Linha de Embalagem.", en: "Filters metrics by All Centers, Benches 1..4, or Packaging." } },
      { name: { pt: "Turno", en: "Shift" }, type: "Select", desc: { pt: "Filtra por Todos os Turnos, 1º Turno (05:42-15h) ou 2º Turno (15h-00h).", en: "Filters across All Shifts, 1st Shift (05:42-15h), or 2nd Shift (15h-00h)." } }
    ],
    buttons: [
      { label: { pt: "Hoje / Anterior / Próximo", en: "Today / Prev / Next" }, action: { pt: "Navegação rápida dia a dia.", en: "Fast chronological navigation across dates." } },
      { label: { pt: "Recarregar Dados", en: "Reload Data" }, action: { pt: "Atualiza instantaneamente os cálculos a partir do banco de dados.", en: "Immediately refreshes all OEE calculations from database." } },
      { label: { pt: "Donut / Colunas", en: "Donut / Columns" }, action: { pt: "Alterna o gráfico executivo entre Donut circular e Colunas comparativas.", en: "Toggles the executive chart between circular Donut and Column view." } },
      { label: { pt: "Exportar CSV", en: "Export CSV" }, action: { pt: "Exporta a tabela completa de tempos e índices para arquivo .csv.", en: "Exports the complete matrix of times and indicators to a .csv file." } }
    ],
    filters: [
      { name: { pt: "Centro de Trabalho", en: "Work Center" }, desc: { pt: "Permite isolar a análise para uma bancada específica ou para o setor de embalagem.", en: "Allows isolating analysis to a specific bench or packaging station." } },
      { name: { pt: "Turno de Trabalho", en: "Shift" }, desc: { pt: "Segmenta os indicadores entre o 1º turno diurno e o 2º turno vespertino.", en: "Segments indicators between 1st daytime and 2nd evening shift." } }
    ],
    tableColumns: [
      { col: "Centro de Trabalho", title: { pt: "Centro de Trabalho", en: "Work Center" }, desc: { pt: "Posto produtivo (Bancadas 1 a 4 ou Embalagem).", en: "Work station (Benches 1 to 4 or Packaging)." } },
      { col: "OEE (%)", title: { pt: "OEE Global (%)", en: "Overall OEE (%)" }, desc: { pt: "Índice de Eficiência Global (Disponibilidade × Performance × Qualidade). Meta operacional: >= 65%.", en: "Overall Equipment Effectiveness (Availability × Performance × Quality). Operational target: >= 65%." } },
      { col: "Disponibilidade (%)", title: { pt: "Disponibilidade (%)", en: "Availability (%)" }, desc: { pt: "Percentual do tempo de turno em que a máquina esteve operando. Meta: >= 90%.", en: "Percentage of shift time machine was actively running. Target: >= 90%." } },
      { col: "Performance (%)", title: { pt: "Performance (%)", en: "Performance (%)" }, desc: { pt: "Ritmo real de produção comparado à velocidade teórica padrão. Meta: >= 95%.", en: "Actual operating speed compared to standard ideal cycle speed. Target: >= 95%." } },
      { col: "Qualidade (%)", title: { pt: "Qualidade / Yield (%)", en: "Quality / Yield (%)" }, desc: { pt: "Índice de aprovação direta (peças boas vs total ensaiado). Meta: >= 98%.", en: "First-pass yield index (passed pieces vs total tested). Target: >= 98%." } },
      { col: "Tempo Parado", title: { pt: "Tempo Parado", en: "Downtime" }, desc: { pt: "Duração acumulada de paradas apontadas ou ociosidade no período.", en: "Accumulated downtime duration or idle time in the period." } },
      { col: "Ciclo Médio", title: { pt: "Ciclo Médio (s)", en: "Avg Cycle (s)" }, desc: { pt: "Tempo médio em segundos por unidade testada/embalada.", en: "Average seconds per piece tested/packed." } }
    ],
    workflow: [
      { step: 1, title: { pt: "Defina a Data e o Turno", en: "Set Date and Shift" }, desc: { pt: "Utilize o seletor no topo da tela para escolher o dia de produção e filtrar por turno, se necessário.", en: "Use top selector to set production date and filter by shift if needed." } },
      { step: 2, title: { pt: "Monitore 'Por Centro de Trabalho'", en: "Check 'By Work Center'" }, desc: { pt: "Avalie visualmente os gauges das Bancadas 1..4 e da Embalagem para detectar imediatamente gargalos operacionais.", en: "Visually review gauges for Benches 1..4 and Packaging to spot bottlenecks." } },
      { step: 3, title: { pt: "Investigue a Causa no 'Painel Gestão'", en: "Investigate in 'Management Panel'" }, desc: { pt: "Analise se a perda de eficiência decorre de paradas (Disponibilidade), velocidade baixa (Performance) ou refugos (Qualidade).", en: "Check if efficiency losses stem from downtime (Availability), slow cycle (Performance), or scrap (Quality)." } },
      { step: 4, title: { pt: "Acompanhe as Curvas no 'Painel Operacional'", en: "Follow Curves in 'Operational Dashboard'" }, desc: { pt: "Veja o gráfico hora a hora para identificar quedas bruscas de rendimento durante o dia e confira o Pareto de Paradas.", en: "Inspect hourly line chart to locate sudden throughput drops and review Downtime Pareto." } },
      { step: 5, title: { pt: "Exporte os Relatórios Detalhados", en: "Export Detailed Reports" }, desc: { pt: "Acesse as abas 'Relatório por Turno' ou 'Relatório por Hora' e clique em 'Exportar CSV' para auditoria gerencial.", en: "Open 'Shift Report' or 'Hourly Report' tabs and click 'Export CSV' for management audit." } }
    ],
    troubleshooting: [
      {
        error: { pt: "OEE de uma bancada apresenta 0% ou valor muito baixo", en: "Bench OEE displays 0% or unusually low value" },
        solution: { pt: "Verifique se a bancada realizou ensaios na data selecionada ou se as paradas apontadas consumiram todo o tempo de trabalho planejado.", en: "Verify if tests were conducted on selected date or if registered downtimes consumed the entire planned shift duration." }
      },
      {
        error: { pt: "Disponibilidade aparece em 100% mas não houve produção", en: "Availability shows 100% but output is zero" },
        solution: { pt: "Caso nenhuma parada tenha sido apontada em um turno sem medidores testados, o tempo permanece nominalmente disponível, mas a Performance e o OEE refletirão 0%.", en: "If zero stoppages were logged during an empty shift, time remains open, but Performance and overall OEE will accurately reflect 0%." }
      }
    ],
    tourSteps: [
      {
        element: "[data-tour='oee-header']",
        title: { pt: "Controle de Filtros e Datas", en: "Date & Filter Controls" },
        description: { pt: "Navegue entre os dias de produção, filtre por Centro de Trabalho (Bancadas 1..4 ou Embalagem) e segmente por turno.", en: "Navigate between production dates, filter by Work Center (Benches 1..4 or Packaging), and segment by shift." },
        side: "bottom",
        align: "start"
      },
      {
        element: "[data-tour='oee-kpis']",
        title: { pt: "Cards de Indicadores Mestres (KPIs)", en: "Master KPI Metric Cards" },
        description: { pt: "Acompanhe o OEE Geral da fábrica e os 3 pilares fundamentais: Disponibilidade, Performance e Qualidade com metas mundiais.", en: "Monitor Overall OEE and the 3 fundamental pillars: Availability, Performance, and Quality with world-class benchmarks." },
        side: "bottom",
        align: "center"
      },
      {
        element: "[data-tour='oee-tabs']",
        title: { pt: "Modos de Visualização & Relatórios", en: "View Modes & Reports" },
        description: { pt: "Alterne instantaneamente entre a visão por Centros de Trabalho, Painel de Gestão, Painel Operacional e os Relatórios detalhados.", en: "Switch instantly across Work Centers, Management Panel, Operational Dashboard, and detailed Shift/Hourly Reports." },
        side: "bottom",
        align: "start"
      },
      {
        element: "[data-tour='oee-content']",
        title: { pt: "Área Analítica e Gráfica", en: "Analytical & Chart Workspace" },
        description: { pt: "Explore os gauges circulares das bancadas, gráficos comparativos, pareto de paradas e exportação direta para CSV.", en: "Explore circular machine gauges, benchmarking charts, downtime Pareto, and direct CSV spreadsheet export." },
        side: "top",
        align: "center"
      }
    ]
  }
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    term: "OEE (Overall Equipment Effectiveness)",
    category: "Metrologia & Produção",
    definition: {
      pt: "Eficiência Global do Equipamento. Métrica padrão industrial calculada pela multiplicação de três fatores: Disponibilidade × Performance × Qualidade.",
      en: "Overall Equipment Effectiveness. Standard industrial metric computed by multiplying three factors: Availability × Performance × Quality."
    },
    context: {
      pt: "Utilizado no Dashboard e Diário de Produção para avaliar o rendimento real das bancadas laboratoriais contra a capacidade teórica máxima.",
      en: "Used in Dashboard and Production Diary to measure real lab bench throughput against maximum theoretical capacity."
    }
  },
  {
    term: "NQA / AQL (Nível de Qualidade Aceitável)",
    category: "Qualidade & Normas",
    definition: {
      pt: "Nível de Qualidade Aceitável (Norma NBR 5426 / ISO 2859). Determina estatisticamente a quantidade de peças (amostra) a ser ensaiada em função do tamanho total do lote de fabricação.",
      en: "Acceptable Quality Level (ISO 2859 / ABNT standards). Statistically determines sample size to be tested based on total manufacturing batch size."
    },
    context: {
      pt: "Na tela de Embalagem Inspeção, o sistema calcula automaticamente a letra código (ex: L, K, J) e a quantidade exata de peças a serem separadas para ensaio.",
      en: "On Packaging Inspection screen, system automatically calculates code letter (e.g. L, K, J) and exact sample quantity required."
    }
  },
  {
    term: "WME (Weighted Mean Error)",
    category: "Metrologia Legal",
    definition: {
      pt: "Erro Médio Ponderado. Métrica metrológica que pondera os erros de vazão em diferentes pontos de operação (Qmax, Qmed, Qmin) de acordo com o peso de consumo regulamentado.",
      en: "Weighted Mean Error. Metrological metric weighting flow errors across different operating points (Qmax, Qmed, Qmin) according to regulatory consumption weight."
    },
    context: {
      pt: "Conferido na tela de Embalagem para garantir que o medidor não seja expedido com desvio médio fora da tolerância legal do INMETRO.",
      en: "Checked on Packaging screen to ensure no meter is shipped with average deviation outside legal INMETRO tolerance."
    }
  },
  {
    term: "Batelada (Batch)",
    category: "Laboratório",
    definition: {
      pt: "Ciclo de ensaio simultâneo executado na bancada onde múltiplos medidores são ensaiados ao mesmo tempo nas mesmas condições de vazão e pressão.",
      en: "Simultaneous test cycle executed on bench where multiple meters are tested together under identical flow and pressure conditions."
    },
    context: {
      pt: "Cada batelada gera registros sincronizados no banco de dados com timestamp idêntico de início e término.",
      en: "Each batch creates synchronized database records with identical start and finish timestamps."
    }
  },
  {
    term: "OP (Ordem de Produção)",
    category: "PCP & ERP",
    definition: {
      pt: "Documento oficial do ERP (Tecnicon) que autoriza a fabricação de uma quantidade determinada de medidores de um modelo específico.",
      en: "Official ERP (Tecnicon) document authorizing manufacturing of a specific meter model and quantity."
    },
    context: {
      pt: "Base para montagem de pallets e cálculos de lote na inspeção.",
      en: "Foundation for pallet assembly and lot sampling calculations in inspection."
    }
  },
  {
    term: "Estanqueidade (Leak Tightness)",
    category: "Ensaios",
    definition: {
      pt: "Ensaio pneumático ou hidrostático sob alta pressão para garantir que a carcaça e as conexões do medidor não apresentem vazamento de fluido para o meio externo.",
      en: "High-pressure pneumatic or hydrostatic test ensuring meter casing and connections exhibit zero fluid leakage."
    },
    context: {
      pt: "Por regra NQA, os pallets destinados a ensaio metrológico não podem ser os mesmos destinados ao ensaio de estanqueidade sem autorização de liderança.",
      en: "Under AQL rules, pallets designated for metrological testing cannot overlap with leak test pallets without leadership authorization."
    }
  },
  {
    term: "Qmax, Qmed, Qmin",
    category: "Metrologia",
    definition: {
      pt: "Vazões regulamentares de ensaio: Vazão Máxima (sobrecarga), Vazão Média (vazão de transição) e Vazão Mínima (vazão de partida).",
      en: "Regulatory testing flow rates: Maximum Flow (overload), Medium Flow (transitional), and Minimum Flow (starting rate)."
    },
    context: {
      pt: "Os erros percentuais em cada uma dessas 3 vazões definem a aprovação ou reprovação metrológica do medidor.",
      en: "Percentage errors measured across these 3 flow rates determine pass or fail status."
    }
  },
  {
    term: "Oscilação de Pressão",
    category: "Laboratório",
    definition: {
      pt: "Variação dinâmica da pressão da linha durante a medição metrológica na bancada.",
      en: "Dynamic line pressure variation measured during bench metrological test."
    },
    context: {
      pt: "Registrada em tempo real no banco de dados para garantir que a bancada operou com fluxo estável sem cavitação.",
      en: "Logged in real time to ensure bench operated with steady flow and zero cavitation."
    }
  },
  {
    term: "Lacre & Selo INMETRO",
    category: "Rastreabilidade",
    definition: {
      pt: "Dispositivo físico de segurança numerado e inviolável aplicado ao medidor para impedir fraudes ou calibração clandestina.",
      en: "Numbered tamper-evident physical security seal applied to meter to prevent fraud or unauthorized calibration."
    },
    context: {
      pt: "Bipado e validado nas telas de Embalagem, Ensaios e Monitor (colunas 2 e 3 da matriz de pendências) para cruzamento oficial com o ERP.",
      en: "Scanned and verified on Packaging, Test, and Monitor screens (columns 2 and 3 of the pending matrix) for official ERP cross-reference."
    }
  },
  {
    term: "EMP / WME (Erro Médio Ponderado)",
    category: "Metrologia Legal",
    definition: {
      pt: "Erro Médio Ponderado (em inglês, Weighted Mean Error — WME): índice metrológico combinado dos erros nas vazões de ensaio exigido pela portaria do INMETRO.",
      en: "Weighted Mean Error (WME / EMP): combined metrological error index across test flow rates required by INMETRO regulations."
    },
    context: {
      pt: "Validado automaticamente em cada ensaio; caso esteja ausente ou reprovado (NK), o medidor aparece sinalizado na coluna 4 (lilás) do painel Monitor.",
      en: "Automatically verified on every test; if missing or failed (NK), the meter is flagged in column 4 (lilac) on the Monitor screen."
    }
  }
];

export const FAQS_LIST: FAQItem[] = [
  {
    id: "faq-1",
    category: "Qualidade NQA",
    question: {
      pt: "Por que o sistema bloqueia selecionar o mesmo pallet para Ensaio e Estanqueidade?",
      en: "Why does the system block selecting the same pallet for Test and Leakage?"
    },
    answer: {
      pt: "Por exigência da norma NQA 2.5 (ABNT/ISO), as amostras de ensaio de bancada e as de teste de estanqueidade devem ser estatisticamente independentes. Caso seja estritamente necessário usar o mesmo pallet por limitação de estoque, o sistema exige a digitação da senha de supervisor/administrador.",
      en: "Under AQL 2.5 (ISO/ABNT) standards, samples for bench testing and leak tests must be statistically independent. If warehouse constraints strictly require using the same pallet, the system prompts for a supervisor/admin password."
    }
  },
  {
    id: "faq-2",
    category: "Laboratório",
    question: {
      pt: "Como sei se um medidor foi retestado (duplicata de ensaio)?",
      en: "How do I know if a meter was retested (test duplicate)?"
    },
    answer: {
      pt: "Na tela de Ensaios, o sistema colore as linhas de medidores com mais de um teste com tonalidade âmbar/alaranjada. Você também pode ordenar pela coluna de data para verificar qual foi a última medição válida.",
      en: "On the Test Bench screen, rows with multiple tests are highlighted in amber. You can also sort by timestamp to inspect the latest valid test."
    }
  },
  {
    id: "faq-3",
    category: "Embalagem",
    question: {
      pt: "O que fazer quando o leitor acusa divergência entre caixa e medidor?",
      en: "What should I do when scanner flags a mismatch between box and meter?"
    },
    answer: {
      pt: "O sistema emitirá um alarme sonoro duplo e travará o envio. Não force o fechamento: verifique se a caixa em mãos pertence exatamente ao medidor físico que está sendo embalado.",
      en: "The system plays a loud double alarm and pauses. Do not force packaging: verify that the physical box matches the internal meter piece."
    }
  },
  {
    id: "faq-4",
    category: "Configurações",
    question: {
      pt: "Com que frequência as bancadas laboratoriais são sincronizadas?",
      en: "How frequently are laboratory benches synchronized?"
    },
    answer: {
      pt: "A sincronização em segundo plano roda a cada 1 minuto automaticamente. Você pode acompanhar a última sincronização na barra superior ou clicar em Sincronizar na aba Engenharia para forçar uma carga imediata.",
      en: "Background sync runs automatically every 1 minute. You can monitor the last sync time on the top bar or trigger manual sync in Engineering."
    }
  },
  {
    id: "faq-5",
    category: "Navegação",
    question: {
      pt: "Como inicio os tutoriais passo a passo com Driver.js?",
      en: "How do I launch step-by-step interactive tours with Driver.js?"
    },
    answer: {
      pt: "Você pode clicar no botão 'Como funciona esta tela?' na barra superior de qualquer página, ou acessar a aba 'Tutoriais Interativos' aqui na Central de Ajuda para escolher qualquer módulo.",
      en: "Click 'How does this screen work?' on the top header of any page, or visit the 'Interactive Tours' tab here in Help Center to pick any module."
    }
  },
  {
    id: "faq-6",
    category: "OEE & Produtividade",
    question: {
      pt: "Como o OEE é calculado no sistema e o que significam os 3 pilares?",
      en: "How is OEE calculated and what do the 3 pillars represent?"
    },
    answer: {
      pt: "O OEE (Eficiência Global do Equipamento) é o produto matemático: OEE = Disponibilidade × Performance × Qualidade. A Disponibilidade mede o tempo em que as bancadas ou embalagem estiveram produzindo sem paradas; a Performance compara a velocidade real com a capacidade teórica padrão; e a Qualidade mede o percentual de medidores aprovados no primeiro ensaio sem defeitos.",
      en: "OEE is calculated as: OEE = Availability × Performance × Quality. Availability measures operating time without stoppages; Performance measures actual speed against standard capacity; and Quality measures the first-pass yield of passed meters without defects."
    }
  },
  {
    id: "faq-7",
    category: "OEE & Metas",
    question: {
      pt: "Quais são as metas de OEE adotadas no sistema?",
      en: "What are the OEE benchmark targets adopted by the system?"
    },
    answer: {
      pt: "O SaaS adota a meta operacional de OEE Geral >= 65% (alinhada ao benchmark industrial Típico/Alta Performance exibido no Monitor), mantendo 85% como referência de Classe Mundial (World Class Manufacturing).",
      en: "The SaaS adopts an operational Overall OEE target >= 65% (aligned with the Typical/High Performance industry benchmark shown on the Monitor), while keeping 85% as the World Class Manufacturing reference."
    }
  },
  {
    id: "faq-8",
    category: "Fluxo de Ensaios & OEE",
    question: {
      pt: "Por que a 'Soma T. Teórico' no Fluxo de Ensaios pode ultrapassar 540 min no 2º Turno?",
      en: "Why can 'Sum Theoretical Time' in Test Flow exceed 540 min in 2nd Shift?"
    },
    answer: {
      pt: "Porque 'Soma T. Teórico' soma o tempo padrão de cada batelada listada no turno (ex.: 10 bateladas de G1.6 × 56 min = 560 min), e não a duração do relógio do turno (que no OEE permanece exatamente 540 min para o 2º Turno de 15:00–23:59). Quando uma batelada inicia no fim do 1º Turno (ex.: 14:11) e salva após as 15:00 (ex.: 15:05), a regra atual atribui a batelada inteira ao turno de término. Veja o exemplo passo a passo no Adendo Técnico do módulo 'Fluxo de Ensaios & Paradas' nesta Central de Ajuda.",
      en: "Because 'Sum Theoretical Time' adds up the standard cycle time of each batch listed in the shift (e.g., 10 G1.6 batches × 56 min = 560 min), rather than shift clock length (which in OEE stays strictly 540 min for 2nd Shift 15:00–23:59). When a batch starts near the end of 1st Shift (e.g., 14:11) and saves after 15:00 (e.g., 15:05), the current rule attributes the entire batch to the finishing shift. See the step-by-step example in the Technical Addendum under 'Test Flow & Downtime'."
    }
  },
  {
    id: "faq-9",
    category: "Monitor TV",
    question: {
      pt: "Como exibir a tela Monitor em uma TV de fábrica e o que significam as colunas 1, 2, 3 e 4?",
      en: "How do I display the Monitor screen on a shop-floor TV and what do columns 1, 2, 3, and 4 mean?"
    },
    answer: {
      pt: "Acesse o menu Monitor e clique em 'Modo TV' no canto superior direito (ou abra direto o endereço /monitor?tv=1) para ocultar os menus em tela cheia. Na tabela lateral 'Pendências da OP', aparecem somente os medidores da OP em trabalho que já passaram pelos ensaios mas ainda exigem ação do operador: 1 (Vermelho) = Reprovado, 2 (Laranja) = Sem Lacre, 3 (Amarelo) = Sem Marca do Inmetro e 4 (Lilás) = Sem ou Erro de EMP (WME).",
      en: "Open the Monitor menu and click 'TV Mode' at the top right (or navigate directly to /monitor?tv=1) for full-screen chrome-free display. The right-side 'Active PO Pending Meters' table shows only tested meters from the active PO that still require action: 1 (Red) = Failed, 2 (Orange) = Missing Seal, 3 (Yellow) = Missing INMETRO Mark, and 4 (Lilac) = Missing or Failed EMP (WME)."
    }
  },
  {
    id: "faq-10",
    category: "Segurança & Acesso",
    question: {
      pt: "Por que o sistema exige usuário e senha ao abrir um link salvo (ex.: /ensaios) após clicar em Sair?",
      en: "Why does the system ask for credentials when opening a direct URL (e.g. /ensaios) after signing out?"
    },
    answer: {
      pt: "Por segurança operacional, todas as rotas internas do SaaS são protegidas por verificação de sessão (RequireAuth). Ao clicar em 'Sair', todas as credenciais do navegador são apagadas e qualquer acesso direto por link ou botão Voltar exige nova autenticação — redirecionando automaticamente para a tela desejada logo após o login.",
      en: "For operational security, all internal SaaS routes are protected by session guards (RequireAuth). Clicking 'Sign Out' clears all stored session credentials, so direct URLs or browser Back navigation require logging in again — automatically redirecting you to the requested screen once authenticated."
    }
  }
];

export const CHANGELOG_HISTORY: ChangelogItem[] = [
  {
    version: "v16.49.0",
    date: "08/12/2026",
    highlights: {
      pt: [
        "Meta Operacional de OEE calibrada para 65% no Monitor TV, na tela de Indicadores/OEE e na Central de Ajuda.",
        "Seletor de Idioma EN / PT exclusivo no cabeçalho do Monitor (iniciando em Inglês por padrão) com tradução completa de gráficos, tooltips, turnos e matriz de pendências.",
        "Botão '?' no Monitor para ligar/desligar balões explicativos sobrepostos em todas as 9 áreas da tela, acompanhando automaticamente o idioma selecionado (EN ou PT).",
        "Novo medidor vetorial 'Referência da Indústria · OEE' (5 faixas: Unacceptable até World Class) com ponteiro ao vivo integrado ao card Equipamento Atual do Monitor."
      ],
      en: [
        "Operational OEE target calibrated to 65% across TV Monitor, KPI Indicators/OEE views, and Help Center.",
        "Dedicated EN / PT language toggle in the Monitor header (defaulting to English) with complete translation of charts, tooltips, shifts, and pending PO matrix.",
        "Toggleable '?' button on Monitor displaying floating explanatory callout balloons over all 9 dashboard areas in the active language (EN or PT).",
        "New live vector 'Industry Benchmark · OEE' 5-band gauge (Unacceptable to World Class) with live OEE needle embedded inside the Active Equipment card."
      ]
    }
  },
  {
    version: "v16.47.0",
    date: "08/12/2026",
    highlights: {
      pt: [
        "Monitoramento Automático em 2º Plano (Auto-Watch): o servidor verifica a cada 60s a data/hora e tamanho dos arquivos .accdb das bancadas e do Relatorio.csv (além de agendamento automático do Tecnicon a cada 15 min) e dispara o sincronismo incremental automaticamente — como se o operador clicasse em Sincronismo.",
        "Atualização em Tempo Real de Todas as Telas e do Monitor TV: sempre que uma bancada salva nova batelada, o CSV é atualizado ou um medidor é bipado na Embalagem/Paletização, o servidor incrementa dataVersion e o GlobalSync atualiza automaticamente o Monitor, Dashboard, Ensaios, OP e Embalagem sem precisar recarregar a página.",
        "Arquitetura Portátil para Servidor (192.168.0.4) e Proteção de Emergência: caminhos portáteis (BD_Cache e tecnicon_downloads), script seguro DEPLOY_SERVIDOR.bat e trava automática em RODAR_MODO_EMERGENCIA.bat que bloqueia a execução sempre que o servidor oficial estiver online."
      ],
      en: [
        "Background Directory Auto-Watcher: server checks bench .accdb timestamps/sizes and Relatorio.csv every 60s (plus scheduled Tecnicon download every 15 min), triggering incremental sync automatically without manual intervention.",
        "Live Auto-Refresh Across All Screens & TV Monitor: whenever benches finish a batch, CSV updates, or an operator scans a meter in Packaging/Palletization, GlobalSync detects the new server dataVersion and refreshes Monitor, Dashboard, Tests, PO, and Packaging automatically.",
        "Server-Ready Portable Architecture (192.168.0.4) & Safety Lock: portable BD_Cache and tecnicon_downloads paths, safe DEPLOY_SERVIDOR.bat, and automatic online-server block in RODAR_MODO_EMERGENCIA.bat."
      ]
    }
  },
  {
    version: "v16.46.0",
    date: "07/12/2026",
    highlights: {
      pt: [
        "Atualização Completa da Central de Ajuda e Tutoriais Interativos: inclusão do módulo completo da tela Monitor (Painel TV SCADA, Modo TV ?tv=1 e Matriz Visual 1–4 de Pendências da OP) com tour guiado Driver.js integrado ao botão 'Como funciona esta tela?'.",
        "Sincronização da rota e documentação de 'Indicadores & OEE Operacional' (/indicadores), novo termo de Glossário (EMP / WME) e novas FAQs sobre o Monitor TV (colunas 1–4) e Proteção de Rotas após Logoff."
      ],
      en: [
        "Complete Help Center & Interactive Tours Update: added full documentation and Driver.js guided tour for the new Monitor (SCADA TV Panel, TV Mode ?tv=1, and 1–4 Visual Active PO Pending Matrix).",
        "Aligned 'KPI Indicators & Operational OEE' route (/indicadores), added EMP / WME Glossary term, and added new FAQs covering TV Monitor columns 1–4 and Session Protection after Logoff."
      ]
    }
  },
  {
    version: "v16.45.0",
    date: "07/12/2026",
    highlights: {
      pt: [
        "Redesign Visual do Painel 'Pendências da OP' no Monitor TV: substituição de textos extensos por matriz visual limpa com 4 colunas numeradas e ícones coloridos (1-Reprovado, 2-Sem Lacre, 3-Sem Inmetro, 4-Sem/Erro EMP) alinhados à legenda interativa superior para leitura instantânea na TV.",
        "Filtro padrão do Monitor ajustado para iniciar em 'Dia Completo (Todos)'.",
        "Segurança de Sessão e Logoff Real (RequireAuth): proteção de todas as rotas internas exigindo autenticação após logoff ou acesso direto por URL (ex.: /ensaios), com limpeza completa de credenciais ao clicar em Sair e redirecionamento automático para a tela solicitada após o login."
      ],
      en: [
        "Visual Matrix Redesign for 'Active PO Pending Meters' on TV Monitor: replaced verbose text badges with a clean 4-column numbered icon matrix (1-Failed, 2-No Seal, 3-No INMETRO, 4-No/Failed EMP) mapped directly to color-coded filter pills for instant floor readability.",
        "Monitor default shift filter set to 'Full Day (All)'.",
        "Session Security & Real Logoff (RequireAuth): protected all internal routes against direct URL access after logoff (e.g. /ensaios), clearing all session credentials on Sign Out and redirecting users to their target page right after authentication."
      ]
    }
  },
  {
    version: "v16.44.0",
    date: "04/12/2026",
    highlights: {
      pt: [
        "Novo Menu e Tela 'Monitor' (Painel SCADA para TV de Chão de Fábrica): interface corporativa ZENNER (#018AD2) com Modo TV em tela cheia (?tv=1), atualização automática em tempo real, linha do tempo interativa de Status do Turno, medidores de Pilares do OEE, Tendência OEE (%), OEE por Bancada (%), Produção do Turno e Produção por Hora (un).",
        "Tabela Lateral 'Pendências da OP' no Monitor (/api/monitor/pendencias-op): identifica automaticamente a OP em trabalho e lista em tempo real somente os medidores que já passaram pelos ensaios e ainda precisam de correção (Reprovado, Sem Lacre, Sem Marca do Inmetro ou Sem/Erro EMP), com filtros rápidos e rolagem automática para TV.",
        "Adendo Técnico de Cálculo na Central de Ajuda: documentação detalhada do critério atual da barra de totais (Soma T. Teórico vs. Soma T. Prático e Tempo Total Parado) no Fluxo de Ensaios com exemplo prático real."
      ],
      en: [
        "New 'Monitor' Menu and SCADA TV Production Screen: ZENNER corporate blue (#018AD2) dashboard with full-screen TV Mode (?tv=1), 30s live refresh, interactive Shift Timeline, OEE Pillar gauges, OEE Trend (%), Bench OEE comparison, Shift Production counters, and Hourly Production chart.",
        "Right-Side 'Active PO Pending Meters' Table (/api/monitor/pendencias-op): automatically detects the active PO in production and lists only tested meters still requiring operator correction (Failed, Missing Seal, Missing INMETRO Mark, or Missing/Failed WME/EMP), with quick filters and TV auto-scroll.",
        "Technical Calculation Addendum in Help Center: documented the current Test Flow footer totals calculation (Theoretical Sum vs. Actual Sum and Total Stoppage Time) with a real step-by-step example."
      ]
    }
  },
  {
    version: "v16.43.0",
    date: "27/11/2026",
    highlights: {
      pt: [
        "Correção Metrológica no Cálculo de Paradas do OEE: parametrização do tempo teórico dinâmico por modelo (G1.6 com 56 min: 50 min ensaio + 6 min setup), eliminando discrepâncias e garantindo paridade exata com o Fluxo de Ensaios e Diário de Produção (19 min reais de parada não programada na OP 45052 no dia 26/11/2026).",
        "Unificação Completa da Interface de Filtros: eliminação do cabeçalho secundário duplicado dentro do Dashboard de OEE quando incorporado na árvore de Indicadores, proporcionando controle único e fluido de período, bancada, turno, OP e tipo de ensaio.",
        "Nova Aba 'Instrução de Trabalho & Cálculos' na Central de Ajuda: manual prático completo de procedimentos metrológicos (IT-MET-001) com fórmulas, variáveis de entrada (modelos G0.6 a G25, postos 12 vs 3, turnos T1 e T2, quantidade de operadores, inspeção -I como parada programada) e estudo de caso real passo a passo da OP 45052 para todos os 17 indicadores industriais."
      ],
      en: [
        "Metrological Correction in OEE Stoppage Calculation: dynamic loading of theoretical time by meter model (G1.6 with 56 min: 50 min test + 6 min setup), eliminating discrepancies and ensuring exact parity with Test Flow and Production Log (19 min real unplanned stoppage for OP 45052 on 26/11/2026).",
        "Complete Filter Header Unification: removed duplicate secondary header inside OEE Dashboard when embedded within Indicators screen, establishing a single clean control bar for period, bench, shift, OP, and test type.",
        "New 'Work Instruction & Calculations' Tab in Help Center: comprehensive metrological SOP (IT-MET-001) covering all formulas, input variables (models G0.6 to G25, 12 vs 3 stations, T1/T2 shift schedules, operator count, -I audit inspection as planned downtime) and step-by-step real case study of OP 45052 across all 17 industrial KPIs."
      ]
    }
  },
  {
    version: "v16.41.0",
    date: "26/11/2026",
    highlights: {
      pt: [
        "Suporte a cálculos e consolidação do OEE por Dia, Mês e Ano, com visualização de tendências e períodos ampliados.",
        "Detecção e tratamento automático de ensaios de inspeção/auditoria de qualidade (-I) como Paradas Programadas de Qualidade (TPM NQA).",
        "Ajuste visual no seletor de mês e ano para exibição nítida e espaçosa das datas e períodos.",
        "Harmonização dos cálculos de tempo de parada total em horas-máquina e tempos por posto."
      ],
      en: [
        "Support for OEE calculations and consolidation by Day, Month, and Year, with multi-period trend analytics.",
        "Automatic detection and handling of quality inspection/audit tests (-I) as Quality Planned Stoppages (TPM AQL).",
        "Refined visual spacing in the month and year selector for clear date and period representation.",
        "Harmonization of cumulative machine-hour stoppage calculations and station-specific times."
      ]
    }
  },
  {
    version: "v16.40.0",
    date: "25/11/2026",
    highlights: {
      pt: [
        "Novo Módulo OEE (Overall Equipment Effectiveness) completo com abas por Centro de Trabalho (Bancadas 1..4 e Embalagem), Painel Gestão e Painel Operacional.",
        "Gráficos interativos com Donut, Barras e Linhas de evolução horária do OEE, Disponibilidade, Performance e Qualidade.",
        "Harmonização visual executiva no padrão industrial SCADA com paleta corporativa Zenner."
      ],
      en: [
        "New comprehensive OEE (Overall Equipment Effectiveness) module with Work Centers (Benches 1..4 & Packaging), Management and Operational Dashboards.",
        "Interactive Donut, Bar and Line charts for hourly evolution of OEE, Availability, Performance, and Quality.",
        "Executive SCADA/MES visual harmonization aligned with Zenner corporate identity."
      ]
    }
  },
  {
    version: "v16.37.0",
    date: "30/10/2026",
    highlights: {
      pt: [
        "Navegação automática da Central de Ajuda direto para a tela de destino ao iniciar qualquer tutorial interativo.",
        "Integração contextual com Driver.js destacando botões, tabelas, filtros e campos reais de cada módulo.",
        "Botão 'Como funciona esta tela?' no cabeçalho superior com detecção dinâmica de rota.",
        "Registro de progresso e persistência de tutoriais concluídos no navegador."
      ],
      en: [
        "Automatic navigation from Help Center directly to target screen upon starting any interactive tutorial.",
        "Contextual Driver.js integration highlighting real buttons, tables, filters, and fields per module.",
        "'How it works' contextual button in top header with dynamic route detection.",
        "Progress tracking and local persistence of completed tours in the browser."
      ]
    }
  },
  {
    version: "v16.36.0",
    date: "30/10/2026",
    highlights: {
      pt: [
        "Nova Central de Ajuda profissional com tutoriais interativos Driver.js e documentação completa de 11 módulos.",
        "Tradução bilíngue completa (Inglês e Português) em todas as telas operacionais e de consulta.",
        "Índices compostos no banco SQLite acelerando consultas de inspeção de 71ms para 3.9ms.",
        "Execução instantânea e otimista (0ms de espera) na exclusão com autorização de administrador."
      ],
      en: [
        "Brand-new professional Help Center with Driver.js interactive tours and full documentation for 11 modules.",
        "Complete bilingual support (English and Portuguese) across all operational and query screens.",
        "Composite indexes on SQLite database accelerating inspection queries from 71ms to 3.9ms.",
        "Instant optimistic execution (0ms wait) for administrative inspection deletions."
      ]
    }
  },
  {
    version: "v16.35.0",
    date: "27/10/2026",
    highlights: {
      pt: [
        "Inclusão dos campos de Umidade do Laboratório e Oscilação de Pressão em todas as telas de ensaios.",
        "Histórico permanente e arquivo de inspeções NQA segregadas.",
        "Exportação avançada para planilhas Excel dos lotes inspecionados e ensaiados."
      ],
      en: [
        "Inclusion of Laboratory Humidity and Pressure Fluctuation fields across all test screens.",
        "Permanent archive and history of segregated AQL inspection batches.",
        "Advanced Excel export for inspected and tested batches."
      ]
    }
  }
];

export interface ItemParametroMetrologico {
  modelo: string;
  postos: number;
  tempoEnsaioMin: number;
  tempoSetupMin: number;
  tempoBateladaTeoricaMin: number;
  medidoresPorPallet: number;
}

export interface IndicadorCalculoDoc {
  id: string;
  categoria: 'producao' | 'qualidade' | 'processo' | 'manutencao';
  titulo: { pt: string; en: string };
  sigla: string;
  metaPadrao: string;
  unidade: string;
  formula: string;
  descricaoRegra: { pt: string; en: string };
  variaveisUtilizadas: Array<{ nome: string; significado: { pt: string; en: string } }>;
  exemploPratico: {
    cenario: { pt: string; en: string };
    calculoPassoAPasso: string[];
    resultado: string;
  };
}

export const INSTRUCAO_TRABALHO_INDICADORES = {
  cabecalho: {
    codigo: "IT-MET-001",
    titulo: {
      pt: "Instrução de Trabalho Metrológica e Cálculo dos Indicadores Industriais (OEE, FPY e Gestão de Ensaios)",
      en: "Metrological Work Instruction & Industrial KPI Calculation Manual (OEE, FPY & Test Management)"
    },
    revisao: "Rev. 04 / 2026",
    vigencia: "A partir de 27/11/2026",
    elaboracao: "Engenharia de Processos, Metrologia Legal e Qualidade Assegurada Zenner",
    aplicacao: "Bancadas de Ensaio 1, 2, 3, 4, Setor de Embalagem e Central de Calibração Metrológica"
  },

  regrasGerais: {
    turnos: [
      {
        turno: "1º Turno (T1)",
        horario: "05:42 às 15:00",
        duracaoBrutaMin: 558,
        descricao: {
          pt: "Duração bruta de calendário de 9h18min (558 minutos). Utilizado como base de disponibilidade do primeiro período diário.",
          en: "Calendar gross duration of 9h18min (558 minutes). Used as availability baseline for the first daily shift."
        }
      },
      {
        turno: "2º Turno (T2)",
        horario: "15:00 às 23:59 (Fechamento do Dia)",
        duracaoBrutaMin: 540,
        descricao: {
          pt: "Duração bruta de calendário de 9h00min (540 minutos, 15:00 às 23:59). Carregado dinamicamente das configurações ativas (vigência a partir de 01/09/2026). Utilizado como base de disponibilidade do segundo período diário.",
          en: "Calendar gross duration of 9h00min (540 minutes, 15:00 to 23:59). Dynamically loaded from active shift settings (effective from 01/09/2026). Used as availability baseline for the second daily shift."
        }
      },
      {
        turno: "Consolidado Diário (T1 + T2)",
        horario: "05:42 às 00:00",
        duracaoBrutaMin: 1098,
        descricao: {
          pt: "Capacidade nominal total de 18h18min (1.098 minutos de máquina) quando a bancada é programada para os 2 turnos.",
          en: "Total calendar capacity of 18h18min (1,098 machine minutes) when the test bench is scheduled across both shifts."
        }
      }
    ],

    modelosParametros: [
      { modelo: "G0.6", postos: 12, tempoEnsaioMin: 58, tempoSetupMin: 6, tempoBateladaTeoricaMin: 64, medidoresPorPallet: 120 },
      { modelo: "G1.0", postos: 12, tempoEnsaioMin: 50, tempoSetupMin: 6, tempoBateladaTeoricaMin: 56, medidoresPorPallet: 120 },
      { modelo: "G1.6", postos: 12, tempoEnsaioMin: 50, tempoSetupMin: 6, tempoBateladaTeoricaMin: 56, medidoresPorPallet: 120 },
      { modelo: "G2.5", postos: 12, tempoEnsaioMin: 35, tempoSetupMin: 6, tempoBateladaTeoricaMin: 41, medidoresPorPallet: 120 },
      { modelo: "G4", postos: 12, tempoEnsaioMin: 23, tempoSetupMin: 6, tempoBateladaTeoricaMin: 29, medidoresPorPallet: 72 },
      { modelo: "G6", postos: 12, tempoEnsaioMin: 20, tempoSetupMin: 8, tempoBateladaTeoricaMin: 28, medidoresPorPallet: 36 },
      { modelo: "G10", postos: 3, tempoEnsaioMin: 72, tempoSetupMin: 3, tempoBateladaTeoricaMin: 75, medidoresPorPallet: 10 },
      { modelo: "G16", postos: 3, tempoEnsaioMin: 50, tempoSetupMin: 3, tempoBateladaTeoricaMin: 53, medidoresPorPallet: 10 },
      { modelo: "G25", postos: 3, tempoEnsaioMin: 32, tempoSetupMin: 3, tempoBateladaTeoricaMin: 35, medidoresPorPallet: 10 }
    ] as ItemParametroMetrologico[],

    tratamentoInspecao: {
      pt: "Medidores com sufixo '-I' ou '_I' são amostras retiradas do lote para conferência e auditoria de qualidade assegurada (NQA). Metrologicamente, são classificados como 'Parada Programada TPM', sendo deduzidos do Tempo Bruto de Calendário. Com isso, os ensaios de auditoria NQA NÃO penalizam a Disponibilidade da bancada e NÃO distorcem as taxas de refugo da produção comercial normal.",
      en: "Meters carrying the '-I' or '_I' suffix are samples pulled from the lot for AQL quality assurance audits. Metrologically, they are categorized as 'TPM Planned Stoppage', deducted from Calendar Gross Time. As a result, quality audits DO NOT penalize bench Availability and DO NOT contaminate normal commercial scrap rates."
    },

    tratamentoOperadores: {
      pt: "A quantidade de operadores é informada diariamente pelo supervisor de turno para rastreabilidade de equipe. No cálculo de OEE (Disponibilidade, Performance e Qualidade), a quantidade de operadores NÃO altera a capacidade física da bancada, pois os ciclos pneumáticos de ensaio são automatizados por CLP conforme vazões nominais normatizadas. Entretanto, a quantidade de operadores é utilizada diretamente no cálculo de 'Produtividade Homem-Hora' (medidores aprovados divididos pelas horas-homem trabalhadas).",
      en: "Operator headcounts are logged daily by the shift supervisor for workforce traceability. In OEE calculations (Availability, Performance, Quality), operator count DOES NOT alter the bench's mechanical capacity, as pneumatic test cycles are PLC-automated per standards. However, operator count is directly factored into 'Man-Hour Productivity' (approved meters divided by total man-hours worked)."
    },

    tratamentoParadas: {
      pt: "As paradas são calculadas pela diferença entre as conclusões cronológicas de bateladas consecutivas da mesma bancada (Gap). Se o Gap entre a batelada atual e a anterior for superior ao Tempo Teórico da Batelada do modelo ensaiado (Tempo de Ensaio + Setup), o excesso (Gap - Tempo Teórico) é computado como Parada Não Programada. Se houver justificativa lançada no Fluxo de Ensaios como Manutenção Preventiva, Reunião ou Inspeção NQA, o tempo é atribuído à Parada Programada.",
      en: "Stoppages are calculated from the chronological interval between consecutive batch saves on the same bench (Gap). If the Gap exceeds the model's Theoretical Batch Time (Test Time + Setup Time), the excess (Gap - Theoretical Time) is classified as Unplanned Stoppage. If annotated in Test Flow as Preventive Maintenance, Meeting or AQL Audit, it is attributed to Planned Stoppage."
    }
  },

  estudoCasoOp45052: {
    titulo: "Estudo de Caso Prático e Real: OP 45052 no Dia 26/11/2026",
    dadosEntrada: {
      op: "45052",
      produto: "ATMOS SMART METER IG1,6MS NB-IOT VALV CORT TOM PRES 7535C - COMGAS",
      modelo: "G1.6 (12 postos de ensaio por batelada)",
      bancada: "Bancada 4 (Posto de Ensaio 4)",
      dataProducao: "26/11/2026",
      loteProgramado: 3000,
      totalEnsaiados: 226,
      aprovados: 204,
      rejeitados: 22,
      totalBateladas: 19,
      tempoEnsaioG16: 50,
      tempoSetupG16: 6,
      tempoTeoricoBatelada: 56, // 50 + 6 min
      tempoCalendarioTurnos: 1098 // 558 min (T1) + 540 min (T2)
    },
    cronologiaBateladas: [
      { batelada: 1, saveTime: "06:38:55", gapMin: 0, paradaMin: 0, status: "Normal (Primeira do dia, 12 un)" },
      { batelada: 2, saveTime: "07:33:32", gapMin: 55, paradaMin: 0, status: "Normal (55 min <= 56 min teórico, 12 un)" },
      { batelada: 3, saveTime: "08:25:37", gapMin: 52, paradaMin: 0, status: "Normal (52 min <= 56 min teórico, 12 un)" },
      { batelada: 4, saveTime: "09:19:46", gapMin: 54, paradaMin: 0, status: "Normal (54 min <= 56 min teórico, 12 un)" },
      { batelada: 5, saveTime: "10:11:54", gapMin: 52, paradaMin: 0, status: "Normal (52 min <= 56 min teórico, 12 un)" },
      { batelada: 6, saveTime: "11:03:17", gapMin: 51, paradaMin: 0, status: "Normal (51 min <= 56 min teórico, 12 un)" },
      { batelada: 7, saveTime: "11:54:55", gapMin: 52, paradaMin: 0, status: "Normal (52 min <= 56 min teórico, 12 un)" },
      { batelada: 8, saveTime: "12:47:47", gapMin: 53, paradaMin: 0, status: "Normal (53 min <= 56 min teórico, 12 un)" },
      { batelada: 9, saveTime: "13:40:40", gapMin: 53, paradaMin: 0, status: "Normal (53 min <= 56 min teórico, 12 un)" },
      { batelada: 10, saveTime: "14:32:05", gapMin: 51, paradaMin: 0, status: "Normal (51 min <= 56 min teórico, 12 un)" },
      { batelada: 11, saveTime: "15:26:10", gapMin: 54, paradaMin: 0, status: "Normal (54 min <= 56 min teórico, 12 un)" },
      { batelada: 12, saveTime: "16:18:18", gapMin: 52, paradaMin: 0, status: "Normal (52 min <= 56 min teórico, 10 un)" },
      { batelada: 13, saveTime: "17:12:42", gapMin: 54, paradaMin: 0, status: "Normal (54 min <= 56 min teórico, 12 un)" },
      { batelada: 14, saveTime: "18:04:17", gapMin: 52, paradaMin: 0, status: "Normal (52 min <= 56 min teórico, 12 un)" },
      { batelada: 15, saveTime: "18:57:21", gapMin: 53, paradaMin: 0, status: "Normal (53 min <= 56 min teórico, 12 un)" },
      { batelada: 16, saveTime: "19:59:12", gapMin: 62, paradaMin: 6, status: "Parada: 62 min - 56 min = 6 min (12 un)" },
      { batelada: 17, saveTime: "20:55:55", gapMin: 57, paradaMin: 1, status: "Parada: 57 min - 56 min = 1 min (12 un)" },
      { batelada: 18, saveTime: "21:51:11", gapMin: 55, paradaMin: 0, status: "Normal (55 min <= 56 min teórico, 12 un)" },
      { batelada: 19, saveTime: "22:58:58", gapMin: 68, paradaMin: 12, status: "Parada: 68 min - 56 min = 12 min (12 un)" }
    ],
    calculosFinais: {
      totalParadaNaoProgMin: 19, // 6 + 1 + 12 = 19 min (00:19:00)
      totalParadaProgMin: 0,
      tempoBrutoCalendarioMin: 1098,
      tempoPlanejadoMin: 1098,
      tempoProduzidoMin: 1079, // 1098 - 19 = 1079 min
      tempoTeoricoTotalMin: 1064, // 19 bateladas * 56 min = 1064 min
      disponibilidadePercentual: "98.3%",
      performancePercentual: "98.6%",
      qualidadePercentual: "90.3%",
      oeePercentual: "87.5%",
      explicacaoDivergenciaAnterior: {
        pt: "Por que anteriormente exibia 04:02:00 (242 min) em vez de 20 minutos? O sistema utilizava como fallback de engenharia o tempo padrão de 41 minutos (35 min ensaio + 6 min setup de G2.5) caso o arquivo de configurações de medidores não estivesse associado ao modelo G1.6. Como o modelo real era G1.6 (cujo ciclo metrológico normatizado requer 50 min de ensaio + 6 min setup = 56 min), cada batelada de ~53 minutos gerava uma falsa parada de ~12 minutos. Ao longo das 18 bateladas consecutivas, o sistema somava incorretamente (53 - 41) * 18 = 242 minutos (04:02:00). Com a correção metrológica do modelo G1.6 para 56 minutos, a parada apurada passa a ser exatamente 19 minutos (00:19:00), idêntica aos 19~20 minutos exibidos no Fluxo de Ensaios.",
        en: "Why did it previously display 04:02:00 (242 min) instead of 20 minutes? The software was falling back to G2.5 standard time of 41 minutes (35 min test + 6 min setup) instead of reading G1.6 settings. Since the real product was G1.6 (which takes 50 min test + 6 min setup = 56 min), every ~53 min batch generated a false stoppage of ~12 min. Across 18 consecutive batches, this falsely accumulated 242 minutes (04:02:00). With the metrological correction recognizing G1.6's 56-min standard, the computed stoppage dropped to exactly 19 minutes (00:19:00), matching Test Flow and Production Log."
      }
    }
  },

  indicadores: [
    {
      id: "oee",
      categoria: "producao",
      titulo: { pt: "OEE – Eficiência Global dos Equipamentos", en: "OEE – Overall Equipment Effectiveness" },
      sigla: "OEE",
      metaPadrao: ">= 65.0%",
      unidade: "%",
      formula: "OEE = Disponibilidade (%) × Performance (%) × Qualidade (%)",
      descricaoRegra: {
        pt: "Métrica integrada da Indústria 4.0 (WCM/TPM) que multiplica os 3 pilares operacionais: Disponibilidade (quanto tempo a máquina operou frente ao planejado), Performance (qual foi a velocidade real frente ao tempo teórico padrão) e Qualidade (percentual de medidores aprovados de primeira).",
        en: "Integrated Industry 4.0 (WCM/TPM) metric multiplying 3 pillars: Availability (operating time vs planned), Performance (operating speed vs standard theoretical), and Quality (pass rate)."
      },
      variaveisUtilizadas: [
        { nome: "Tempo Planejado (Tplan)", significado: { pt: "Tempo de calendário do turno menos paradas programadas (incluindo inspeções NQA).", en: "Shift gross calendar time minus planned stops (including AQL audits)." } },
        { nome: "Tempo Produzido (Tprod)", significado: { pt: "Tempo Planejado menos paradas não programadas.", en: "Planned time minus unplanned downtime." } },
        { nome: "Tempo Teórico (Tteor)", significado: { pt: "Soma dos tempos padrão de batelada dos medidores testados.", en: "Sum of standard batch cycle times of all tested units." } },
        { nome: "Medidores Aprovados (Aprov)", significado: { pt: "Medidores com parecer final 'OK' / 'APROVADO'.", en: "Meters with final OK / PASSED conclusion." } },
        { nome: "Total Testados (Tot)", significado: { pt: "Total de ensaios comerciais realizados no período.", en: "Total commercial tests conducted in period." } }
      ],
      exemploPratico: {
        cenario: {
          pt: "Bancada 4 operando 2 turnos (1.098 min brutos). Parada programada = 0 min. Parada não programada = 19 min. 19 bateladas de G1.6 (Tempo teórico = 1.064 min). 226 medidores testados, 204 aprovados.",
          en: "Bench 4 operating 2 shifts (1,098 min gross). Planned stops = 0 min. Unplanned stops = 19 min. 19 batches of G1.6 (Theoretical time = 1,064 min). 226 tested, 204 passed."
        },
        calculoPassoAPasso: [
          "1. Disponibilidade = (1.098 - 19) / 1.098 = 1.079 / 1.098 = 98.27% (98.3%)",
          "2. Performance = 1.064 min teórico / 1.079 min produzido = 98.61% (98.6%)",
          "3. Qualidade = 204 aprovados / 226 testados = 90.27% (90.3%)",
          "4. OEE = 0.9827 × 0.9861 × 0.9027 = 87.48% (87.5%)"
        ],
        resultado: "OEE = 87.5% (Disponibilidade: 98.3%, Performance: 98.6%, Qualidade: 90.3%)"
      }
    },
    {
      id: "fpy",
      categoria: "producao",
      titulo: { pt: "FPY – Rendimento de Primeira Passagem", en: "FPY – First Pass Yield" },
      sigla: "FPY",
      metaPadrao: ">= 92.0%",
      unidade: "%",
      formula: "FPY (%) = (Medidores Aprovados no 1º Ensaio / Total de Medidores Inéditos Ensaiados) × 100",
      descricaoRegra: {
        pt: "Avalia a qualidade intrínseca do processo metrológico e de montagem sem o benefício de retrabalho ou re-ensaio. Apenas a primeira leitura histórica do medidor é considerada.",
        en: "Evaluates the inherent quality of the metrological and assembly process without rework or re-testing. Only the first test record of each meter is evaluated."
      },
      variaveisUtilizadas: [
        { nome: "Aprovados 1ª Passagem", significado: { pt: "Medidores aprovados na primeira tentativa de teste.", en: "Meters passing on the first test attempt." } },
        { nome: "Total Inéditos", significado: { pt: "Total de números de série distintos que entraram na bancada.", en: "Total unique serial numbers tested." } }
      ],
      exemploPratico: {
        cenario: { pt: "Em um lote de 200 medidores novos, 185 passaram no primeiro ensaio sem necessidade de ajuste.", en: "In a batch of 200 new meters, 185 passed on the first run." },
        calculoPassoAPasso: [
          "FPY = (185 / 200) × 100",
          "FPY = 0.925 × 100 = 92.5%"
        ],
        resultado: "FPY = 92.5% (Atende à meta industrial de 92%)"
      }
    },
    {
      id: "produtividade",
      categoria: "producao",
      titulo: { pt: "Produtividade da Bancada & Homem-Hora", en: "Bench Productivity & Man-Hour Rate" },
      sigla: "PROD",
      metaPadrao: ">= 12.0 un/h",
      unidade: "un/h",
      formula: "Produtividade Máquina = Aprovados / Horas Produzidas | Produtividade HH = Aprovados / (Horas × Qtd Operadores)",
      descricaoRegra: {
        pt: "Mede o volume de medidores conformes entregues por hora de máquina operada e a eficiência de trabalho por operador alocado no turno.",
        en: "Measures approved meters produced per machine hour and workforce efficiency per allocated operator."
      },
      variaveisUtilizadas: [
        { nome: "Aprovados", significado: { pt: "Quantidade de medidores aprovados.", en: "Number of passed meters." } },
        { nome: "Horas Produzidas", significado: { pt: "Tempo operacional em horas (Tprod / 60).", en: "Operating time in hours (Tprod / 60)." } },
        { nome: "Qtd Operadores", significado: { pt: "Número de operadores alocados no turno (ex: 2 operadores).", en: "Headcount allocated to shift (e.g. 2 operators)." } }
      ],
      exemploPratico: {
        cenario: { pt: "Bancada 4 produziu 204 medidores aprovados em 17.98 horas operacionais, com 2 operadores alocados.", en: "Bench 4 produced 204 passed meters in 17.98 operating hours with 2 operators." },
        calculoPassoAPasso: [
          "Produtividade Máquina = 204 / 17.98 h = 11.35 un/hora",
          "Produtividade Homem-Hora = 204 / (17.98 h × 2 op) = 5.67 un/homem-hora"
        ],
        resultado: "Produtividade Máquina = 11.4 un/h | Produtividade Homem-Hora = 5.7 un/h-homem"
      }
    },
    {
      id: "volume",
      categoria: "producao",
      titulo: { pt: "Volume Produzido", en: "Produced Volume" },
      sigla: "VOL",
      metaPadrao: ">= 200 un/dia",
      unidade: "un",
      formula: "Volume Produzido = Soma dos Medidores Aprovados no período",
      descricaoRegra: {
        pt: "Volume absoluto de medidores comercialmente aptos para faturamento e embalagem no período selecionado.",
        en: "Absolute count of commercially compliant meters ready for packaging and billing."
      },
      variaveisUtilizadas: [
        { nome: "Medidores Aprovados", significado: { pt: "Contagem de aprovações metrológicas.", en: "Metrological approval count." } }
      ],
      exemploPratico: {
        cenario: { pt: "Bancada 4 no dia 26/11/2026 aprovou 204 medidores da OP 45052.", en: "Bench 4 on 26/11/2026 passed 204 meters from OP 45052." },
        calculoPassoAPasso: ["Volume = 204 unidades"],
        resultado: "Volume Produzido = 204 un"
      }
    },
    {
      id: "eficiencia",
      categoria: "producao",
      titulo: { pt: "Eficiência de Produção (Aderência à Meta Diária)", en: "Production Target Efficiency" },
      sigla: "EFIC",
      metaPadrao: ">= 95.0%",
      unidade: "%",
      formula: "Eficiência (%) = (Volume Real Produzido / Meta Programada Diária) × 100",
      descricaoRegra: {
        pt: "Percentual de cumprimento da programação diária estabelecida pelo PCP.",
        en: "Percentage of daily production plan delivered against scheduling."
      },
      variaveisUtilizadas: [
        { nome: "Volume Real", significado: { pt: "Unidades aprovadas no dia.", en: "Units passed on day." } },
        { nome: "Meta Diária", significado: { pt: "Quantidade programada no diário de produção para a data.", en: "Target scheduled in daily production log." } }
      ],
      exemploPratico: {
        cenario: { pt: "Programado para o dia = 216 un. Realizado = 204 un.", en: "Scheduled target = 216 units. Actual delivered = 204 units." },
        calculoPassoAPasso: [
          "Eficiência = (204 / 216) × 100",
          "Eficiência = 0.9444 × 100 = 94.4%"
        ],
        resultado: "Eficiência = 94.4%"
      }
    },
    {
      id: "reprovacao",
      categoria: "qualidade",
      titulo: { pt: "Índice de Reprovação (Scrap Rate)", en: "Rejection / Scrap Rate" },
      sigla: "REPR",
      metaPadrao: "<= 3.0%",
      unidade: "%",
      formula: "Índice de Reprovação (%) = (Total de Medidores Rejeitados / Total Testados) × 100",
      descricaoRegra: {
        pt: "Proporção de medidores que apresentaram desvios inaceitáveis nos ensaios de vazão ou perda de carga.",
        en: "Proportion of meters failing flow calibration or pressure loss criteria."
      },
      variaveisUtilizadas: [
        { nome: "Rejeitados", significado: { pt: "Medidores com parecer final NK/REPROVADO.", en: "Meters failing test." } },
        { nome: "Total Testados", significado: { pt: "Total de ensaios comerciais realizados.", en: "Total commercial tests." } }
      ],
      exemploPratico: {
        cenario: { pt: "226 medidores testados, 22 reprovados por erro de calibração.", en: "226 tested, 22 failed due to calibration error." },
        calculoPassoAPasso: [
          "Índice = (22 / 226) × 100",
          "Índice = 0.0973 × 100 = 9.7%"
        ],
        resultado: "Índice de Reprovação = 9.7%"
      }
    },
    {
      id: "retrabalho",
      categoria: "qualidade",
      titulo: { pt: "Índice de Retrabalho", en: "Rework Rate" },
      sigla: "RETR",
      metaPadrao: "<= 5.0%",
      unidade: "%",
      formula: "Índice de Retrabalho (%) = (Medidores Re-ensaiados / Total de Ensaios) × 100",
      descricaoRegra: {
        pt: "Mede o retrabalho gerado por medidores ajustados e recolocados na bancada após reprovação prévia.",
        en: "Tracks meters readjusted and re-tested on benches following initial failure."
      },
      variaveisUtilizadas: [
        { nome: "Re-ensaiados", significado: { pt: "Medidores com mais de 1 ensaio na mesma OP.", en: "Meters tested more than once in the same OP." } },
        { nome: "Total de Ensaios", significado: { pt: "Total de passagens no período.", en: "Total test executions." } }
      ],
      exemploPratico: {
        cenario: { pt: "De 226 ensaios, 10 foram re-testes de medidores reajustados.", en: "Out of 226 tests, 10 were re-runs of readjusted meters." },
        calculoPassoAPasso: [
          "Índice = (10 / 226) × 100 = 4.4%"
        ],
        resultado: "Índice de Retrabalho = 4.4% (Dentro da meta <= 5%)"
      }
    },
    {
      id: "ppm",
      categoria: "qualidade",
      titulo: { pt: "PPM de Qualidade (Partes por Milhão Defeituosas)", en: "Quality PPM (Parts Per Million Defective)" },
      sigla: "PPM",
      metaPadrao: "<= 20.000 PPM",
      unidade: "PPM",
      formula: "PPM = (Total de Defeitos / Total Testados) × 1.000.000",
      descricaoRegra: {
        pt: "Normaliza o número de falhas por um milhão de unidades para benchmarking automotivo/industrial.",
        en: "Normalizes defect occurrences per million units for automotive/industrial benchmarking."
      },
      variaveisUtilizadas: [
        { nome: "Defeitos", significado: { pt: "Falhas observadas.", en: "Detected defects." } },
        { nome: "Total Testados", significado: { pt: "Base de ensaios.", en: "Total sample." } }
      ],
      exemploPratico: {
        cenario: { pt: "22 falhas em 226 medidores testados.", en: "22 defects in 226 tested units." },
        calculoPassoAPasso: [
          "PPM = (22 / 226) × 1.000.000 = 97.345 PPM"
        ],
        resultado: "PPM = 97.345 PPM"
      }
    },
    {
      id: "nao_conformidades",
      categoria: "qualidade",
      titulo: { pt: "Não Conformidades Estratificadas", en: "Categorized Non-Conformities" },
      sigla: "NC",
      metaPadrao: "<= 5 NCs",
      unidade: "ocorrências",
      formula: "Total NC = Erro Qmax + Erro 0.2Qmax + Erro Qmin + Perda Pressão + Erro WME",
      descricaoRegra: {
        pt: "Estratificação exata dos motivos de refugo conforme limites regulatórios do INMETRO.",
        en: "Exact breakdown of defect reasons per regulatory metrological limits."
      },
      variaveisUtilizadas: [
        { nome: "Erro Qmax", significado: { pt: "Erro percentual no ponto de vazão máxima superior a +/- 2%.", en: "Flow error at maximum flow > +/- 2%." } },
        { nome: "Erro 0.2Qmax", significado: { pt: "Erro no ponto de transição superior a +/- 1.5%.", en: "Flow error at transitional flow > +/- 1.5%." } },
        { nome: "Erro Qmin", significado: { pt: "Erro no ponto mínimo superior a +/- 3%.", en: "Flow error at minimum flow > +/- 3%." } },
        { nome: "Perda Pressão", significado: { pt: "Vazamento ou queda pneumática excessiva.", en: "Excessive pneumatic pressure drop or leak." } }
      ],
      exemploPratico: {
        cenario: { pt: "22 medidores rejeitados: 12 por Erro Qmax, 6 por 0.2Qmax, 4 por Qmin.", en: "22 rejects: 12 Qmax, 6 0.2Qmax, 4 Qmin." },
        calculoPassoAPasso: [
          "Total NC = 12 + 6 + 4 = 22 ocorrências"
        ],
        resultado: "22 Não Conformidades (12 Erro Qmax, 6 Erro 0.2Qmax, 4 Erro Qmin)"
      }
    },
    {
      id: "tempo_ciclo",
      categoria: "processo",
      titulo: { pt: "Tempo de Ciclo Médio (Cycle Time)", en: "Average Cycle Time" },
      sigla: "CT",
      metaPadrao: "<= 4.7 min/un",
      unidade: "min/un",
      formula: "Tempo de Ciclo Unitário = Duração Real da Batelada (min) / Número de Medidores da Batelada",
      descricaoRegra: {
        pt: "Tempo efetivo consumido para ensaiar e liberar cada medidor individualmente.",
        en: "Effective time consumed to test and release each meter individually."
      },
      variaveisUtilizadas: [
        { nome: "Duração Batelada", significado: { pt: "Duração entre início e término da batelada (ex: 53 min).", en: "Duration between start and completion of batch (e.g. 53 min)." } },
        { nome: "Postos Utilizados", significado: { pt: "Capacidade da bancada (12 medidores no G1.6).", en: "Active bench stations (12 meters in G1.6)." } }
      ],
      exemploPratico: {
        cenario: { pt: "Batelada de G1.6 executada em 53 minutos na Bancada 4 com 12 medidores.", en: "G1.6 batch completed in 53 minutes on Bench 4 with 12 meters." },
        calculoPassoAPasso: [
          "CT = 53 min / 12 un = 4.42 min/unidade"
        ],
        resultado: "Tempo de Ciclo Médio = 4.42 minutos por medidor"
      }
    },
    {
      id: "estabilidade",
      categoria: "processo",
      titulo: { pt: "Estabilidade Metrológica do Processo (Cp/Cpk)", en: "Metrological Process Stability" },
      sigla: "ESTAB",
      metaPadrao: ">= 95.0%",
      unidade: "%",
      formula: "Estabilidade (%) = (Ensaios com Erro Metrológico contido em +/- 1.0% / Total Testados) × 100",
      descricaoRegra: {
        pt: "Capabilidade metrológica que avalia quão centrada está a curva de calibração em relação ao centro da tolerância legal.",
        en: "Metrological capability measuring how centered the calibration curve is within tolerance."
      },
      variaveisUtilizadas: [
        { nome: "Ensaios Estáveis", significado: { pt: "Medidores com erro na faixa estreita +/- 1%.", en: "Tests within narrow +/- 1% range." } }
      ],
      exemploPratico: {
        cenario: { pt: "Dos 226 medidores, 218 apresentaram erros contidos na faixa estreita de +/- 1.0%.", en: "Out of 226 meters, 218 exhibited error within narrow +/- 1.0% band." },
        calculoPassoAPasso: [
          "Estabilidade = (218 / 226) × 100 = 96.46%"
        ],
        resultado: "Estabilidade Metrológica = 96.5%"
      }
    },
    {
      id: "setup",
      categoria: "processo",
      titulo: { pt: "Tempo de Setup das Bancadas", en: "Bench Setup & Changeover Time" },
      sigla: "SETUP",
      metaPadrao: "<= 6 min/batelada",
      unidade: "minutos",
      formula: "Tempo de Setup = Intervalo entre desacoplamento do lote anterior e pressurização do novo lote",
      descricaoRegra: {
        pt: "Tempo de preparação mecânica e pneumática das garras da bancada para carregamento de nova batelada.",
        en: "Mechanical and pneumatic clamping changeover time between consecutive batches."
      },
      variaveisUtilizadas: [
        { nome: "Tempo Setup", significado: { pt: "Minutos de manuseio e fixação.", en: "Handling and clamping minutes." } }
      ],
      exemploPratico: {
        cenario: { pt: "Tempo médio de setup observado na Bancada 4 = 5.2 minutos por batelada.", en: "Average setup time observed on Bench 4 = 5.2 minutes per batch." },
        calculoPassoAPasso: [
          "Tempo = 5.2 min <= 6.0 min (Meta padrão)"
        ],
        resultado: "Tempo de Setup = 5.2 min (Conforme)"
      }
    },
    {
      id: "aderencia_op",
      categoria: "processo",
      titulo: { pt: "Aderência ao Plano de Produção da OP", en: "PO Plan Adherence" },
      sigla: "AD-OP",
      metaPadrao: ">= 90.0%",
      unidade: "%",
      formula: "Aderência à OP (%) = (Medidores Aprovados Acumulados / Tamanho Nominal do Lote da OP) × 100",
      descricaoRegra: {
        pt: "Acompanhamento do progresso físico de conclusão da Ordem de Produção frente ao lote total cadastrado.",
        en: "Physical completion progress of Production Order against total lot size."
      },
      variaveisUtilizadas: [
        { nome: "Aprovados Acumulados", significado: { pt: "Total aprovado da OP até o momento.", en: "Total approved for PO to date." } },
        { nome: "Lote Nominal OP", significado: { pt: "Tamanho total cadastrado da OP.", en: "Registered total lot size." } }
      ],
      exemploPratico: {
        cenario: { pt: "OP 45052 possui lote de 3.000 unidades. Foram aprovados 204 medidores no primeiro dia.", en: "OP 45052 has 3,000 units. 204 meters were approved on day 1." },
        calculoPassoAPasso: [
          "Aderência = (204 / 3.000) × 100 = 6.8% do lote concluído"
        ],
        resultado: "Aderência = 6.8% do lote total (204 / 3.000 un)"
      }
    },
    {
      id: "mtbf",
      categoria: "manutencao",
      titulo: { pt: "MTBF – Tempo Médio Entre Falhas", en: "MTBF – Mean Time Between Failures" },
      sigla: "MTBF",
      metaPadrao: ">= 180 min",
      unidade: "minutos",
      formula: "MTBF (min) = Tempo Operacional Produzido / Número de Ocorrências de Falhas Não Programadas",
      descricaoRegra: {
        pt: "Indicador fundamental de confiabilidade que mede o intervalo médio em que a bancada operou perfeitamente sem falhas.",
        en: "Reliability metric measuring average operating time between unexpected failures."
      },
      variaveisUtilizadas: [
        { nome: "Tempo Operacional (Tprod)", significado: { pt: "Tempo líquido produzido (ex: 1.079 min).", en: "Net produced operating time." } },
        { nome: "Número de Falhas", significado: { pt: "Quantidade de paradas não programadas registradas (ex: 3 paradas).", en: "Number of unplanned stoppage events." } }
      ],
      exemploPratico: {
        cenario: { pt: "Bancada 4 operou 1.079 minutos no dia e sofreu 3 paradas não programadas (6, 1 e 12 minutos).", en: "Bench 4 operated 1,079 minutes and had 3 unplanned stops (6, 1, 12 min)." },
        calculoPassoAPasso: [
          "MTBF = 1.079 min / 3 falhas = 359.67 minutos"
        ],
        resultado: "MTBF = 359.7 minutos (~6.0 horas contínuas entre falhas)"
      }
    },
    {
      id: "mttr",
      categoria: "manutencao",
      titulo: { pt: "MTTR – Tempo Médio para Reparo", en: "MTTR – Mean Time to Repair" },
      sigla: "MTTR",
      metaPadrao: "<= 15 min",
      unidade: "minutos",
      formula: "MTTR (min) = Tempo Total Parado Não Programado / Número de Intervenções Corretivas",
      descricaoRegra: {
        pt: "Mede a rapidez e manutenibilidade da equipe técnica para restabelecer a operação normal da bancada após uma quebra.",
        en: "Measures maintainability and maintenance team response speed to restore bench operations."
      },
      variaveisUtilizadas: [
        { nome: "Tempo Parado", significado: { pt: "Minutos parados não programados (ex: 19 min).", en: "Unplanned downtime minutes." } },
        { nome: "Intervenções", significado: { pt: "Quantidade de consertos/ajustes realizados (ex: 3).", en: "Repair count." } }
      ],
      exemploPratico: {
        cenario: { pt: "Total de 19 minutos parados distribuídos em 3 ocorrências.", en: "19 minutes total downtime across 3 events." },
        calculoPassoAPasso: [
          "MTTR = 19 min / 3 intervenções = 6.33 minutos"
        ],
        resultado: "MTTR = 6.3 minutos por reparo (Excelente agilidade, meta <= 15 min)"
      }
    },
    {
      id: "disponibilidade_tecnica",
      categoria: "manutencao",
      titulo: { pt: "Disponibilidade Técnica dos Equipamentos", en: "Technical Machine Availability" },
      sigla: "DT",
      metaPadrao: ">= 96.0%",
      unidade: "%",
      formula: "DT (%) = [Tempo Operacional / (Tempo Operacional + Tempo de Manutenção Corretiva)] × 100",
      descricaoRegra: {
        pt: "Mede a integridade intrínseca da máquina, desconsiderando paradas organizacionais e focando exclusivamente em panes mecânicas/elétricas.",
        en: "Measures technical hardware uptime excluding organizational delays, focusing on mechanical/electrical health."
      },
      variaveisUtilizadas: [
        { nome: "Tempo Operacional", significado: { pt: "Minutos de ensaio real.", en: "Actual testing minutes." } },
        { nome: "Tempo Manutenção", significado: { pt: "Minutos de bancada em conserto.", en: "Minutes spent on bench repairs." } }
      ],
      exemploPratico: {
        cenario: { pt: "Tempo operacional de 1.079 min com 19 min de reparos técnicos.", en: "1,079 min operating time with 19 min technical repair." },
        calculoPassoAPasso: [
          "DT = [1.079 / (1.079 + 19)] × 100 = (1.079 / 1.098) × 100 = 98.27%"
        ],
        resultado: "Disponibilidade Técnica = 98.3%"
      }
    },
    {
      id: "paradas_pareto",
      categoria: "manutencao",
      titulo: { pt: "Estratificação de Paradas (Pareto WCM)", en: "Stoppage Breakdown (WCM Pareto)" },
      sigla: "PARADAS",
      metaPadrao: "100% categorizado",
      unidade: "minutos",
      formula: "Soma e ranking decrescente dos minutos de inatividade por categoria WCM",
      descricaoRegra: {
        pt: "Classificação sistemática de todas as perdas de tempo por causa-raiz: Setup, Manutenção Mecânica/Elétrica, Ajuste de Parâmetros, Falta de Material, Inspeção NQA.",
        en: "Systematic root cause categorization of all downtime minutes: Setup, Mechanical/Electrical, Parameter Adjustment, Material Shortage, AQL Audit."
      },
      variaveisUtilizadas: [
        { nome: "Minutos por Motivo", significado: { pt: "Tempo acumulado por justificativa.", en: "Cumulative downtime per reason." } }
      ],
      exemploPratico: {
        cenario: { pt: "No dia 26/11/2026, foram registrados 19 minutos de parada distribuídos em gaps entre bateladas.", en: "On 26/11/2026, 19 downtime minutes were logged across batch gaps." },
        calculoPassoAPasso: [
          "1. Ajuste de Parâmetros / Troca de Lote: 19 minutos (100%)",
          "2. Demais categorias: 0 minutos"
        ],
        resultado: "19 minutos totais de parada (100% estratificado)"
      }
    }
  ] as IndicadorCalculoDoc[]
};

