import { useMemo, useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Search, Download, Loader2, ArrowUp, ArrowDown, Database, EyeOff, Columns3 } from "lucide-react";
import { useColumns, useLayoutConfig } from "@/hooks/useGlobalUniao";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save } from "lucide-react";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TempoPadraoCell, TempoRealCell, EtapasBarGraphCell } from "@/components/EtapasCells";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/i18n/LanguageContext";
import { translateStatus } from "@/i18n/translations";

// Helpers
const formatAccessDate = (val: string | number | null, lang: string = 'pt') => {
  if (!val) return "—";
  const s = String(val).trim();
  if (s.length >= 10 && /^\d+$/.test(s)) {
    try {
      const year = s.substring(0, 2);
      const month = s.substring(2, 4);
      const day = s.substring(4, 6);
      const hour = s.substring(6, 8);
      const minute = s.substring(8, 10);
      return lang === 'en' ? `${month}/${day}/20${year} ${hour}:${minute}` : `${day}/${month}/20${year} ${hour}:${minute}`;
    } catch { return s; }
  }
  try {
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleString(lang === 'en' ? "en-US" : "pt-BR");
  } catch { return s; }
};

const formatJustDate = (val: string | number | null, lang: string = 'pt') => {
  if (!val) return "—";
  const s = String(val).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    if (lang === 'en') {
      const [d, m, y] = s.split('/');
      return `${m}/${d}/${y}`;
    }
    return s;
  }
  try {
    if (s.includes(",")) return s.split(",")[0].trim();
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleDateString(lang === 'en' ? "en-US" : "pt-BR");
  } catch { return s; }
};

const EditableDate = ({ date, setDate, label, isEnglish }: { date: Date | undefined, setDate: (d: Date | undefined) => void, label: string, isEnglish?: boolean }) => {
  const dateFormat = isEnglish ? "MM/dd/yyyy" : "dd/MM/yyyy";
  const [inputValue, setInputValue] = useState(date ? format(date, dateFormat) : "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (date) {
      const formatted = format(date, dateFormat);
      if (inputValue !== formatted) setInputValue(formatted);
    } else {
      setInputValue("");
    }
  }, [date, dateFormat]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^\d/]/g, ""); 
    if (val.length === 2 && !val.includes("/") && e.target.value.length > inputValue.length) val += "/";
    else if (val.length === 5 && val.split("/").length === 2 && e.target.value.length > inputValue.length) val += "/";
    setInputValue(val);

    if (val.length === 10) {
      const parts = val.split("/");
      if (parts.length === 3) {
        const d = isEnglish ? parseInt(parts[1], 10) : parseInt(parts[0], 10);
        const m = isEnglish ? parseInt(parts[0], 10) - 1 : parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const parsedDate = new Date(y, m, d);
        if (!isNaN(parsedDate.getTime()) && parsedDate.getFullYear() === y) {
          setDate(parsedDate);
        }
      }
    } else if (val === "") {
      setDate(undefined);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <div className="relative flex items-center w-full">
          <Input 
            type="text"
            placeholder={isEnglish ? "MM/DD/YYYY" : "DD/MM/AAAA"}
            value={inputValue}
            onChange={handleInputChange}
            className="w-full bg-background/50 pr-10"
            maxLength={10}
          />
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="absolute right-0 h-full w-9 text-muted-foreground hover:text-foreground hover:bg-transparent">
              <CalendarIcon className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
        </div>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="single" selected={date} onSelect={(d) => { setDate(d); setOpen(false); }} initialFocus locale={isEnglish ? enUS : ptBR} />
        </PopoverContent>
      </Popover>
    </div>
  );
};


