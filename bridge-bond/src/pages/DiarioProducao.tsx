import React, { useState, useMemo, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Calendar as CalendarIcon, 
  Activity, 
  Loader2, 
  Lock, 
  Edit2, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight,
  Target,
  CheckCircle2,
  TrendingUp,
  Layers,
  Filter,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/i18n/LanguageContext";

const MESES = [
  { value: 1, label: "Janeiro", labelEn: "January", short: "Jan", shortEn: "Jan" },
  { value: 2, label: "Fevereiro", labelEn: "February", short: "Fev", shortEn: "Feb" },
  { value: 3, label: "Março", labelEn: "March", short: "Mar", shortEn: "Mar" },
  { value: 4, label: "Abril", labelEn: "April", short: "Abr", shortEn: "Apr" },
  { value: 5, label: "Maio", labelEn: "May", short: "Mai", shortEn: "May" },
  { value: 6, label: "Junho", labelEn: "June", short: "Jun", shortEn: "Jun" },
  { value: 7, label: "Julho", labelEn: "July", short: "Jul", shortEn: "Jul" },
  { value: 8, label: "Agosto", labelEn: "August", short: "Ago", shortEn: "Aug" },
  { value: 9, label: "Setembro", labelEn: "September", short: "Set", shortEn: "Sep" },
  { value: 10, label: "Outubro", labelEn: "October", short: "Out", shortEn: "Oct" },
  { value: 11, label: "Novembro", labelEn: "November", short: "Nov", shortEn: "Nov" },
  { value: 12, label: "Dezembro", labelEn: "December", short: "Dez", shortEn: "Dec" },
];

const fetchDiarioProducao = async () => {
  const res = await fetch(`/api/diario-producao?_t=${Date.now()}`, {
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache",
      "Pragma": "no-cache"
    }
  });
  if (!res.ok) throw new Error("Erro ao buscar dados do diário de produção");
  return res.json();
};

const updateTarget = async ({ op_num, target_date, programado, admin_password, username }: any) => {
  const res = await fetch("/api/diario-producao/target", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op_num, target_date, programado, admin_password, username })
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || "Erro ao atualizar programado");
  }
  return res.json();
};

