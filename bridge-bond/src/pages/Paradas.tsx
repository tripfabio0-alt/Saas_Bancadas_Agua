import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Activity, Loader2, Timer, CheckCircle2, AlertCircle, Save, Download, ChevronUp, ChevronDown, ListFilter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, ReferenceLine } from "recharts";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";

const fetchParadas = async (date: string, bancada_id: string = 'all') => {
  const res = await fetch(`/api/paradas?date=${date}&bancada_id=${bancada_id}`);
  if (!res.ok) throw new Error("Erro ao buscar dados de paradas");
  return res.json();
};

const getStageStyle = (name: string, isEnglish: boolean = false) => {
  const sName = (name || '').toLowerCase();
  if (sName.includes('leak') || sName.includes('vazam') || sName.includes('estanq')) {
    return { bg: 'bg-[#2563eb]', text: 'text-white', hex: '#2563eb', label: 'Leakage' };
  }
  if (sName.includes('pres loss') || sName.includes('perda') || sName.includes('loss')) {
    return { bg: 'bg-[#7c3aed]', text: 'text-white', hex: '#7c3aed', label: isEnglish ? 'Pressure Loss' : 'Perda Pressão' };
  }
  if (sName.includes('0.2') || sName.includes('0,2') || sName.includes('qmed')) {
    return { bg: 'bg-[#10b981]', text: 'text-white', hex: '#10b981', label: '0.2Qmax' };
  }
  if (sName.includes('qmax')) {
    return { bg: 'bg-[#06b6d4]', text: 'text-white', hex: '#06b6d4', label: 'Qmax' };
  }
  if (sName.includes('qmin')) {
    return { bg: 'bg-[#f59e0b]', text: 'text-slate-950 font-extrabold', hex: '#f59e0b', label: 'Qmin' };
  }
  if (sName.includes('parada') || sName.includes('stop')) {
    return { bg: 'bg-[#ff0000]', text: 'text-white font-black', hex: '#ff0000', label: isEnglish ? 'Actual Stop Time' : 'Tempo de Parada Real' };
  }
  return { bg: 'bg-indigo-500', text: 'text-white', hex: '#6366f1', label: isEnglish && name === 'Ensaio' ? 'Test' : (name || (isEnglish ? 'Test' : 'Ensaio')) };
};

const getBatchTurnoKey = (endTimeStr: any): 't1' | 't2' | 'outros' => {
  let timeStr = typeof endTimeStr === 'object' ? (endTimeStr?.end_time || endTimeStr?.cTime || endTimeStr?.fim) : endTimeStr;
  if (!timeStr) return 'outros';
  let hour = 0;
  let minute = 0;
  if (typeof timeStr === 'number') {
    const d = new Date(timeStr);
    hour = d.getHours();
    minute = d.getMinutes();
  } else if (typeof timeStr === 'string' && /^\d{12}$/.test(timeStr)) {
    hour = parseInt(timeStr.substring(6, 8), 10);
    minute = parseInt(timeStr.substring(8, 10), 10);
  } else if (typeof timeStr === 'string' && (timeStr.includes('T') || timeStr.includes('-'))) {
    const d = new Date(timeStr);
    if (!isNaN(d.getTime())) {
      hour = d.getHours();
      minute = d.getMinutes();
    }
  } else if (typeof timeStr === 'string' && timeStr.includes(' ')) {
    const parts = timeStr.split(' ')[1].split(':');
    hour = parseInt(parts[0], 10);
    minute = parseInt(parts[1], 10);
  } else {
    const d = new Date(timeStr);
    if (!isNaN(d.getTime())) {
      hour = d.getHours();
      minute = d.getMinutes();
    }
  }
  const totalMins = hour * 60 + minute;
  if (totalMins >= (5 * 60 + 42) && totalMins < (15 * 60)) return 't1';
  if (totalMins >= (15 * 60) && totalMins < (24 * 60)) return 't2';
  return 'outros';
};

const getBatchTurno = (endTimeStr: string | number, isEnglish: boolean = false) => {
  const key = getBatchTurnoKey(endTimeStr);
  if (key === 't1') {
    return {
      key: 't1',
      label: isEnglish ? '1st Shift (05:42 - 15:00)' : '1º Turno (05:42 - 15:00)',
      shortLabel: isEnglish ? '1st Shift' : '1º Turno',
      tag: isEnglish ? '1st' : '1ºT',
      color: 'text-sky-400 bg-sky-950/60 border-sky-500/40'
    };
  }
  if (key === 't2') {
    return {
      key: 't2',
      label: isEnglish ? '2nd Shift (15:00 - 00:00)' : '2º Turno (15:00 - 00:00)',
      shortLabel: isEnglish ? '2nd Shift' : '2º Turno',
      tag: isEnglish ? '2nd' : '2ºT',
      color: 'text-amber-400 bg-amber-950/60 border-amber-500/40'
    };
  }
  return {
    key: 'outros',
    label: isEnglish ? 'Off Shift' : 'Fora de Turno',
    shortLabel: isEnglish ? 'Off Shift' : 'Fora Turno',
    tag: isEnglish ? 'Off' : 'Ext',
    color: 'text-muted-foreground bg-muted/40 border-border/40'
  };
};

const getEffectiveStages = (bat: any) => {
  if (bat.stages && bat.stages.length > 0) {
    const sorted = [...bat.stages].sort((a: any, b: any) => a.start - b.start);
    return sorted.map((s: any) => ({
      name: s.name,
      start: s.start,
      end: s.end,
      durationMs: s.end - s.start,
      durationMin: ((s.end - s.start) / 60000).toFixed(1)
    }));
  }
  const ensMinutes = Math.max(10, bat.Prático - (bat.Parada > 0 ? bat.Parada : 0));
  const leakM = 2;
  const presM = 1;
  const qmaxM = 1.5;
  const qmedM = 5;
  const qminM = Math.max(1, ensMinutes - (leakM + presM + qmaxM + qmedM));
  return [
    { name: 'Leakage', durationMs: leakM * 60000, durationMin: leakM.toFixed(1) },
    { name: 'Pres Loss(Qmax)', durationMs: presM * 60000, durationMin: presM.toFixed(1) },
    { name: 'qmax', durationMs: qmaxM * 60000, durationMin: qmaxM.toFixed(1) },
    { name: '0.2qmax', durationMs: qmedM * 60000, durationMin: qmedM.toFixed(1) },
    { name: 'qmin', durationMs: qminM * 60000, durationMin: qminM.toFixed(1) }
  ];
};

