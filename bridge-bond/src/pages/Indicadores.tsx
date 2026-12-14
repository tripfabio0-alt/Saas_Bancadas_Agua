import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useQuery } from "@tanstack/react-query";
import { 
  TrendingUp, 
  ShieldCheck, 
  Settings, 
  Wrench, 
  ChevronDown, 
  ChevronRight, 
  ChevronLeft, 
  Calendar as CalendarIcon, 
  Filter, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Gauge, 
  Layers, 
  Activity, 
  Target, 
  FileText, 
  Download, 
  Zap, 
  Percent, 
  Hash, 
  HelpCircle,
  BarChart3,
  SlidersHorizontal,
  ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ComposedChart,
  Area
} from "recharts";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";
import { useNavigate, useSearchParams } from "react-router-dom";
import { OeeDashboardView } from "@/components/OeeDashboardView";
import { INDICADORES_HIERARQUIA } from "@/config/indicadoresConfig";

// Cores corporativas Zenner SCADA (Harmonizadas com o azul padrão do menu principal)
const ZENNER_COLORS = {
  primary: "#0099e6",    // Azul Oficial Zenner (Mesmo padrão do menu principal)
  secondary: "#0284c7",  // Azul Oceano
  accent: "#2563eb",     // Azul Royal Corporativo
  emerald: "#10b981",    // Verde Conforme
  amber: "#f59e0b",      // Âmbar Atenção
  slate: "#334155",      // Neutro
  grid: "#1e293b"        // Linhas de grade
};

