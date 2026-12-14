import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Gauge,
  Activity,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Timer,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  Download,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Box,
  Clock,
  Filter,
  RefreshCw,
  SlidersHorizontal,
  ShieldCheck,
  Zap,
  PackageCheck,
  FileSpreadsheet,
  FileText,
  X
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  LineChart,
  Line,
  AreaChart,
  Area
} from "recharts";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";

// Paleta de cores corporativa e profissional para o OEE (Harmonizada com a identidade Zenner)
const OEE_COLORS = {
  oee: "#0099e6",              // Azul Oficial Zenner
  disponibilidade: "#0284c7",  // Azul Oceano Zenner
  performance: "#2563eb",      // Azul Royal Corporativo
  qualidade: "#10b981",        // Verde Esmeralda Discreto
  parada: "#0099e6",           // Azul Oficial Zenner
  refugo: "#38bdf8",           // Ciano Claro
  neutro: "#334155",           // Slate Escuro
  // Paleta corporativa monocromática para gráficos de pizza e distribuições
  piePalette: [
    "#0099e6", // Azul Zenner Oficial
    "#38bdf8", // Ciano Claro
    "#0284c7", // Azul Primário Zenner
    "#0ea5e9", // Sky Blue
    "#2563eb", // Azul Royal
    "#14b8a6", // Teal Corporativo
    "#64748b"  // Slate Neutro
  ]
};

const getOeeBadgeColor = (val: number) => {
  if (val >= 65) return "text-emerald-400 bg-emerald-950/40 border-emerald-500/30";
  if (val >= 55) return "text-sky-300 bg-sky-950/40 border-sky-500/30";
  return "text-rose-300 bg-rose-950/40 border-rose-500/30";
};

const getGaugeColor = (val: number) => {
  if (val >= 65) return "#10b981"; // Verde Conforme (Meta >= 65%)
  if (val >= 50) return "#0284c7"; // Azul Zenner Intermediário
  return "#f87171";                // Vermelho Suave Abaixo da Meta
};

export interface OeeDashboardViewProps {
  embedded?: boolean;
  periodMode?: "day" | "month" | "year";
  selectedDate?: string;
  selectedMonth?: string;
  selectedYear?: string;
  selectedBancada?: string;
  selectedTurno?: string;
  selectedOp?: string;
  selectedTipo?: string;
  onSelectOp?: (op: string) => void;
  onSelectTipo?: (tipo: string) => void;
}