export default function Paradas() {
  const { t, language } = useLanguage();
  const [selectedDate, setSelectedDate] = useState(() => {
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    return new Date(Date.now() - tzoffset).toISOString().split('T')[0];
  });
  const [selectedBancada, setSelectedBancada] = useState("all");
  const [selectedTurno, setSelectedTurno] = useState<string>("all");
  const [filtroInspecao, setFiltroInspecao] = useState<'all' | 'producao' | 'inspecao'>('all');
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'cTime', direction: 'asc' });
  const [inspectedBatch, setInspectedBatch] = useState<any | null>(null);
  
  const queryClient = useQueryClient();
  
  const { data: bancadasList = [] } = useQuery({
    queryKey: ["bancadas_list"],
    queryFn: async () => {
      const res = await fetch('/api/bancadas');
      if (!res.ok) return [];
      return res.json();
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: ["paradas", selectedDate, selectedBancada],
    queryFn: () => fetchParadas(selectedDate, selectedBancada)
  });

  const saveMotivoMutation = useMutation({
    mutationFn: async ({ bancada_id, date, end_time, motivo }: any) => {
      const res = await fetch("/api/paradas/motivo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bancada_id, date, end_time, motivo })
      });
      if (!res.ok) throw new Error("Erro ao salvar motivo");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Motivo salvo com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["paradas", selectedDate, selectedBancada] });
    },
    onError: (err: any) => {
      toast.error(err.message);
    }
  });

  const handleSaveMotivo = (row: any) => {
    const key = `${row.bancada_id}_${row.end_time}`;
    const motivo = motivos[key] !== undefined ? motivos[key] : row.motivo;
    saveMotivoMutation.mutate({
      bancada_id: row.bancada_id,
      date: selectedDate,
      end_time: row.end_time,
      motivo
    });
  };

  const ganttData = useMemo(() => {
    if (!data) return {};
    
    // Agrupar por Bancada (filtrando pelo Turno e Inspeção)
    const byBancada: Record<string, any[]> = {};
    
    data.forEach((d: any, idx: number) => {
      // Filtro de Turno dentro do Gráfico
      if (selectedTurno !== 'all') {
        const turnoKey = getBatchTurnoKey(d.cTime || d.end_time);
        if (turnoKey !== selectedTurno) return;
      }

      // Filtro de Batelada de Inspeção (-I)
      if (filtroInspecao === 'producao' && d.is_inspecao) return;
      if (filtroInspecao === 'inspecao' && !d.is_inspecao) return;

      const bId = (d.bancada_id || '').trim();
      if (!bId) return;

      const pStart = new Date(d.start_time).getTime();
      const pEnd = new Date(d.cTime).getTime();
      const tStart = new Date(d.theoric_start_time).getTime();
      const tEnd = pEnd;

      const item = {
        id: `Bat ${idx+1}`,
        pStart, pEnd, tStart, tEnd,
        Prático: d.diffMin,
        Teórico: d.theoric,
        TeoricoSetup: d.theoric_setup || 0,
        TeoricoTest: d.theoric_test || 60,
        Parada: d.parada,
        Duplicidade: d.is_duplicidade,
        fim: d.cTime,
        modelo: d.modelo || '',
        stages: d.stages || [],
        is_inspecao: !!d.is_inspecao,
        com_i: d.com_i || 0,
        total_meters: d.total_meters || 0,
        meters_preview: d.meters_preview || []
      };

      if (!byBancada[bId]) byBancada[bId] = [];
      byBancada[bId].push(item);
    });

    return byBancada;
  }, [data, selectedTurno, filtroInspecao]);

  const timeDomain = useMemo(() => {
    const [year, month, day] = selectedDate.split('-');
    const y = parseInt(year, 10);
    const m = parseInt(month, 10) - 1;
    const d = parseInt(day, 10);

    const turno1StartRef = new Date(y, m, d, 5, 0, 0).getTime();
    const turno1EndRef = new Date(y, m, d, 15, 0, 0).getTime();
    const turno2StartRef = new Date(y, m, d, 15, 0, 0).getTime();
    const turno2EndRef = new Date(y, m, d, 23, 59, 59).getTime();

    // Bateladas relevantes conforme turno selecionado
    const relevantBatches = (!data ? [] : data).filter((item: any) => {
      if (selectedTurno === 'all') return true;
      return getBatchTurnoKey(item.cTime || item.end_time) === selectedTurno;
    });

    if (relevantBatches.length === 0) {
      if (selectedTurno === 't2') return [turno2StartRef, turno2EndRef];
      return [turno1StartRef, turno1EndRef];
    }

    let earliest = Infinity;
    let latest = -Infinity;

    relevantBatches.forEach((d: any) => {
      const pStart = new Date(d.start_time).getTime();
      const tStart = new Date(d.theoric_start_time).getTime();
      const pEnd = new Date(d.cTime).getTime();

      if (!isNaN(pStart) && pStart > 0) earliest = Math.min(earliest, pStart);
      if (!isNaN(tStart) && tStart > 0) earliest = Math.min(earliest, tStart);
      if (!isNaN(pEnd) && pEnd > 0) latest = Math.max(latest, pEnd);
    });

    if (earliest === Infinity || latest === -Infinity) {
      if (selectedTurno === 't2') return [turno2StartRef, turno2EndRef];
      return [turno1StartRef, turno1EndRef];
    }

    if (selectedTurno === 't1') {
      const startMs = Math.min(earliest, turno1StartRef);
      const startDate = new Date(startMs);
      startDate.setMinutes(0, 0, 0, 0);

      const endMs = Math.max(latest, turno1EndRef);
      const endDate = new Date(endMs);
      endDate.setHours(Math.max(15, endDate.getHours() + 1), 0, 0, 0);
      return [startDate.getTime(), endDate.getTime()];
    }

    if (selectedTurno === 't2') {
      const startMs = Math.min(earliest, turno2StartRef);
      const startDate = new Date(startMs);
      startDate.setMinutes(0, 0, 0, 0);

      const endMs = Math.max(latest, turno2EndRef);
      const endDate = new Date(endMs);
      endDate.setHours(endDate.getHours() + 1, 0, 0, 0);
      return [startDate.getTime(), endDate.getTime()];
    }

    // Padrão (Todos os Turnos): Começar às 05:00 ou mais cedo, ir até a última batelada + 1h
    const startMs = Math.min(earliest, turno1StartRef);
    const startDate = new Date(startMs);
    startDate.setMinutes(0, 0, 0, 0);

    const endMs = Math.max(latest, turno1EndRef);
    const endDate = new Date(endMs);
    endDate.setHours(endDate.getHours() + 1, 0, 0, 0);

    return [startDate.getTime(), endDate.getTime()];
  }, [selectedDate, data, selectedTurno]);

  const timeGrid = useMemo(() => {
    const [min, max] = timeDomain;
    if (min === max) return [];
    
    // Gerar grid de 1 em 1 hora a partir do início da escala
    const lines = [];
    let current = min;
    while (current <= max) {
      lines.push(current);
      current += 3600000; // +1 hora
    }
    return lines;
  }, [timeDomain]);

  const hasData = data && data.length > 0;

  // Calculo de KPIs de Turno e Contagem de Bancadas ativas por Turno
  const kpis = useMemo(() => {
    if (!data) return { total: 0, t1: 0, t2: 0, outros: 0, bTotal: 0, bT1: 0, bT2: 0, bOutros: 0, inspCount: 0 };
    let t1 = 0; let t2 = 0; let outros = 0; let inspCount = 0;
    const bancadasTotal = new Set<string>();
    const bancadasT1 = new Set<string>();
    const bancadasT2 = new Set<string>();
    const bancadasOutros = new Set<string>();

    data.forEach((d: any) => {
      if (d.is_inspecao) inspCount++;

      // Filtro de inspeção aplicado aos contadores
      if (filtroInspecao === 'producao' && d.is_inspecao) return;
      if (filtroInspecao === 'inspecao' && !d.is_inspecao) return;

      const bId = (d.bancada_id || '').trim();
      if (bId) bancadasTotal.add(bId);

      const turnoKey = getBatchTurnoKey(d.cTime || d.end_time);
      if (turnoKey === 't1') {
        t1++;
        if (bId) bancadasT1.add(bId);
      } else if (turnoKey === 't2') {
        t2++;
        if (bId) bancadasT2.add(bId);
      } else {
        outros++;
        if (bId) bancadasOutros.add(bId);
      }
    });

    const activeTotal = filtroInspecao === 'all' 
      ? data.length 
      : (filtroInspecao === 'producao' ? data.length - inspCount : inspCount);

    return { 
      total: activeTotal, 
      t1, 
      t2, 
      outros,
      inspCount,
      bTotal: bancadasTotal.size,
      bT1: bancadasT1.size,
      bT2: bancadasT2.size,
      bOutros: bancadasOutros.size
    };
  }, [data, filtroInspecao]);

  const filteredData = useMemo(() => {
    if (!data) return [];
    return data.filter((d: any) => {
      if (selectedTurno !== 'all') {
        const turnoKey = getBatchTurnoKey(d.cTime || d.end_time);
        if (turnoKey !== selectedTurno) return false;
      }
      if (filtroInspecao === 'producao' && d.is_inspecao) return false;
      if (filtroInspecao === 'inspecao' && !d.is_inspecao) return false;
      return true;
    });
  }, [data, selectedTurno, filtroInspecao]);

  const sortedData = useMemo(() => {
    if (!filteredData) return [];
    let sortableData = [...filteredData];
    if (sortConfig !== null) {
      sortableData.sort((a, b) => {
        let aValue = a[sortConfig.key] || "";
        let bValue = b[sortConfig.key] || "";
        
        if (!aValue) aValue = "";
        if (!bValue) bValue = "";

        if (sortConfig.key === "bancada_id") {
          aValue = aValue.toString();
          bValue = bValue.toString();
        }

        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableData;
  }, [filteredData, sortConfig]);

  const totals = useMemo(() => {
    if (!sortedData) return { theoric: 0, pratico: 0, parada: 0 };
    let theoric = 0, pratico = 0, parada = 0;
    sortedData.forEach(d => {
      theoric += (d.theoric || 0);
      pratico += (d.diffMin || 0);
      parada += (d.parada > 0 ? d.parada : 0);
    });
    return { theoric, pratico, parada };
  }, [sortedData]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const exportToExcel = () => {
    if (!sortedData || sortedData.length === 0) return;
    
    const headers = language === 'en' 
      ? ["Bench", "Shift", "Start Time", "Batch End", "Model", "Theor. Time (min)", "Actual Time (min)", "Status", "Reason"]
      : ["Bancada", "Turno", "Início", "Fim Batelada", "Modelo", "Tempo Teórico (min)", "Tempo Prático (min)", "Status", "Motivo"];
    const csvRows = [headers.join(",")];
    
    sortedData.forEach(row => {
      const isDuplicado = row.is_duplicidade;
      const status = isDuplicado 
        ? (language === 'en' ? "Duplicate" : "Duplicidade") 
        : (row.parada > 0 ? (language === 'en' ? `Stop (+${row.parada}m)` : `Parada (+${row.parada}m)`) : (language === 'en' ? "Normal" : "Normal"));
      const motivo = motivos[`${row.bancada_id}_${row.end_time}`] !== undefined ? motivos[`${row.bancada_id}_${row.end_time}`] : (row.motivo || "");
      const turno = getBatchTurno(row.cTime || row.end_time, language === 'en');

      let inicioStr = row.start_time ? new Date(row.start_time).toLocaleTimeString(language === 'en' ? 'en-US' : 'pt-BR') : 'N/A';
      let timeStr = row.end_time;
      if (/^\d{12}$/.test(timeStr)) {
         timeStr = `${timeStr.substring(6,8)}:${timeStr.substring(8,10)}:${timeStr.substring(10,12)}`;
      } else if (timeStr.includes(' ')) {
         timeStr = timeStr.split(' ')[1];
      } else if (row.cTime) {
         timeStr = new Date(row.cTime).toLocaleTimeString(language === 'en' ? 'en-US' : 'pt-BR');
      }

      const values = [
        row.bancada_id || (language === 'en' ? "Unnamed" : "Sem Nome"),
        `"${turno.shortLabel}"`,
        `"${inicioStr}"`,
        `"${timeStr}"`,
        row.modelo || "N/A",
        row.theoric,
        row.diffMin,
        status,
        `"${motivo.replace(/"/g, '""')}"`
      ];
      csvRows.push(values.join(","));
    });
    
    const blob = new Blob([csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Relatorio_Fluxo_Ensaios_${selectedDate}_${selectedTurno}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout>
      <div className="p-6 max-w-[1600px] mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-primary flex items-center gap-2">
              <Timer className="h-8 w-8 text-primary" />
              {t("fluxo.title")}
            </h1>
            <p className="text-muted-foreground mt-1">{t("fluxo.subtitle")}</p>
          </div>
          
          {/* BARRA DE FILTROS: TURNO (TO), BANCADA E DATA */}
          <div className="flex flex-wrap items-center gap-3 bg-card p-2 px-4 rounded-xl shadow-sm border border-border">
            {/* Filtro de Turno */}
            <div className="flex items-center gap-2 border-r border-border pr-3">
              <span className="text-sm font-medium text-muted-foreground">{t("fluxo.shift_filter")}</span>
              <select 
                value={selectedTurno} 
                onChange={e => setSelectedTurno(e.target.value)}
                className="h-8 text-sm bg-transparent border-none focus-visible:ring-0 font-bold text-primary outline-none cursor-pointer"
              >
                <option value="all">{t("fluxo.all_shifts")}</option>
                <option value="t1">{t("fluxo.t1")}</option>
                <option value="t2">{t("fluxo.t2")}</option>
                <option value="outros">{t("fluxo.t_outros")}</option>
              </select>
            </div>

            {/* Filtro de Bancada */}
            <div className="flex items-center gap-2 border-r border-border pr-3">
              <span className="text-sm font-medium text-muted-foreground">{t("fluxo.bench_filter")}</span>
              <select 
                value={selectedBancada} 
                onChange={e => setSelectedBancada(e.target.value)}
                className="h-8 text-sm bg-transparent border-none focus-visible:ring-0 font-bold text-primary outline-none cursor-pointer"
              >
                <option value="all">{t("fluxo.all_benches")}</option>
                {bancadasList.map((b: string) => (
                  <option key={b} value={b}>{b.toUpperCase().startsWith('BANCADA') ? (language === 'en' ? b.replace(/BANCADA/i, 'Bench ') : b) : (language === 'en' ? `Bench ${b}` : `Bancada ${b}`)}</option>
                ))}
              </select>
            </div>

            {/* Filtro de Bateladas / Inspeção (-I) */}
            <div className="flex items-center gap-2 border-r border-border pr-3">
              <span className="text-sm font-medium text-muted-foreground">{t("fluxo.inspection_filter")}</span>
              <select 
                value={filtroInspecao} 
                onChange={e => setFiltroInspecao(e.target.value as any)}
                className="h-8 text-sm bg-transparent border-none focus-visible:ring-0 font-bold text-primary outline-none cursor-pointer"
              >
                <option value="all">{t("fluxo.all_batches")}</option>
                <option value="producao">{t("fluxo.only_production")}</option>
                <option value="inspecao">{t("fluxo.only_inspection")}</option>
              </select>
            </div>
            
            {/* Filtro de Data */}
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <Input 
                type="date" 
                className="h-8 w-[140px] text-sm bg-transparent border-none shadow-none focus-visible:ring-0 font-medium cursor-pointer" 
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* KPIs Cards - Interativos com seleção de Turno e contagem de Bancadas ativas */}
        {hasData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
            <Card 
              onClick={() => setSelectedTurno('all')}
              className={`bg-card shadow-sm border-border cursor-pointer transition-all hover:scale-[1.01] ${
                selectedTurno === 'all' 
                  ? 'ring-2 ring-primary border-primary shadow-md bg-primary/5' 
                  : 'opacity-85 hover:opacity-100 hover:border-border/80'
              }`}
            >
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">{language === 'en' ? "Daily Total" : "Total do Dia"}</span>
                <span className="text-3xl font-bold text-primary mt-1">{kpis.total}</span>
                <span className="text-[11px] text-muted-foreground mt-0.5 font-medium">{kpis.bTotal} {language === 'en' ? `active bench${kpis.bTotal !== 1 ? 'es' : ''}` : `bancada${kpis.bTotal !== 1 ? 's' : ''} ativa${kpis.bTotal !== 1 ? 's' : ''}`}</span>
              </CardContent>
            </Card>

            <Card 
              onClick={() => setSelectedTurno(prev => prev === 't1' ? 'all' : 't1')}
              className={`bg-card shadow-sm border-border cursor-pointer transition-all hover:scale-[1.01] ${
                selectedTurno === 't1' 
                  ? 'ring-2 ring-sky-500 border-sky-500 shadow-md bg-sky-950/20' 
                  : 'opacity-85 hover:opacity-100 hover:border-sky-500/40'
              }`}
            >
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-sky-400 font-semibold uppercase tracking-wider">{language === 'en' ? "Shift 1 (05:42 - 15:00)" : "Turno 1 (05:42 - 15:00)"}</span>
                <span className="text-3xl font-bold text-foreground mt-1">{kpis.t1}</span>
                <span className="text-[11px] text-sky-400/80 font-medium mt-0.5">{kpis.bT1} {language === 'en' ? `active bench${kpis.bT1 !== 1 ? 'es' : ''}` : `bancada${kpis.bT1 !== 1 ? 's' : ''} ativa${kpis.bT1 !== 1 ? 's' : ''}`}</span>
              </CardContent>
            </Card>

            <Card 
              onClick={() => setSelectedTurno(prev => prev === 't2' ? 'all' : 't2')}
              className={`bg-card shadow-sm border-border cursor-pointer transition-all hover:scale-[1.01] ${
                selectedTurno === 't2' 
                  ? 'ring-2 ring-amber-500 border-amber-500 shadow-md bg-amber-950/20' 
                  : 'opacity-85 hover:opacity-100 hover:border-amber-500/40'
              }`}
            >
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">{language === 'en' ? "Shift 2 (15:00 - 00:00)" : "Turno 2 (15:00 - 00:00)"}</span>
                <span className="text-3xl font-bold text-foreground mt-1">{kpis.t2}</span>
                <span className="text-[11px] text-amber-400/80 font-medium mt-0.5">{kpis.bT2} {language === 'en' ? `active bench${kpis.bT2 !== 1 ? 'es' : ''}` : `bancada${kpis.bT2 !== 1 ? 's' : ''} ativa${kpis.bT2 !== 1 ? 's' : ''}`}</span>
              </CardContent>
            </Card>

            <Card 
              onClick={() => setSelectedTurno(prev => prev === 'outros' ? 'all' : 'outros')}
              className={`bg-card shadow-sm border-border cursor-pointer transition-all hover:scale-[1.01] ${
                selectedTurno === 'outros' 
                  ? 'ring-2 ring-muted-foreground border-muted-foreground shadow-md bg-muted/20' 
                  : 'opacity-60 hover:opacity-100 hover:border-border/80'
              }`}
            >
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">{language === 'en' ? "Off Shift" : "Fora de Turno"}</span>
                <span className="text-3xl font-bold text-foreground mt-1">{kpis.outros}</span>
                <span className="text-[11px] text-muted-foreground mt-0.5 font-medium">{kpis.bOutros} {language === 'en' ? `bench${kpis.bOutros !== 1 ? 'es' : ''}` : `bancada${kpis.bOutros !== 1 ? 's' : ''}`}</span>
              </CardContent>
            </Card>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !hasData ? (
          <Card className="flex justify-center items-center h-64 text-muted-foreground border-dashed">
            <div className="text-center">
              <Activity className="h-10 w-10 mx-auto opacity-20 mb-3" />
              <p>Nenhuma parada ou anomalia detectada para este período.</p>
            </div>
          </Card>
        ) : (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* GRÁFICO TIPO GANTT */}
            <Card className="shadow-lg border-border/50 bg-card overflow-hidden">
              <CardHeader className="bg-muted/20 border-b border-border/50 py-3.5 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BarChart className="h-5 w-5 text-primary" />
                    {t("fluxo.gantt_title")}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t("fluxo.gantt_desc")}
                  </p>
                </div>
                {selectedTurno !== 'all' && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`text-xs font-bold py-1 px-2.5 ${
                      selectedTurno === 't1' 
                        ? 'text-sky-400 bg-sky-950/70 border-sky-500/50' 
                        : selectedTurno === 't2'
                        ? 'text-amber-400 bg-amber-950/70 border-amber-500/50'
                        : 'text-muted-foreground bg-muted/40 border-border/50'
                    }`}>
                      {selectedTurno === 't1' ? (language === 'en' ? '1st Shift Active' : '1º Turno Ativo') : selectedTurno === 't2' ? (language === 'en' ? '2nd Shift Active' : '2º Turno Ativo') : (language === 'en' ? 'Off Shift' : 'Fora de Turno')}
                      {' • '}{Object.keys(ganttData).length} {language === 'en' ? `bench${Object.keys(ganttData).length !== 1 ? 'es' : ''}` : `bancada${Object.keys(ganttData).length !== 1 ? 's' : ''}`}
                    </Badge>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSelectedTurno('all')}
                      className="h-7 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {language === 'en' ? 'View All Shifts' : 'Ver Todos os Turnos'}
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="p-0 flex flex-col lg:flex-row">
                
                {/* COLUNA FIXA À ESQUERDA FORA DO GRÁFICO (PAINEL VERTICAL DE INSPEÇÃO E LEGENDAS) */}
                <div className="w-full lg:w-72 flex-shrink-0 border-b lg:border-b-0 lg:border-r border-border/70 bg-card/60 p-4 flex flex-col justify-between">
                  {inspectedBatch ? (
                    <div className="space-y-4 animate-in fade-in duration-150">
                      {/* Identificação */}
                      <div className="border-b border-border/60 pb-3">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-foreground text-base flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse"></span>
                            {inspectedBatch.id}
                          </span>
                          <Badge variant="outline" className={`text-[10px] font-bold ${inspectedBatch.turnoInfo.color}`}>
                            {inspectedBatch.turnoInfo.label}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <p className="text-xs font-semibold text-muted-foreground">
                            {inspectedBatch.bancada.replace(/([a-zA-Z]+)(\d+)/, '$1 $2')}
                          </p>
                          <Badge className="bg-white/10 text-white border border-white/20 text-xs font-normal tracking-wide">
                            {inspectedBatch.modelo ? `${language === 'en' ? 'Model' : 'Modelo'}: ${inspectedBatch.modelo}` : `${language === 'en' ? 'Model: N/A' : 'Modelo: N/A'}`}
                          </Badge>
                        </div>
                        {/* Horários de Início e Término */}
                        <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-border/40 text-xs font-mono">
                          <div className="bg-muted/30 p-1.5 rounded border border-border/40 flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-sans font-medium">{language === 'en' ? "Start:" : "Início:"}</span>
                            <span className="text-foreground font-bold text-xs">
                              {new Date(inspectedBatch.pStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="bg-muted/30 p-1.5 rounded border border-border/40 flex flex-col">
                            <span className="text-[10px] text-muted-foreground font-sans font-medium">{language === 'en' ? "End:" : "Término:"}</span>
                            <span className="text-foreground font-bold text-xs">
                              {new Date(inspectedBatch.fim).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>

                        {/* Banner de Batelada de Inspeção (-I) */}
                        {inspectedBatch.is_inspecao && (
                          <div className="mt-2.5 p-2 rounded bg-amber-500/15 border-2 border-dashed border-amber-400 text-amber-200 space-y-1">
                            <div className="flex items-center justify-between font-bold text-amber-300 text-xs">
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                {language === 'en' ? "Inspection Batch (-I)" : "Batelada de Inspeção (-I)"}
                              </span>
                              <Badge className="bg-amber-400/20 text-amber-300 border border-amber-400/50 text-[10px] px-1 py-0">
                                {inspectedBatch.com_i || 0} / {inspectedBatch.total_meters || 0} med.
                              </Badge>
                            </div>
                            <div className="text-[10px] text-amber-200/90 leading-tight">
                              {language === 'en' 
                                ? "Meters with sampling suffix (-I) or outside OP standard."
                                : "Medidores com sufixo de amostragem (-I) ou fora da OP."}
                            </div>
                            {inspectedBatch.meters_preview && inspectedBatch.meters_preview.length > 0 && (
                              <div className="text-[9px] font-mono text-amber-300/80 bg-black/40 p-1 rounded border border-amber-500/20 truncate">
                                {inspectedBatch.meters_preview.slice(0, 4).join(', ')}
                                {inspectedBatch.meters_preview.length > 4 ? '...' : ''}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Tempos Principais (Um embaixo do outro) */}
                      <div className="space-y-2 border-b border-border/60 pb-3 text-xs">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground font-medium">{language === 'en' ? "Theoretical Time:" : "Tempo Teórico:"}</span>
                            <span className="font-bold text-sky-400 font-mono text-sm">{inspectedBatch.Teórico} min</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground/80 pl-1 mt-0.5 font-mono">
                            <span>Setup {inspectedBatch.TeoricoSetup}m + {language === 'en' ? "Test" : "Ensaio"} {inspectedBatch.TeoricoTest}m</span>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground font-medium">{language === 'en' ? "Actual Time:" : "Tempo Prático:"}</span>
                            <span className="font-bold text-orange-500 font-mono text-sm">{inspectedBatch.Prático} min</span>
                          </div>
                        </div>

                        {inspectedBatch.Parada > 0 ? (
                          <div className="bg-red-950/60 border border-red-500/50 p-2 rounded text-[#ff0000] space-y-1.5">
                            <div className="flex items-center justify-between font-black">
                              <span>{language === 'en' ? "Total Stop Time:" : "Tempo de Parada Total:"}</span>
                              <span className="font-mono text-sm">+{inspectedBatch.Parada} min</span>
                            </div>

                            {inspectedBatch.saveDelayMin >= 3 ? (
                              <div className="pt-1.5 border-t border-red-500/30 text-[11px] text-red-200 space-y-1">
                                <div className="flex items-center justify-between font-bold text-red-300">
                                  <span className="flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                                    {language === 'en' ? "↳ Reason: Save Delay" : "↳ Motivo: Atraso p/ Salvar"}
                                  </span>
                                  <span className="font-mono text-xs text-red-300 font-bold">
                                    +{inspectedBatch.saveDelayMin} min <span className="text-[10px] font-normal text-red-400/90">({language === 'en' ? "included" : "já incluso"})</span>
                                  </span>
                                </div>
                                <div className="text-[10px] text-red-300/80 leading-tight">
                                  {language === 'en' ? (
                                    <>Test finished at <strong>{inspectedBatch.testEndStr}</strong>, but batch was saved at <strong>{inspectedBatch.saveTimeStr}</strong>.</>
                                  ) : (
                                    <>O ensaio acabou às <strong>{inspectedBatch.testEndStr}</strong>, mas a batelada só foi salva no sistema às <strong>{inspectedBatch.saveTimeStr}</strong>.</>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="text-[10px] text-red-300/80 pt-1 border-t border-red-500/20">
                                {language === 'en' ? "Difference between actual and standard cycle time." : "Diferença entre tempo prático e tempo padrão de ciclo."}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="text-[11px] text-emerald-400 pl-1 font-medium">
                              {language === 'en' ? "✓ Standard (no stop)" : "✓ No padrão (sem parada)"}
                            </div>
                            {inspectedBatch.saveDelayMin >= 3 && (
                              <div className="bg-amber-950/40 border border-amber-500/40 p-2 rounded text-xs text-amber-200 space-y-1 mt-1">
                                <div className="flex items-center justify-between font-bold text-amber-400">
                                  <span className="flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                                    {language === 'en' ? "Save Delay:" : "Atraso no Salvamento:"}
                                  </span>
                                  <span className="font-mono text-sm">+{inspectedBatch.saveDelayMin} min</span>
                                </div>
                                <div className="text-[10px] text-amber-300/80 leading-tight">
                                  {language === 'en' ? (
                                    <>Test ended at <strong>{inspectedBatch.testEndStr}</strong> and saved at <strong>{inspectedBatch.saveTimeStr}</strong>.</>
                                  ) : (
                                    <>Ensaio encerrou às <strong>{inspectedBatch.testEndStr}</strong> e foi salvo às <strong>{inspectedBatch.saveTimeStr}</strong> (compensado no ensaio).</>
                                  )}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Etapas do Ensaio (Um embaixo do outro) */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          {language === 'en' ? "Test Stages:" : "Etapas do Ensaio:"}
                        </p>
                        <div className="space-y-1.5">
                          {inspectedBatch.effectiveStages.map((st: any, i: number) => {
                            const style = getStageStyle(st.name, language === 'en');
                            const isQmin = (st.name || '').toLowerCase().includes('qmin') || style.label === 'Qmin';
                            return (
                              <div key={i} className="flex items-center justify-between text-xs bg-muted/30 p-1.5 rounded border border-border/40">
                                <div className="flex items-center gap-2">
                                  <div className={`w-2.5 h-2.5 rounded-sm ${style.bg} flex-shrink-0`}></div>
                                  <span className="font-medium text-foreground/90">
                                    {style.label} {isQmin && inspectedBatch.modelo ? <span className="font-normal text-white">({inspectedBatch.modelo})</span> : ''}
                                  </span>
                                </div>
                                <span className="font-mono font-bold text-primary">{st.durationMin} min</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Estado Padrão (Legendas das Etapas um embaixo do outro) */
                    <div className="space-y-4">
                      <div className="border-b border-border/60 pb-3">
                        <span className="font-bold text-foreground text-sm flex items-center gap-1.5">
                          <Timer className="h-4 w-4 text-primary" />
                          {language === 'en' ? "Stage Legend" : "Legenda das Etapas"}
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {language === 'en' ? "Visual identification of test phases" : "Identificação visual das fases de ensaio"}
                        </p>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#2563eb] flex-shrink-0"></div>
                          <span className="font-medium">Leakage</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#7c3aed] flex-shrink-0"></div>
                          <span className="font-medium">{language === 'en' ? "Pressure Loss" : "Perda de Carga"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#06b6d4] flex-shrink-0"></div>
                          <span className="font-medium">Qmax</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#10b981] flex-shrink-0"></div>
                          <span className="font-medium">0.2Qmax / Qmed</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#f59e0b] flex-shrink-0"></div>
                          <span className="font-medium">{language === 'en' ? "Qmin (with Model: G1.6, G2.5, ...)" : "Qmin (com Modelo: G1.6, G2.5, ...)"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-[#ff0000] flex-shrink-0"></div>
                          <span className="font-bold text-[#ff0000]">{language === 'en' ? "Stop Time" : "Tempo de Parada"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm border-2 border-red-500 bg-orange-500/20 shadow-[0_0_6px_rgba(239,68,68,0.5)] flex-shrink-0"></div>
                          <span className="font-bold text-red-400">{language === 'en' ? "Red Border (Save Delay)" : "Borda Vermelha (Atraso no Salvamento)"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-primary flex-shrink-0"></div>
                          <span className="font-medium">{language === 'en' ? "Theoretical Time (Bottom Bar)" : "Tempo Teórico (Barra Inferior)"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/20 border border-border/30">
                          <div className="w-3 h-3 rounded-sm bg-orange-500 flex-shrink-0"></div>
                          <span className="font-medium text-orange-500">{language === 'en' ? "Actual Time (Stages)" : "Tempo Prático (Etapas)"}</span>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded bg-amber-500/10 border border-dashed border-amber-400/60 shadow-sm">
                          <div 
                            className="w-4 h-3.5 rounded-sm border-2 border-dashed border-amber-400 bg-amber-500/40 relative overflow-hidden flex-shrink-0"
                            style={{
                              backgroundImage: 'repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.6) 0px, rgba(255, 255, 255, 0.6) 2px, transparent 2px, transparent 5px)'
                            }}
                          />
                          <span className="font-bold text-amber-300">
                            {language === 'en' ? "Inspection (-I) (Hatched)" : "Inspeção (-I) (Balão Hachurado)"}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-border/50 text-[11px] text-muted-foreground/80 italic text-center">
                    {language === 'en' ? "Hover over batches to inspect" : "Passe o mouse sobre as bateladas para inspecionar"}
                  </div>
                </div>

                {/* CONTAINER DO GANTT COM COLUNA CONGELADA E TIMELINE */}
                {Object.keys(ganttData).length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-12 text-center text-muted-foreground min-h-[350px]">
                    <Timer className="h-12 w-12 text-muted-foreground/30 mb-3" />
                    <p className="font-semibold text-foreground text-base">
                      {filtroInspecao === 'inspecao'
                        ? (language === 'en' 
                            ? `No inspection batches (-I) found for ${selectedTurno === 'all' ? 'this date' : selectedTurno === 't1' ? '1st Shift' : selectedTurno === 't2' ? '2nd Shift' : 'Off Shift'}.`
                            : `Nenhuma batelada de inspeção (-I) encontrada no ${selectedTurno === 'all' ? 'dia' : selectedTurno === 't1' ? '1º Turno' : selectedTurno === 't2' ? '2º Turno' : 'período Fora de Turno'}.`)
                        : (language === 'en'
                            ? `No bench conducted tests in ${selectedTurno === 'all' ? 'any shift' : selectedTurno === 't1' ? '1st Shift (05:42 - 15:00)' : selectedTurno === 't2' ? '2nd Shift (15:00 - 00:00)' : 'Off Shift'} on this date.`
                            : `Nenhuma bancada realizou ensaios no ${selectedTurno === 'all' ? 'dia selecionado' : selectedTurno === 't1' ? '1º Turno (05:42 - 15:00)' : selectedTurno === 't2' ? '2º Turno (15:00 - 00:00)' : 'período Fora de Turno'} nesta data.`)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-md">
                      {language === 'en'
                        ? "Switch filters above or click below to view all benches and batches for the day."
                        : "Alterne os filtros acima ou clique abaixo para visualizar todas as bancadas e bateladas do dia."}
                    </p>
                    <div className="flex items-center gap-2 mt-4">
                      {filtroInspecao !== 'all' && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => setFiltroInspecao('all')} 
                          className="gap-2 text-primary border-primary/40 hover:bg-primary/10"
                        >
                          {language === 'en' ? "View All Batches" : "Ver Todas as Bateladas"}
                        </Button>
                      )}
                      {selectedTurno !== 'all' && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => setSelectedTurno('all')} 
                          className="gap-2 text-primary border-primary/40 hover:bg-primary/10"
                        >
                          {language === 'en' ? "View All Shifts" : "Visualizar Todos os Turnos"}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 min-w-0 overflow-hidden">

                  {/* COLUNA FIXA CONGELADA DAS BANCADAS (SEMPRE VISÍVEL FORA DA ROLAGEM HORIZONTAL) */}
                  <div className="w-36 flex-shrink-0 border-r border-border/80 bg-card py-6 pl-4 pr-2 flex flex-col z-20 shadow-[4px_0_12px_rgba(0,0,0,0.18)] select-none">
                    {/* Cabeçalho da Régua Congelado */}
                    <div className="h-12 mb-4 flex items-center gap-2 font-bold text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/70 bg-muted/20 rounded-l-md px-2">
                      <Timer className="h-4 w-4 text-sky-400 flex-shrink-0" />
                      <div className="leading-tight">
                        <div>{language === 'en' ? "HOURS /" : "HORÁRIOS /"}</div>
                        <div>{language === 'en' ? "SHIFTS" : "TURNOS"}</div>
                      </div>
                    </div>

                  {/* Nomes das Bancadas Congelados */}
                  <div className="space-y-6">
                    {Object.keys(ganttData).map(bancada => (
                      <div key={bancada} className="h-16 flex items-center font-bold text-sm text-foreground/90 pl-2">
                        {bancada.replace(/([a-zA-Z]+)(\d+)/, '$1 $2')}
                      </div>
                    ))}
                  </div>
                </div>

                {/* ÁREA DA LINHA DO TEMPO (GANTT) COM ROLAGEM HORIZONTAL INDEPENDENTE */}
                <div className="flex-1 min-w-0 overflow-x-auto custom-scrollbar pb-6">
                  {(() => {
                    const [yearStr, monthStr, dayStr] = selectedDate.split('-');
                    const yNum = parseInt(yearStr, 10);
                    const mNum = parseInt(monthStr, 10) - 1;
                    const dNum = parseInt(dayStr, 10);

                    const totalDuration = (timeDomain[1] - timeDomain[0]) || 1;
                    const turno1StartMs = new Date(yNum, mNum, dNum, 5, 42, 0).getTime();
                    const turno2StartMs = new Date(yNum, mNum, dNum, 15, 0, 0).getTime();

                    const leftPercT1 = ((turno1StartMs - timeDomain[0]) / totalDuration) * 100;
                    const leftPercT2 = ((turno2StartMs - timeDomain[0]) / totalDuration) * 100;

                    return (
                      <div style={{ minWidth: `${Math.max(2200, timeGrid.length * 240)}px`, minHeight: '350px' }} className="py-6 px-10 relative">
                        
                        {/* Régua Horizontal de Horas (Eixo X) com identificação clara dos Turnos, Início 1ºT (05:42), Início 2ºT (15:00) e Meia Hora (:30) */}
                        <div className="flex items-center mb-4 h-12 border-b border-border/70 bg-muted/20 rounded-md relative">
                          <div className="flex-1 relative h-full">
                            {/* Marcador na régua para Início do 1º Turno (05:42) */}
                            {leftPercT1 >= 0 && leftPercT1 <= 100 && (
                              <div 
                                className="absolute top-0 bottom-0 flex flex-col items-center -translate-x-1/2 z-20 pointer-events-none" 
                                style={{ left: `${leftPercT1}%` }}
                              >
                                <span className="text-[9px] font-black text-sky-300 bg-sky-950 px-1 rounded border border-sky-400 whitespace-nowrap mb-0.5 shadow-sm">
                                  {language === 'en' ? "1st Shift (Start)" : "1º Turno (Início)"}
                                </span>
                                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded shadow-sm border text-sky-300 bg-sky-950/95 border-sky-400 shadow-md">
                                  05:42
                                </span>
                                <div className="w-1 h-1.5 mt-auto bg-sky-400"></div>
                              </div>
                            )}

                            {timeGrid.map(t => {
                              const leftPerc = ((t - timeDomain[0]) / totalDuration) * 100;
                              const date = new Date(t);
                              const hour = date.getHours();
                              const minute = date.getMinutes();
                              const totalMins = hour * 60 + minute;
                              const label = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
                              
                              const isT1 = totalMins >= 5 * 60 && totalMins < 15 * 60;
                              const isTrocaTurno = hour === 15 && minute === 0;
                              const isT2 = totalMins >= 15 * 60;

                              const halfT = t + 1800000;
                              const hasHalf = halfT < timeDomain[1];
                              const halfPerc = ((halfT - timeDomain[0]) / totalDuration) * 100;

                              return (
                                <React.Fragment key={`ruler-group-${t}`}>
                                  {/* Marcador da Hora Cheia */}
                                  <div 
                                    className="absolute top-0 bottom-0 flex flex-col items-center -translate-x-1/2 z-10" 
                                    style={{ left: `${leftPerc}%` }}
                                  >
                                    {/* Identificador de Turno acima da Hora */}
                                    {isTrocaTurno ? (
                                      <span className="text-[9px] font-black text-amber-300 bg-amber-950 px-1 rounded border border-amber-500 whitespace-nowrap mb-0.5">
                                        {language === 'en' ? "2nd Shift (Start)" : "2º Turno (Início)"}
                                      </span>
                                    ) : isT1 ? (
                                      <span className="text-[9px] font-bold text-sky-400 whitespace-nowrap mb-0.5">
                                        {language === 'en' ? "1st Shift" : "1º Turno"}
                                      </span>
                                    ) : isT2 ? (
                                      <span className="text-[9px] font-bold text-amber-400 whitespace-nowrap mb-0.5">
                                        {language === 'en' ? "2nd Shift" : "2º Turno"}
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-muted-foreground whitespace-nowrap mb-0.5">
                                        {language === 'en' ? "Off" : "Ext"}
                                      </span>
                                    )}

                                    {/* Badge da Hora */}
                                    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded shadow-sm border ${
                                      isTrocaTurno 
                                        ? 'text-amber-300 bg-amber-950/90 border-amber-500 shadow-md' 
                                        : isT2 
                                        ? 'text-foreground/90 bg-card/90 border-amber-500/40' 
                                        : 'text-foreground/90 bg-card/90 border-border/60'
                                    }`}>
                                      {label}
                                    </span>

                                    {/* Traço vertical do marcador */}
                                    <div className={`w-0.5 h-1.5 mt-auto ${isTrocaTurno ? 'bg-amber-500 w-1' : 'bg-primary/70'}`}></div>
                                  </div>

                                  {/* Tracinho de Meia Hora (:30) entre a escala */}
                                  {hasHalf && (
                                    <div 
                                      className="absolute top-0 bottom-0 flex flex-col items-center justify-end -translate-x-1/2 pointer-events-none pb-0.5 z-0" 
                                      style={{ left: `${halfPerc}%` }}
                                    >
                                      <span className="text-[8px] font-mono text-muted-foreground/60 mb-0.5">:30</span>
                                      <div className="w-0.5 h-2 bg-border/80"></div>
                                    </div>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>

                        {/* Linhas verticais de grade para cada hora e meia hora descendo pelas bancadas */}
                        <div className="absolute top-16 bottom-16 left-10 right-10 pointer-events-none z-0">
                          {/* Linha vertical de Início do 1º Turno (05:42) descendo por todas as bancadas */}
                          {leftPercT1 >= 0 && leftPercT1 <= 100 && (
                            <div 
                              className="absolute top-0 bottom-0 border-l-2 border-sky-400/90 z-10 pointer-events-none" 
                              style={{ left: `${leftPercT1}%` }} 
                            >
                              <div className="absolute top-2 -left-20 bg-sky-950/90 border border-sky-400/80 text-sky-300 font-bold text-[10px] px-2 py-0.5 rounded shadow-md whitespace-nowrap">
                                {language === 'en' ? "◀ 1st Shift Start (05:42)" : "◀ Início do 1º Turno (05:42)"}
                              </div>
                            </div>
                          )}

                          {/* Linha vertical de Início do 2º Turno (15:00) descendo por todas as bancadas */}
                          {leftPercT2 >= 0 && leftPercT2 <= 100 && (
                            <div 
                              className="absolute top-0 bottom-0 border-l-2 border-amber-500/80 z-10 pointer-events-none" 
                              style={{ left: `${leftPercT2}%` }} 
                            >
                              <div className="absolute top-2 -left-20 bg-amber-950/90 border border-amber-500/80 text-amber-300 font-bold text-[10px] px-2 py-0.5 rounded shadow-md whitespace-nowrap">
                                {language === 'en' ? "◀ 2nd Shift Start (15:00)" : "◀ Início do 2º Turno (15:00)"}
                              </div>
                            </div>
                          )}

                          {timeGrid.map(t => {
                            const leftPerc = ((t - timeDomain[0]) / totalDuration) * 100;
                            const date = new Date(t);
                            const isTrocaTurno = date.getHours() === 15 && date.getMinutes() === 0;

                            const halfT = t + 1800000;
                            const hasHalf = halfT < timeDomain[1];
                            const halfPerc = ((halfT - timeDomain[0]) / totalDuration) * 100;

                            return (
                              <React.Fragment key={`grid-group-${t}`}>
                                <div 
                                  className={`absolute top-0 bottom-0 ${
                                    isTrocaTurno 
                                      ? 'border-l-2 border-amber-500/80 z-10' 
                                      : 'border-l border-border/40 border-dashed'
                                  }`} 
                                  style={{ left: `${leftPerc}%` }} 
                                />

                                {/* Linha vertical pontilhada de meia hora */}
                                {hasHalf && (
                                  <div 
                                    className="absolute top-0 bottom-0 border-l border-border/20 border-dotted" 
                                    style={{ left: `${halfPerc}%` }} 
                                  />
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>

                        {/* Linhas das Bancadas */}
                        <div 
                          className="space-y-6"
                          onMouseLeave={() => setInspectedBatch(prev => prev?.pinned ? prev : null)}
                        >
                          {Object.entries(ganttData).map(([bancada, batches], rowIndex) => {
                            const sortedBatches = [...batches].sort((a: any, b: any) => a.tStart - b.tStart);

                            return (
                              <div 
                                key={bancada} 
                                className="h-16 flex items-center relative group hover:!z-50 transition-all"
                                style={{ zIndex: 30 - rowIndex }}
                              >
                                {/* Área da Timeline */}
                                <div className="w-full relative h-16 bg-muted/10 rounded-lg border border-border/20 z-10">

                                  {/* Bateladas da Bancada com Setup pós-parada e Teórico sincronizado */}
                                  {sortedBatches.map((bat: any, bIdx: number) => {
                                    // Coordenadas do teste físico
                                    const hasRealStages = !!(bat.stages && bat.stages.length > 0 && bat.stages[0].start && bat.stages[bat.stages.length - 1].end);
                                    let testEnd = hasRealStages
                                      ? bat.stages[bat.stages.length - 1].end
                                      : (bat.fim ? new Date(bat.fim).getTime() : bat.pEnd);
                                    let testStart = hasRealStages
                                      ? bat.stages[0].start
                                      : Math.max(bat.pStart, testEnd - ((bat.TeoricoTeste || Math.max(1, (bat.Teórico || 41) - (bat.TeoricoSetup || 6))) * 60000));
                                    if (testEnd <= testStart) testEnd = testStart + ((bat.Prático || 35) * 60000);

                                    const pLeft = Math.max(0, ((testStart - timeDomain[0]) / totalDuration) * 100);
                                    const pWidth = Math.max(0.6, ((testEnd - testStart) / totalDuration) * 100);

                                    // Início do intervalo: turno (05:42 ou 15:00) na 1ª batelada, ou término da anterior nas seguintes
                                    const prevBat = bIdx > 0 ? sortedBatches[bIdx - 1] : null;
                                    const prevEnd = prevBat 
                                      ? ((prevBat.stages && prevBat.stages.length > 0 && prevBat.stages[prevBat.stages.length - 1].end) 
                                          ? prevBat.stages[prevBat.stages.length - 1].end 
                                          : (prevBat.fim ? new Date(prevBat.fim).getTime() : prevBat.pEnd))
                                      : ((selectedTurno === 't2' && testStart >= turno2StartMs) ? turno2StartMs : turno1StartMs);

                                    const gapStart = Math.min(prevEnd, testStart);
                                    const setupDuration = (bat.TeoricoSetup || 6) * 60000;
                                    const totalGap = Math.max(0, testStart - gapStart);

                                    // Regra: se o intervalo total exceder a tolerância de setup (+1 min),
                                    // a PARADA vem PRIMEIRO, e o SETUP vem DEPOIS (imediatamente antes do teste)
                                    const hasParada = totalGap > (setupDuration + 60000);

                                    let paradaStart = 0;
                                    let paradaEnd = 0;
                                    let paradaMs = 0;
                                    let paradaMin = 0;
                                    let setupStart = 0;
                                    let setupEnd = 0;
                                    let setupMs = 0;
                                    let setupMin = 0;

                                    if (hasParada) {
                                      paradaStart = gapStart;
                                      paradaEnd = testStart - setupDuration;
                                      paradaMs = paradaEnd - paradaStart;
                                      paradaMin = Math.round(paradaMs / 60000);

                                      setupStart = testStart - setupDuration;
                                      setupEnd = testStart;
                                      setupMs = setupDuration;
                                      setupMin = Math.round(setupMs / 60000);
                                    } else {
                                      setupStart = gapStart;
                                      setupEnd = testStart;
                                      setupMs = Math.max(0, setupEnd - setupStart);
                                      setupMin = Math.round((setupMs / 60000) * 10) / 10;
                                    }

                                    // O balão de setup e o tempo teórico iniciam JUNTOS!
                                    const theoricStart = setupStart;
                                    const nominalTheoricMs = (bat.Teórico || 41) * 60000;

                                    // O teórico encerra no término do ciclo ou até o nominal (sem invadir a próxima atividade)
                                    const theoricEnd = Math.min(theoricStart + nominalTheoricMs, testEnd);
                                    const effectiveTheoricDurationMs = Math.max(60000, theoricEnd - theoricStart);

                                    const tLeft = Math.max(0, ((theoricStart - timeDomain[0]) / totalDuration) * 100);
                                    const tWidth = Math.max(0.6, (effectiveTheoricDurationMs / totalDuration) * 100);

                                    // Percentual de setup teórico dentro da barra teórica: alinha perfeitamente com o início do ensaio prático
                                    const setupTheoricPerc = Math.min(100, Math.max(0, (setupMs / effectiveTheoricDurationMs) * 100));

                                    const effectiveStages = getEffectiveStages(bat);
                                    const totalStageDuration = effectiveStages.reduce((acc: number, s: any) => acc + s.durationMs, 0) || 1;
                                    const isInspected = inspectedBatch?.id === bat.id && inspectedBatch?.bancada === bancada;

                                    // Bloco de Parada (se houver atraso anterior ao setup)
                                    let stopNode = null;
                                    if (hasParada && paradaMin > 0) {
                                      const stopLeft = Math.max(0, ((paradaStart - timeDomain[0]) / totalDuration) * 100);
                                      const stopWidth = Math.max(0.5, (paradaMs / totalDuration) * 100);
                                      const isFirstStop = bIdx === 0;
                                      const stopId = isFirstStop 
                                        ? (language === 'en' ? "Initial Stop" : "Parada Inicial") 
                                        : (language === 'en' ? `Pre-Stop ${bat.id}` : `Parada Pré-${bat.id}`);

                                      stopNode = (
                                        <div 
                                          key={`stop-${bat.id}`}
                                          className="absolute top-2 h-6 rounded-md bg-[#ff0000] border border-white/20 shadow-sm flex items-center justify-center cursor-pointer transition-all hover:brightness-110 z-20 overflow-hidden" 
                                          style={{ left: `${stopLeft}%`, width: `${stopWidth}%` }}
                                          onMouseEnter={() => {
                                            setInspectedBatch({
                                              id: stopId,
                                              bancada,
                                              turnoInfo: getBatchTurno(paradaStart),
                                              modelo: bat.modelo || "G2.5",
                                              pStart: paradaStart,
                                              fim: paradaEnd,
                                              Teórico: 0,
                                              TeoricoSetup: 0,
                                              TeoricoTest: 0,
                                              Prático: paradaMin,
                                              Parada: paradaMin,
                                              effectiveStages: [
                                                { name: language === 'en' ? "Actual Stop Time" : "Tempo de Parada Real", durationMs: paradaMs, durationMin: paradaMin.toFixed(1) }
                                              ],
                                              motivo: isFirstStop 
                                                ? (language === 'en' ? "Waiting for bench activities to start" : "Aguardando início das atividades na bancada") 
                                                : (bat.motivo || (language === 'en' ? "Stop between batches exceeding changeover time" : "Parada entre bateladas excedendo tempo de troca"))
                                            });
                                          }}
                                          onClick={() => {
                                            setInspectedBatch(prev => 
                                              prev?.id === stopId && prev?.bancada === bancada && prev?.pinned
                                                ? null
                                                : {
                                                    id: stopId,
                                                    bancada,
                                                    turnoInfo: getBatchTurno(paradaStart),
                                                    modelo: bat.modelo || "G2.5",
                                                    pStart: paradaStart,
                                                    fim: paradaEnd,
                                                    Teórico: 0,
                                                    TeoricoSetup: 0,
                                                    TeoricoTest: 0,
                                                    Prático: paradaMin,
                                                    Parada: paradaMin,
                                                    effectiveStages: [
                                                      { name: "Tempo de Parada Real", durationMs: paradaMs, durationMin: paradaMin.toFixed(1) }
                                                    ],
                                                    motivo: isFirstStop ? "Aguardando início das atividades na bancada" : (bat.motivo || "Parada entre bateladas excedendo tempo de troca"),
                                                    pinned: true
                                                  }
                                            );
                                          }}
                                          title={language === 'en'
                                            ? `Actual Stop: +${paradaMin}m (from ${new Date(paradaStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} to ${new Date(paradaEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                                            : `Parada Real: +${paradaMin}m (das ${new Date(paradaStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} até ${new Date(paradaEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                                        >
                                          <span className="text-[10px] font-black text-white truncate px-1 select-none flex items-center gap-1">
                                            +{paradaMin}m
                                            {isFirstStop && stopWidth > 3 && <span className="text-[8px] font-semibold opacity-90 hidden sm:inline">{language === 'en' ? "Initial Stop" : "Parada Inicial"}</span>}
                                          </span>
                                        </div>
                                      );
                                    }

                                    // Bloco de Troca de Setup (vem DEPOIS da parada, imediatamente antes das etapas de ensaio)
                                    let setupNode = null;
                                    if (setupMs > 30000) {
                                      const sLeft = Math.max(0, ((setupStart - timeDomain[0]) / totalDuration) * 100);
                                      const sWidth = Math.max(0.5, (setupMs / totalDuration) * 100);
                                      const isFirstSetup = bIdx === 0;
                                      const setupId = isFirstSetup 
                                        ? (language === 'en' ? "Initial Setup" : "Setup Inicial") 
                                        : (language === 'en' ? `Setup ${bat.id}` : `Setup ${bat.id}`);

                                      setupNode = (
                                        <div 
                                          key={`setup-${bat.id}`}
                                          className="absolute top-2 h-6 rounded-md bg-sky-500/20 border border-sky-400/50 text-sky-200 shadow-sm flex items-center justify-center cursor-pointer transition-all hover:brightness-110 z-20 overflow-hidden" 
                                          style={{ left: `${sLeft}%`, width: `${sWidth}%` }}
                                          onMouseEnter={() => {
                                            setInspectedBatch({
                                              id: setupId,
                                              bancada,
                                              turnoInfo: getBatchTurno(setupStart),
                                              modelo: bat.modelo || "G2.5",
                                              pStart: setupStart,
                                              fim: setupEnd,
                                              Teórico: bat.TeoricoSetup || 6,
                                              TeoricoSetup: bat.TeoricoSetup || 6,
                                              TeoricoTest: 0,
                                              Prático: setupMin,
                                              Parada: 0,
                                              effectiveStages: [
                                                { name: language === 'en' ? "Setup Changeover / Preparation" : "Troca de Setup / Preparação", durationMs: setupMs, durationMin: setupMin.toFixed(1) }
                                              ],
                                              motivo: isFirstSetup 
                                                ? (language === 'en' ? "Shift opening and initial bench prep" : "Abertura de turno e preparação inicial da bancada") 
                                                : (language === 'en' ? "Meter changeover and preparation on bench" : "Troca e preparação de medidores na bancada")
                                            });
                                          }}
                                          onClick={() => {
                                            setInspectedBatch(prev => 
                                              prev?.id === setupId && prev?.bancada === bancada && prev?.pinned
                                                ? null
                                                : {
                                                    id: setupId,
                                                    bancada,
                                                    turnoInfo: getBatchTurno(setupStart),
                                                    modelo: bat.modelo || "G2.5",
                                                    pStart: setupStart,
                                                    fim: setupEnd,
                                                    Teórico: bat.TeoricoSetup || 6,
                                                    TeoricoSetup: bat.TeoricoSetup || 6,
                                                    TeoricoTest: 0,
                                                    Prático: setupMin,
                                                    Parada: 0,
                                                    effectiveStages: [
                                                      { name: language === 'en' ? "Setup Changeover / Preparation" : "Troca de Setup / Preparação", durationMs: setupMs, durationMin: setupMin.toFixed(1) }
                                                    ],
                                                    motivo: isFirstSetup 
                                                      ? (language === 'en' ? "Shift opening and initial bench prep" : "Abertura de turno e preparação inicial da bancada") 
                                                      : (language === 'en' ? "Meter changeover and preparation on bench" : "Troca e preparação de medidores na bancada"),
                                                    pinned: true
                                                  }
                                            );
                                          }}
                                          title={language === 'en'
                                            ? `Setup Changeover: ${setupMin} min (from ${new Date(setupStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} to ${new Date(setupEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                                            : `Troca de Setup: ${setupMin} min (das ${new Date(setupStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} até ${new Date(setupEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                                        >
                                          <span className="text-[9px] font-bold truncate px-1 select-none flex items-center gap-1">
                                            Setup
                                            {setupMin > 2 && <span className="text-[8px] opacity-80">{setupMin}m</span>}
                                          </span>
                                        </div>
                                      );
                                    }

                                    // Verificação de atraso para salvar a batelada após o ensaio físico
                                    const saveTimeMs = bat.fim ? new Date(bat.fim).getTime() : bat.pEnd;
                                    const saveDelayMs = Math.max(0, saveTimeMs - testEnd);
                                    const saveDelayMin = Math.round(saveDelayMs / 60000);
                                    const hasSaveDelay = saveDelayMin >= 3;

                                    return (
                                      <React.Fragment key={bat.id}>
                                        {stopNode}
                                        {setupNode}

                                        {/* Barra Prática do Ensaio (Etapas reais ocupando 100% da barra de ensaio) */}
                                        <div 
                                          className={`absolute top-2 h-6 rounded-md opacity-95 hover:opacity-100 transition-all cursor-pointer flex overflow-hidden shadow-sm z-20 ${
                                            bat.is_inspecao
                                              ? 'border-2 border-dashed border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.6)]'
                                              : hasSaveDelay 
                                              ? 'border-2 border-red-500 ring-2 ring-red-500/60 shadow-[0_0_10px_rgba(239,68,68,0.7)]' 
                                              : 'border border-background/20'
                                          } ${
                                            isInspected ? '!ring-2 !ring-primary ring-offset-1 ring-offset-background z-30' : ''
                                          }`}
                                          style={{ left: `${pLeft}%`, width: `${pWidth}%` }}
                                          onMouseEnter={() => {
                                            const stages = getEffectiveStages(bat);
                                            const turnoInfo = getBatchTurno(bat.fim);
                                            setInspectedBatch({ 
                                              ...bat, 
                                              bancada, 
                                              effectiveStages: stages, 
                                              turnoInfo,
                                              saveDelayMin,
                                              testEndStr: new Date(testEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                              saveTimeStr: new Date(saveTimeMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                            });
                                          }}
                                          onClick={() => {
                                            const stages = getEffectiveStages(bat);
                                            const turnoInfo = getBatchTurno(bat.fim);
                                            setInspectedBatch(prev => 
                                              prev?.id === bat.id && prev?.bancada === bancada && prev?.pinned 
                                                ? null 
                                                : { 
                                                    ...bat, 
                                                    bancada, 
                                                    effectiveStages: stages, 
                                                    turnoInfo, 
                                                    saveDelayMin,
                                                    testEndStr: new Date(testEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                                    saveTimeStr: new Date(saveTimeMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                                    pinned: true 
                                                  }
                                            );
                                          }}
                                          title={`${bat.id} (${bancada})${bat.is_inspecao ? ` [INSPEÇÃO -I: ${bat.com_i}/${bat.total_meters} med.]` : ''}: ${new Date(testStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date(testEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${hasSaveDelay ? ` [Atraso no salvamento: +${saveDelayMin}m]` : ''}`}
                                        >
                                          {/* Efeito Hachurado Diagonal para Bateladas de Inspeção (-I) */}
                                          {bat.is_inspecao && (
                                            <div 
                                              className="absolute inset-0 pointer-events-none z-30 opacity-70"
                                              style={{
                                                backgroundImage: 'repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.45) 0px, rgba(255, 255, 255, 0.45) 4px, transparent 4px, transparent 9px)'
                                              }}
                                            />
                                          )}

                                          {effectiveStages.map((stage: any, idx: number) => {
                                            const style = getStageStyle(stage.name);
                                            const stageWidthPerc = (stage.durationMs / totalStageDuration) * 100;
                                            const isQmin = (stage.name || '').toLowerCase().includes('qmin') || style.label === 'Qmin';

                                            return (
                                              <div 
                                                key={idx} 
                                                className={`${style.bg} h-full relative border-r border-white/20 last:border-r-0 flex-shrink-0 transition-opacity hover:opacity-90 flex items-center justify-center overflow-hidden`}
                                                style={{ width: `${stageWidthPerc}%` }} 
                                                title={`${style.label} ${isQmin && bat.modelo ? `(${bat.modelo})` : ''}: ${stage.durationMin} min`}
                                              >
                                                {isQmin && (
                                                  <span className="text-xs font-bold text-white px-1.5 truncate select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.7)] flex items-center gap-1 z-40">
                                                    {bat.modelo || 'Qmin'}
                                                    {bat.is_inspecao && (
                                                      <span className="text-[10px] bg-amber-500 text-black font-extrabold px-1 rounded shadow-sm">
                                                        -I
                                                      </span>
                                                    )}
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>

                                        {/* Barra Teórica Inferior (inicia exatamente com o Setup Prático, alinhando Setup Teórico e Ensaio Teórico) */}
                                        <div 
                                          className="absolute top-10 h-3 rounded-sm opacity-90 shadow-sm flex overflow-hidden border border-background/20 z-10 cursor-pointer hover:opacity-100" 
                                          style={{ left: `${tLeft}%`, width: `${tWidth}%` }}
                                          title={`Teórico ${bat.id}: ${bat.TeoricoSetup}m Setup + ${bat.TeoricoTest}m Ensaio (Total: ${bat.Teórico}m)`}
                                          onClick={() => {
                                            const stages = getEffectiveStages(bat);
                                            const turnoInfo = getBatchTurno(bat.fim);
                                            setInspectedBatch({ ...bat, bancada, effectiveStages: stages, turnoInfo, pinned: true });
                                          }}
                                        >
                                          <div 
                                            className="h-full bg-primary/40 border-r border-white/20" 
                                            style={{ width: `${setupTheoricPerc}%` }} 
                                            title={`Setup Teórico: ${bat.TeoricoSetup} min`}
                                          />
                                          <div 
                                            className="h-full bg-primary" 
                                            style={{ width: `${100 - setupTheoricPerc}%` }} 
                                            title={`Ensaio Teórico: ${bat.TeoricoTest} min`}
                                          />
                                        </div>
                                      </React.Fragment>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                    <div className="flex justify-center items-center gap-6 mt-8 mb-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-primary rounded-sm"></div> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Theoretical Time (Bottom Bar)" : "Tempo Teórico (Barra Inferior)"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-sky-500/30 border border-sky-400/60 rounded-sm"></div> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Setup Changeover" : "Troca de Setup"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-orange-500 rounded-sm"></div> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Actual Time (Stages)" : "Tempo Prático (Etapas)"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-[#ff0000] rounded-sm"></div> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Stop Time" : "Tempo de Parada"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-sm border-2 border-red-500 bg-orange-500/20 shadow-[0_0_8px_rgba(239,68,68,0.7)] flex-shrink-0"></div> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Red Border (Save Delay)" : "Borda Vermelha (Atraso no Salvamento)"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-4 h-4 rounded-sm border-2 border-dashed border-amber-400 bg-amber-500/40 relative overflow-hidden flex-shrink-0"
                          style={{
                            backgroundImage: 'repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.6) 0px, rgba(255, 255, 255, 0.6) 2px, transparent 2px, transparent 5px)'
                          }}
                        /> 
                        <span className="text-xs text-muted-foreground font-medium">{language === 'en' ? "Inspection (-I) (Hatched)" : "Inspeção (-I) (Balão Hachurado)"}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
                </div>
              </div>
            )}
            </CardContent>
            </Card>

            {/* SUMÁRIO TOTAIS */}
            {hasData && (
              <div className="flex flex-wrap items-center justify-between bg-card p-4 rounded-xl shadow-sm border border-border">
                <div className="flex items-center gap-6">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{language === 'en' ? "Total Theor. Time" : "Soma T. Teórico"}</span>
                    <span className="text-xl font-bold text-sky-400">{totals.theoric} min</span>
                  </div>
                  <div className="flex flex-col border-l border-border pl-6">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{language === 'en' ? "Total Actual Time" : "Soma T. Prático"}</span>
                    <span className="text-xl font-bold text-orange-500">{totals.pratico} min</span>
                  </div>
                  <div className="flex flex-col border-l border-border pl-6">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{language === 'en' ? "Total Stop Time" : "Tempo Total Parado"}</span>
                    <span className="text-xl font-bold text-[#ff0000]">{totals.parada} min</span>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{language === 'en' ? "Global Deviation" : "Desvio Global"}</span>
                    <span className="text-[10px] text-muted-foreground font-normal">{language === 'en' ? "(Actual - Theor.)" : "(Prático - Teórico)"}</span>
                  </div>
                  <Badge 
                    variant={totals.pratico > totals.theoric ? "destructive" : "default"} 
                    className={`mt-1 text-sm font-bold shadow-sm ${totals.pratico > totals.theoric ? 'bg-[#ff0000] text-white hover:bg-red-700' : 'bg-emerald-600 text-white'}`}
                  >
                    {totals.pratico > totals.theoric ? '+' : ''}{totals.pratico - totals.theoric} min
                  </Badge>
                </div>
              </div>
            )}

            {/* TABELA */}
            <Card className="shadow-lg border-border/50 bg-card">
              <CardHeader className="bg-muted/20 border-b border-border/50 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ListFilter className="h-5 w-5 text-primary" />
                  {t("fluxo.records_title")}
                </CardTitle>
                <Button onClick={exportToExcel} size="sm" variant="outline" className="gap-2 text-primary border-primary/50 hover:bg-primary/10">
                  <Download className="h-4 w-4" /> {t("common.export_excel")}
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto w-full">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="font-semibold text-center w-[120px] cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('bancada_id')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_bench")} {sortConfig?.key === 'bancada_id' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center w-[110px]">{t("fluxo.col_shift")}</TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('start_time')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_start")} {sortConfig?.key === 'start_time' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('cTime')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_end")} {sortConfig?.key === 'cTime' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('modelo')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_model")} {sortConfig?.key === 'modelo' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('theoric')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_theoric")} {sortConfig?.key === 'theoric' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('diffMin')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_actual")} {sortConfig?.key === 'diffMin' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold text-center cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleSort('parada')}>
                          <div className="flex items-center justify-center gap-1">{t("fluxo.col_status")} {sortConfig?.key === 'parada' ? (sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3"/> : <ChevronDown className="h-3 w-3"/>) : null}</div>
                        </TableHead>
                        <TableHead className="font-semibold w-[400px]">{t("fluxo.col_reason")}</TableHead>
                        <TableHead className="w-[100px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedData.map((row: any, idx: number) => {
                        const isDuplicado = row.is_duplicidade;
                        const key = `${row.bancada_id}_${row.end_time}`;
                        const turno = getBatchTurno(row.cTime || row.end_time, language === 'en');
                        
                        let inicioStr = row.start_time ? new Date(row.start_time).toLocaleTimeString(language === 'en' ? 'en-US' : 'pt-BR') : 'N/A';
                        let fimStr = row.cTime ? new Date(row.cTime).toLocaleTimeString(language === 'en' ? 'en-US' : 'pt-BR') : 'N/A';

                        return (
                          <TableRow key={idx} className="hover:bg-muted/10 transition-colors">
                            <TableCell className="text-center font-bold text-lg">{row.bancada_id || (language === 'en' ? 'Unnamed' : 'Sem Nome')}</TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className={`text-[10px] font-bold ${turno.color}`}>
                                {turno.shortLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center font-medium text-muted-foreground">{inicioStr}</TableCell>
                            <TableCell className="text-center font-medium text-muted-foreground">{fimStr}</TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="bg-background text-xs">{row.modelo || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell className="text-center font-medium">{row.theoric} min</TableCell>
                            <TableCell className="text-center font-bold text-orange-500">{row.diffMin} min</TableCell>
                            <TableCell className="text-center">
                              {isDuplicado ? (
                                <Badge variant="destructive" className="flex items-center gap-1 mx-auto w-fit">
                                  <AlertCircle className="h-3 w-3" /> {language === 'en' ? "Duplicate" : "Duplicidade"}
                                </Badge>
                              ) : row.parada > 0 ? (
                                <Badge className="bg-[#ff0000] hover:bg-red-700 flex items-center gap-1 mx-auto w-fit text-white font-bold border-none shadow-sm">
                                  <Timer className="h-3 w-3" /> {language === 'en' ? `Stop (+${row.parada}m)` : `Parada (+${row.parada}m)`}
                                </Badge>
                              ) : (
                                <Badge className="bg-green-500 hover:bg-green-600 flex items-center gap-1 mx-auto w-fit text-white">
                                  <CheckCircle2 className="h-3 w-3" /> Normal
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <Input
                                placeholder={isDuplicado ? (language === 'en' ? "Justify duplicate..." : "Justifique a duplicidade...") : (language === 'en' ? "What is the reason for the stop?" : "Qual o motivo da parada?")}
                                className={`h-9 shadow-sm focus-visible:ring-1 ${isDuplicado ? 'border-destructive/50 focus-visible:ring-destructive' : 'focus-visible:ring-primary'}`}
                                value={motivos[key] !== undefined ? motivos[key] : (row.motivo || '')}
                                onChange={(e) => setMotivos({ ...motivos, [key]: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveMotivo(row);
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <Button 
                                size="sm" 
                                className="w-full gap-1 shadow-md hover:shadow-lg transition-all"
                                onClick={() => handleSaveMotivo(row)}
                              >
                                <Save className="h-4 w-4" /> {language === 'en' ? "Save" : "Salvar"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