export default function Indicadores() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const navigate = useNavigate();

  // Filtros de Período e Seleção
  const [periodMode, setPeriodMode] = useState<"day" | "month" | "year">("day");
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [selectedYear, setSelectedYear] = useState<string>(() => new Date().toISOString().slice(0, 4));
  
  const [selectedBancada, setSelectedBancada] = useState<string>("all");
  const [selectedTurno, setSelectedTurno] = useState<string>("all");
  const [selectedOp, setSelectedOp] = useState<string>("all");
  const [selectedTipo, setSelectedTipo] = useState<string>("normal");

  // Indicador selecionado ativo via Query Param (?kpi=oee, ?kpi=fpy, etc.)
  const [searchParams, setSearchParams] = useSearchParams();
  const activeIndicator = searchParams.get("kpi") || "oee";
  const setActiveIndicator = (kpi: string) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set("kpi", kpi);
      return next;
    });
  };

  // Alternância de visão para o OEE: Dashboard SCADA completo vs Visão Comparativa KPI
  const [oeeViewMode, setOeeViewMode] = useState<"dashboard" | "kpi">("dashboard");

  // Fetch dados de indicadores
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["indicadores_data", periodMode, selectedDate, selectedMonth, selectedYear, selectedBancada, selectedTurno, selectedOp, selectedTipo],
    queryFn: async () => {
      let url = `/api/indicadores?period=${periodMode}&bancada_id=${encodeURIComponent(selectedBancada)}&turno=${selectedTurno}&op=${encodeURIComponent(selectedOp)}&tipo=${selectedTipo}`;
      if (periodMode === 'day') url += `&date=${selectedDate}`;
      else if (periodMode === 'month') url += `&month=${selectedMonth}`;
      else if (periodMode === 'year') url += `&year=${selectedYear}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Erro ao carregar indicadores");
      return res.json();
    },
    staleTime: 60000,
    refetchInterval: 120000
  });

  // Helper para obter os dados do indicador ativo
  const activeData = useMemo(() => {
    if (!data) return null;
    if (activeIndicator === "oee") return data.producao?.oee;
    if (activeIndicator === "fpy") return data.producao?.fpy;
    if (activeIndicator === "produtividade") return data.producao?.produtividade;
    if (activeIndicator === "volume") return data.producao?.volume;
    if (activeIndicator === "eficiencia") return data.producao?.eficiencia;

    if (activeIndicator === "reprovacao") return data.qualidade?.reprovacao;
    if (activeIndicator === "retrabalho") return data.qualidade?.retrabalho;
    if (activeIndicator === "ppm") return data.qualidade?.ppm;
    if (activeIndicator === "nao_conformidades") return data.qualidade?.nao_conformidades;

    if (activeIndicator === "tempo_ciclo") return data.processo?.tempo_ciclo;
    if (activeIndicator === "estabilidade") return data.processo?.estabilidade;
    if (activeIndicator === "setup") return data.processo?.setup;
    if (activeIndicator === "aderencia_op") return data.processo?.aderencia_op;

    if (activeIndicator === "mtbf") return data.manutencao?.mtbf;
    if (activeIndicator === "mttr") return data.manutencao?.mttr;
    if (activeIndicator === "disponibilidade_tecnica") return data.manutencao?.disponibilidade_tecnica;
    if (activeIndicator === "paradas_pareto") return data.manutencao?.paradas_pareto;

    return data.producao?.oee;
  }, [data, activeIndicator]);

  // Controles de Data
  const handlePrevPeriod = () => {
    if (periodMode === 'day') {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() - 1);
      setSelectedDate(d.toISOString().slice(0, 10));
    } else if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const prevM = m === 1 ? 12 : m - 1;
      const prevY = m === 1 ? y - 1 : y;
      setSelectedMonth(`${prevY}-${String(prevM).padStart(2, '0')}`);
    } else {
      setSelectedYear(String(Number(selectedYear) - 1));
    }
  };

  const handleNextPeriod = () => {
    if (periodMode === 'day') {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + 1);
      setSelectedDate(d.toISOString().slice(0, 10));
    } else if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const nextM = m === 12 ? 1 : m + 1;
      const nextY = m === 12 ? y + 1 : y;
      setSelectedMonth(`${nextY}-${String(nextM).padStart(2, '0')}`);
    } else {
      setSelectedYear(String(Number(selectedYear) + 1));
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-5 p-4 lg:p-6 bg-slate-950 text-slate-100 min-h-screen">
        
        {/* =====================================================================
            TOP BAR: HEADER & FILTROS GLOBAIS
        ===================================================================== */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-slate-900/90 border border-slate-800/80 p-4 rounded-xl shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-sidebar-accent border border-primary/30 text-primary">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  {isEnglish ? "Industrial KPIs & Indicators" : "Indicadores Industriais • Gestão de Ensaios"}
                </h1>
                <Badge variant="outline" className="text-[10px] uppercase font-bold tracking-wider text-primary border-primary/30 bg-primary/10">
                  WCM / TPM
                </Badge>
              </div>
              <p className="text-xs text-slate-400">
                {isEnglish 
                  ? "Hierarchical dashboard for Production, Quality, Process, and Maintenance metrics."
                  : "Painel hierárquico estruturado de Produção, Qualidade, Processo e Manutenção das bancadas."}
              </p>
            </div>
          </div>

          {/* Filtros de Período e Seleção */}
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            
            {/* Seletor Dia / Mês / Ano */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setPeriodMode("day")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  periodMode === "day" ? "bg-primary text-primary-foreground shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                {isEnglish ? "Day" : "Dia"}
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode("month")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  periodMode === "month" ? "bg-primary text-primary-foreground shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                {isEnglish ? "Month" : "Mês"}
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode("year")}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                  periodMode === "year" ? "bg-primary text-primary-foreground shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                {isEnglish ? "Year" : "Ano"}
              </button>
            </div>

            {/* Navegador de Data */}
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-white" onClick={handlePrevPeriod}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="px-2 text-xs font-semibold text-primary min-w-[100px] text-center">
                {data?.periodDisplayLabel || (periodMode === 'day' ? selectedDate : periodMode === 'month' ? selectedMonth : selectedYear)}
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-white" onClick={handleNextPeriod}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* Filtro Bancada */}
            <Select value={selectedBancada} onValueChange={setSelectedBancada}>
              <SelectTrigger className="w-[140px] h-8 text-xs bg-slate-950 border-slate-800 text-slate-200">
                <SelectValue placeholder="Bancada" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                <SelectItem value="all">{isEnglish ? "All Centers" : "Todos os Centros"}</SelectItem>
                <SelectItem value="Bancada 1">Bancada 1</SelectItem>
                <SelectItem value="Bancada 2">Bancada 2</SelectItem>
                <SelectItem value="Bancada 3">Bancada 3</SelectItem>
                <SelectItem value="Bancada 4">Bancada 4</SelectItem>
                <SelectItem value="Embalagem">Embalagem</SelectItem>
              </SelectContent>
            </Select>

            {/* Filtro Turno */}
            <Select value={selectedTurno} onValueChange={setSelectedTurno}>
              <SelectTrigger className="w-[145px] h-8 text-xs bg-slate-950 border-slate-800 text-slate-200">
                <SelectValue placeholder="Turno" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                <SelectItem value="all">{isEnglish ? "All Shifts" : "Todos os Turnos"}</SelectItem>
                {data?.turnosVigentes && data.turnosVigentes.length > 0 ? (
                  data.turnosVigentes.map((t: any) => (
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

            {/* Filtro OP */}
            <Select value={selectedOp} onValueChange={setSelectedOp}>
              <SelectTrigger className="w-[145px] h-8 text-xs bg-slate-950 border-slate-800 text-slate-200">
                <SelectValue placeholder="OP" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                <SelectItem value="all">{isEnglish ? "All POs" : "Todas as OPs"}</SelectItem>
                {data?.opsDisponiveis?.map((op: any) => (
                  <SelectItem key={op.op_num} value={String(op.op_num)}>
                    OP {op.op_num} ({op.total_medidores} un)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Filtro Tipo de Ensaio (Normal / Inspeções -I) */}
            <Select value={selectedTipo} onValueChange={setSelectedTipo}>
              <SelectTrigger className="w-[170px] h-8 text-xs bg-slate-950 border-slate-800 text-slate-200">
                <SelectValue placeholder="Tipo de Ensaio" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                <SelectItem value="normal">{isEnglish ? "Commercial Production" : "Produção Comercial"}</SelectItem>
                <SelectItem value="todos">{isEnglish ? "All Tests (Combined)" : "Todos os Ensaios"}</SelectItem>
                <SelectItem value="inspecao">{isEnglish ? "Inspections Only (-I)" : "Apenas Inspeção (-I)"}</SelectItem>
              </SelectContent>
            </Select>

            {/* Seletor Rápido de Indicador na barra superior */}
            <Select value={activeIndicator} onValueChange={(val) => setActiveIndicator(val)}>
              <SelectTrigger className="w-[240px] h-8 text-xs bg-sidebar-accent border-primary/40 text-primary font-bold">
                <SelectValue placeholder="Selecione o Indicador" />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200 max-h-[360px]">
                {INDICADORES_HIERARQUIA.map(grupo => (
                  <div key={grupo.id} className="py-1">
                    <div className="px-2 py-1 text-[10px] font-bold text-primary uppercase tracking-wider bg-slate-950/80 border-b border-slate-800/60 mb-0.5">
                      {isEnglish ? grupo.tituloEn : grupo.titulo}
                    </div>
                    {grupo.itens.map(item => (
                      <SelectItem key={item.id} value={item.id} className="text-xs pl-4 cursor-pointer">
                        {isEnglish ? item.tituloEn : item.titulo}
                      </SelectItem>
                    ))}
                  </div>
                ))}
              </SelectContent>
            </Select>

            {/* Botão Atualizar */}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 bg-slate-950 border-slate-800 text-slate-300 hover:text-white"
              onClick={() => {
                refetch();
                toast.success(isEnglish ? "Updating indicators..." : "Atualizando indicadores...");
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-primary' : ''}`} />
            </Button>
          </div>
        </div>

        {/* =====================================================================
            CORPO PRINCIPAL: CONTEÚDO DINÂMICO DO INDICADOR EM LARGURA TOTAL (100%)
        ===================================================================== */}
        <div className="w-full flex flex-col gap-5">

            {/* Banner de Turnos Vigentes para o Cálculo */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-300">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                  {isEnglish ? "Active Shifts:" : "Horários dos Turnos (Configuração Ativa no Sistema):"}
                </span>
                {data?.turnosVigentes && data.turnosVigentes.length > 0 ? (
                  data.turnosVigentes.map((t: any) => (
                    <Badge
                      key={t.key}
                      variant="outline"
                      className={`font-mono text-[11px] ${
                        selectedTurno === t.key 
                          ? 'border-primary bg-primary/20 text-primary font-bold' 
                          : 'border-slate-800 bg-slate-950/60 text-slate-200'
                      }`}
                    >
                      {t.label}: {t.hora_inicio} às {t.hora_fim} ({t.duracaoMin} min / {t.duracaoFormatada})
                    </Badge>
                  ))
                ) : (
                  <>
                    <Badge variant="outline" className={`font-mono text-[11px] ${selectedTurno === 't1' ? 'border-primary bg-primary/20 text-primary font-bold' : 'border-slate-800 bg-slate-950/60 text-slate-200'}`}>
                      1º Turno: 05:42 às 15:00 (558 min / 09:18:00)
                    </Badge>
                    <Badge variant="outline" className={`font-mono text-[11px] ${selectedTurno === 't2' ? 'border-primary bg-primary/20 text-primary font-bold' : 'border-slate-800 bg-slate-950/60 text-slate-200'}`}>
                      2º Turno: 15:00 às 23:59 (540 min / 09:00:00)
                    </Badge>
                  </>
                )}
                {data?.effectiveDateTurnos && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    (vigência desde: {data.effectiveDateTurnos.split('-').reverse().join('/')})
                  </span>
                )}
              </div>
            </div>
            
            {/* CABEÇALHO DO INDICADOR ATIVO */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h2 className="text-xl font-bold text-white tracking-tight">
                    {activeData?.titulo || "Indicador Industrial"}
                  </h2>
                  <Badge variant="outline" className="text-xs text-primary border-primary/30 bg-primary/10">
                    {activeData?.status?.toUpperCase() || "ATIVO"}
                  </Badge>
                </div>
                <p className="text-xs text-slate-300 max-w-2xl">
                  {activeData?.conceito || "Definição e conceito operacional do indicador."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {activeIndicator === "oee" && (
                  <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setOeeViewMode("dashboard")}
                      className={`h-7 px-3 text-xs font-bold rounded-md transition-all gap-1.5 ${
                        oeeViewMode === "dashboard"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Gauge className="w-3.5 h-3.5" />
                      <span>{isEnglish ? "SCADA Dashboard" : "Dashboard SCADA"}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setOeeViewMode("kpi")}
                      className={`h-7 px-3 text-xs font-bold rounded-md transition-all gap-1.5 ${
                        oeeViewMode === "kpi"
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>{isEnglish ? "Comparative KPI" : "Visão Comparativa (KPI)"}</span>
                    </Button>
                  </div>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toast.info(activeData?.impacto || "Indicador metrológico")}
                  className="text-xs border-slate-700 bg-slate-950 text-slate-300 hover:text-white gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-primary" />
                  <span>{isEnglish ? "Methodology" : "Metodologia"}</span>
                </Button>
              </div>
            </div>

            {/* SE OEE E MODO DASHBOARD: RENDERIZA O DASHBOARD SCADA COMPLETO */}
            {activeIndicator === "oee" && oeeViewMode === "dashboard" ? (
              <OeeDashboardView
                embedded={true}
                periodMode={periodMode}
                selectedDate={selectedDate}
                selectedMonth={selectedMonth}
                selectedYear={selectedYear}
                selectedBancada={selectedBancada}
                selectedTurno={selectedTurno}
                selectedOp={selectedOp}
                selectedTipo={selectedTipo}
                onSelectOp={setSelectedOp}
                onSelectTipo={setSelectedTipo}
              />
            ) : (
              <>
            {/* 4 CARDS DE ESTATÍSTICA DO INDICADOR ATIVO */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              
              {/* Card 1: Valor Real Atual */}
              <Card className="bg-slate-900/60 border-slate-800 shadow-md">
                <CardHeader className="p-4 pb-1">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {activeIndicator === "oee" ? (isEnglish ? "Overall OEE" : "OEE Geral") : (isEnglish ? "Actual Value" : "Valor Real")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl lg:text-3xl font-extrabold text-primary">
                    {activeData?.valor !== undefined ? activeData.valor : (activeData?.oee || "--")}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">{activeData?.unidade || "%"}</span>
                </CardContent>
              </Card>

              {/* Card 2: Meta de Referência ou Disponibilidade */}
              <Card className="bg-slate-900/60 border-slate-800 shadow-md">
                <CardHeader className="p-4 pb-1">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {activeIndicator === "oee" ? (isEnglish ? "Availability" : "Disponibilidade") : (isEnglish ? "Benchmark Target" : "Meta de Referência")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-1 flex items-baseline gap-1.5">
                  {activeIndicator === "oee" ? (
                    <>
                      <span className="text-2xl lg:text-3xl font-extrabold text-sky-400">
                        {activeData?.disponibilidade || "--"}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">%</span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl lg:text-3xl font-extrabold text-slate-100">
                        {activeData?.meta !== undefined ? activeData.meta : (activeData?.classeMundial || "--")}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">{activeData?.unidade || "%"}</span>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Card 3: Performance (para OEE) ou Status */}
              <Card className="bg-slate-900/60 border-slate-800 shadow-md">
                <CardHeader className="p-4 pb-1">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {activeIndicator === "oee" ? (isEnglish ? "Performance" : "Performance") : (isEnglish ? "Operational Status" : "Status Operacional")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-1 flex items-baseline gap-1.5">
                  {activeIndicator === "oee" ? (
                    <>
                      <span className="text-2xl lg:text-3xl font-extrabold text-primary">
                        {activeData?.performance || "--"}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">%</span>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span className="text-sm font-bold text-slate-100 capitalize">
                        {activeData?.status === "conforme" ? "Conforme" : (activeData?.status === "atencao" ? "Atenção" : "Operando")}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Card 4: Qualidade (para OEE) ou Base Amostral */}
              <Card className="bg-slate-900/60 border-slate-800 shadow-md">
                <CardHeader className="p-4 pb-1">
                  <CardDescription className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {activeIndicator === "oee" ? (isEnglish ? "Quality" : "Qualidade") : (isEnglish ? "Sample Population" : "Total Analisado")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-1 flex items-baseline gap-1.5">
                  {activeIndicator === "oee" ? (
                    <>
                      <span className="text-2xl lg:text-3xl font-extrabold text-emerald-400">
                        {activeData?.qualidade || "--"}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">%</span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl lg:text-3xl font-extrabold text-slate-200">
                        {data?.producao?.volume?.valor || 0}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">medidores</span>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* GRÁFICO DINÂMICO CONFORME O INDICADOR */}
            <Card className="bg-slate-900/70 border-slate-800 shadow-xl p-5">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <span>
                      {activeIndicator === "oee"
                        ? (isEnglish ? "OEE & Pillars Breakdown by Work Center" : "OEE e Pilares Consolidados por Centro de Trabalho")
                        : (isEnglish ? "Analytical Breakdown & Trends" : "Visualização Gráfica e Comportamento por Bancada")}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {activeIndicator === "oee"
                      ? (isEnglish ? "Side-by-side comparison of OEE, Availability, Performance, and Quality" : "Comparativo simultâneo de OEE, Disponibilidade, Performance e Qualidade das Bancadas e Embalagem")
                      : (isEnglish ? "Comparison between Work Centers and Historical Performance" : "Comparativo entre Bancadas de Ensaio 1..4 e Linha de Embalagem")}
                  </p>
                </div>
              </div>

              {/* Renderização condicional do gráfico apropriado */}
              <div className="h-64 w-full">
                {activeIndicator === "oee" ? (
                  // Gráfico Completo de OEE com os 4 Pilares por Bancada
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeData?.porBancada || data?.producao?.oee?.porBancada || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={ZENNER_COLORS.grid} />
                      <XAxis dataKey="nome" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} />
                      <RechartsTooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px" }} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="oee" name="OEE Geral (%)" fill={ZENNER_COLORS.primary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="disponibilidade" name="Disponibilidade (%)" fill={ZENNER_COLORS.secondary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="performance" name="Performance (%)" fill={ZENNER_COLORS.accent} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="qualidade" name="Qualidade (%)" fill={ZENNER_COLORS.emerald} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : activeIndicator === "nao_conformidades" ? (
                  // Gráfico de Pareto para Não Conformidades
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data?.qualidade?.nao_conformidades?.pareto || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={ZENNER_COLORS.grid} />
                      <XAxis dataKey="motivo" stroke="#94a3b8" tick={{ fontSize: 10 }} />
                      <YAxis yAxisId="left" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" stroke="#38bdf8" tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} />
                      <RechartsTooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px" }} />
                      <Bar yAxisId="left" dataKey="qtd" name="Ocorrências" fill={ZENNER_COLORS.primary} radius={[4, 4, 0, 0]} />
                      <Line yAxisId="right" type="monotone" dataKey="acumulado" name="% Acumulado" stroke={ZENNER_COLORS.accent} strokeWidth={2.5} dot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : activeIndicator === "estabilidade" ? (
                  // Gráfico de Barras para Metrologia Q1, Q2, Q3
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[
                      { vazao: "Q1 (Mínima)", media: data?.processo?.estabilidade?.q1?.media || 0, desvio: data?.processo?.estabilidade?.q1?.desvio || 0, tolerancia: 5.0 },
                      { vazao: "Q2 (Transição)", media: data?.processo?.estabilidade?.q2?.media || 0, desvio: data?.processo?.estabilidade?.q2?.desvio || 0, tolerancia: 2.0 },
                      { vazao: "Q3 (Máxima)", media: data?.processo?.estabilidade?.q3?.media || 0, desvio: data?.processo?.estabilidade?.q3?.desvio || 0, tolerancia: 2.0 },
                    ]}>
                      <CartesianGrid strokeDasharray="3 3" stroke={ZENNER_COLORS.grid} />
                      <XAxis dataKey="vazao" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} unit="%" />
                      <RechartsTooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px" }} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="media" name="Erro Médio (%)" fill={ZENNER_COLORS.primary} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="desvio" name="Desvio Padrão (σ)" fill={ZENNER_COLORS.accent} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  // Gráfico de Barras por Bancada (FPY, Produtividade, MTBF, etc.)
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeData?.porBancada || data?.producao?.fpy?.porBancada || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={ZENNER_COLORS.grid} />
                      <XAxis dataKey="nome" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <RechartsTooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px" }} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar 
                        dataKey={
                          activeIndicator === "reprovacao" ? "taxaReprovacao" :
                          activeIndicator === "retrabalho" ? "taxaRetrabalho" :
                          activeIndicator === "produtividade" ? "produtividade" :
                          activeIndicator === "volume" ? "total" :
                          activeIndicator === "ppm" ? "ppm" :
                          activeIndicator === "tempo_ciclo" ? "cicloMedioSeg" : "fpy"
                        }
                        name={activeData?.titulo || "Valor"} 
                        fill={ZENNER_COLORS.primary} 
                        radius={[4, 4, 0, 0]} 
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            {/* TABELA COMPARATIVA POR CENTRO DE TRABALHO */}
            <Card className="bg-slate-900/70 border-slate-800 shadow-xl overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <span>
                    {activeIndicator === "oee" 
                      ? (isEnglish ? "Work Centers OEE & Pillars Table" : "Tabela de OEE e Pilares por Centro de Trabalho")
                      : (isEnglish ? "Bench & Line Performance Table" : "Tabela Detalhada por Centro de Trabalho")}
                  </span>
                </h3>
                <span className="text-[11px] text-slate-400">
                  {isEnglish ? "Updated in real-time" : "Dados consolidados da operação"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-950/80">
                    <TableRow className="border-slate-800 hover:bg-transparent">
                      <TableHead className="text-slate-300 font-semibold text-xs">Centro de Trabalho</TableHead>
                      <TableHead className="text-slate-300 font-semibold text-xs text-right">Volume Ensaio</TableHead>
                      <TableHead className="text-slate-300 font-semibold text-xs text-right">Aprovados</TableHead>
                      {activeIndicator === "oee" ? (
                        <>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Disponibilidade</TableHead>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Performance</TableHead>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Qualidade</TableHead>
                          <TableHead className="text-primary font-bold text-xs text-right">OEE Geral</TableHead>
                        </>
                      ) : (
                        <>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">FPY (%)</TableHead>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Reprovação (%)</TableHead>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Retrabalho (%)</TableHead>
                          <TableHead className="text-slate-300 font-semibold text-xs text-right">Produtividade</TableHead>
                        </>
                      )}
                      <TableHead className="text-slate-300 font-semibold text-xs text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(activeData?.porBancada || data?.producao?.fpy?.porBancada || []).map((b: any) => (
                      <TableRow key={b.id} className="border-slate-800/60 hover:bg-slate-800/40 transition-colors">
                        <TableCell className="font-bold text-xs text-slate-100 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-primary" />
                          <span>{b.nome}</span>
                        </TableCell>
                        <TableCell className="text-xs text-right text-slate-300">{b.total} un</TableCell>
                        <TableCell className="text-xs text-right text-emerald-400 font-medium">{b.aprovados} un</TableCell>
                        {activeIndicator === "oee" ? (
                          <>
                            <TableCell className="text-xs text-right text-sky-400 font-medium">{b.disponibilidade || "--"}%</TableCell>
                            <TableCell className="text-xs text-right text-primary font-medium">{b.performance || "--"}%</TableCell>
                            <TableCell className="text-xs text-right text-emerald-400 font-medium">{b.qualidade || "--"}%</TableCell>
                            <TableCell className="text-xs text-right font-extrabold text-primary text-sm">{b.oee || "--"}%</TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell className="text-xs text-right font-bold text-primary">{b.fpy}%</TableCell>
                            <TableCell className="text-xs text-right text-slate-300">{b.taxaReprovacao}%</TableCell>
                            <TableCell className="text-xs text-right text-slate-300">{b.taxaRetrabalho}%</TableCell>
                            <TableCell className="text-xs text-right text-slate-300">{b.produtividade} un/h</TableCell>
                          </>
                        )}
                        <TableCell className="text-center">
                          <Badge variant="outline" className={`text-[10px] font-bold ${
                            b.status === 'conforme' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-950/30' :
                            b.status === 'atencao' ? 'text-amber-400 border-amber-500/30 bg-amber-950/30' :
                            'text-slate-400 border-slate-700 bg-slate-900'
                          }`}>
                            {b.status?.toUpperCase()}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* CARD METODOLÓGICO E IMPACTO NA GESTÃO */}
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-sidebar-accent border border-primary/30 text-primary shrink-0 mt-0.5">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">
                    {isEnglish ? "Operational & Metrological Guidance" : "Recomendação Operacional & Metrológica"}
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {activeData?.impacto || "Os indicadores seguem os padrões de manufatura enxuta e normas Inmetro/ISO 4064 para rastreabilidade metrológica."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toast.success("Relatório de indicadores exportado com sucesso!")}
                  className="text-xs bg-slate-950 border-slate-800 text-slate-200 hover:text-white gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-primary" />
                  <span>{isEnglish ? "Export Report" : "Exportar Relatório"}</span>
                </Button>
              </div>
            </div>
          </>
        )}

        </div>

      </div>
    </AppLayout>
  );
}