export function OeeDashboardView({
  embedded = false,
  periodMode: propPeriodMode,
  selectedDate: propSelectedDate,
  selectedMonth: propSelectedMonth,
  selectedYear: propSelectedYear,
  selectedBancada: propSelectedBancada,
  selectedTurno: propSelectedTurno,
  selectedOp: propSelectedOp,
  selectedTipo: propSelectedTipo,
  onSelectOp,
  onSelectTipo
}: OeeDashboardViewProps) {
  const { language } = useLanguage();
  const isEnglish = language === 'en';

  // Filtros locais (utilizados caso props não sejam passadas)
  const [localPeriodMode, setLocalPeriodMode] = useState<"day" | "month" | "year">("day");
  const [localSelectedDate, setLocalSelectedDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [localSelectedMonth, setLocalSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 7);
  });
  const [localSelectedYear, setLocalSelectedYear] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 4);
  });
  const [localSelectedBancada, setLocalSelectedBancada] = useState<string>("all");
  const [localSelectedTurno, setLocalSelectedTurno] = useState<string>("all");
  const [localSelectedOp, setLocalSelectedOp] = useState<string>("all");
  const [localSelectedTipo, setLocalSelectedTipo] = useState<string>("normal");

  // Valores efetivos (prop ou local)
  const periodMode = propPeriodMode ?? localPeriodMode;
  const setPeriodMode = setLocalPeriodMode;

  const selectedDate = propSelectedDate ?? localSelectedDate;
  const setSelectedDate = setLocalSelectedDate;

  const selectedMonth = propSelectedMonth ?? localSelectedMonth;
  const setSelectedMonth = setLocalSelectedMonth;

  const selectedYear = propSelectedYear ?? localSelectedYear;
  const setSelectedYear = setLocalSelectedYear;

  const selectedBancada = propSelectedBancada ?? localSelectedBancada;
  const setSelectedBancada = setLocalSelectedBancada;

  const selectedTurno = propSelectedTurno ?? localSelectedTurno;
  const setSelectedTurno = setLocalSelectedTurno;

  const selectedOp = propSelectedOp ?? localSelectedOp;
  const setSelectedOp = (val: string) => {
    if (onSelectOp) onSelectOp(val);
    else setLocalSelectedOp(val);
  };

  const selectedTipo = propSelectedTipo ?? localSelectedTipo;
  const setSelectedTipo = (val: string) => {
    if (onSelectTipo) onSelectTipo(val);
    else setLocalSelectedTipo(val);
  };

  const [activeTab, setActiveTab] = useState<string>("centros");
  const [chartMode, setChartMode] = useState<"donut" | "bar">("donut");

  // Fetch dados do OEE da API
  const { data: oeeData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["oee_dashboard", periodMode, selectedDate, selectedMonth, selectedYear, selectedBancada, selectedTurno, selectedOp, selectedTipo],
    queryFn: async () => {
      let url = `/api/oee?period=${periodMode}&bancada_id=${encodeURIComponent(selectedBancada)}&turno=${selectedTurno}&op=${encodeURIComponent(selectedOp)}&tipo=${selectedTipo}`;
      if (periodMode === 'day') url += `&date=${selectedDate}`;
      else if (periodMode === 'month') url += `&month=${selectedMonth}`;
      else if (periodMode === 'year') url += `&year=${selectedYear}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(isEnglish ? "Error loading OEE data" : "Erro ao carregar dados do OEE");
      return res.json();
    },
    staleTime: 60000,
    refetchInterval: 120000
  });

  const inspecaoResumo = oeeData?.inspecaoResumo || null;

  const kpis = oeeData?.kpis || {
    oee: 0,
    disponibilidade: 0,
    performance: 0,
    qualidade: 0,
    totalProduzido: 0,
    totalAprovados: 0,
    totalRefugo: 0,
    tempoBrutoMin: 0,
    tempoBrutoFormatado: "00:00:00",
    tempoPlanejadoMin: 0,
    tempoPlanejadoFormatado: "00:00:00",
    tempoParadaProgramadaMin: 0,
    tempoParadaProgramadaFormatado: "00:00:00",
    tempoParadaNaoProgramadaMin: 0,
    tempoParadaNaoProgramadaFormatado: "00:00:00",
    tempoProduzidoMin: 0,
    tempoOperacionalFormatado: "00:00:00",
    tempoParadoMin: 0,
    tempoParadoFormatado: "00:00:00",
    tempoInspecaoProgramadaMin: 0,
    tempoInspecaoProgramadaFormatado: "00:00:00"
  };

  const opsList: Array<{ op_num: string; descricao: string; total_medidores: number }> = oeeData?.opsList || [];
  const selectedOpInfo = oeeData?.selectedOpInfo || null;

  const centros = oeeData?.porCentroTrabalho || [];
  const porHora = oeeData?.porHora || [];
  const porTurno = oeeData?.porTurno || [];
  const porHoraDetalhe = oeeData?.porHoraDetalhe || [];
  const motivosParada = oeeData?.motivosParada || [];
  const motivosRefugo = oeeData?.motivosRefugo || [];
  const turnosVigentes: Array<{
    key: string;
    nome: string;
    label: string;
    tag: string;
    hora_inicio: string;
    hora_fim: string;
    duracaoMin: number;
    duracaoFormatada: string;
    effective_date: string;
  }> = oeeData?.turnosVigentes || [];
  const effectiveDateTurnos: string = oeeData?.effectiveDateTurnos || '';

  // Flag de visualização de tempos: 'hhmmss' ou 'minutos'
  const [timeFormat, setTimeFormat] = useState<'hhmmss' | 'minutos'>(() => {
    return (localStorage.getItem('zenner_oee_time_format') as 'hhmmss' | 'minutos') || 'hhmmss';
  });

  const handleTimeFormatChange = (fmt: 'hhmmss' | 'minutos') => {
    setTimeFormat(fmt);
    localStorage.setItem('zenner_oee_time_format', fmt);
  };

  const formatTime = (timeStr: string | null | undefined, minutesVal?: number) => {
    if (!timeStr && minutesVal === undefined) return timeFormat === 'minutos' ? '0 min' : '00:00:00';
    if (timeFormat === 'minutos') {
      if (minutesVal !== undefined && minutesVal !== null && !isNaN(minutesVal)) {
        return `${Math.round(minutesVal)} min`;
      }
      if (timeStr && timeStr.includes(':')) {
        const parts = timeStr.split(':');
        const h = parseInt(parts[0], 10) || 0;
        const m = parseInt(parts[1], 10) || 0;
        const s = parseInt(parts[2], 10) || 0;
        return `${Math.round(h * 60 + m + s / 60)} min`;
      }
      return `${Math.round(parseFloat(String(timeStr)) || 0)} min`;
    } else {
      if (timeStr && timeStr.includes(':')) {
        const parts = timeStr.split(':');
        if (parts.length === 2) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
        return timeStr;
      }
      const mins = minutesVal !== undefined ? minutesVal : (parseFloat(String(timeStr)) || 0);
      const h = Math.floor(Math.max(0, mins) / 60);
      const m = Math.floor(Math.max(0, mins) % 60);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
    }
  };

  // Navegação de dias
  const handleDayShift = (days: number) => {
    const cur = new Date(selectedDate + "T12:00:00");
    cur.setDate(cur.getDate() + days);
    setSelectedDate(cur.toISOString().slice(0, 10));
  };

  // Navegação de meses
  const handleMonthShift = (months: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + months, 1);
    const newY = d.getFullYear();
    const newM = String(d.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${newY}-${newM}`);
  };

  // Navegação de anos
  const handleYearShift = (years: number) => {
    const y = parseInt(selectedYear, 10) + years;
    setSelectedYear(String(y));
  };

  // Exportação CSV do relatório
  const exportCSV = (tipo: 'turno' | 'hora') => {
    const rows = tipo === 'turno' ? porTurno : porHoraDetalhe;
    if (!rows || rows.length === 0) {
      toast.warning(isEnglish ? "No data to export" : "Nenhum dado para exportar");
      return;
    }

    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(";"),
      ...rows.map((row: any) => headers.map(h => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(";"))
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const periodFileLabel = periodMode === 'day' ? selectedDate : periodMode === 'month' ? selectedMonth : selectedYear;
    link.setAttribute("download", `OEE_Relatorio_${tipo}_${periodFileLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(isEnglish ? "CSV exported successfully!" : "Relatório CSV exportado com sucesso!");
  };

  // Dados para Donut geral de componentes OEE
  const donutComponentesData = [
    { name: isEnglish ? "Availability" : "Disponibilidade", value: kpis.disponibilidade, fill: OEE_COLORS.disponibilidade },
    { name: isEnglish ? "Performance" : "Performance", value: kpis.performance, fill: OEE_COLORS.performance },
    { name: isEnglish ? "Quality" : "Qualidade", value: kpis.qualidade, fill: OEE_COLORS.qualidade }
  ];

  return (
    <div className={`space-y-5 ${embedded ? 'w-full' : 'p-4 md:p-6 max-w-[1600px] mx-auto'} animate-in fade-in duration-300`}>

      {/* =========================================================================
            HEADER & FILTROS (EXIBIDO APENAS NO MODO STANDALONE, OCULTO QUANDO EMBEDDED)
           ========================================================================= */}
      {!embedded && (
        <div data-tour="oee-header" className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-border/60 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/20">
                <Gauge className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    OEE • {isEnglish ? "Overall Equipment Effectiveness" : "Eficiência Global"}
                  </h1>
                  <Badge variant="outline" className="border-border bg-secondary/60 text-muted-foreground text-[10px] font-mono uppercase tracking-wider">
                    TPM / Indústria 4.0
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isEnglish
                    ? `Real-time metrics for Test Benches & Packaging. Period: ${oeeData?.periodDisplayLabel || selectedDate}`
                    : `Indicadores de Disponibilidade, Performance e Qualidade. Período: ${oeeData?.periodDisplayLabel || selectedDate}`}
                </p>
              </div>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="flex flex-wrap items-center gap-2.5 bg-card/60 p-2 rounded-xl border border-border/70 backdrop-blur-sm">
            {/* Seletor de Modo: Dia / Mês / Ano */}
            <div className="flex items-center bg-secondary/70 p-0.5 rounded-lg border border-border/60">
              <Button
                variant="ghost"
                size="sm"
                className={`h-7 px-2.5 text-xs font-semibold rounded-md transition-all ${periodMode === 'day'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-transparent'
                  }`}
                onClick={() => setPeriodMode('day')}
              >
                {isEnglish ? "Day" : "Dia"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={`h-7 px-2.5 text-xs font-semibold rounded-md transition-all ${periodMode === 'month'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-transparent'
                  }`}
                onClick={() => setPeriodMode('month')}
              >
                {isEnglish ? "Month" : "Mês"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={`h-7 px-2.5 text-xs font-semibold rounded-md transition-all ${periodMode === 'year'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-transparent'
                  }`}
                onClick={() => setPeriodMode('year')}
              >
                {isEnglish ? "Year" : "Ano"}
              </Button>
            </div>

            {/* Navegador de Data / Mês / Ano */}
            <div className="flex items-center gap-1 bg-background/60 rounded-lg p-1 border border-border/60">
              {periodMode === 'day' && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleDayShift(-1)}
                    title="Dia anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="h-7 border-0 bg-transparent text-xs font-semibold px-2 w-[130px] focus-visible:ring-0 text-center"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleDayShift(1)}
                    title="Próximo dia"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-bold"
                    onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
                  >
                    {isEnglish ? "Today" : "Hoje"}
                  </Button>
                </>
              )}

              {periodMode === 'month' && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleMonthShift(-1)}
                    title="Mês anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="h-7 border-0 bg-transparent text-xs font-semibold px-2 w-[185px] sm:w-[195px] focus-visible:ring-0 text-center cursor-pointer"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleMonthShift(1)}
                    title="Próximo mês"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-bold"
                    onClick={() => setSelectedMonth(new Date().toISOString().slice(0, 7))}
                  >
                    {isEnglish ? "This Month" : "Este Mês"}
                  </Button>
                </>
              )}

              {periodMode === 'year' && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleYearShift(-1)}
                    title="Ano anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger className="h-7 border-0 bg-transparent text-xs font-semibold px-2 w-[90px] focus:ring-0 text-center shadow-none">
                      <SelectValue placeholder="Ano" />
                    </SelectTrigger>
                    <SelectContent>
                      {['2027', '2026', '2025', '2024', '2023'].map(y => (
                        <SelectItem key={y} value={y} className="text-xs font-semibold">
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => handleYearShift(1)}
                    title="Próximo ano"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-bold"
                    onClick={() => setSelectedYear(new Date().toISOString().slice(0, 4))}
                  >
                    {isEnglish ? "This Year" : "Este Ano"}
                  </Button>
                </>
              )}
            </div>

            {/* Filtro Centro de Trabalho */}
            <Select value={selectedBancada} onValueChange={setSelectedBancada}>
              <SelectTrigger className="h-9 w-[160px] text-xs bg-background/60 border-border/60 font-medium">
                <SelectValue placeholder="Centro de Trabalho" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isEnglish ? "All Centers" : "Todos os Centros"}</SelectItem>
                <SelectItem value="Bancada 1">Bancada 1</SelectItem>
                <SelectItem value="Bancada 2">Bancada 2</SelectItem>
                <SelectItem value="Bancada 3">Bancada 3</SelectItem>
                <SelectItem value="Bancada 4">Bancada 4</SelectItem>
                <SelectItem value="Embalagem">{isEnglish ? "Packaging" : "Embalagem"}</SelectItem>
              </SelectContent>
            </Select>

            {/* Filtro Turno */}
            <Select value={selectedTurno} onValueChange={setSelectedTurno}>
              <SelectTrigger className="h-9 w-[170px] text-xs bg-background/60 border-border/60 font-medium">
                <SelectValue placeholder="Turno" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isEnglish ? "All Shifts" : "Todos os Turnos"}</SelectItem>
                {turnosVigentes && turnosVigentes.length > 0 ? (
                  turnosVigentes.map(t => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label} ({t.hora_inicio}-{t.hora_fim})
                    </SelectItem>
                  ))
                ) : (
                  <>
                    <SelectItem value="t1">1º Turno (05:42-15:00)</SelectItem>
                    <SelectItem value="t2">2º Turno (15:00-23:59)</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>

            {/* Filtro OP (Ordem de Produção) */}
            <Select value={selectedOp} onValueChange={setSelectedOp}>
              <SelectTrigger className="h-9 w-[180px] text-xs bg-background/60 border-border/60 font-medium">
                <div className="flex items-center gap-1.5 truncate">
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="truncate">
                    {selectedOp === 'all'
                      ? (isEnglish ? "All OPs" : "Todas as OPs")
                      : `OP ${selectedOp}`}
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent className="max-h-[320px]">
                <SelectItem value="all">
                  <span className="font-semibold">{isEnglish ? "All Production Orders" : "Todas as OPs (Geral)"}</span>
                </SelectItem>
                {opsList.map((op) => (
                  <SelectItem key={op.op_num} value={String(op.op_num)}>
                    <div className="flex flex-col text-left py-0.5 max-w-[260px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-foreground font-mono">OP {op.op_num}</span>
                        <span className="text-[10px] text-muted-foreground font-mono">({op.total_medidores} un)</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground truncate">
                        {op.descricao}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Filtro Tipo de Ensaio (Normal / Inspeções -I) */}
            <Select value={selectedTipo} onValueChange={setSelectedTipo}>
              <SelectTrigger className="h-9 w-[190px] text-xs bg-background/60 border-border/60 font-medium">
                <div className="flex items-center gap-1.5 truncate">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span className="truncate">
                    {selectedTipo === 'normal'
                      ? (isEnglish ? "Commercial Production" : "Produção Comercial")
                      : selectedTipo === 'inspecao'
                        ? (isEnglish ? "Inspections Only (-I)" : "Apenas Inspeção (-I)")
                        : (isEnglish ? "All Tests Combined" : "Todos os Ensaios")}
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">
                  <div className="flex flex-col py-0.5">
                    <span className="font-semibold text-xs">{isEnglish ? "Commercial Production" : "Produção Comercial (Normal)"}</span>
                    <span className="text-[10px] text-muted-foreground">{isEnglish ? "Inspections counted as Planned Stop (TPM)" : "Inspeções contam como Parada Programada (TPM)"}</span>
                  </div>
                </SelectItem>
                <SelectItem value="todos">
                  <div className="flex flex-col py-0.5">
                    <span className="font-semibold text-xs">{isEnglish ? "All Tests (Combined)" : "Todos os Ensaios (Consolidado)"}</span>
                    <span className="text-[10px] text-muted-foreground">{isEnglish ? "Includes both regular & audit tests" : "Inclui produtos normais e auditorias"}</span>
                  </div>
                </SelectItem>
                <SelectItem value="inspecao">
                  <div className="flex flex-col py-0.5">
                    <span className="font-semibold text-xs">{isEnglish ? "Quality Inspections Only (-I)" : "Apenas Ensaios de Inspeção (-I)"}</span>
                    <span className="text-[10px] text-muted-foreground">{isEnglish ? "Only NQA / batch quality audits" : "Apenas auditorias de lote e amostragens"}</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>

            {/* Atualizar */}
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 border-border/60 text-muted-foreground hover:text-primary hover:bg-primary/10"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Recarregar dados"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin text-primary' : ''}`} />
            </Button>
          </div>
        </div>
      )}

      {/* Banner de OP Ativa */}
      {selectedOp !== 'all' && selectedOpInfo && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-primary/10 border border-primary/30 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20 text-primary border border-primary/30">
              <FileText className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold font-mono text-sm text-foreground">
                  OP {selectedOpInfo.op_num}
                </span>
                <Badge variant="outline" className="border-primary/40 bg-primary/20 text-primary text-[10px] font-mono">
                  Lote Cadastrado: {selectedOpInfo.total_medidores} un
                </Badge>
                <Badge variant="outline" className="border-border bg-muted/60 text-muted-foreground text-[10px] font-mono">
                  Ensaiados: {kpis.totalProduzido} un ({Math.min(100, (kpis.totalProduzido / Math.max(1, selectedOpInfo.total_medidores)) * 100).toFixed(1)}% do lote)
                </Badge>
                {kpis.tempoParadaProgramadaMin > 0 && (
                  <Badge variant="outline" className="border-sky-500/40 bg-sky-500/10 text-sky-400 text-[10px] font-mono">
                    Inspeção NQA Programada: {kpis.tempoParadaProgramadaFormatado}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate max-w-[900px]">
                {selectedOpInfo.descricao}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1.5 self-start sm:self-auto"
            onClick={() => setSelectedOp("all")}
          >
            <X className="h-3.5 w-3.5" />
            {isEnglish ? "Clear OP Filter" : "Remover Filtro"}
          </Button>
        </div>
      )}

      {/* Banner de Ensaios de Inspeção e Auditoria de Qualidade (-I) Detectados */}
      {inspecaoResumo?.detectada && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-gradient-to-r from-sky-950/40 via-card/70 to-card/70 border border-sky-500/40 shadow-sm animate-in fade-in duration-300">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 shrink-0">
              <ShieldCheck className="h-6 w-6 text-sky-400" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                  {isEnglish ? "Quality Inspection Runs Detected (-I)" : "Ensaios de Inspeção / Auditoria de Qualidade (-I) Detectados"}
                </span>
                <Badge variant="outline" className="border-sky-500/40 bg-sky-500/20 text-sky-300 text-xs font-mono font-bold">
                  {inspecaoResumo.totalMedidores} medidores • {inspecaoResumo.totalBateladas} bateladas
                </Badge>
                <Badge variant="outline" className="border-border bg-muted/60 text-muted-foreground text-xs font-mono font-medium">
                  Tempo Dedicado: <strong className="text-foreground ml-1">{inspecaoResumo.tempoTotalFormatado}</strong>
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>{isEnglish ? "Benches affected:" : "Ocupação nos postos:"}</span>
                {inspecaoResumo.bancadas.map((b: any) => (
                  <span key={b.nome} className="font-mono text-[11px] text-foreground bg-secondary/60 px-2 py-0.5 rounded border border-border/60">
                    <strong>{b.nome}:</strong> {b.qtd} un ({b.tempoFormatado})
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-sky-300/90 pt-0.5">
                💡 {isEnglish
                  ? `In TPM standards, these ${inspecaoResumo.tempoTotalFormatado} were classified as Planned Downtime, protecting line Availability without unfairly penalizing production.`
                  : `Pela norma TPM, estas ${inspecaoResumo.tempoTotalFormatado} foram debitadas como Parada Programada de Qualidade (NQA), protegendo a Disponibilidade operacional das bancadas.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto shrink-0">
            <Badge variant="secondary" className="text-xs font-mono py-1 px-2.5 border border-border">
              {isEnglish ? "Total Tested:" : "Total Ensaiado:"} {inspecaoResumo.totalGeral} un ({inspecaoResumo.totalNormal} normal + {inspecaoResumo.totalMedidores} insp.)
            </Badge>
          </div>
        </div>
      )}

      {/* =========================================================================
            INFORMAÇÕES DOS TURNOS VIGENTES & SELETOR DE UNIDADE (HH:MM:SS / MINUTOS)
           ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-card/60 border border-border/60 text-xs shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
            {isEnglish ? "Configured Shifts:" : "Horários dos Turnos (Configuração Ativa):"}
          </span>
          {turnosVigentes && turnosVigentes.length > 0 ? (
            turnosVigentes.map((t) => (
              <Badge
                key={t.key}
                variant="outline"
                className={`font-mono text-[11px] transition-all ${selectedTurno === t.key
                    ? 'border-primary bg-primary/20 text-primary font-bold shadow-sm'
                    : 'border-border/80 bg-background/50 text-foreground'
                  }`}
              >
                {t.label}: {t.hora_inicio} às {t.hora_fim} ({formatTime(t.duracaoFormatada, t.duracaoMin)})
              </Badge>
            ))
          ) : (
            <>
              <Badge variant="outline" className={`font-mono text-[11px] ${selectedTurno === 't1' ? 'border-primary bg-primary/20 text-primary font-bold' : 'border-border/80 bg-background/50 text-foreground'}`}>
                1º Turno: 05:42 às 15:00 ({formatTime("09:18:00", 558)})
              </Badge>
              <Badge variant="outline" className={`font-mono text-[11px] ${selectedTurno === 't2' ? 'border-primary bg-primary/20 text-primary font-bold' : 'border-border/80 bg-background/50 text-foreground'}`}>
                2º Turno: 15:00 às 23:59 ({formatTime("09:00:00", 540)})
              </Badge>
            </>
          )}
          {effectiveDateTurnos && (
            <span className="text-[10px] text-muted-foreground font-mono">
              (vigência desde: {effectiveDateTurnos.split('-').reverse().join('/')})
            </span>
          )}
        </div>

        {/* Seletor de Formato de Tempo (HH:MM:SS ou Minutos) */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="text-[11px] text-muted-foreground font-medium">
            {isEnglish ? "Unit:" : "Exibir tempos em:"}
          </span>
          <div className="flex items-center bg-background/80 p-0.5 rounded-lg border border-border/70">
            <button
              type="button"
              onClick={() => handleTimeFormatChange('hhmmss')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded transition-all ${timeFormat === 'hhmmss'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
                }`}
              title="Exibir tempos em formato horas:minutos:segundos (ex: 02:30:00)"
            >
              HH:MM:SS
            </button>
            <button
              type="button"
              onClick={() => handleTimeFormatChange('minutos')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded transition-all ${timeFormat === 'minutos'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
                }`}
              title="Exibir tempos em minutos corridos (ex: 150 min)"
            >
              Minutos
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
            TOP KPI CARDS (OEE, DISPONIBILIDADE, PERFORMANCE, QUALIDADE)
           ========================================================================= */}
      <div data-tour="oee-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* OEE GERAL */}
        <Card className="bg-card/80 border-border/80 shadow-sm hover:border-primary/40 transition-all">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Gauge className="h-4 w-4 text-primary" />
                OEE Geral
              </span>
              <Badge variant="outline" className={`font-mono text-[11px] font-medium ${getOeeBadgeColor(kpis.oee)}`}>
                {kpis.oee >= 85 ? (isEnglish ? "World Class" : "Classe Mundial") : kpis.oee >= 65 ? (isEnglish ? "On Target" : "Na Meta") : (isEnglish ? "Below Target" : "Abaixo da Meta")}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight font-mono">
                {kpis.oee.toFixed(1)}%
              </span>
              <span className="text-[11px] text-muted-foreground">
                {isEnglish ? "Target:" : "Meta:"} <strong className="text-foreground">65.0%</strong>
              </span>
            </div>
            <Progress value={kpis.oee} className="h-1.5 bg-muted" indicatorClassName="bg-primary" />
            <p className="text-[10px] text-muted-foreground pt-0.5">
              {isEnglish ? "Disp." : "Disp."} {kpis.disponibilidade.toFixed(1)}% × Perf. {kpis.performance.toFixed(1)}% × Qual. {kpis.qualidade.toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        {/* DISPONIBILIDADE */}
        <Card className="bg-card/80 border-border/80 shadow-sm hover:border-border transition-all">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-primary/80" />
                {isEnglish ? "Availability" : "Disponibilidade"}
              </span>
              <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground font-mono text-[10px]">
                {formatTime(kpis.tempoParadoFormatado, kpis.tempoParadoMin)} {kpis.isMultiCenter ? (isEnglish ? "avg stop" : "médio/posto") : (isEnglish ? "stopped" : "parado")}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight font-mono">
                {kpis.disponibilidade.toFixed(1)}%
              </span>
              <span className="text-[11px] text-muted-foreground">
                Meta: <strong className="text-foreground">90.0%</strong>
              </span>
            </div>
            <Progress value={kpis.disponibilidade} className="h-1.5 bg-muted" indicatorClassName="bg-primary/80" />
            <div className="flex flex-col gap-1 pt-0.5 text-[10px] text-muted-foreground">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{isEnglish ? "Planned Stop (NQA -I):" : "Parada Programada (NQA -I):"}</span>
                <div className="flex items-center gap-1">
                  <span className="text-sky-300 font-mono font-medium">{formatTime(kpis.tempoParadaProgramadaFormatado, kpis.tempoParadaProgramadaMin)}</span>
                  {kpis.isMultiCenter && (
                    <span className="text-[9px] text-muted-foreground font-mono">({formatTime(kpis.tempoParadaProgramadaTotalFormatado, kpis.tempoParadaProgramadaTotalMin)} total)</span>
                  )}
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">{isEnglish ? "Unplanned Stop:" : "Parada Não Programada:"}</span>
                <div className="flex items-center gap-1">
                  <span className="text-rose-400 font-mono font-medium">{formatTime(kpis.tempoParadaNaoProgramadaFormatado, kpis.tempoParadaNaoProgramadaMin)}</span>
                  {kpis.isMultiCenter && (
                    <span className="text-[9px] text-muted-foreground font-mono">({formatTime(kpis.tempoParadaNaoProgramadaTotalFormatado, kpis.tempoParadaNaoProgramadaTotalMin)} total)</span>
                  )}
                </div>
              </div>
              {kpis.isMultiCenter && (
                <div className="text-[9px] text-muted-foreground border-t border-border/40 pt-1 flex justify-between items-center">
                  <span>{isEnglish ? `Accumulated (${kpis.numCentrosAtivos} benches):` : `Acumulado ${kpis.numCentrosAtivos} bancadas:`}</span>
                  <span className="font-mono font-semibold text-foreground">{kpis.horasMaquinaParadasTotal} h-máquina</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* PERFORMANCE */}
        <Card className="bg-card/80 border-border/80 shadow-sm hover:border-border transition-all">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-sky-400" />
                Performance
              </span>
              <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground font-mono text-[10px]">
                {kpis.totalProduzido} {isEnglish ? "units" : "comerciais"}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight font-mono">
                {kpis.performance.toFixed(1)}%
              </span>
              <span className="text-[11px] text-muted-foreground">
                Meta: <strong className="text-foreground">95.0%</strong>
              </span>
            </div>
            <Progress value={kpis.performance} className="h-1.5 bg-muted" indicatorClassName="bg-sky-500" />
            <p className="text-[10px] text-muted-foreground pt-0.5">
              {isEnglish ? "Real Output vs Standard Speed" : "Ritmo de Produção vs Velocidade Teórica Padrão"}
              {inspecaoResumo?.detectada && ` • ${inspecaoResumo.totalMedidores} inspecionados`}
            </p>
          </CardContent>
        </Card>

        {/* QUALIDADE */}
        <Card className="bg-card/80 border-border/80 shadow-sm hover:border-border transition-all">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {isEnglish ? "Quality (Yield)" : "Qualidade"}
              </span>
              <Badge variant="outline" className="border-border bg-muted/40 text-muted-foreground font-mono text-[10px]">
                {kpis.totalRefugo} {isEnglish ? "defects" : "rejeitos"}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight font-mono">
                {kpis.qualidade.toFixed(1)}%
              </span>
              <span className="text-[11px] text-muted-foreground">
                Meta: <strong className="text-foreground">98.0%</strong>
              </span>
            </div>
            <Progress value={kpis.qualidade} className="h-1.5 bg-muted" indicatorClassName="bg-emerald-500" />
            <p className="text-[10px] text-muted-foreground pt-0.5">
              {kpis.totalAprovados} {isEnglish ? "passed of" : "aprovados de"} {kpis.totalProduzido} {isEnglish ? "tested" : "ensaiados"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* =========================================================================
            SELETOR DE ABAS DO OEE (5 TELAS COMPLETAS)
           ========================================================================= */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <TabsList data-tour="oee-tabs" className="bg-card/70 border border-border/80 p-1 rounded-xl h-11 flex-wrap">
            <TabsTrigger value="centros" className="text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <Gauge className="h-4 w-4" />
              {isEnglish ? "By Work Center" : "Por Centro de Trabalho"}
            </TabsTrigger>
            <TabsTrigger value="gestao" className="text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <BarChart3 className="h-4 w-4" />
              {isEnglish ? "Management Panel" : "Painel Gestão"}
            </TabsTrigger>
            <TabsTrigger value="operacional" className="text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <Activity className="h-4 w-4" />
              {isEnglish ? "Operational Dashboard" : "Painel Operacional"}
            </TabsTrigger>
            <TabsTrigger value="relatorio_turno" className="text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <Layers className="h-4 w-4" />
              {isEnglish ? "Shift Report" : "Relatório por Turno"}
            </TabsTrigger>
            <TabsTrigger value="relatorio_hora" className="text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2">
              <Clock className="h-4 w-4" />
              {periodMode === 'day'
                ? (isEnglish ? "Hourly Report" : "Relatório por Hora")
                : periodMode === 'month'
                  ? (isEnglish ? "Daily Report" : "Relatório por Dia")
                  : (isEnglish ? "Monthly Report" : "Relatório por Mês")}
            </TabsTrigger>
          </TabsList>

          {(activeTab === "relatorio_turno" || activeTab === "relatorio_hora") && (
            <Button
              variant="outline"
              size="sm"
              className="gradient-primary text-primary-foreground font-semibold gap-1.5 shadow-sm text-xs"
              onClick={() => exportCSV(activeTab === 'relatorio_turno' ? 'turno' : 'hora')}
            >
              <Download className="h-3.5 w-3.5" />
              {isEnglish ? "Export CSV" : "Exportar CSV"}
            </Button>
          )}
        </div>

        <div data-tour="oee-content">
          {/* =========================================================================
                ABA 1: POR CENTRO DE TRABALHO (GAUGES CIRCULARES DONUT - BANCADA 1..4 + EMBALAGEM)
               ========================================================================= */}
          <TabsContent value="centros" className="space-y-4 m-0">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {centros.map((c: any) => {
                const gaugeValue = c.oee;
                const gaugeColor = getGaugeColor(gaugeValue);
                // Dados para o donut gauge
                const donutData = [
                  { name: "OEE", value: gaugeValue, fill: gaugeColor },
                  { name: "Restante", value: Math.max(0, 100 - gaugeValue), fill: "#1e293b" }
                ];

                return (
                  <Card key={c.id} className="bg-card/70 border-border/80 shadow-md hover:border-primary/50 transition-all flex flex-col justify-between">
                    <CardHeader className="p-4 pb-2 border-b border-border/40 flex flex-row items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                          {c.nome}
                        </CardTitle>
                        <CardDescription className="text-[11px] text-muted-foreground">
                          {c.id === 'embalagem' ? (isEnglish ? "Packing Line" : "Linha de Embalagem") : (isEnglish ? "Test Bench" : "Posto de Ensaio")}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={`text-[10px] uppercase font-mono font-bold ${c.status === 'operando'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                          : c.status === 'parada'
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                            : 'border-slate-500/40 bg-slate-500/10 text-slate-400'
                        }`}>
                        {c.status === 'operando' ? (isEnglish ? "Active" : "Operando") : c.status === 'parada' ? (isEnglish ? "Stopped" : "Parada") : (isEnglish ? "Idle" : "Inativo")}
                      </Badge>
                    </CardHeader>

                    {/* Donut Gauge Circular */}
                    <CardContent className="p-4 pt-3 flex flex-col items-center">
                      <div className="relative w-44 h-44 flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              cx="50%"
                              cy="50%"
                              innerRadius={55}
                              outerRadius={75}
                              startAngle={90}
                              endAngle={-270}
                              dataKey="value"
                              stroke="none"
                            >
                              {donutData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-3xl font-black font-mono tracking-tight" style={{ color: gaugeColor }}>
                            {c.oee.toFixed(0)}%
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            OEE
                          </span>
                        </div>
                      </div>

                      {/* 3 Caixas Métricas (Qualidade, Disponibilidade, Performance) */}
                      <div className="grid grid-cols-3 gap-1.5 w-full pt-2">
                        {/* Qualidade */}
                        <div className="bg-muted/40 border border-border/60 rounded-md p-1.5 text-center">
                          <span className="text-xs font-bold text-foreground font-mono block">
                            {c.qualidade.toFixed(0)}%
                          </span>
                          <span className="text-[9px] uppercase font-medium text-muted-foreground tracking-wider block">
                            {isEnglish ? "Qual." : "Qualid."}
                          </span>
                        </div>

                        {/* Disponibilidade */}
                        <div className="bg-muted/40 border border-border/60 rounded-md p-1.5 text-center">
                          <span className="text-xs font-bold text-foreground font-mono block">
                            {c.disponibilidade.toFixed(0)}%
                          </span>
                          <span className="text-[9px] uppercase font-medium text-muted-foreground tracking-wider block">
                            {isEnglish ? "Avail." : "Dispon."}
                          </span>
                        </div>

                        {/* Performance */}
                        <div className="bg-muted/40 border border-border/60 rounded-md p-1.5 text-center">
                          <span className="text-xs font-bold text-foreground font-mono block">
                            {c.performance.toFixed(0)}%
                          </span>
                          <span className="text-[9px] uppercase font-medium text-muted-foreground tracking-wider block">
                            {isEnglish ? "Perf." : "Perfor."}
                          </span>
                        </div>
                      </div>

                      {/* Informações de Produção */}
                      <div className="w-full pt-3 mt-3 border-t border-border/40 text-[11px] text-muted-foreground space-y-1">
                        <div className="flex justify-between">
                          <span>{isEnglish ? "Commercial Output:" : "Produção Comercial:"}</span>
                          <strong className="text-foreground font-mono">{c.produzido} un</strong>
                        </div>
                        {c.inspecaoQtd > 0 && (
                          <div className="flex justify-between text-sky-400 font-medium">
                            <span>{isEnglish ? "Inspections (-I):" : "Inspeção NQA (-I):"}</span>
                            <span className="font-mono font-semibold">{c.inspecaoQtd} un ({c.tempoInspecaoMin} min)</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>{isEnglish ? "Downtime:" : "Tempo Parado Total:"}</span>
                          <span className={`font-mono font-medium ${c.tempoParadoMin > 0 ? 'text-rose-400' : 'text-muted-foreground'}`}>{c.tempoParadoMin} min</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{isEnglish ? "Avg Cycle:" : "Ciclo Médio:"}</span>
                          <span className="text-foreground font-mono font-medium">{c.cicloMedioSeg}s</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* =========================================================================
              ABA 2: PAINEL GESTÃO (VISÃO EXECUTIVA GERAL)
             ========================================================================= */}
          <TabsContent value="gestao" className="space-y-4 m-0">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* OEE Geral & Componentes */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between border-b border-border/40">
                  <div>
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                      <PieChartIcon className="h-4 w-4 text-primary" />
                      {isEnglish ? "General OEE & Pillars Breakdown" : "OEE Geral & Decomposição dos Pilares"}
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      {isEnglish ? "Distribution of Availability, Performance and Quality" : "Visão de Disponibilidade, Performance e Qualidade"}
                    </CardDescription>
                  </div>
                  {/* Alternância Pizza / Barra */}
                  <div className="flex items-center gap-1 bg-background/60 p-1 rounded-lg border border-border/60">
                    <Button
                      variant={chartMode === "donut" ? "secondary" : "ghost"}
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold"
                      onClick={() => setChartMode("donut")}
                    >
                      Donut / Pizza
                    </Button>
                    <Button
                      variant={chartMode === "bar" ? "secondary" : "ghost"}
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold"
                      onClick={() => setChartMode("bar")}
                    >
                      Colunas
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="h-[280px] w-full flex items-center justify-center">
                    {chartMode === "donut" ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={donutComponentesData}
                            cx="50%"
                            cy="50%"
                            innerRadius={65}
                            outerRadius={95}
                            paddingAngle={5}
                            dataKey="value"
                            label={(entry: any) => `${entry.name}: ${Number(entry.value || 0).toFixed(1)}%`}
                          >
                            {donutComponentesData.map((entry, index) => (
                              <Cell key={`donut-${index}`} fill={entry.fill} stroke="rgba(0,0,0,0.3)" />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(val: any) => `${Number(val).toFixed(1)}%`} />
                          <Legend verticalAlign="bottom" height={36} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[
                          { name: "OEE", valor: kpis.oee, fill: OEE_COLORS.oee },
                          { name: isEnglish ? "Avail." : "Disponib.", valor: kpis.disponibilidade, fill: OEE_COLORS.disponibilidade },
                          { name: isEnglish ? "Perf." : "Performance", valor: kpis.performance, fill: OEE_COLORS.performance },
                          { name: isEnglish ? "Quality" : "Qualidade", valor: kpis.qualidade, fill: OEE_COLORS.qualidade }
                        ]}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                          <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                          <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} unit="%" />
                          <RechartsTooltip formatter={(val: any) => `${Number(val).toFixed(1)}%`} />
                          <Bar dataKey="valor" radius={[6, 6, 0, 0]} label={{ position: 'top', fill: '#f8fafc', fontSize: 11, formatter: (v: any) => `${v}%` }} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* OEE por Centro de Trabalho (Comparativo) */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    {isEnglish ? "OEE (%) by Work Center" : "OEE (%) por Centro de Trabalho"}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {isEnglish ? "Benchmarking between all stations & packaging" : "Comparativo entre Bancadas 1..4 e Embalagem"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={centros}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                        <XAxis dataKey="nome" stroke="#94a3b8" fontSize={11} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} unit="%" />
                        <RechartsTooltip formatter={(val: any) => `${Number(val).toFixed(1)}%`} />
                        <Legend verticalAlign="bottom" height={36} />
                        <Bar dataKey="oee" name="OEE" fill="#0284c7" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="disponibilidade" name={isEnglish ? "Availability" : "Disponibilidade"} fill="#2563eb" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="performance" name="Performance" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="qualidade" name={isEnglish ? "Quality" : "Qualidade"} fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Refugos por Motivos (Qualidade) */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                    {isEnglish ? "Defects & Rejections by Reason" : "Refugos por Motivo (Não Conformidades)"}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {isEnglish ? "Quality Pareto: Breakdown of failed tests" : "Pareto de Qualidade: motivos de reprovações nos ensaios"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="h-[280px] w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={motivosRefugo}
                          cx="50%"
                          cy="50%"
                          outerRadius={95}
                          innerRadius={45}
                          paddingAngle={3}
                          dataKey="quantidade"
                          nameKey="motivo"
                          label={(entry: any) => `${entry.motivo}: ${entry.quantidade}`}
                        >
                          {motivosRefugo.map((entry: any, index: number) => (
                            <Cell key={`refugo-${index}`} fill={OEE_COLORS.piePalette[index % OEE_COLORS.piePalette.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip />
                        <Legend verticalAlign="bottom" height={36} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Paradas por Motivos (Horas) */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Timer className="h-4 w-4 text-muted-foreground" />
                    {isEnglish ? "Downtime by Reason (Hours)" : "Paradas por Motivos (Horas)"}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {isEnglish ? "Total hours lost by stoppage category" : "Total de horas paradas por categoria de ocorrência"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart layout="vertical" data={motivosParada}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                        <XAxis type="number" stroke="#94a3b8" fontSize={11} unit="h" />
                        <YAxis type="category" dataKey="motivo" stroke="#94a3b8" fontSize={10} width={130} />
                        <RechartsTooltip formatter={(val: any) => `${Number(val).toFixed(1)} horas`} />
                        <Bar dataKey="horas" name={isEnglish ? "Hours" : "Horas"} fill="#0284c7" radius={[0, 4, 4, 0]} label={{ position: 'right', fill: '#f8fafc', fontSize: 10, formatter: (v: any) => `${v}h` }} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

            </div>
          </TabsContent>

          {/* =========================================================================
              ABA 3: PAINEL OPERACIONAL (EVOLUÇÃO HORÁRIA E STATUS DO EQUIPAMENTO)
             ========================================================================= */}
          <TabsContent value="operacional" className="space-y-4 m-0">
            {/* Gráfico de Linhas: OEE por Hora */}
            <Card className="bg-card/70 border-border/80 shadow-md">
              <CardHeader className="p-4 pb-2 border-b border-border/40">
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  {periodMode === 'day'
                    ? (isEnglish ? `OEE by Hour - ${selectedDate}` : `OEE por Hora - ${selectedDate.split('-').reverse().join('/')}`)
                    : periodMode === 'month'
                      ? (isEnglish ? `Daily OEE Evolution - ${oeeData?.periodDisplayLabel || selectedMonth}` : `Evolução Diária do OEE - ${oeeData?.periodDisplayLabel || selectedMonth}`)
                      : (isEnglish ? `Monthly OEE Evolution - ${oeeData?.periodDisplayLabel || selectedYear}` : `Evolução Mensal do OEE - ${oeeData?.periodDisplayLabel || selectedYear}`)}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  {periodMode === 'day'
                    ? (isEnglish ? "Hour-by-hour operational evolution throughout the shifts" : "Evolução do OEE, Disponibilidade, Performance e Qualidade ao longo do dia")
                    : periodMode === 'month'
                      ? (isEnglish ? "Day-by-day operational trend across the month" : "Acompanhamento consolidado do OEE e componentes dia a dia no mês")
                      : (isEnglish ? "Month-by-month operational trend across the year" : "Acompanhamento consolidado do OEE e componentes mês a mês no ano")}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={porHora}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                      <XAxis dataKey="hora" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} unit="%" />
                      <RechartsTooltip formatter={(val: any) => `${Number(val).toFixed(1)}%`} />
                      <Legend verticalAlign="top" height={36} />
                      <Line type="monotone" dataKey="oee" name="OEE" stroke="#38bdf8" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                      <Line type="monotone" dataKey="disponibilidade" name={isEnglish ? "Availability" : "Disponibilidade"} stroke="#0284c7" strokeWidth={2} dot={{ r: 2 }} />
                      <Line type="monotone" dataKey="performance" name="Performance" stroke="#64748b" strokeWidth={2} dot={{ r: 2 }} />
                      <Line type="monotone" dataKey="qualidade" name={isEnglish ? "Quality" : "Qualidade"} stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Status do Equipamento & Pareto */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Tabela Status do Equipamento */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-primary" />
                    {isEnglish ? "Equipment Status Matrix" : "Status do Equipamento"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="text-xs font-bold">{isEnglish ? "Center" : "Centro de Trabalho"}</TableHead>
                        <TableHead className="text-xs font-bold text-center">OEE</TableHead>
                        <TableHead className="text-xs font-bold text-center">{isEnglish ? "Availability" : "Disponibilidade"}</TableHead>
                        <TableHead className="text-xs font-bold text-center">Performance</TableHead>
                        <TableHead className="text-xs font-bold text-center">{isEnglish ? "Quality" : "Qualidade"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {centros.map((c: any) => (
                        <TableRow key={`st-${c.id}`} className="hover:bg-muted/30">
                          <TableCell className="font-semibold text-xs text-foreground py-3">
                            {c.nome}
                          </TableCell>
                          <TableCell className="text-center font-mono font-bold text-xs py-3">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${getOeeBadgeColor(c.oee)}`}>
                              {c.oee.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium py-3">
                            {c.disponibilidade.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium py-3">
                            {c.performance.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium py-3">
                            {c.qualidade.toFixed(1)}%
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Pareto dos Principais Motivos de Parada */}
              <Card className="bg-card/70 border-border/80 shadow-md">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Timer className="h-4 w-4 text-primary" />
                    {isEnglish ? "Pareto of Main Downtime Causes" : "Pareto dos Principais Motivos de Paradas"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-2">
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={motivosParada}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.4} />
                        <XAxis dataKey="motivo" stroke="#94a3b8" fontSize={10} angle={-15} textAnchor="end" height={50} />
                        <YAxis stroke="#94a3b8" fontSize={11} unit="h" />
                        <RechartsTooltip formatter={(val: any) => `${val}h`} />
                        <Bar dataKey="horas" fill="#0284c7" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* =========================================================================
              ABA 4: RELATÓRIO POR TURNO (MATRIZ CONSOLIDADA EXPORTÁVEL)
             ========================================================================= */}
          <TabsContent value="relatorio_turno" className="space-y-4 m-0">
            <Card className="bg-card/70 border-border/80 shadow-md overflow-hidden">
              <CardHeader className="p-4 pb-3 border-b border-border/40 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" />
                    {isEnglish ? "Shift-by-Shift OEE Consolidation" : "Consolidação de OEE por Turno de Trabalho"}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {isEnglish ? "Comprehensive performance, availability, cycle time and units by shift" : "Quadro completo de tempos, ciclos médios e índices de qualidade por turno"}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="text-xs font-bold whitespace-nowrap">{isEnglish ? "Work Center" : "Centro de Trabalho"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Date" : "Data"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Shift" : "Turno"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">OEE</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Avail." : "Disponib."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">Perf.</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Quality" : "Qualidade"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Planned Time" : "Tempo Planejado"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Operating Time" : "Tempo Prod."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Prog. Stop (NQA)" : "Parada Prog. (NQA)"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Unplanned Stop" : "Parada Não Prog."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Avg Cycle" : "Ciclo Médio"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Produced" : "Qtd Prod."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Rejects" : "Qtd Refugo"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {porTurno.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={14} className="text-center py-8 text-muted-foreground text-xs">
                          {isEnglish ? "No records found for the selected date and filters." : "Nenhum registro encontrado para a data e filtros selecionados."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      porTurno.map((row: any, idx: number) => (
                        <TableRow key={`turno-row-${idx}`} className="hover:bg-muted/30">
                          <TableCell className="font-semibold text-xs py-3">{row.centro}</TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground font-mono">{row.dataTurno}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="text-[10px] font-semibold border-border bg-muted/40 text-muted-foreground">
                              {row.turno}º T
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-mono font-bold text-xs">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${getOeeBadgeColor(row.oee)}`}>
                              {row.oee.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.disponibilidade.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.performance.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.qualidade.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">{formatTime(row.tempoPlanejado || row.tempoDisponivel)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground">{formatTime(row.tempoProduzido)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-sky-400 font-medium">{formatTime(row.tempoParadaProgramada || "00:00:00")}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-rose-400 font-medium">{formatTime(row.tempoParadaNaoProgramada || row.tempoParado)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground">{row.cicloMedio}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-semibold">{row.quantidadeProduzida}</TableCell>
                          <TableCell className={`text-center font-mono text-xs ${row.quantidadeRefugada > 0 ? 'text-rose-400 font-semibold' : 'text-muted-foreground'}`}>{row.quantidadeRefugada}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* =========================================================================
              ABA 5: RELATÓRIO POR HORA (DETALHAMENTO HORÁRIO EXPORTÁVEL)
             ========================================================================= */}
          <TabsContent value="relatorio_hora" className="space-y-4 m-0">
            <Card className="bg-card/70 border-border/80 shadow-md overflow-hidden">
              <CardHeader className="p-4 pb-3 border-b border-border/40 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    {periodMode === 'day'
                      ? (isEnglish ? "Hourly Breakdown Report" : "Auditoria e Relatório por Hora")
                      : periodMode === 'month'
                        ? (isEnglish ? "Daily Breakdown Report" : "Auditoria e Relatório Diário")
                        : (isEnglish ? "Monthly Breakdown Report" : "Auditoria e Relatório Mensal")}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {periodMode === 'day'
                      ? (isEnglish ? "Micro-stoppages and yield metrics hour by hour" : "Acompanhamento minucioso de cada hora de trabalho para identificação de gargalos")
                      : periodMode === 'month'
                        ? (isEnglish ? "Operational metrics day by day across the month" : "Acompanhamento diário consolidado para fechamento mensal do OEE")
                        : (isEnglish ? "Operational metrics month by month across the year" : "Acompanhamento mensal consolidado para análise anual do OEE")}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto max-h-[550px] overflow-y-auto">
                <Table>
                  <TableHeader className="bg-muted/50 sticky top-0 z-10">
                    <TableRow>
                      <TableHead className="text-xs font-bold whitespace-nowrap">{isEnglish ? "Center" : "Centro de Trabalho"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Date" : "Data"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">
                        {periodMode === 'day' ? (isEnglish ? "Hour" : "Hora") : periodMode === 'month' ? (isEnglish ? "Day" : "Dia") : (isEnglish ? "Month" : "Mês")}
                      </TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Shift" : "Turno"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">OEE</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Avail." : "Disponib."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">Perf.</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Quality" : "Qualidade"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Planned" : "Tempo Disp."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Operating" : "Tempo Prod."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Downtime" : "Tempo Parado"}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Produced" : "Qtd Prod."}</TableHead>
                      <TableHead className="text-xs font-bold text-center whitespace-nowrap">{isEnglish ? "Rejects" : "Qtd Refugo"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {porHoraDetalhe.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={13} className="text-center py-8 text-muted-foreground text-xs">
                          {isEnglish ? "No records available for this period." : "Nenhum registro disponível para este período."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      porHoraDetalhe.map((row: any, idx: number) => (
                        <TableRow key={`hora-row-${idx}`} className="hover:bg-muted/30">
                          <TableCell className="font-semibold text-xs py-2.5">{row.centro}</TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground font-mono">{row.dataTurno}</TableCell>
                          <TableCell className="text-center font-mono font-semibold text-xs text-foreground">{row.hora}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className="text-[10px] font-semibold border-border bg-muted/40 text-muted-foreground">
                              {row.turno}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-mono font-bold text-xs">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${getOeeBadgeColor(row.oee)}`}>
                              {row.oee.toFixed(1)}%
                            </span>
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.disponibilidade.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.performance.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-medium">{row.qualidade.toFixed(1)}%</TableCell>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">{formatTime(row.tempoDisponivel)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground">{formatTime(row.tempoProduzido)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">{formatTime(row.tempoParado)}</TableCell>
                          <TableCell className="text-center font-mono text-xs text-foreground font-semibold">{row.quantidadeProduzida}</TableCell>
                          <TableCell className={`text-center font-mono text-xs ${row.quantidadeRefugada > 0 ? 'text-rose-400 font-semibold' : 'text-muted-foreground'}`}>{row.quantidadeRefugada}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

        </div>
      </Tabs>

    </div>
  );
}

export default OeeDashboardView;