export default function DiarioProducao() {
  const { t, language } = useLanguage();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth() + 1); // 1 a 12
  const [pickerYear, setPickerYear] = useState<number>(() => now.getFullYear());
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // Filtros combináveis de OP e Modelo
  const [selectedOp, setSelectedOp] = useState<string>("all");
  const [selectedModelo, setSelectedModelo] = useState<string>("all");
  
  // Checkbox de agrupamento de OEE por dia (padrão: true / marcado)
  const [agruparOee, setAgruparOee] = useState<boolean>(true);

  // Checkbox de agrupamento/separação de OEE por turno (padrão: true / marcado)
  const [agruparOeePorTurno, setAgruparOeePorTurno] = useState<boolean>(true);

  // Modal para edição de programação diária com proteção por senha (***)
  const [editTargetModal, setEditTargetModal] = useState<{
    open: boolean;
    op_num: string;
    opsList: string[];
    target_date: string;
    locked: boolean;
    currentVal: number;
    newProgramado: string;
    adminPassword: string;
    error: string;
  }>({
    open: false,
    op_num: "",
    opsList: [],
    target_date: "",
    locked: false,
    currentVal: 0,
    newProgramado: "",
    adminPassword: "",
    error: ""
  });
  
  const queryClient = useQueryClient();
  
  const { data, isLoading } = useQuery({
    queryKey: ["diario_producao"],
    queryFn: fetchDiarioProducao
  });

  const mutation = useMutation({
    mutationFn: updateTarget,
    onSuccess: async (_result, variables) => {
      // 1. Atualização imediata no cache do React Query (Zero lag na UI)
      queryClient.setQueryData(["diario_producao"], (oldData: any) => {
        if (!Array.isArray(oldData)) return oldData;
        return oldData.map((row: any) => {
          const matchesDate = row.data_ensaio === variables.target_date;
          const matchesOp = row.op_num === variables.op_num || (row.opsList && row.opsList.includes(variables.op_num));
          if (matchesDate && matchesOp) {
            return {
              ...row,
              programadoDiaria: variables.programado,
              programadoLocked: true
            };
          }
          return row;
        });
      });

      // 2. Invalida e força o refetch explícito aguardado do backend
      await queryClient.invalidateQueries({ queryKey: ["diario_producao"] });
      await queryClient.refetchQueries({ queryKey: ["diario_producao"] });

      // 3. Fecha o modal
      setEditTargetModal(prev => ({ ...prev, open: false, error: "", adminPassword: "" }));
    },
    onError: (error: any) => {
      setEditTargetModal(prev => ({ ...prev, error: error.message }));
    }
  });

  const handleTargetClick = (row: any) => {
    const defaultOp = (row.opsList && row.opsList.length > 0) ? row.opsList[0] : row.op_num;
    setEditTargetModal({
      open: true,
      op_num: defaultOp,
      opsList: row.opsList || [row.op_num],
      target_date: row.data_ensaio,
      locked: !!row.programadoLocked,
      currentVal: row.programadoDiaria || 0,
      newProgramado: String(row.programadoDiaria || 0),
      adminPassword: "",
      error: ""
    });
  };

  const handleConfirmTargetSubmit = () => {
    const progNum = parseInt(editTargetModal.newProgramado, 10);
    if (isNaN(progNum) || progNum < 0) {
      setEditTargetModal(prev => ({ ...prev, error: "Informe uma quantidade válida maior ou igual a zero." }));
      return;
    }
    if (editTargetModal.locked && !editTargetModal.adminPassword.trim()) {
      setEditTargetModal(prev => ({ ...prev, error: "Informe a senha do Administrador para autorizar a alteração." }));
      return;
    }

    setEditTargetModal(prev => ({ ...prev, error: "" }));
    const currentUser = localStorage.getItem("currentUser") || "";
    mutation.mutate({
      op_num: editTargetModal.op_num,
      target_date: editTargetModal.target_date,
      programado: progNum,
      admin_password: editTargetModal.adminPassword,
      username: currentUser
    });
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(prev => prev - 1);
      setPickerYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(prev => prev + 1);
      setPickerYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const monthObj = MESES.find(m => m.value === selectedMonth) || MESES[selectedMonth - 1];
  const monthName = language === 'en' ? monthObj.labelEn : monthObj.label;

  // Listas de OPs e Modelos disponíveis para os selects de filtro
  const { availableOps, availableModelos } = useMemo(() => {
    if (!data) return { availableOps: [], availableModelos: [] };
    
    const monthStr = String(selectedMonth).padStart(2, '0');
    const startStr = `${selectedYear}-${monthStr}-01`;
    const endStr = `${selectedYear}-${monthStr}-31`;
    
    // Dados específicos do mês
    const monthData = data.filter((row: any) => row.data_ensaio >= startStr && row.data_ensaio <= endStr);
    const sourceData = monthData.length > 0 ? monthData : data;
    
    const opsSet = new Set<string>();
    const modSet = new Set<string>();

    sourceData.forEach((r: any) => {
      if (r.op_num) opsSet.add(r.op_num);
      if (r.modelo && r.modelo !== 'N/A') modSet.add(r.modelo);
    });

    return {
      availableOps: Array.from(opsSet).sort(),
      availableModelos: Array.from(modSet).sort()
    };
  }, [data, selectedYear, selectedMonth]);

  // Se trocar de mês e o filtro selecionado não existir no novo mês, restaura para 'all'
  useEffect(() => {
    if (selectedOp !== "all" && availableOps.length > 0 && !availableOps.includes(selectedOp)) {
      setSelectedOp("all");
    }
    if (selectedModelo !== "all" && availableModelos.length > 0 && !availableModelos.includes(selectedModelo)) {
      setSelectedModelo("all");
    }
  }, [availableOps, availableModelos, selectedOp, selectedModelo]);

  // Filtragem exclusivamente mensal com suporte a OP e Modelo, e agrupamento condicional
  const flattenedRows = useMemo(() => {
    if (!data) return [];
    
    const monthStr = String(selectedMonth).padStart(2, '0');
    const startStr = `${selectedYear}-${monthStr}-01`;
    const endStr = `${selectedYear}-${monthStr}-31`;
    
    const filtered = data.filter((row: any) => {
      const inMonth = row.data_ensaio >= startStr && row.data_ensaio <= endStr;
      if (!inMonth) return false;
      if (selectedOp !== "all" && row.op_num !== selectedOp) return false;
      if (selectedModelo !== "all" && row.modelo !== selectedModelo) return false;

      // Ocultar dias sem qualquer atividade (programado = 0 e ensaiados = 0)
      const prog = row.programadoDiaria || 0;
      const ens = row.realizadoDiaria?.ensaiados || 0;
      if (prog === 0 && ens === 0) return false;

      return true;
    });

    // Mapear limites físicos de cada OP (total_medidores_op)
    const opLimitsGlobal = new Map<string, number>();
    filtered.forEach((r: any) => {
      if (r.op_num) {
        const lim = r.total_medidores_op || r.qtd_apontada || 0;
        if (lim > 0) opLimitsGlobal.set(r.op_num, lim);
      }
    });

    let processedRows: any[] = [];

    if (agruparOee) {
      // Agrupar por data_ensaio + modelo
      const groupedMap = new Map<string, any>();

      filtered.forEach((row: any) => {
        const groupKey = `${row.data_ensaio}_${row.modelo}`;
        if (!groupedMap.has(groupKey)) {
          groupedMap.set(groupKey, {
            ...row,
            opsList: [row.op_num],
            op_num: row.op_num,
            total_medidores_op: row.total_medidores_op || row.qtd_apontada || 0,
            opDailyAprovMap: { [row.op_num]: row.realizadoDiaria?.aprovados || 0 },
            opLimitsMap: { [row.op_num]: row.total_medidores_op || row.qtd_apontada || 0 },
            programadoDiaria: row.programadoDiaria || 0,
            realizadoDiaria: {
              aprovados: row.realizadoDiaria?.aprovados || 0,
              ensaiados: row.realizadoDiaria?.ensaiados || 0
            },
            bancadasMap: new Map<string, any>(),
            bancadasTurnoMap: new Map<string, any>()
          });
        } else {
          const existing = groupedMap.get(groupKey);
          if (!existing.opsList.includes(row.op_num)) {
            existing.opsList.push(row.op_num);
            existing.opsList.sort();
            existing.op_num = existing.opsList.join(', ');
          }
          existing.opDailyAprovMap[row.op_num] = (existing.opDailyAprovMap[row.op_num] || 0) + (row.realizadoDiaria?.aprovados || 0);
          existing.opLimitsMap[row.op_num] = row.total_medidores_op || row.qtd_apontada || 0;
          existing.programadoDiaria += (row.programadoDiaria || 0);
          existing.realizadoDiaria.aprovados += (row.realizadoDiaria?.aprovados || 0);
          existing.realizadoDiaria.ensaiados += (row.realizadoDiaria?.ensaiados || 0);
          if (row.programadoLocked) existing.programadoLocked = true;
        }

        // Consolidar as bancadas para este dia e modelo
        const groupEntry = groupedMap.get(groupKey);
        (row.bancadas || []).forEach((b: any) => {
          if (!groupEntry.bancadasMap.has(b.bancada)) {
            groupEntry.bancadasMap.set(b.bancada, { ...b });
          } else {
            const cur = groupEntry.bancadasMap.get(b.bancada);
            cur.ensaiados = (cur.ensaiados || 0) + (b.ensaiados || 0);
            cur.aprovados = (cur.aprovados || 0) + (b.aprovados || 0);
          }
        });
        (row.bancadasTurno || []).forEach((bt: any) => {
          const key = `${bt.bancada}__${bt.turnoKey || bt.turnoTag}`;
          if (!groupEntry.bancadasTurnoMap.has(key)) {
            groupEntry.bancadasTurnoMap.set(key, { ...bt });
          } else {
            const cur = groupEntry.bancadasTurnoMap.get(key);
            cur.ensaiados = (cur.ensaiados || 0) + (bt.ensaiados || 0);
            cur.aprovados = (cur.aprovados || 0) + (bt.aprovados || 0);
          }
        });
      });

      processedRows = Array.from(groupedMap.values()).map(entry => {
        const bancadas = Array.from(entry.bancadasMap.values());
        const bancadasTurno = Array.from(entry.bancadasTurnoMap.values()).sort((a: any, b: any) => {
          const tA = a.turnoKey || (a.turnoTag === '2ºT' ? 't2' : 't1');
          const tB = b.turnoKey || (b.turnoTag === '2ºT' ? 't2' : 't1');
          if (tA !== tB) return tA.localeCompare(tB);
          return a.bancada.localeCompare(b.bancada);
        });
        return {
          ...entry,
          bancadas,
          bancadasTurno
        };
      });
    } else {
      processedRows = filtered.map(row => ({
        ...row,
        opsList: [row.op_num],
        opDailyAprovMap: { [row.op_num]: row.realizadoDiaria?.aprovados || 0 },
        opLimitsMap: { [row.op_num]: row.total_medidores_op || row.qtd_apontada || 0 },
        bancadasTurno: (row.bancadasTurno || []).slice().sort((a: any, b: any) => {
          const tA = a.turnoKey || (a.turnoTag === '2ºT' ? 't2' : 't1');
          const tB = b.turnoKey || (b.turnoTag === '2ºT' ? 't2' : 't1');
          if (tA !== tB) return tA.localeCompare(tB);
          return a.bancada.localeCompare(b.bancada);
        })
      }));
    }

    // Ordenar de forma cronológica crescente (do dia mais antigo para o mais novo)
    processedRows.sort((a: any, b: any) => {
      if (a.data_ensaio === b.data_ensaio) {
        return (a.modelo || "").localeCompare(b.modelo || "");
      }
      return a.data_ensaio.localeCompare(b.data_ensaio);
    });

    // Calcular o Acumulado global do mês linha por linha respeitando o teto de medidores de cada OP
    const runningOpAprovMap = new Map<string, number>();
    let runProg = 0;
    let runEns = 0;

    return processedRows.map((row: any) => {
      runProg += (row.programadoDiaria || 0);
      runEns += (row.realizadoDiaria?.ensaiados || 0);

      // Acumular aprovações por OP
      if (row.opDailyAprovMap) {
        Object.keys(row.opDailyAprovMap).forEach(opId => {
          const current = runningOpAprovMap.get(opId) || 0;
          runningOpAprovMap.set(opId, current + (row.opDailyAprovMap[opId] || 0));
        });
      } else if (row.op_num) {
        const current = runningOpAprovMap.get(row.op_num) || 0;
        runningOpAprovMap.set(row.op_num, current + (row.realizadoDiaria?.aprovados || 0));
      }

      // Calcular o runAprov garantindo que nenhuma OP ultrapasse seu total físico de medidores
      let calculatedRunAprov = 0;
      if (selectedOp !== "all") {
        const maxOp = opLimitsGlobal.get(selectedOp) || row.total_medidores_op || row.qtd_apontada || Infinity;
        const totalAprovOp = runningOpAprovMap.get(selectedOp) || 0;
        calculatedRunAprov = Math.min(maxOp, totalAprovOp);
      } else {
        runningOpAprovMap.forEach((aprovCount, opId) => {
          const maxOp = opLimitsGlobal.get(opId) || Infinity;
          calculatedRunAprov += Math.min(maxOp, aprovCount);
        });
      }

      return {
        ...row,
        runProg,
        runAprov: calculatedRunAprov,
        runEns
      };
    });
  }, [data, selectedYear, selectedMonth, selectedOp, selectedModelo, agruparOee]);

  // Totais do mês para os cards de resumo considerando filtros ativos e teto físico das OPs
  const monthlyTotals = useMemo(() => {
    let prog = 0;
    let ens = 0;
    const opsSet = new Set<string>();
    const diasSet = new Set<string>();
    const opTotalAprovMap = new Map<string, number>();
    const opLimitsGlobal = new Map<string, number>();

    flattenedRows.forEach((r: any) => {
      prog += (r.programadoDiaria || 0);
      ens += (r.realizadoDiaria?.ensaiados || 0);
      
      if (r.opDailyAprovMap) {
        Object.keys(r.opDailyAprovMap).forEach(opId => {
          opTotalAprovMap.set(opId, (opTotalAprovMap.get(opId) || 0) + (r.opDailyAprovMap[opId] || 0));
          if (r.opLimitsMap && r.opLimitsMap[opId]) {
            opLimitsGlobal.set(opId, r.opLimitsMap[opId]);
          }
        });
      } else if (r.op_num) {
        opTotalAprovMap.set(r.op_num, (opTotalAprovMap.get(r.op_num) || 0) + (r.realizadoDiaria?.aprovados || 0));
        if (r.total_medidores_op || r.qtd_apontada) {
          opLimitsGlobal.set(r.op_num, r.total_medidores_op || r.qtd_apontada);
        }
      }

      if (r.opsList && Array.isArray(r.opsList)) {
        r.opsList.forEach((op: string) => opsSet.add(op));
      } else if (r.op_num) {
        opsSet.add(r.op_num);
      }
      if (r.data_ensaio) diasSet.add(r.data_ensaio);
    });

    let cappedAprovTotal = 0;
    if (selectedOp !== "all") {
      const maxOp = opLimitsGlobal.get(selectedOp) || (flattenedRows[0]?.total_medidores_op) || Infinity;
      const totalOp = opTotalAprovMap.get(selectedOp) || 0;
      cappedAprovTotal = Math.min(maxOp, totalOp);
    } else {
      opTotalAprovMap.forEach((count, opId) => {
        const maxOp = opLimitsGlobal.get(opId) || Infinity;
        cappedAprovTotal += Math.min(maxOp, count);
      });
    }

    const taxaAprov = ens > 0 ? ((cappedAprovTotal / ens) * 100).toFixed(1) : "0.0";
    const atingimento = prog > 0 ? ((cappedAprovTotal / prog) * 100).toFixed(1) : "0.0";

    return {
      prog,
      aprov: cappedAprovTotal,
      ens,
      taxaAprov,
      atingimento,
      totalOps: opsSet.size,
      totalDias: diasSet.size
    };
  }, [flattenedRows, selectedOp]);

  const hasData = flattenedRows.length > 0;
  const isAnyFilterActive = selectedOp !== "all" || selectedModelo !== "all";

  return (
    <AppLayout>
      <div className="p-6 max-w-[1600px] mx-auto space-y-6">
        
        {/* CABEÇALHO COM CONTROLE DE CALENDÁRIO MENSAL */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-primary flex items-center gap-2">
              <Activity className="h-8 w-8 text-primary" />
              {language === 'en' ? "Daily Production Log" : "Diário de Produção"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {language === 'en' 
                ? "Monthly Consolidated View • Production history and test records by PO" 
                : "Visão Mensal consolidada • Histórico de produção e ensaios por OP"}
            </p>
          </div>

          {/* CALENDÁRIO DE MESES E ANO */}
          <div className="flex items-center gap-1.5 bg-card p-1.5 rounded-xl border border-border shadow-sm">
            {/* Navegação Rápida: Mês Anterior */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrevMonth}
              className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted/60"
              title={language === 'en' ? "Previous Month" : "Mês Anterior"}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {/* Popover do Calendário de Meses e Ano */}
            <Popover open={isCalendarOpen} onOpenChange={(open) => {
              setIsCalendarOpen(open);
              if (open) setPickerYear(selectedYear);
            }}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="h-9 px-3 gap-2.5 font-bold text-foreground bg-muted/20 hover:bg-muted/50 border-border/70 min-w-[210px] justify-between shadow-none"
                >
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="capitalize">{language === 'en' ? `${monthName} ${selectedYear}` : `${monthName} de ${selectedYear}`}</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground opacity-70" />
                </Button>
              </PopoverTrigger>

              <PopoverContent className="w-80 p-3 bg-card border border-border shadow-2xl z-50 rounded-xl" align="end">
                {/* Cabeçalho do Popover: Navegação do Ano */}
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-border/60">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => setPickerYear(prev => prev - 1)}
                    title={language === 'en' ? "Previous Year" : "Ano Anterior"}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  
                  <div className="font-extrabold text-base text-foreground tracking-wide flex items-center gap-1">
                    <span>{pickerYear}</span>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => setPickerYear(prev => prev + 1)}
                    title={language === 'en' ? "Next Year" : "Próximo Ano"}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {/* Grade dos 12 Meses */}
                <div className="grid grid-cols-3 gap-2">
                  {MESES.map((m) => {
                    const isSelected = selectedYear === pickerYear && selectedMonth === m.value;
                    const isCurrentRealMonth = now.getFullYear() === pickerYear && (now.getMonth() + 1) === m.value;
                    return (
                      <Button
                        key={m.value}
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSelectedMonth(m.value);
                          setSelectedYear(pickerYear);
                          setIsCalendarOpen(false);
                        }}
                        className={`h-9 text-xs font-semibold relative transition-all ${
                          isSelected 
                            ? "bg-primary text-primary-foreground font-bold shadow-md" 
                            : "hover:bg-primary/10 hover:text-primary hover:border-primary/40 border-border/60"
                        }`}
                      >
                        {language === 'en' ? m.labelEn : m.label}
                        {isCurrentRealMonth && !isSelected && (
                          <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-primary" />
                        )}
                      </Button>
                    );
                  })}
                </div>

                {/* Rodapé do Popover: Atalho para o Mês Atual */}
                <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const curMonth = now.getMonth() + 1;
                      const curYear = now.getFullYear();
                      setSelectedMonth(curMonth);
                      setSelectedYear(curYear);
                      setPickerYear(curYear);
                      setIsCalendarOpen(false);
                    }}
                    className="text-xs text-primary font-semibold hover:bg-primary/10 h-7 px-2"
                  >
                    {language === 'en' ? "Go to Current Month" : "Ir para Mês Atual"}
                  </Button>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                  </span>
                </div>
              </PopoverContent>
            </Popover>

            {/* Navegação Rápida: Próximo Mês */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNextMonth}
              className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted/60"
              title={language === 'en' ? "Next Month" : "Próximo Mês"}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* CARDS DE RESUMO DO MÊS (ADAPTADOS AOS FILTROS) */}
        {hasData && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-3 duration-500">
            <Card className="bg-card shadow-sm border-border">
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-primary" />
                  {language === 'en' ? "Monthly Planned" : "Programado no Mês"}
                </span>
                <span className="text-3xl font-bold text-primary mt-1">
                  {monthlyTotals.prog.toLocaleString(language === 'en' ? 'en-US' : 'pt-BR')}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {language === 'en' 
                    ? `in ${monthlyTotals.totalDias} production day${monthlyTotals.totalDias !== 1 ? 's' : ''}` 
                    : `em ${monthlyTotals.totalDias} dia${monthlyTotals.totalDias !== 1 ? 's' : ''} de produção`}
                </span>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm border-border">
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                  {language === 'en' ? "Monthly Passed" : "Aprovados no Mês"}
                </span>
                <span className="text-3xl font-bold text-green-600 mt-1">
                  {monthlyTotals.aprov.toLocaleString(language === 'en' ? 'en-US' : 'pt-BR')}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {language === 'en' 
                    ? `${monthlyTotals.atingimento}% of planned target` 
                    : `${monthlyTotals.atingimento}% da meta programada`}
                </span>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm border-border">
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-orange-500" />
                  {language === 'en' ? "Monthly Tested" : "Ensaios no Mês"}
                </span>
                <span className="text-3xl font-bold text-orange-500 mt-1">
                  {monthlyTotals.ens.toLocaleString(language === 'en' ? 'en-US' : 'pt-BR')}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {language === 'en' ? "total volume submitted to test" : "volume total submetido a ensaio"}
                </span>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm border-border">
              <CardContent className="p-4 flex flex-col justify-center items-center">
                <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
                  {language === 'en' ? "Pass Rate" : "Taxa de Aprovação"}
                </span>
                <span className="text-3xl font-bold text-sky-400 mt-1">
                  {monthlyTotals.taxaAprov}%
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {language === 'en' 
                    ? `${monthlyTotals.totalOps} distinct PO${monthlyTotals.totalOps !== 1 ? 's' : ''} worked` 
                    : `${monthlyTotals.totalOps} OP${monthlyTotals.totalOps !== 1 ? 's' : ''} distintas trabalhadas`}
                </span>
              </CardContent>
            </Card>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !hasData ? (
          <Card className="flex flex-col justify-center items-center h-64 text-muted-foreground border-dashed">
            <CalendarIcon className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="font-semibold text-foreground">
              {language === 'en' ? "No production data found for the selected filters." : "Nenhum dado de produção encontrado para os filtros selecionados."}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {isAnyFilterActive 
                ? (language === 'en' ? "Try clearing the PO or Model filters to view other records for the month." : "Tente limpar os filtros de OP ou Modelo para visualizar os demais registros do mês.") 
                : (language === 'en' ? `No records found in ${monthName} ${selectedYear}. Use the calendar above to navigate.` : `Nenhum registro encontrado em ${monthName} de ${selectedYear}. Utilize o calendário acima para navegar.`)}
            </p>
            {isAnyFilterActive && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedOp("all");
                  setSelectedModelo("all");
                }}
                className="mt-4 gap-1.5 text-primary border-primary/40 hover:bg-primary/10"
              >
                <X className="h-3.5 w-3.5" />
                {language === 'en' ? "Clear PO and Model Filters" : "Limpar Filtros de OP e Modelo"}
              </Button>
            )}
          </Card>
        ) : (
          <Card className="shadow-lg border-primary/20">
            {/* CABEÇALHO DO CARD COM FILTROS DE OP E MODELO (ONDE O USUÁRIO DESENHOU) */}
            <CardHeader className="bg-primary/5 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CalendarIcon className="h-5 w-5 text-primary" />
                  {language === 'en' ? `Monthly Production Tracking — ${monthName} ${selectedYear}` : `Acompanhamento Mensal de Produção — ${monthName} de ${selectedYear}`}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {language === 'en' 
                    ? `${monthlyTotals.totalDias} day${monthlyTotals.totalDias !== 1 ? 's' : ''} recorded • ${monthlyTotals.totalOps} PO${monthlyTotals.totalOps !== 1 ? 's' : ''} tested${isAnyFilterActive ? " (filtered)" : ""}`
                    : `${monthlyTotals.totalDias} dia${monthlyTotals.totalDias !== 1 ? 's' : ''} com registro • ${monthlyTotals.totalOps} OP${monthlyTotals.totalOps !== 1 ? 's' : ''} ensaiadas${isAnyFilterActive && " (filtrado)"}`}
                </p>
              </div>

              {/* ÁREA DOS FILTROS DE OP, MODELO E BADGE DO MÊS */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Filtro de OP */}
                <div className="flex items-center gap-1.5 bg-background/80 border border-border/80 px-2.5 py-1 rounded-lg shadow-sm">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'en' ? "PO:" : "OP:"}</span>
                  <select
                    value={selectedOp}
                    onChange={(e) => setSelectedOp(e.target.value)}
                    className="h-7 text-xs bg-transparent border-none outline-none font-bold text-primary cursor-pointer max-w-[130px]"
                  >
                    <option value="all">{language === 'en' ? "All POs" : "Todas as OPs"}</option>
                    {availableOps.map((op) => (
                      <option key={op} value={op}>{language === 'en' ? `PO ${op}` : `OP ${op}`}</option>
                    ))}
                  </select>
                </div>

                {/* Filtro de Modelo */}
                <div className="flex items-center gap-1.5 bg-background/80 border border-border/80 px-2.5 py-1 rounded-lg shadow-sm">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{language === 'en' ? "Model:" : "Modelo:"}</span>
                  <select
                    value={selectedModelo}
                    onChange={(e) => setSelectedModelo(e.target.value)}
                    className="h-7 text-xs bg-transparent border-none outline-none font-bold text-primary cursor-pointer max-w-[150px]"
                  >
                    <option value="all">{language === 'en' ? "All Models" : "Todos os Modelos"}</option>
                    {availableModelos.map((mod) => (
                      <option key={mod} value={mod}>{mod}</option>
                    ))}
                  </select>
                </div>

                {/* Checkbox Agrupamento por Dia */}
                <label className="flex items-center gap-2 bg-background/80 border border-border/80 px-2.5 py-1 rounded-lg shadow-sm cursor-pointer select-none text-xs font-semibold text-foreground hover:bg-muted/30 transition-colors">
                  <input
                    type="checkbox"
                    checked={agruparOee}
                    onChange={(e) => setAgruparOee(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer"
                  />
                  <span>{language === 'en' ? "Group by Day" : "Agrupar por Dia"}</span>
                </label>

                {/* Checkbox Separação por Turno */}
                <label className="flex items-center gap-2 bg-background/80 border border-border/80 px-2.5 py-1 rounded-lg shadow-sm cursor-pointer select-none text-xs font-semibold text-foreground hover:bg-muted/30 transition-colors">
                  <input
                    type="checkbox"
                    checked={agruparOeePorTurno}
                    onChange={(e) => setAgruparOeePorTurno(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer"
                  />
                  <span>{language === 'en' ? "Separate by Shift" : "Separar por Turno"}</span>
                </label>

                {/* Botão Limpar Filtros */}
                {isAnyFilterActive && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedOp("all");
                      setSelectedModelo("all");
                    }}
                    className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                    title={language === 'en' ? "Clear PO and Model filters" : "Limpar filtros de OP e Modelo"}
                  >
                    <X className="h-3.5 w-3.5" />
                    {language === 'en' ? "Clear" : "Limpar"}
                  </Button>
                )}

                {/* Badge Mês */}
                <Badge variant="outline" className="font-mono text-xs px-2.5 py-1 text-primary border-primary/40 bg-primary/10">
                  {language === 'en' ? "Month" : "Mês"} {String(selectedMonth).padStart(2, '0')}/{selectedYear}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0 overflow-x-auto max-h-[600px] overflow-y-auto">
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-20 backdrop-blur-sm shadow-sm">
                  <TableRow>
                    <TableHead className="w-[280px] border-r font-bold">{language === 'en' ? "PO / MODEL / DATE" : "OP / MODELO / DATA"}</TableHead>
                    <TableHead className="text-center border-r font-bold">{language === 'en' ? <>DAILY<br/>PLANNED</> : <>PROGRAMADO<br/>DIÁRIA</>}</TableHead>
                    <TableHead className="text-center border-r font-bold">{language === 'en' ? <>DAILY<br/>ACTUAL</> : <>REALIZADO<br/>DIÁRIA</>}</TableHead>
                    <TableHead className="text-center border-r font-bold text-primary">{language === 'en' ? <>CUMULATIVE<br/>PLANNED</> : <>ACUMULADO<br/>PROGRAMADO</>}</TableHead>
                    <TableHead className="text-center border-r font-bold text-primary">{language === 'en' ? <>CUMULATIVE<br/>ACTUAL</> : <>ACUMULADO<br/>REALIZADO</>}</TableHead>
                    <TableHead className="font-bold min-w-[300px]">{language === 'en' ? "BENCHES PRODUCTION DATA" : "DADOS DE PRODUÇÃO DAS BANCADAS"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flattenedRows.map((row: any) => (
                    <TableRow key={`${row.opsList ? row.opsList.join('_') : row.op_num}_${row.data_ensaio}_${row.modelo}`} className="hover:bg-muted/20 border-b-2 border-primary/40">
                      <TableCell className="border-r align-top pt-4">
                        {/* Data do Ensaio */}
                        <div className="mb-2 pb-2 border-b border-border/50">
                          <div className="font-bold text-base text-primary flex items-center gap-2 mb-1">
                            <CalendarIcon className="h-4 w-4" />
                            {row.data_ensaio.split('-').reverse().join('/')}
                          </div>
                        </div>

                        {/* OP e MODELO LADO A LADO COM DESTAQUE */}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {row.opsList && row.opsList.length > 1 ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {row.opsList.map((op: string) => (
                                  <Badge key={op} variant="outline" className="font-bold text-xs bg-muted/40 border-primary/40 text-foreground py-0.5 px-2">
                                    OP {op}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="font-bold text-base text-foreground">OP {row.op_num}</span>
                            )}
                            {row.modelo && (
                              <Badge className="bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold text-xs tracking-wide px-2 py-0.5">
                                {row.modelo}
                              </Badge>
                            )}
                          </div>
                          {row.descricao_produto && (
                            <span className="text-[11px] text-muted-foreground block mt-1 line-clamp-1" title={row.descricao_produto}>
                              {row.descricao_produto}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center border-r align-middle">
                        <div 
                          className="flex items-center justify-center gap-2 group cursor-pointer hover:bg-muted/30 p-2 rounded-md transition-colors" 
                          onClick={() => handleTargetClick(row)}
                          title="Clique para editar a quantidade programada"
                        >
                          <span className="text-lg font-bold">{row.programadoDiaria}</span>
                          {row.programadoLocked ? (
                            <Lock className="h-3.5 w-3.5 text-red-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                          ) : (
                            <Edit2 className="h-3.5 w-3.5 text-muted-foreground opacity-50 group-hover:opacity-100 transition-opacity" />
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center border-r align-middle bg-muted/5">
                        <div className="flex flex-col items-center justify-center gap-1 font-mono">
                           <span className="text-green-600 font-bold text-base">{row.realizadoDiaria?.aprovados || 0} <span className="text-xs font-sans">A</span></span>
                           <span className="text-orange-500 font-bold text-base">{row.realizadoDiaria?.ensaiados || 0} <span className="text-xs font-sans">E</span></span>
                        </div>
                      </TableCell>

                      <TableCell className="text-center border-r text-lg font-bold text-primary align-middle bg-primary/5 font-mono">
                        {row.runProg}
                      </TableCell>

                      <TableCell className="text-center border-r align-middle bg-primary/5 font-mono">
                        <div className="flex flex-col items-center justify-center gap-1">
                           <span className="text-green-600 font-bold text-base">{row.runAprov} <span className="text-xs font-sans">A</span></span>
                           <span className="text-orange-500 font-bold text-base">{row.runEns} <span className="text-xs font-sans">E</span></span>
                        </div>
                      </TableCell>

                      <TableCell className="p-0 align-top">
                        {(() => {
                          if (agruparOeePorTurno && row.bancadasTurno && row.bancadasTurno.length > 0) {
                            // Agrupar por turno mantendo a sequência das bancadas
                            const turnosMap = new Map<string, { label: string; tag: string; bancadas: any[] }>();
                            row.bancadasTurno.forEach((b: any) => {
                              const tKey = b.turnoKey || (b.turnoTag === '2ºT' ? 't2' : 't1');
                              if (!turnosMap.has(tKey)) {
                                turnosMap.set(tKey, {
                                  label: b.turno || (tKey === 't1' ? '1º Turno' : tKey === 't2' ? '2º Turno' : 'Extraturno'),
                                  tag: b.turnoTag || (tKey === 't1' ? '1ºT' : tKey === 't2' ? '2ºT' : 'Ext'),
                                  bancadas: []
                                });
                              }
                              turnosMap.get(tKey)!.bancadas.push(b);
                            });

                            const turnoKeysSorted = Array.from(turnosMap.keys()).sort();

                            return (
                              <div className="w-full h-full">
                                <Table className="m-0 border-none bg-transparent">
                                  <TableHeader>
                                    <TableRow className="hover:bg-transparent border-b bg-muted/10">
                                      <TableHead className="text-[10px] h-8 px-2">{language === 'en' ? "BENCH" : "BANCADA"}</TableHead>
                                      <TableHead className="text-[10px] h-8 px-2 text-center">{language === 'en' ? "TESTED" : "ENSAIADOS"}</TableHead>
                                      <TableHead className="text-[10px] h-8 px-2 text-center text-emerald-500 font-semibold">{language === 'en' ? "APPROVED" : "APROVADOS"}</TableHead>
                                      <TableHead className="text-[10px] h-8 px-2 text-center text-rose-500 font-semibold">{language === 'en' ? "REJECTED" : "REJEITADOS"}</TableHead>
                                      <TableHead className="text-[10px] h-8 px-2 text-center font-bold text-primary">{language === 'en' ? "% APPROVAL" : "% APROVAÇÃO"}</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {turnoKeysSorted.map((tKey, tIndex) => {
                                      const grupo = turnosMap.get(tKey)!;
                                      const sumEnsaiados = grupo.bancadas.reduce((acc, x) => acc + (x.ensaiados ?? 0), 0);
                                      const sumAprovados = grupo.bancadas.reduce((acc, x) => acc + (x.aprovados ?? 0), 0);
                                      const sumRejeitados = Math.max(0, sumEnsaiados - sumAprovados);
                                      const avgAprovacao = sumEnsaiados > 0 ? ((sumAprovados / sumEnsaiados) * 100).toFixed(1) + "%" : "0.0%";

                                      const isLastTurno = tIndex === turnoKeysSorted.length - 1;
                                      const shiftTagDisplay = language === 'en' 
                                        ? (grupo.tag === '1ºT' ? '1st' : grupo.tag === '2ºT' ? '2nd' : 'Off') 
                                        : grupo.tag;

                                      return (
                                        <React.Fragment key={tKey}>
                                          {/* Bancadas individuais do Turno em sequência */}
                                          {grupo.bancadas.map((b: any, bIdx: number) => {
                                            const ens = b.ensaiados ?? 0;
                                            const apr = b.aprovados ?? 0;
                                            const rej = Math.max(0, ens - apr);
                                            const taxa = b.taxaAprovacao || (ens > 0 ? `${((apr / ens) * 100).toFixed(1)}%` : '0.0%');

                                            return (
                                              <TableRow key={`${tKey}_${bIdx}`} className="hover:bg-muted/10 border-b-0">
                                                <TableCell className="text-[11px] py-1.5 px-2 font-medium">
                                                  <div className="flex items-center gap-1.5">
                                                    <span>{b.bancada}</span>
                                                    <span
                                                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold tracking-tight ${
                                                        tKey === 't1'
                                                          ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                                                          : tKey === 't2'
                                                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                                          : 'bg-muted text-muted-foreground border border-border'
                                                      }`}
                                                      title={grupo.label}
                                                    >
                                                      {shiftTagDisplay}
                                                    </span>
                                                  </div>
                                                </TableCell>
                                                <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-medium">{ens}</TableCell>
                                                <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-semibold text-emerald-600 dark:text-emerald-400">{apr}</TableCell>
                                                <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-medium text-rose-500">{rej}</TableCell>
                                                <TableCell className="text-[11px] py-1.5 px-2 text-center font-bold text-primary font-mono">{taxa}</TableCell>
                                              </TableRow>
                                            );
                                          })}

                                          {/* Linha de separação e cálculo do Turno */}
                                          <TableRow className={`hover:bg-muted/30 border-y ${
                                            tKey === 't1' 
                                              ? 'bg-blue-500/10 border-blue-500/30' 
                                              : tKey === 't2'
                                              ? 'bg-amber-500/10 border-amber-500/30'
                                              : 'bg-muted/20 border-border/60'
                                          } ${!isLastTurno ? 'border-b-2 border-b-primary/40' : ''}`}>
                                            <TableCell className="text-[11px] py-1.5 px-2 font-bold">
                                              <div className="flex items-center gap-1.5">
                                                <span
                                                  className={`text-[9px] px-1.5 py-0.5 rounded font-extrabold tracking-tight ${
                                                    tKey === 't1'
                                                      ? 'bg-blue-500 text-white shadow-sm'
                                                      : tKey === 't2'
                                                      ? 'bg-amber-500 text-black shadow-sm'
                                                      : 'bg-muted text-foreground'
                                                  }`}
                                                >
                                                  {shiftTagDisplay}
                                                </span>
                                                <span className="text-[10px] tracking-wide uppercase font-extrabold text-foreground">
                                                  {language === 'en' 
                                                    ? `Total ${grupo.tag === '1ºT' ? '1st Shift' : grupo.tag === '2ºT' ? '2nd Shift' : grupo.tag}` 
                                                    : `Total ${grupo.tag}`}
                                                </span>
                                              </div>
                                            </TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-bold text-foreground">{sumEnsaiados}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">{sumAprovados}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-bold text-rose-500">{sumRejeitados}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-black text-primary">{avgAprovacao}</TableCell>
                                          </TableRow>
                                        </React.Fragment>
                                      );
                                    })}
                                  </TableBody>
                                </Table>
                              </div>
                            );
                          }

                          // Visualização consolidada diária (quando checkbox por turno desmarcado)
                          const bancadas = row.bancadas || [];
                          if (bancadas.length === 0) {
                            return <div className="p-4 text-center text-muted-foreground/50 text-sm h-full flex items-center justify-center">—</div>;
                          }

                          return (
                            <div className="w-full h-full">
                              <Table className="m-0 border-none bg-transparent">
                                <TableHeader>
                                  <TableRow className="hover:bg-transparent border-b bg-muted/10">
                                    <TableHead className="text-[10px] h-8 px-2">{language === 'en' ? "BENCH" : "BANCADA"}</TableHead>
                                    <TableHead className="text-[10px] h-8 px-2 text-center">{language === 'en' ? "TESTED" : "ENSAIADOS"}</TableHead>
                                    <TableHead className="text-[10px] h-8 px-2 text-center text-emerald-500 font-semibold">{language === 'en' ? "APPROVED" : "APROVADOS"}</TableHead>
                                    <TableHead className="text-[10px] h-8 px-2 text-center text-rose-500 font-semibold">{language === 'en' ? "REJECTED" : "REJEITADOS"}</TableHead>
                                    <TableHead className="text-[10px] h-8 px-2 text-center font-bold text-primary">{language === 'en' ? "% APPROVAL" : "% APROVAÇÃO"}</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {bancadas.map((b: any, i: number) => {
                                    const ens = b.ensaiados ?? 0;
                                    const apr = b.aprovados ?? 0;
                                    const rej = Math.max(0, ens - apr);
                                    const taxa = b.taxaAprovacao || (ens > 0 ? `${((apr / ens) * 100).toFixed(1)}%` : '0.0%');

                                    return (
                                      <TableRow key={i} className="hover:bg-transparent border-b-0">
                                        <TableCell className="text-[11px] py-1.5 px-2 font-medium">{b.bancada}</TableCell>
                                        <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-medium">{ens}</TableCell>
                                        <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-semibold text-emerald-600 dark:text-emerald-400">{apr}</TableCell>
                                        <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-medium text-rose-500">{rej}</TableCell>
                                        <TableCell className="text-[11px] py-1.5 px-2 text-center font-bold text-primary font-mono">{taxa}</TableCell>
                                      </TableRow>
                                    );
                                  })}
                                </TableBody>
                              </Table>
                            </div>
                          );
                        })()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="p-4 border-t border-border bg-muted/20 text-xs text-muted-foreground flex gap-6 justify-end">
                 <span><strong className="text-green-600">A</strong> = {language === 'en' ? "Passed" : "Aprovados"}</span>
                 <span><strong className="text-orange-500">E</strong> = {language === 'en' ? "Tests Performed" : "Ensaios Realizados"}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* MODAL DE EDIÇÃO DE PROGRAMAÇÃO COM SENHA MASCARADA (***) */}
        <Dialog open={editTargetModal.open} onOpenChange={(open) => {
          if (!open) {
            setEditTargetModal(prev => ({ ...prev, open: false, error: "", adminPassword: "" }));
          }
        }}>
          <DialogContent className="sm:max-w-[440px] bg-card border-border shadow-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg text-foreground">
                <Target className="h-5 w-5 text-primary" />
                {language === 'en' ? "Edit Planned Quantity" : "Editar Quantidade Programada"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {language === 'en' ? "Daily production target adjustment for " : "Ajuste da meta diária de produção para o dia "}
                <strong className="text-foreground">
                  {editTargetModal.target_date ? editTargetModal.target_date.split('-').reverse().join('/') : ''}
                </strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {/* Seletor de OP caso haja agrupamento de múltiplas OPs */}
              {editTargetModal.opsList && editTargetModal.opsList.length > 1 ? (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">{language === 'en' ? "Production Order (PO)" : "Ordem de Produção (OP)"}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {editTargetModal.opsList.map((op) => (
                      <button
                        type="button"
                        key={op}
                        onClick={() => setEditTargetModal(prev => ({ ...prev, op_num: op }))}
                        className={`px-2.5 py-1 text-xs font-bold rounded-md border transition-all ${
                          editTargetModal.op_num === op
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {language === 'en' ? `PO ${op}` : `OP ${op}`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/20 border border-border/60">
                  <span className="text-xs text-muted-foreground font-semibold">{language === 'en' ? "Selected PO:" : "OP Selecionada:"}</span>
                  <span className="text-sm font-bold text-foreground">{language === 'en' ? `PO ${editTargetModal.op_num}` : `OP ${editTargetModal.op_num}`}</span>
                </div>
              )}

              {/* Campo Quantidade Programada */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{language === 'en' ? "Planned Quantity" : "Quantidade Programada"}</Label>
                <Input
                  type="number"
                  min="0"
                  value={editTargetModal.newProgramado}
                  onChange={(e) => setEditTargetModal(prev => ({ ...prev, newProgramado: e.target.value, error: "" }))}
                  placeholder="Ex: 800"
                  className="font-mono text-base font-bold"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !editTargetModal.locked) {
                      handleConfirmTargetSubmit();
                    }
                  }}
                />
              </div>

              {/* Campo de Senha do Administrador (com máscara de caracteres *) */}
              {editTargetModal.locked && (
                <div className="space-y-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-500">
                    <Lock className="h-4 w-4 flex-shrink-0" />
                    <span>{language === 'en' ? "Schedule already defined (Locked)" : "Programação já definida (Bloqueada)"}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {language === 'en' ? "To change the already programmed value, enter your Administrator password:" : "Para alterar o valor já programado, informe sua senha de Administrador:"}
                  </p>
                  <div className="space-y-1">
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={editTargetModal.adminPassword}
                      onChange={(e) => setEditTargetModal(prev => ({ ...prev, adminPassword: e.target.value, error: "" }))}
                      className="bg-background border-border"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleConfirmTargetSubmit();
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Mensagem de Erro (caso senha incorreta ou valor inválido) */}
              {editTargetModal.error && (
                <div className="p-2.5 rounded-md bg-destructive/15 border border-destructive/30 text-xs text-destructive font-semibold">
                  {editTargetModal.error}
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                type="button"
                onClick={() => setEditTargetModal(prev => ({ ...prev, open: false, error: "", adminPassword: "" }))}
                disabled={mutation.isPending}
              >
                {language === 'en' ? "Cancel" : "Cancelar"}
              </Button>
              <Button
                type="button"
                onClick={handleConfirmTargetSubmit}
                disabled={mutation.isPending}
                className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {language === 'en' ? "Save Schedule" : "Salvar Programação"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
