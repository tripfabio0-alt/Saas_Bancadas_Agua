import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Search, Download, Columns3, RefreshCw, Filter, ChevronLeft, ChevronRight, Loader2, ArrowUp, ArrowDown, Save, EyeOff, AlertTriangle } from "lucide-react";
import { type GlobalUniaoRow } from "@/lib/mockData";
import { useGlobalUniao, useColumns, useLayoutConfig } from "@/hooks/useGlobalUniao";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useIsMutating, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BANCADAS_STATUS } from "@/lib/mockData";
import { TempoPadraoCell, TempoRealCell, EtapasBarGraphCell } from "@/components/EtapasCells";
import { useLanguage } from "@/i18n/LanguageContext";
import { translateStatus } from "@/i18n/translations";

const PAGE_SIZE = 100;
const groupColor: Record<string, string> = {
  ID: "bg-muted text-muted-foreground border-border",
  Data: "bg-primary/15 text-primary border-primary/30",
  "Full Data": "bg-accent/15 text-accent border-accent/30",
  Relatório: "bg-warning/15 text-warning border-warning/30",
  "Tempos e Etapas": "bg-blue-500/15 text-blue-500 border-blue-500/30",
};

// Helper to parse Access industrial date format (YYMMDDHHMMSS)
const formatAccessDate = (val: string | number | null, isEnglish = false) => {
  if (!val) return "—";
  const s = String(val).trim();

  // Format: YYMMDDHHMMSS (12 digits) or YYYYMMDDHHMMSS (14 digits)
  if (s.length >= 10 && /^\d+$/.test(s)) {
    try {
      const year = s.substring(0, 2);
      const month = s.substring(2, 4);
      const day = s.substring(4, 6);
      const hour = s.substring(6, 8);
      const minute = s.substring(8, 10);
      const fullYear = `20${year}`;
      if (isEnglish) {
        return `${month}/${day}/${fullYear} ${hour}:${minute}`;
      }
      return `${day}/${month}/${fullYear} ${hour}:${minute}`;
    } catch {
      return s;
    }
  }

  try {
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleString(isEnglish ? "en-US" : "pt-BR");
  } catch {
    return s;
  }
};

const formatJustDate = (val: string | number | null, isEnglish = false) => {
  if (!val) return "—";
  const s = String(val).trim();

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    if (isEnglish) {
      const [d, m, y] = s.split('/');
      return `${m}/${d}/${y}`;
    }
    return s;
  }

  try {
    if (s.includes(",")) {
      return s.split(",")[0].trim();
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleDateString(isEnglish ? "en-US" : "pt-BR");
  } catch {
    return s;
  }
};

