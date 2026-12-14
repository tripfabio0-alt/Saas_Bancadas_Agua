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

export default function ConsultaLote() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const [inputText, setInputText] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [notFound, setNotFound] = useState<string[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchedList, setSearchedList] = useState<string[]>([]);
  const [duplicateSerials, setDuplicateSerials] = useState<string[]>([]);
  
  const problemMeters = useMemo(() => {
    return results.map(r => {
      const issues = [];
      const isNK = r["Final conclusion"] === "NK" || r["Error conclusion"] === "NK" || r["EMP"] === "NK" || r["WME result"] === "NK";
      if (isNK) issues.push(isEnglish ? "Failed" : "Reprovado");
      
      const lacre = String(r["LACRE"] || "").trim();
      if (!lacre || lacre === "-" || lacre === "null" || lacre === "undefined") issues.push(isEnglish ? "No Seal" : "Sem Lacre");
      
      const inmetro = String(r["LOTE INMETRO"] || "").trim();
      if (!inmetro || inmetro === "-" || inmetro === "null" || inmetro === "undefined") issues.push(isEnglish ? "No INMETRO Batch" : "Sem Lote INMETRO");
      
      if (issues.length > 0) {
        return {
          serial: r["Meter Number"] || r["ID Mark"] || (isEnglish ? "Unknown" : "Desconhecido"),
          issues: issues.join(" / ")
        };
      }
      return null;
    }).filter(Boolean) as { serial: string, issues: string }[];
  }, [results, isEnglish]);

  const { data: dbColumns = [], isSuccess: columnsSuccess } = useColumns();
  const { data: layoutConfig, isSuccess: layoutSuccess } = useLayoutConfig();
  const [visibleCols, setVisibleCols] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  
  const [initializedCols, setInitializedCols] = useState(false);
  
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "ASC" | "DESC" }>({
    key: "Save time",
    direction: "DESC",
  });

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
      const res = await fetch("/api/query-batch", {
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

  const handleSearch = () => {
    if (!inputText.trim()) return;
    const serials = inputText.split(/[\n;]+/).map(s => s.trim()).filter(s => s.length > 0);
    if (serials.length === 0) {
      toast.error(isEnglish ? "No valid serial numbers identified." : "Nenhum serial válido identificado.");
      return;
    }

    // Identificar duplicados na lista de entrada
    const counts: Record<string, number> = {};
    const duplicates: string[] = [];
    serials.forEach(s => {
      counts[s] = (counts[s] || 0) + 1;
      if (counts[s] === 2) duplicates.push(s); // push apenas na primeira vez que detectar a duplicata
    });
    setDuplicateSerials(duplicates);

    setSearchedList(serials);
    queryMutation.mutate(serials);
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
    const cols = dbColumns.filter((c) => visibleCols.includes(c.key as string));
    const header = cols.map((c) => `"${getColumnTitle(c.key, c.label).replace(/"/g, '""')}"`).join(";");
    const lines = sortedResults.map((r) => cols.map((c) => `"${formatValue((r as any)[c.key], c.key, true).replace(/"/g, '""')}"`).join(";"));
    const blob = new Blob(["\uFEFF" + header + "\n" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "consulta_serial.csv"; a.click();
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
                {isEnglish ? "Test Query" : "Consulta Ensaio"}
              </div>
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {isEnglish ? "Paste serial numbers separated by line or semicolon (;)." : "Cole os seriais separados por linha ou ponto e vírgula (;)."}
            </p>
          </div>
          <div className="p-4 flex-1 flex flex-col gap-4 min-h-0">
            {!hasSearched ? (
              <>
                <Textarea
                  className="flex-1 resize-none bg-background/50 font-mono text-xs p-3 min-h-0"
                  placeholder={isEnglish ? "Example:\n10000001\n10000002\n10000003" : "Exemplo:\n10000001\n10000002\n10000003"}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                />
                <Button 
                  className="w-full gradient-primary text-primary-foreground shadow-glow shrink-0"
                  onClick={handleSearch}
                  disabled={queryMutation.isPending || !inputText.trim()}
                >
                  {queryMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                  {queryMutation.isPending ? (isEnglish ? "Searching..." : "Buscando...") : (isEnglish ? "Search Serials" : "Buscar Seriais")}
                </Button>
              </>
            ) : (
              <>
                <div className="flex-1 overflow-auto min-h-0 bg-background/50 p-3 rounded-md border border-border font-mono text-xs text-left">
                  {searchedList.map((s, i) => {
                    const isMissing = notFound.map(n => n.toUpperCase()).includes(s.toUpperCase());
                    const isDuplicate = duplicateSerials.map(d => d.toUpperCase()).includes(s.toUpperCase());
                    let className = "text-success font-semibold";
                    if (isMissing) className = "text-destructive font-semibold";
                    else if (isDuplicate) className = "text-warning font-semibold";
                    
                    return (
                      <div key={i} className={className}>
                        {s}
                      </div>
                    );
                  })}
                </div>
                <div className="text-xs text-muted-foreground text-center font-semibold border-t border-border/50 pt-3 flex flex-col gap-1">
                  <span>{isEnglish ? "Total searched: " : "Total pesquisado: "}{searchedList.length}</span>
                  {duplicateSerials.length > 0 && (
                    <span className="text-warning">{isEnglish ? "Duplicates in list: " : "Duplicados na lista: "}{duplicateSerials.length}</span>
                  )}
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
            <div className="flex items-center gap-3 text-sm font-semibold flex-wrap">
              <span className="text-success">{isEnglish ? "Found = " : "Encontrados = "}{results.length}</span>
              {notFound.length > 0 && (
                <span className="text-destructive">{isEnglish ? "Missing = " : "Faltantes = "}{notFound.length}</span>
              )}
              {duplicateSerials.length > 0 && (
                <span className="text-warning">{isEnglish ? "Duplicates in List = " : "Duplicados na Lista = "}{duplicateSerials.length}</span>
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

          {duplicateSerials.length > 0 && (
            <Card className="flex-shrink-0 border-warning/50 bg-warning/5 p-3">
              <p className="text-xs font-semibold text-warning mb-1">{isEnglish ? "Warning - Duplicate serials pasted:" : "Atenção - Seriais colados em duplicidade:"}</p>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {duplicateSerials.map((s, idx) => (
                  <Badge key={idx} variant="outline" className="border-warning/30 text-warning text-[10px]">{s}</Badge>
                ))}
              </div>
            </Card>
          )}

          {problemMeters.length > 0 && (
            <Card className="flex-shrink-0 border-destructive/50 bg-destructive/5 p-3">
              <p className="text-xs font-semibold text-destructive mb-1">{isEnglish ? "Warning - Failed Meters or Missing Information:" : "Atenção - Medidores Reprovados ou Faltando Informações:"}</p>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {problemMeters.map(p => (
                  <Badge key={p.serial} variant="outline" className="border-destructive/30 text-destructive text-[10px]">
                    {p.serial} - {p.issues}
                  </Badge>
                ))}
              </div>
            </Card>
          )}

          <Card className="flex-1 min-h-0 gradient-card border-border overflow-hidden flex flex-col">
            <Table wrapperClassName="flex-1 overflow-auto">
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
                  sortedResults.map((r: any, idx) => (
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
          </Card>

        </div>
      </div>
    </AppLayout>
  );
}