export default function ConsultaGeral() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const [inputText, setInputText] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [notFound, setNotFound] = useState<string[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchedList, setSearchedList] = useState<string[]>([]);
  const [searchMode, setSearchMode] = useState<"serial" | "date">("serial");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  
  const { data: dbColumns = [], isSuccess: columnsSuccess } = useColumns();
  const { data: layoutConfig, isSuccess: layoutSuccess } = useLayoutConfig();
  const [visibleCols, setVisibleCols] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  
  const [initializedCols, setInitializedCols] = useState(false);
  
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "ASC" | "DESC" }>({
    key: "Save time",
    direction: "DESC",
  });
  const [renderLimit, setRenderLimit] = useState(100);
  
  // Server-side pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  useEffect(() => {
    if (columnsSuccess && layoutSuccess && !initializedCols) {
      if (layoutConfig?.visibleCols && layoutConfig.visibleCols.length > 0) {
        setVisibleCols(layoutConfig.visibleCols);
      } else {
        setVisibleCols(dbColumns.map((c) => c.key as string));
      }
      if (layoutConfig?.columnOrder && layoutConfig.columnOrder.length > 0) {
        setColumnOrder(layoutConfig.columnOrder);
      } else {
        setColumnOrder(dbColumns.map((c) => c.key as string));
      }
      setInitializedCols(true);
    }
  }, [dbColumns, layoutConfig, columnsSuccess, layoutSuccess, initializedCols]);

  const hasLayoutChanges = useMemo(() => {
    if (!initializedCols) return false;
    if (columnOrder.length === 0 || visibleCols.length === 0) return false; // Prevent wipe if empty
    const currentOrder = columnOrder.join(",");
    const savedOrder = (layoutConfig?.columnOrder || dbColumns.map(c => c.key)).join(",");
    const currentVis = [...visibleCols].sort().join(",");
    const savedVis = (layoutConfig?.visibleCols || dbColumns.map(c => c.key)).sort().join(",");
    return currentOrder !== savedOrder || currentVis !== savedVis;
  }, [columnOrder, visibleCols, layoutConfig, dbColumns, initializedCols]);

  const queryClient = useQueryClient();
  const saveLayoutMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/config/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibleCols, columnOrder }),
      });
      if (!res.ok) throw new Error("Falha ao salvar layout");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["layout_config"] });
    }
  });

  useEffect(() => {
    if (columnsSuccess && layoutSuccess && hasLayoutChanges) {
      saveLayoutMutation.mutate();
    }
  }, [columnOrder, visibleCols]);

  const orderedColumns = useMemo(() => {
    if (columnOrder.length === 0) return dbColumns;
    return [...dbColumns].sort((a, b) => {
      const idxA = columnOrder.indexOf(a.key);
      const idxB = columnOrder.indexOf(b.key);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  }, [dbColumns, columnOrder]);

  const { data: config } = useQuery({
    queryKey: ["app_config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_config").select("column_labels").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });

  const getLabel = (key: string, defaultLabel: string) => {
    let lbl = config?.column_labels?.[key] || defaultLabel;
    return String(lbl).replace(/Lotes/g, "Seriais").replace(/LOTES/g, "SERIAIS").replace(/Lote/g, "Serial").replace(/LOTE/g, "SERIAL");
  };

  const getColumnTitle = (key: string, defaultLabel: string) => {
    if (isEnglish) {
      const keyMap: Record<string, string> = {
        "Save time": "Save Time",
        "Data/Hora Original": "Original Date/Time",
        "Error conclusion": "Error Conclusion",
        "Final conclusion": "Final Conclusion",
        "tempo_padrao": "Standard Time",
        "tempo_real": "Actual Time",
        "grafico_etapas": "Stages Timeline",
        "Meter Number": "Meter Number",
        "Meter Position": "Meter Position",
        "Test procedure": "Test Procedure",
        "Operator": "Operator",
        "bancada_id": "Bench",
        "composite_id": "Composite ID",
        "DATA VINCULO": "Binding Date",
        "Data Produção": "Production Date",
        "LACRE": "Seal",
        "LOTE PRODUTO": "Product Batch",
        "COD. LACRE": "Seal Code",
        "SEQ. LOTE": "Batch Seq.",
        "COD. INMETRO": "Inmetro Code",
        "LOTE INMETRO": "Inmetro Batch",
        "Humidity": "Lab Humidity",
        "Labtemperature": "Lab Temperature",
        "Labpressure": "Lab Pressure",
        "Oscilação de Pressão": "Pressure Oscillation"
      };
      if (keyMap[key]) return keyMap[key];
    } else {
      const ptMap: Record<string, string> = {
        "Humidity": "Umidade Laboratório",
        "Labtemperature": "Temperatura Laboratório",
        "Labpressure": "Pressão Laboratório"
      };
      if (ptMap[key]) return ptMap[key];
    }
    return getLabel(key, defaultLabel);
  };

  const queryMutation = useMutation({
    mutationFn: async (serials: string[]) => {
      const res = await fetch("/api/query-geral-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serials })
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || (isEnglish ? "Error in query" : "Erro na consulta"));
      }
      return res.json();
    },
    onSuccess: (data) => {
      setResults(data.results);
      setNotFound(data.notFound);
      setHasSearched(true);
      toast.success(isEnglish ? `Query finished: ${data.results.length} found.` : `Consulta finalizada: ${data.results.length} encontrados.`);
      if (data.notFound.length > 0) {
        toast.warning(isEnglish ? `${data.notFound.length} missing serials.` : `${data.notFound.length} seriais faltantes.`);
      }
    },
    onError: (err: any) => {
      toast.error(err.message);
    }
  });

  const queryDateMutation = useMutation({
    mutationFn: async ({ start, end, page = 1 }: { start: string, end: string, page?: number }) => {
      const res = await fetch("/api/query-geral-date", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: start, endDate: end, page, pageSize: 500 })
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || (isEnglish ? "Error in query" : "Erro na consulta"));
      }
      return res.json();
    },
    onSuccess: (data) => {
      setTotalRecords(data.total || 0);
      if (data.page === 1) {
        setResults(data.results || []);
        toast.success(isEnglish ? `Query started: ${data.total || 0} found in total.` : `Consulta iniciada: ${data.total || 0} encontrados no total.`);
      } else {
        setResults(prev => {
           // Prevent duplicates if same page loads twice
           const existingIds = new Set(prev.map(r => r.id));
           const newResults = (data.results || []).filter((r: any) => !existingIds.has(r.id));
           return [...prev, ...newResults];
        });
      }
      setIsFetchingNextPage(false);
      setNotFound([]);
      setHasSearched(true);
    },
    onError: (err: any) => {
      setIsFetchingNextPage(false);
      toast.error(err.message);
    }
  });

  const handleSearch = () => {
    if (!inputText.trim()) return;
    const serials = inputText.split(/[\n;]+/).map(s => s.trim()).filter(s => s.length > 0);
    if (serials.length === 0) {
      toast.error(isEnglish ? "No valid serial numbers identified." : "Nenhum serial válido identificado.");
      return;
    }
    setSearchMode("serial");
    setSearchedList(serials);
    setRenderLimit(100);
    queryMutation.mutate(serials);
  };

  const handleDateSearch = () => {
    if (!startDate && !endDate) {
      setSearchMode("date");
      setSearchedList([isEnglish ? "General Search (No Filter)" : "Busca Geral (Sem Filtro)"]);
      setRenderLimit(100);
      setCurrentPage(1);
      setTotalRecords(0);
      queryDateMutation.mutate({ start: "", end: "", page: 1 });
      return;
    }

    if (!startDate || !endDate) {
      toast.error(isEnglish ? "Select both dates or none for general search." : "Selecione ambas as datas ou nenhuma para busca geral.");
      return;
    }
    if (startDate > endDate) {
      toast.error(isEnglish ? "Start date cannot be after end date." : "A data inicial não pode ser maior que a final.");
      return;
    }
    const startStr = format(startDate, 'yyyy-MM-dd');
    const endStr = format(endDate, 'yyyy-MM-dd');
    setSearchMode("date");
    const formattedRange = isEnglish
      ? `Date: ${format(startDate, 'MM/dd/yyyy')} to ${format(endDate, 'MM/dd/yyyy')}`
      : `Data: ${format(startDate, 'dd/MM/yyyy')} até ${format(endDate, 'dd/MM/yyyy')}`;
    setSearchedList([formattedRange]);
    setRenderLimit(100);
    setCurrentPage(1);
    setTotalRecords(0);
    queryDateMutation.mutate({ start: startStr, end: endStr, page: 1 });
  };

  const sortedResults = useMemo(() => {
    if (!sortConfig.key) return results;
    return [...results].sort((a, b) => {
      const valA = a[sortConfig.key];
      const valB = b[sortConfig.key];
      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;
      if (valA < valB) return sortConfig.direction === "ASC" ? -1 : 1;
      return sortConfig.direction === "ASC" ? 1 : -1;
    });
  }, [results, sortConfig]);

  const toggleCol = (key: string) =>
    setVisibleCols((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]));

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const bottom = e.currentTarget.scrollHeight - e.currentTarget.scrollTop <= e.currentTarget.clientHeight + 200;
    
    // Virtual rendering bump
    if (bottom && renderLimit < sortedResults.length) {
      setRenderLimit(prev => prev + 100);
    }
    
    // Server pagination fetch
    if (bottom && sortedResults.length >= renderLimit && sortedResults.length < totalRecords && searchMode === "date" && !isFetchingNextPage && !queryDateMutation.isPending) {
       setIsFetchingNextPage(true);
       const nextPage = currentPage + 1;
       setCurrentPage(nextPage);
       const startStr = startDate ? format(startDate, 'yyyy-MM-dd') : "";
       const endStr = endDate ? format(endDate, 'yyyy-MM-dd') : "";
       queryDateMutation.mutate({ start: startStr, end: endStr, page: nextPage });
    }
  };

  const formatValue = (v: any, key: string, isExport = false): string => {
    if (v === null || v === undefined || v === "") return isExport ? "" : "—";
    const excludedKeys = ["ID Mark", "Meter Number", "composite_id", "bancada_id", "LACRE", "LOTE PRODUTO", "COD. LACRE", "SEQ. LOTE", "COD. INMETRO", "LOTE INMETRO", "Meter Position", "Save time", "Data/Hora Original", "timestamp", "sync_at", "DATA VINCULO"];
    if (!excludedKeys.includes(key)) {
      if (typeof v === "number") return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (key === "DATA VINCULO" || key === "Data Produção") return formatJustDate(v as string, language);
    if (key === "Save time" || key === "Data/Hora Original" || key === "timestamp" || key === "sync_at") return isExport ? String(v) : formatAccessDate(v as string, language);
    return String(v);
  };

  const renderCell = (r: any, key: string) => {
    if (key === "tempo_padrao") return <TempoPadraoCell row={r} />;
    if (key === "tempo_real") return <TempoRealCell row={r} />;
    if (key === "grafico_etapas") return <EtapasBarGraphCell row={r} />;

    const v = r[key];
    const strV = String(v ?? "").trim();
    if (strV === "OK") return <Badge variant="outline" className="bg-success/10 text-success border-success/30 text-[10px]">OK</Badge>;
    if (strV === "NK") return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 text-[10px]">NK</Badge>;
    if (key === "Error conclusion" || key === "Final conclusion") {
      const cls = String(v).includes("Aprovado") ? "bg-success/10 text-success border-success/30" : String(v).includes("Reprovado") ? "bg-destructive/10 text-destructive border-destructive/30" : "bg-warning/10 text-warning border-warning/30";
      return <Badge variant="outline" className={`${cls} text-[10px]`}>{translateStatus(v, language)}</Badge>;
    }
    if (key === "ID Mark" || key === "composite_id" || key === "Meter Number") return <span className="font-mono text-[11px] text-primary">{String(v ?? "—")}</span>;
    return formatValue(v, key, false);
  };

  const exportCSV = () => {
    if (searchMode === "date" && (startDate || endDate)) {
      const s = startDate ? format(startDate, 'yyyy-MM-dd') : '';
      const e = endDate ? format(endDate, 'yyyy-MM-dd') : '';
      const activeCols = dbColumns.filter((c) => visibleCols.includes(c.key as string));
      const cols = activeCols.map(c => c.key).join(',');
      const labels = activeCols.map(c => getColumnTitle(c.key, c.label)).join(',');
      window.location.href = `/api/download-geral-date?start=${s}&end=${e}&cols=${encodeURIComponent(cols)}&labels=${encodeURIComponent(labels)}`;
      return;
    }

    const cols = dbColumns.filter((c) => visibleCols.includes(c.key as string));
    const header = cols.map((c) => `"${getColumnTitle(c.key, c.label).replace(/"/g, '""')}"`).join(";");
    const lines = sortedResults.map((r) => cols.map((c) => `"${formatValue((r as any)[c.key], c.key, true).replace(/"/g, '""')}"`).join(";"));
    const blob = new Blob(["\uFEFF" + header + "\n" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "consulta_geral.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row flex-1 h-full p-4 md:p-6 gap-4 overflow-hidden w-full max-w-[calc(100vw-var(--sidebar-width,0px))]">
        
        {/* Painel Esquerdo: Entrada de Dados */}
        <Card className="w-full md:w-[300px] flex flex-col flex-shrink-0 gradient-card border-border overflow-hidden h-full">
          <div className="p-4 border-b border-border bg-card/95">
            <h2 className="text-lg font-bold tracking-tight">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-primary" />
                {isEnglish ? "General Query" : "Consulta Geral"}
              </div>
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {isEnglish ? "Paste serial numbers separated by line or semicolon (;)." : "Cole os seriais separados por linha ou ponto e vírgula (;)."}
            </p>
          </div>
          <div className="p-4 flex-1 flex flex-col gap-4 min-h-0">
            {!hasSearched ? (
              <Tabs value={searchMode} onValueChange={(v: any) => setSearchMode(v)} className="flex flex-col h-full flex-1 min-h-0">
                <TabsList className="w-full grid grid-cols-2 mb-4 shrink-0">
                  <TabsTrigger value="serial">{isEnglish ? "Serials" : "Seriais"}</TabsTrigger>
                  <TabsTrigger value="date">{isEnglish ? "Dates" : "Datas"}</TabsTrigger>
                </TabsList>

                <TabsContent value="serial" className="flex-1 flex flex-col min-h-0 m-0 data-[state=active]:flex">
                  <Textarea
                    className="flex-1 resize-none bg-background/50 font-mono text-xs p-3 min-h-0"
                    placeholder={isEnglish ? "Example:\n10000001\n10000002" : "Exemplo:\n10000001\n10000002"}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                  />
                  <Button 
                    className="w-full mt-4 gradient-primary text-primary-foreground shadow-glow shrink-0"
                    onClick={handleSearch}
                    disabled={queryMutation.isPending || !inputText.trim()}
                  >
                    {queryMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                    {queryMutation.isPending ? (isEnglish ? "Searching..." : "Buscando...") : (isEnglish ? "Search Serials" : "Buscar Seriais")}
                  </Button>
                </TabsContent>

                <TabsContent value="date" className="flex-1 flex flex-col min-h-0 m-0 data-[state=active]:flex gap-4">
                  <EditableDate date={startDate} setDate={setStartDate} label={isEnglish ? "Start Date" : "Data Inicial"} isEnglish={isEnglish} />
                  <EditableDate date={endDate} setDate={setEndDate} label={isEnglish ? "End Date" : "Data Final"} isEnglish={isEnglish} />
                  
                  <div className="mt-auto pt-4">
                    <Button 
                      className="w-full gradient-primary text-primary-foreground shadow-glow shrink-0"
                      onClick={handleDateSearch}
                      disabled={queryDateMutation.isPending || !startDate || !endDate}
                    >
                      {queryDateMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                      {queryDateMutation.isPending ? (isEnglish ? "Searching..." : "Buscando...") : (isEnglish ? "Search by Date" : "Buscar por Data")}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            ) : (
              <>
                <div className="flex-1 overflow-auto min-h-0 bg-background/50 p-3 rounded-md border border-border font-mono text-xs text-left">
                  {searchedList.map((s, i) => {
                    const isMissing = notFound.map(n => n.toUpperCase()).includes(s.toUpperCase());
                    return (
                      <div key={i} className={isMissing ? "text-destructive font-semibold" : "text-success font-semibold"}>
                        {s}
                      </div>
                    );
                  })}
                </div>
                <div className="text-xs text-muted-foreground text-center font-semibold border-t border-border/50 pt-3">
                  {isEnglish ? "Total searched: " : "Total pesquisado: "}{searchedList.length}
                </div>
                <Button 
                  variant="outline"
                  className="w-full"
                  onClick={() => setHasSearched(false)}
                >
                  {isEnglish ? "Edit Search" : "Editar Pesquisa"}
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Painel Direito: Resultados */}
        <div className="flex-1 flex flex-col min-w-0 gap-4">
          
          <Card className="flex-shrink-0 gradient-card border-border p-3 md:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm font-semibold">
              <span className="text-success">
                {searchMode === "date" 
                   ? (isEnglish ? `Loaded on screen: ${results.length} of ${totalRecords} found` : `Carregados na tela: ${results.length} de ${totalRecords} encontrados`)
                   : (isEnglish ? `Found: ${results.length}` : `Encontrados: ${results.length}`)
                }
                {isFetchingNextPage && <Loader2 className="inline ml-2 h-3 w-3 animate-spin text-muted-foreground" />}
              </span>
              {notFound.length > 0 && (
                <span className="text-destructive">{isEnglish ? "Missing = " : "Faltantes = "}{notFound.length}</span>
              )}
            </div>
            
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-9 text-xs">
                    <Columns3 className="mr-2 h-3 w-3" />
                    {isEnglish ? "Columns" : "Colunas"} ({visibleCols.length})
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="max-h-[400px] w-[260px] overflow-auto bg-popover">
                  <DropdownMenuLabel>{isEnglish ? "Visible columns" : "Colunas visíveis"}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {dbColumns.map((c) => (
                    <DropdownMenuCheckboxItem
                      key={c.key as string}
                      checked={visibleCols.includes(c.key as string)}
                      onCheckedChange={() => toggleCol(c.key as string)}
                      onSelect={(e) => e.preventDefault()}
                    >
                      {getColumnTitle(c.key, c.label)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button variant="outline" className="h-9 text-xs" onClick={exportCSV} disabled={results.length === 0}>
                <Download className="mr-2 h-3 w-3" />
                {isEnglish ? "Export" : "Exportar"}
              </Button>
            </div>
          </Card>

          {notFound.length > 0 && (
            <Card className="flex-shrink-0 border-warning/50 bg-warning/5 p-3">
              <p className="text-xs font-semibold text-warning mb-1">{isEnglish ? "Serials not found:" : "Seriais não encontrados:"}</p>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {notFound.map(s => (
                  <Badge key={s} variant="outline" className="border-warning/30 text-warning text-[10px]">{s}</Badge>
                ))}
              </div>
            </Card>
          )}

          <Card className="flex-1 min-h-0 gradient-card border-border overflow-hidden flex flex-col">
            <div className="flex-1 overflow-auto" onScroll={handleScroll}>
              <Table wrapperClassName="overflow-visible">
              <TableHeader className="sticky top-0 z-20 bg-card/95 backdrop-blur-sm shadow-sm border-b border-border">
                <TableRow className="border-border hover:bg-transparent">
                  {orderedColumns.filter(c => visibleCols.includes(c.key as string)).map(c => (
                    <TableHead
                      key={c.key as string}
                      className="whitespace-nowrap text-[11px] text-center"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 flex-1 cursor-pointer" onClick={() => {
                          setSortConfig(prev => ({
                            key: c.key as string,
                            direction: prev.key === c.key && prev.direction === "DESC" ? "ASC" : "DESC"
                          }));
                        }}>
                          <span className="font-semibold text-foreground">{getColumnTitle(c.key, c.label)}</span>
                          {sortConfig.key === c.key && (
                            sortConfig.direction === "ASC" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCol(c.key as string);
                          }}
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {queryMutation.isPending ? (
                  <TableRow>
                    <TableCell colSpan={visibleCols.length} className="h-32 text-center text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                      {isEnglish ? "Querying database..." : "Consultando banco de dados..."}
                    </TableCell>
                  </TableRow>
                ) : sortedResults.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={visibleCols.length} className="h-32 text-center text-muted-foreground">
                      {isEnglish ? "No results. Paste serial numbers on the left and click Search." : "Nenhum resultado. Cole os seriais ao lado e clique em Buscar."}
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedResults.slice(0, renderLimit).map((r: any, idx) => (
                    <TableRow key={r.id || idx} className="border-border hover:bg-primary/5">
                      {orderedColumns.filter(c => visibleCols.includes(c.key as string)).map(c => (
                        <TableCell key={c.key as string} className="whitespace-nowrap py-2 text-xs text-center">
                          {renderCell(r, c.key)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            </div>
          </Card>

        </div>
      </div>
    </AppLayout>
  );
}