export default function Ensaios() {
  const { t, language } = useLanguage();
  const isEnglish = language === 'en';
  const navigate = useNavigate();
  const [search, setSearch] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [bancadaFilter, setBancadaFilter] = useState<string>("all");
  const [resultadoFilter, setResultadoFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const { data: dbColumns = [], isSuccess: columnsSuccess } = useColumns();
  const { data: layoutConfig, isSuccess: layoutSuccess } = useLayoutConfig();
  const [visibleCols, setVisibleCols] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [initializedCols, setInitializedCols] = useState(false);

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
  }, [dbColumns, layoutConfig, initializedCols, columnsSuccess, layoutSuccess]);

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

  const [draggedCol, setDraggedCol] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, key: string) => {
    setDraggedCol(key);
    e.dataTransfer.setData("text/plain", key);
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  const handleDrop = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    if (!draggedCol || draggedCol === targetKey) return;
    setColumnOrder((prev) => {
      const newOrder = [...prev];
      const fromIdx = newOrder.indexOf(draggedCol);
      const toIdx = newOrder.indexOf(targetKey);
      if (fromIdx !== -1 && toIdx !== -1) {
        newOrder.splice(fromIdx, 1);
        newOrder.splice(toIdx, 0, draggedCol);
      }
      return newOrder;
    });
    setDraggedCol(null);
  };
  const [version, setVersion] = useState<string>("v16.49.0 - " + (import.meta.env.VITE_APP_ENV_NAME || "Principal"));
  const [bancadas, setBancadas] = useState(() => BANCADAS_STATUS.map(b => ({ ...b, status: "pending" })));
  const [csvStatus, setCsvStatus] = useState<"success" | "error" | "pending">(() => {
    const last = localStorage.getItem("last_sync_time");
    return last ? "success" : "pending";
  });
  const [lastSyncDisplay, setLastSyncDisplay] = useState<string>("Nunca");

  // Load lastSyncDisplay on mount
  useEffect(() => {
    const last = localStorage.getItem("last_sync_time");
    if (last) {
      setLastSyncDisplay(new Date(last).toLocaleString('pt-BR'));
    }
  }, []);

  // Renderização incremental para não travar a UI com 1000 linhas pesadas
  const [renderLimit, setRenderLimit] = useState(50);
  const [isGlobalSyncing, setIsGlobalSyncing] = useState(false);
  const [isDeepSyncing, setIsDeepSyncing] = useState(false);
  const [isRelatorioSyncingBackend, setIsRelatorioSyncingBackend] = useState(false);
  const [lastProcessedVersion, setLastProcessedVersion] = useState<string | null>(null);
  const isRelatorioSyncing = useIsMutating({ mutationKey: ["sync-relatorio"] }) > 0;
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "ASC" | "DESC" }>({
    key: "Save time",
    direction: "DESC",
  });

  const syncRelatorioMutation = useMutation({
    mutationKey: ["sync-relatorio"],
    mutationFn: async () => {
      const username = localStorage.getItem('currentUser') || "";
      const password = localStorage.getItem('currentPass') || "";
      const response = await fetch("/api/sync-relatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Erro de conexão");
      }
      const data = await response.json();
      return data;
    },
    onMutate: () => {
      setCsvStatus("pending");
    },
    onSuccess: (data) => {
      setCsvStatus(data.status);
      if (data.status === "error") {
        toast.error(data.msgs?.[0] || "Erro ao atualizar Relatorio.csv.");
      } else {
        toast.success(data.msgs?.[0] || "Atualização do Vínculo iniciada em segundo plano!");
        const nowIso = new Date().toISOString();
        localStorage.setItem("last_sync_time", nowIso);
        setLastSyncDisplay(new Date(nowIso).toLocaleString('pt-BR'));
        window.dispatchEvent(new Event("sync_updated"));
        queryClient.invalidateQueries({ queryKey: ["global_uniao"] });
      }
    },
    onError: (err) => {
      toast.error(`Falha ao iniciar atualização do relatório: ${err.message}`);
      setCsvStatus("error");
    }
  });

  const syncNetworkMutation = useMutation({
    mutationFn: async () => {
      const username = localStorage.getItem('currentUser') || "";
      const password = localStorage.getItem('currentPass') || "";
      const response = await fetch("/api/sync-network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, force: true })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Erro de conexão");
      }
      const data = await response.json();
      return data;
    },
    onMutate: () => {
      setBancadas((prev) => prev.map(b => ({ ...b, status: "pending" })));
      setCsvStatus("pending");
      setIsGlobalSyncing(true);
    },
    onSuccess: () => {
      toast.info("Sincronismo em segundo plano iniciado...");
    },
    onError: (err) => {
      toast.error(`Falha ao iniciar sincronismo: ${err.message}`);
      setBancadas((prev) => prev.map(b => ({ ...b, status: "error" })));
      setCsvStatus("error");
      setIsGlobalSyncing(false);
    }
  });

  // Polling for Sync Status
  useEffect(() => {
    let interval: NodeJS.Timeout;
    const pollSyncStatus = async () => {
      try {
        const res = await fetch('/api/sync-status');
        if (!res.ok) return;
        const data = await res.json();
        
        setIsGlobalSyncing(data.isSyncingNetwork);
        setIsDeepSyncing(data.isDeepSyncing);
        setIsRelatorioSyncingBackend(data.isSyncingRelatorio);
        
        if (data.isSyncingNetwork) {
          setBancadas(prev => prev.map(b => ({ ...b, status: "pending" })));
        }
        
        if (data.isSyncingRelatorio || data.isSyncingNetwork) {
          setCsvStatus("pending");
        } else if (data.version && data.version !== lastProcessedVersion) {
           setLastProcessedVersion(data.version);
           
           
           const results = data.results || [];
           setBancadas((prev) =>
             prev.map((b) => {
               const resObj = results.find((r: any) => r.nome === b.nome);
               if (resObj) {
                 let s = "offline";
                 if (resObj.status === "success" || resObj.isIgnored) s = "online";
                 else if (resObj.status === "partial") s = "instavel";
                 return { ...b, status: s, isIgnored: resObj.isIgnored };
               }
               return b;
             })
           );
           
           const relatorioRes = results.find((r: any) => r.nome === "Relatório CSV");
           if (relatorioRes) {
             setCsvStatus(relatorioRes.status);
             if (relatorioRes.status === "error") {
               toast.error(relatorioRes.msgs[0] || "Relatorio.csv desatualizado.");
             }
           }
           
           let successCount = 0; let errorCount = 0; let ignoredCount = 0;
           results.forEach((r: any) => {
             if (r.nome === "Relatório CSV" || r.nome === "Sincronizador SQLite") return;
             if (r.isIgnored) ignoredCount++;
             else if (r.status === "success") successCount++;
             else errorCount++;
           });
           
           if (errorCount > 0) {
             toast.warning(`Sincronismo: ${successCount} atualizadas, ${ignoredCount} ignoradas, ${errorCount} com erro.`);
           } else {
             toast.success(`Sincronismo concluído! ${successCount} atualizadas, ${ignoredCount} ignoradas.`);
           }
           
           const nowIso = new Date().toISOString();
           localStorage.setItem("last_sync_time", nowIso);
           setLastSyncDisplay(new Date(nowIso).toLocaleString('pt-BR'));
           window.dispatchEvent(new Event("sync_updated"));
           queryClient.invalidateQueries({ queryKey: ["global_uniao"] });
           
           if (data.error) {
             toast.error(`Sincronismo com erro: ${data.error}`);
           }
        }
      } catch (err) {
        console.error("Erro ao checar sync-status", err);
      }
    };

    pollSyncStatus();
    interval = setInterval(pollSyncStatus, 3000);
    return () => clearInterval(interval);
  }, [lastProcessedVersion, queryClient]);

  const { data, isLoading, error } = useGlobalUniao({
    page,
    pageSize: PAGE_SIZE,
    search,
    bancadaFilter,
    resultadoFilter,
    orderBy: sortConfig.key,
    orderDirection: sortConfig.direction,
  });

  const filtered = data?.data || [];
  const totalCount = data?.count || 0;

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== searchInput) {
        setSearch(searchInput);
        setPage(0);
        setRenderLimit(50);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    setRenderLimit(1000); // Reset render limit when data changes
  }, [data, bancadaFilter, resultadoFilter, sortConfig]);

  // Incrementa a renderização aos poucos em segundo plano (500 linhas a cada 200ms)
  useEffect(() => {
    if (filtered.length > 0 && renderLimit < filtered.length) {
      const timer = setTimeout(() => {
        setRenderLimit(prev => Math.min(prev + 500, filtered.length));
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [filtered.length, renderLimit]);

  useEffect(() => {
    const updateTime = () => {
      const saved = localStorage.getItem("last_sync_time");
      if (saved) {
        const d = new Date(saved);
        setLastSyncDisplay(d.toLocaleString("pt-BR"));
      }
    };
    updateTime();

    const handleSyncUpdate = () => {
      updateTime();
    };

    const handleSyncComplete = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        if (customEvent.detail.bancadas) {
          setBancadas(customEvent.detail.bancadas);
        }
        if (customEvent.detail.csvStatus) {
          setCsvStatus(customEvent.detail.csvStatus);
        }
      }
    };

    window.addEventListener("sync_updated", handleSyncUpdate);
    window.addEventListener("sync_completed", handleSyncComplete);

    return () => {
      window.removeEventListener("sync_updated", handleSyncUpdate);
      window.removeEventListener("sync_completed", handleSyncComplete);
    };
  }, []);

  // Fetch Translations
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



  const duplicatedIdMarks = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach((r: any) => {
      const mark = r["ID Mark"]?.toString();
      if (mark) {
        counts.set(mark, (counts.get(mark) || 0) + 1);
      }
    });
    return new Set(Array.from(counts.entries()).filter(([_, c]) => c > 1).map(([m]) => m));
  }, [filtered]);
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const toggleCol = (key: string) =>
    setVisibleCols((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]));

  const formatValue = (v: any, key: string, isExport = false): string => {
    if (v === null || v === undefined || v === "") return isExport ? "" : "—";

    const excludedKeys = ["ID Mark", "Meter Number", "composite_id", "bancada_id", "LACRE", "LOTE PRODUTO", "COD. LACRE", "SEQ. LOTE", "COD. INMETRO", "LOTE INMETRO", "Meter Position", "Save time", "Data/Hora Original", "timestamp", "sync_at", "DATA VINCULO"];

    if (!excludedKeys.includes(key)) {
      if (typeof v === "number") {
        return Number(v).toLocaleString(isEnglish ? "en-US" : "pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) {
        return Number(v).toLocaleString(isEnglish ? "en-US" : "pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
    }

    if (key === "DATA VINCULO" || key === "Data Produção") {
      return formatJustDate(v as string, isEnglish);
    }

    if (key === "Save time" || key === "Data/Hora Original" || key === "timestamp" || key === "sync_at") {
      return isExport ? String(v) : formatAccessDate(v as string, isEnglish);
    }

    return String(v);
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

  const exportCSV = () => {
    const cols = dbColumns.filter((c) => visibleCols.includes(c.key as string));
    const header = cols.map((c) => `"${getColumnTitle(c.key, c.label).replace(/"/g, '""')}"`).join(";");
    const lines = filtered.map((r) =>
      cols.map((c) => `"${formatValue((r as any)[c.key], c.key, true).replace(/"/g, '""')}"`).join(";")
    );
    const blob = new Blob(["\uFEFF" + header + "\n" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "global_uniao.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const [isExportingLacres, setIsExportingLacres] = useState(false);
  const exportLacresQuebrados = async () => {
    setIsExportingLacres(true);
    try {
      const res = await fetch("/api/lacres_danificados/export");
      if (!res.ok) throw new Error("Erro ao buscar dados");
      const data = await res.json();
      
      if (!data || data.length === 0) {
        toast.info(isEnglish ? "No broken seals found." : "Nenhum lacre quebrado encontrado.");
        return;
      }
      
      const header = isEnglish
        ? "Damaged Seal;Old Seal Date;Replacement Seal;Replacement Date;Product Batch;Original Inmetro Code;Original Inmetro Batch"
        : "Lacre Danificado;Data Lacre Antigo;Lacre Substituto;Data Substituicao;Lote Produto;Codigo Inmetro Original;Lote Inmetro Original";
      const lines = data.map((r: any) => 
        `"${r.lacre_danificado || ''}";"${r.data_lacre_antigo || ''}";"${r.lacre_substituto || ''}";"${r.data_substituicao || ''}";"${r.lote_produto || ''}";"${r.inmetro_original || ''}";"${r.lote_inmetro_original || ''}"`
      );
      
      const blob = new Blob(["\uFEFF" + header + "\n" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; 
      a.download = `lacres_quebrados_${new Date().toISOString().split('T')[0]}.csv`; 
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isEnglish ? "Seals report exported successfully!" : "Relatório de lacres exportado com sucesso!");
    } catch (err: any) {
      toast.error(`Falha ao exportar: ${err.message}`);
    } finally {
      setIsExportingLacres(false);
    }
  };

  const renderCell = (r: GlobalUniaoRow, key: string) => {
    if (key === "tempo_padrao") return <TempoPadraoCell row={r} />;
    if (key === "tempo_real") return <TempoRealCell row={r} />;
    if (key === "grafico_etapas") return <EtapasBarGraphCell row={r} />;

    const v = r[key];
    const strV = String(v ?? "").trim();

    if (strV === "OK") {
      return <Badge variant="outline" className="bg-success/10 text-success border-success/30 text-[10px]">OK</Badge>;
    }
    if (strV === "NK") {
      return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 text-[10px]">NK</Badge>;
    }

    if (key === "Error conclusion" || key === "Final conclusion") {
      const cls = String(v).includes("Aprovado") || String(v) === "OK" ? "bg-success/10 text-success border-success/30"
        : String(v).includes("Reprovado") || String(v) === "NK" ? "bg-destructive/10 text-destructive border-destructive/30"
          : "bg-warning/10 text-warning border-warning/30";
      const displayVal = translateStatus(v, language);
      return <Badge variant="outline" className={`${cls} text-[10px]`}>{displayVal}</Badge>;
    }

    if (key === "ID Mark" || key === "composite_id" || key === "Meter Number")
      return <span className="font-mono text-[11px] text-primary">{String(v ?? "—")}</span>;

    return formatValue(v, key, false);
  };

  return (
    <AppLayout>
      <div className="flex flex-col flex-1 h-full p-4 md:p-6 space-y-4 overflow-hidden w-full max-w-[calc(100vw-var(--sidebar-width,0px))]">
        <div className="flex-shrink-0 flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gradient">{t("ensaios.title")}</h1>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">

              <div className="flex flex-col items-end mr-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("ensaios.last_update")}</span>
                <span className="text-xs font-mono font-medium text-foreground">
                  {data?.data?.[0]?.["Save time"] ? formatAccessDate(data.data[0]["Save time"], isEnglish) : t("ensaios.never")}
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className={`h-10 px-4 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold tracking-wide shadow-[0_0_15px_rgba(var(--primary),0.3)] hover:shadow-[0_0_25px_rgba(var(--primary),0.5)] transition-all duration-300 ${(syncNetworkMutation.isPending || isGlobalSyncing) ? "opacity-70 cursor-not-allowed" : ""}`}
                  onClick={() => syncNetworkMutation.mutate()}
                  disabled={syncNetworkMutation.isPending || isGlobalSyncing}
                >
                  {(syncNetworkMutation.isPending || isGlobalSyncing) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                  {(syncNetworkMutation.isPending || isGlobalSyncing) ? t("ensaios.syncing_msg") : t("ensaios.sync_network")}
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <Badge 
                variant="outline" 
                className={`text-[10px] ${csvStatus === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" :
                  csvStatus === "success" ? "border-success/30 bg-success/10 text-success" :
                    ((isRelatorioSyncing || isRelatorioSyncingBackend || syncRelatorioMutation.isPending || isGlobalSyncing) ? "border-muted/30 bg-muted/10 text-muted-foreground animate-pulse" : "border-muted/30 bg-muted/10 text-muted-foreground")
                }`}
                title="Status do Relatorio.csv"
              >
                CSV: {csvStatus === "error" ? t("ensaios.csv_outdated") : csvStatus === "success" ? ((isRelatorioSyncing || syncRelatorioMutation.isPending) ? t("ensaios.csv_syncing") : t("ensaios.csv_updated")) : ((isRelatorioSyncing || syncRelatorioMutation.isPending) ? t("ensaios.csv_syncing") : t("common.pending"))}
              </Badge>
              {bancadas.map((b: any) => {
                const benchName = isEnglish
                  ? b.nome.replace(/Bancada/g, "Bench").replace(/Unidade/g, "Unit")
                  : b.nome;
                return (
                  <Badge key={b.id} variant="outline" className={`text-[10px] ${b.status === "online" ? "border-success/30 bg-success/10 text-success" :
                      b.status === "instavel" ? "border-warning/30 bg-warning/10 text-warning" :
                        b.status === "pending" ? ((syncNetworkMutation.isPending || isGlobalSyncing) ? "border-muted/30 bg-muted/10 text-muted-foreground animate-pulse" : "border-muted/30 bg-muted/10 text-muted-foreground") :
                          "border-destructive/30 bg-destructive/10 text-destructive"
                    }`}>
                    {benchName}: {b.status === "online" ? (b.isIgnored ? (isEnglish ? "Active (Ignored)" : "Ativa (Ignorado)") : (isEnglish ? "Synced" : "Sincronizado")) : b.status === "pending" ? (isEnglish ? "Syncing..." : "Sincronizando...") : (isEnglish ? "Inactive/Error" : "Inativa/Erro")}
                    {isDeepSyncing && b.status === "online" && (
                      <div className="ml-1.5 w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse inline-block" title={isEnglish ? "Deep Search in Progress in Background" : "Busca Profunda em Andamento em Segundo Plano"}></div>
                    )}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <Card className="flex-shrink-0 gradient-card border-border p-3 md:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[260px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("ensaios.search_placeholder")}
                className="h-10 pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <Select value={bancadaFilter} onValueChange={(v) => { setBancadaFilter(v); setPage(0); }}>
              <SelectTrigger className="h-10 w-[150px]"><SelectValue placeholder={t("ensaios.filter_bench")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("ensaios.filter_all_benches")}</SelectItem>
                {["Bancada1", "Bancada2", "Bancada3", "Bancada4"].map(b =>
                  <SelectItem key={b} value={b}>{isEnglish ? b.replace("Bancada", "Bench ") : b}</SelectItem>
                )}
              </SelectContent>
            </Select>

            <Select value={resultadoFilter} onValueChange={(v) => { setResultadoFilter(v); setPage(0); }}>
              <SelectTrigger className="h-10 w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("ensaios.filter_all_results")}</SelectItem>
                <SelectItem value="Aprovado">{t("ensaios.filter_passed")}</SelectItem>
                <SelectItem value="Reprovado">{t("ensaios.filter_failed")}</SelectItem>
                <SelectItem value="Em análise">{t("ensaios.filter_analysis")}</SelectItem>
              </SelectContent>
            </Select>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10">
                  <Columns3 className="mr-2 h-4 w-4" />
                  {t("ensaios.btn_columns")} ({visibleCols.length}/{dbColumns.length})
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="max-h-[400px] w-[260px] overflow-auto bg-popover">
                <DropdownMenuLabel>{t("ensaios.visible_columns")}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(["ID", "Tempos e Etapas", "Data", "Full Data", "Relatório"] as const).map((g) => (
                  <div key={g}>
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {g === "Tempos e Etapas" ? t("ensaios.group_times_stages") : g === "Relatório" ? t("ensaios.group_report") : g === "Data" ? t("ensaios.group_date") : g}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {orderedColumns.filter(c => c.group === g).map(c => (
                      <DropdownMenuCheckboxItem
                        key={c.key as string}
                        checked={visibleCols.includes(c.key as string)}
                        onCheckedChange={() => toggleCol(c.key as string)}
                        onSelect={(e) => e.preventDefault()}
                      >
                        {getColumnTitle(c.key, c.label)}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </div>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="outline" className="h-10" onClick={exportCSV}>
              <Download className="mr-2 h-4 w-4" />
              {t("ensaios.btn_export_csv")}
            </Button>

            <Button variant="outline" className="h-10" onClick={exportLacresQuebrados} disabled={isExportingLacres}>
              {isExportingLacres ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <AlertTriangle className="mr-2 h-4 w-4 text-muted-foreground" />}
              {t("ensaios.btn_export_broken_seals")}
            </Button>

          </div>

        </Card>

        {/* Tabela */}
        <Card className="flex-1 min-h-0 gradient-card border-border overflow-hidden flex flex-col">
          <Table wrapperClassName="flex-1 overflow-auto border-b border-border">
            <TableHeader className="sticky top-0 z-20 bg-card/95 backdrop-blur-sm">
              <TableRow className="border-border hover:bg-transparent">
                {orderedColumns.filter(c => visibleCols.includes(c.key as string)).map(c => (
                  <TableHead
                    key={c.key as string}
                    className={`whitespace-nowrap text-[11px] text-center hover:bg-muted/50 transition-colors ${draggedCol === c.key ? "opacity-50" : ""}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, c.key as string)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, c.key as string)}
                  >
                    <div className="flex flex-col items-center gap-0.5 w-full">
                      <div className="flex w-full items-center justify-between text-[9px] uppercase tracking-widest text-muted-foreground/70">
                        <span>{(c.group as string) === "Tempos e Etapas" ? t("ensaios.group_times_stages") : c.group === "Relatório" ? t("ensaios.group_report") : c.group === "Data" ? t("ensaios.group_date") : c.group}</span>
                        <div className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground opacity-50 hover:opacity-100 p-1 pointer-events-auto" title={isEnglish ? "Drag to move column" : "Arraste para mover a coluna"}>
                          <Columns3 className="h-3 w-3" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 w-full pointer-events-auto">
                        <div className="flex items-center gap-1 flex-1 cursor-pointer hover:text-primary transition-colors" onClick={() => {
                          setSortConfig(prev => ({
                            key: c.key as string,
                            direction: prev.key === c.key && prev.direction === "ASC" ? "DESC" : "ASC"
                          }));
                        }}>
                          <span className="font-semibold text-foreground">{getColumnTitle(c.key as string, c.label)}</span>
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
                          title={isEnglish ? "Hide column" : "Ocultar coluna"}
                        >
                          <EyeOff className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={visibleCols.length} className="h-32 text-center">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {isEnglish ? "Processing local database..." : "Processando banco de dados local..."}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={visibleCols.length} className="h-32 text-center text-muted-foreground">
                    {t("ensaios.no_data")}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.slice(0, renderLimit).map((r: any) => {
                  const isDuplicated = r["ID Mark"] && duplicatedIdMarks.has(r["ID Mark"].toString());
                  return (
                    <TableRow
                      key={r.composite_id}
                      className={`border-border transition-colors ${isDuplicated ? "bg-orange-500/20 hover:bg-orange-500/30" : "hover:bg-primary/5"}`}
                    >
                      {orderedColumns.filter(c => visibleCols.includes(c.key as string)).map(c => (
                        <TableCell key={c.key as string} className="whitespace-nowrap py-2 text-xs text-center">
                          {renderCell(r, c.key)}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })
              )}
              {renderLimit < filtered.length && (
                <TableRow>
                  <TableCell colSpan={visibleCols.length} className="h-12 text-center text-xs text-muted-foreground bg-muted/5">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {isEnglish ? `Rendering remaining in background... (${renderLimit} / ${filtered.length})` : `Renderizando restantes em segundo plano... (${renderLimit} / ${filtered.length})`}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          <div className="flex-shrink-0 flex items-center justify-between border-t border-border bg-card/50 px-4 py-2.5">
            <p className="text-xs text-muted-foreground">
              {isEnglish ? `Page ${page + 1} · ${filtered.length} records displayed` : `Página ${page + 1} · ${filtered.length} registros exibidos`}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setPage(p => p + 1)}
                disabled={filtered.length < PAGE_SIZE}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
