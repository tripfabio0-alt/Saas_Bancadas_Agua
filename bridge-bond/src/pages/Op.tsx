import { useState, useMemo, useEffect, Fragment } from "react";
import { Filter, Eye, ArrowDown, ArrowUp, RefreshCcw, Download, Info, CheckCircle2, AlertCircle, Database, Package, Columns3, Save, EyeOff, Loader2, X, UploadCloud, ListOrdered, Calendar, ArrowLeft, ShieldAlert, Trash2, Check, BarChart, ChevronLeft, ChevronRight } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppLayout } from "@/components/AppLayout";
import { useColumns, useOpLayoutConfig } from "@/hooks/useGlobalUniao";
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, Cell } from "recharts";
import { TempoPadraoCell, TempoRealCell, EtapasBarGraphCell } from "@/components/EtapasCells";
import { useLanguage } from "@/i18n/LanguageContext";
import { translateStatus } from "@/i18n/translations";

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
      const fullYear = `20${year}`;
      return lang === 'en' ? `${month}/${day}/${fullYear} ${hour}:${minute}` : `${day}/${month}/${fullYear} ${hour}:${minute}`;
    } catch {
      return s;
    }
  }
  
  try {
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleString(lang === 'en' ? "en-US" : "pt-BR");
  } catch {
    return s;
  }
};

import React from "react";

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
    // If it has a comma (e.g. from previous toLocaleString), split it
    if (s.includes(",")) {
      return s.split(",")[0].trim();
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleDateString(lang === 'en' ? "en-US" : "pt-BR");
  } catch {
    return s;
  }
};

const ResizableHeader = ({ children, minWidth = "50px", className = "" }: { children: React.ReactNode, minWidth?: string, className?: string }) => (
  <div className={`flex items-center resize-x overflow-hidden pr-2 ${className}`} style={{ minWidth, maxWidth: '800px' }}>
    {children}
  </div>
);const OpTableRow = React.memo(({
  op,
  opPalletReads,
  consumedCompOps,
  manualApontados,
  manualDataProducao,
  manualMedidores,
  unlockedOPs,
  meterSettings,
  setAuthAction,
  setShowAuthDialog,
  setAuthPass,
  setAuthError,
  setManualDataProducao,
  setManualApontados,
  setManualMedidores,
  openParetoModal,
  setSelectedOp,
  setAuthUser,
  isChild,
  motherOpNum
}: any) => {
  const { language } = useLanguage();
  let isCompleted = false;
  const currentOpReads = opPalletReads[op.op_num] || {};
  let allScannedItems: string[] = [];
  for (const items of Object.values(currentOpReads)) {
     if (Array.isArray(items)) {
       allScannedItems.push(...(items as string[]));
     }
  }
  const itemFreqs = allScannedItems.reduce((acc, val) => {
     acc[val] = (acc[val] || 0) + 1;
     return acc;
  }, {} as Record<string, number>);

  let totalCorrectLocal = 0;
  for (const count of Object.values(itemFreqs)) {
     if (count === 1) totalCorrectLocal++;
  }
  
  const opApontados = manualApontados[op.op_num] !== undefined ? manualApontados[op.op_num] : op.apontados;
  const rawQty = (opApontados && Number(opApontados) > 0) ? Number(opApontados) : Number(op.qtd_lotes);
  const opQty = rawQty;
  
  if (totalCorrectLocal > 0 && totalCorrectLocal === opQty) {
     isCompleted = true;
  }
  const isLocked = isCompleted && !unlockedOPs[op.op_num];

  const defaultMedidores = (() => {
    if (!Array.isArray(meterSettings)) return "";
    const desc = String(op.descricao || "").toUpperCase().replace(/\s/g, '').replace(/,/g, '.');
    // Sort by length descending to match more specific models first (e.g. G1.6 before G1)
    const sortedSettings = [...meterSettings].sort((a: any, b: any) => String(b.modelo || "").length - String(a.modelo || "").length);
    const found = sortedSettings.find((m: any) => {
      const mod = String(m.modelo || "").toUpperCase().replace(/\s/g, '').replace(/,/g, '.');
      return mod !== "" && desc.includes(mod);
    });
    return found ? found.medidoresPorPallet : "";
  })();

  const rawDataProducao = String(op.data_producao || "").trim();
  const fallbackDataProducao = (rawDataProducao && rawDataProducao !== "-" && rawDataProducao !== "DD/MM/YYYY") 
    ? rawDataProducao 
    : (language === 'en' ? new Date().toLocaleDateString('en-US') : new Date().toLocaleDateString('pt-BR'));

  const rawMedPallet = String(op.medidores_pallet_manual || "").trim();
  const fallbackMedPallet = (rawMedPallet && rawMedPallet !== "-" && rawMedPallet !== "0") ? rawMedPallet : defaultMedidores;

  return (
    <TableRow 
      className={`border-border transition-colors ${isLocked ? "bg-green-500/20 hover:bg-green-500/30" : "hover:bg-primary/5"} ${isChild ? "bg-muted/10 opacity-90" : ""}`}
      onDoubleClick={() => {
        if (isLocked) {
          setAuthAction({ type: "unlock", opNum: op.op_num });
          setShowAuthDialog(true);
          setAuthPass("");
          setAuthError("");
        }
      }}
    >
      <TableCell className="font-mono font-medium text-primary cursor-pointer hover:underline px-2 py-1 text-xs" onClick={() => setSelectedOp(op.op_num)}>
        <div className="flex items-center gap-2">
          <Package className={`h-4 w-4 ${isChild ? "text-primary/50 ml-4" : "text-primary"}`} />
          {isChild && <span className="text-primary/50 text-xs">↳</span>}
          <span className="font-medium text-foreground">{op.op_num} {isChild && <span className="text-[8px] ml-2 px-1 py-0 rounded bg-orange-500/10 text-orange-500 border border-orange-500/20 font-bold uppercase tracking-wider">{language === 'en' ? 'Shared' : 'Compartilhada'}</span>}</span>
        </div>
      </TableCell>
      <TableCell className="text-xs px-2 py-1 font-semibold">{op.cod_produto}</TableCell>
      <TableCell className="text-xs px-2 py-1 max-w-[200px] truncate" title={op.descricao}>{op.descricao}</TableCell>
      <TableCell className="text-xs px-2 py-1">
        <Input 
          value={manualDataProducao[op.op_num] !== undefined ? manualDataProducao[op.op_num] : fallbackDataProducao}
          onChange={(e) => setManualDataProducao((prev: any) => ({ ...prev, [op.op_num]: e.target.value }))}
          className="h-8 w-32 text-xs"
          placeholder={language === 'en' ? "MM/DD/YYYY" : "DD/MM/YYYY"}
          disabled={isLocked}
        />
      </TableCell>
      <TableCell className="text-center px-2 py-1">
        <div className="h-8 w-20 mx-auto flex items-center justify-center font-mono text-sm font-bold bg-background border border-input rounded-md">
          {op.qtd_lotes}
        </div>
      </TableCell>
      <TableCell className="text-center px-2 py-1">
        {isChild ? (
          <div className="h-8 w-24 mx-auto flex items-center justify-center font-mono text-sm font-bold bg-muted/50 border border-input rounded-md text-muted-foreground/70">
            {consumedCompOps?.[motherOpNum]?.[op.op_num] || 0}
          </div>
        ) : (
          <Input 
            type="number"
            value={manualApontados[op.op_num] !== undefined ? manualApontados[op.op_num] : (op.apontados || op.qtd_lotes)}
            onChange={(e) => setManualApontados((prev: any) => ({ ...prev, [op.op_num]: e.target.value }))}
            className={`h-8 w-24 mx-auto text-center font-mono text-sm font-bold bg-background border-input [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isLocked ? 'opacity-70' : ''}`}
            placeholder={language === 'en' ? "Qty..." : "Qtd..."}
            disabled={isLocked}
          />
        )}
      </TableCell>
      <TableCell className="text-center px-2 py-1">
        {isChild ? (
          <span className="text-muted-foreground/50">—</span>
        ) : (
          <Input 
            value={manualMedidores[op.op_num] !== undefined ? manualMedidores[op.op_num] : fallbackMedPallet}
            onChange={(e) => setManualMedidores((prev: any) => ({ ...prev, [op.op_num]: e.target.value }))}
            className="h-8 w-16 mx-auto text-center text-xs"
            disabled={isLocked}
          />
        )}
      </TableCell>
      <TableCell className="text-center font-mono text-xs font-medium px-2 py-1">
        {isChild ? (
          <span className="text-muted-foreground/50">—</span>
        ) : (() => {
          const val = manualMedidores[op.op_num] !== undefined ? manualMedidores[op.op_num] : fallbackMedPallet;
          const mpNum = Number(val);
          
          const valApontados = manualApontados[op.op_num] !== undefined ? manualApontados[op.op_num] : op.apontados;
          const rawQty = (valApontados && Number(valApontados) > 0) ? Number(valApontados) : Number(op.qtd_lotes);
          const qty = rawQty;
          
          return (mpNum > 0 && qty > 0) ? Math.ceil(qty / mpNum) : "—";
        })()}
      </TableCell>
      <TableCell className="text-center px-2 py-1">
        {op.qtd_avarias > 0 ? (
          <Badge 
            variant="destructive" 
            className="cursor-pointer shadow-glow-sm transition-all hover:scale-110 px-2 py-1 gap-1"
            onClick={(e) => { e.stopPropagation(); openParetoModal(op.op_num); }}
          >
            <ShieldAlert className="h-3 w-3" />
            {op.qtd_avarias}
          </Badge>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        )}
      </TableCell>
      <TableCell className="text-[10px] text-muted-foreground whitespace-nowrap px-2 py-1">
        {op.usuario || "—"}
      </TableCell>
      <TableCell className="text-center px-2 py-1">
        <div className={`h-8 w-16 mx-auto flex items-center justify-center font-mono text-sm font-bold border rounded-md ${op.qtd_embalados >= (op.apontados || op.qtd_lotes) && (op.apontados || op.qtd_lotes) > 0 ? 'bg-green-500/20 text-green-600 border-green-500/50' : 'bg-background border-input text-foreground'}`}>
          {op.qtd_embalados || 0}
        </div>
      </TableCell>
      <TableCell className="text-[10px] text-muted-foreground px-2 py-1">
        {op.embalagem_start ? (
          <div className="flex flex-col">
            <span>Início: {op.embalagem_start}</span>
            <span>Fim: {op.embalagem_end}</span>
          </div>
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell className="text-[10px] text-muted-foreground whitespace-nowrap px-2 py-1">
        {op.data_hora || "—"}
      </TableCell>
      <TableCell className="text-right flex items-center justify-end gap-1 px-2 py-1">
        <Button variant="ghost" size="sm" className="h-8 p-2" onClick={() => setSelectedOp(op.op_num)}>
          <Eye className="h-4 w-4 text-muted-foreground mr-1" />
          <span className="text-xs">Ver Medidores</span>
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={(e) => { 
            e.stopPropagation(); 
            const handleSaveOp = (opNum: string) => {
              const role = localStorage.getItem("userRole");
              const canEdit = localStorage.getItem("userCanEdit");
              
              if (canEdit === "0") {
                toast.error("Você não tem permissão para editar registros.");
                return;
              }

              setAuthAction({ type: "delete", opNum });
              setAuthUser(role === "ADMIN" ? (localStorage.getItem("currentUser") || "") : "");
              setAuthPass("");
              setAuthError("");
              setShowAuthDialog(true);
            };
            handleSaveOp(op.op_num);
        }}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
});

class OpErrorBoundary extends React.Component<any, { hasError: boolean, error: Error | null }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 w-full h-full flex flex-col items-center justify-center text-center bg-background text-foreground">
          <AlertCircle className="w-16 h-16 text-destructive mb-4" />
          <h2 className="text-2xl font-bold mb-2">Erro de Renderização na Tela de OPs</h2>
          <p className="text-muted-foreground mb-4 max-w-2xl">
            Ocorreu um erro interno ao renderizar as ordens de produção. Por favor, tire um print dessa tela e envie para o suporte.
          </p>
          <div className="p-4 bg-muted/30 rounded-md border border-border overflow-auto max-w-3xl w-full text-left font-mono text-sm text-red-400">
            {this.state.error && this.state.error.stack ? this.state.error.stack : this.state.error?.toString()}
          </div>
          <Button onClick={() => window.location.reload()} className="mt-6">Recarregar Página</Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Op() {
  return (
    <OpErrorBoundary>
      <OpInner />
    </OpErrorBoundary>
  );
}

function OpInner() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [selectedOp, setSelectedOp] = useState<string | null>(null);

  const { data: dbColumns = [], isSuccess: columnsSuccess } = useColumns();
  const { data: layoutConfig, isSuccess: layoutSuccess } = useOpLayoutConfig();
  
  const [localVisibleCols, setLocalVisibleCols] = useState<string[]>([]);
  const [localColumnOrder, setLocalColumnOrder] = useState<string[]>([]);
  const [draggedCol, setDraggedCol] = useState<string | null>(null);
  const [initializedLayout, setInitializedLayout] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "ASC" | "DESC" } | null>(null);
  const [manualMedidores, setManualMedidores] = useState<Record<string, string>>({});
  const [manualDataProducao, setManualDataProducao] = useState<Record<string, string>>({});
  const [manualApontados, setManualApontados] = useState<Record<string, string>>({});
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [authPass, setAuthPass] = useState("");
  const [authUser, setAuthUser] = useState("");
  const [authError, setAuthError] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [csvStatus, setCsvStatus] = useState<"success" | "error" | "pending">("pending");
  const [lastSyncDisplay, setLastSyncDisplay] = useState<string>("Nunca");
  const { data: dbPalletReads = {} } = useQuery({
    queryKey: ["pallet_reads_all"],
    queryFn: async () => {
      const res = await fetch("/api/op/pallets/all");
      if (!res.ok) throw new Error("Erro ao buscar leituras de pallet");
      return await res.json();
    }
  });

  const scanPalletMutation = useMutation({
    mutationFn: async ({ opNum, palletIndex, serials }: any) => {
      const res = await fetch("/api/op/pallet/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, palletIndex, serials })
      });
      if (!res.ok) throw new Error("Erro ao salvar bipagem");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pallet_reads_all"] })
  });

  const removeScanMutation = useMutation({
    mutationFn: async ({ opNum, palletIndex, serial }: any) => {
      const res = await fetch("/api/op/pallet/scan", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, palletIndex, serial })
      });
      if (!res.ok) throw new Error("Erro ao remover bipagem");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pallet_reads_all"] })
  });

  const clearPalletMutation = useMutation({
    mutationFn: async ({ opNum, palletIndex }: any) => {
      const res = await fetch("/api/op/pallet/clear", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, palletIndex })
      });
      if (!res.ok) throw new Error("Erro ao limpar pallet");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pallet_reads_all"] })
  });

  const { data: complementares = [] } = useQuery({
    queryKey: ["complementares", selectedOp],
    queryFn: async () => {
      if (!selectedOp) return [];
      const res = await fetch(`/api/op/${selectedOp}/complementares`);
      if (!res.ok) return [];
      return await res.json();
    },
    enabled: !!selectedOp
  });

  const { data: complementarLotes = [] } = useQuery({
    queryKey: ["complementarLotes", complementares],
    queryFn: async () => {
      if (!complementares || complementares.length === 0) return [];
      const lotes = await Promise.all(
        complementares.map(async (cOp: string) => {
          const res = await fetch(`/api/op/${cOp}/lotes`);
          if (!res.ok) return [];
          const data = await res.json();
          return data.map((d: any) => ({ ...d, op_origem: cOp }));
        })
      );
      return lotes.flat();
    },
    enabled: complementares.length > 0,
    staleTime: 60000
  });

  const addCompMutation = useMutation({
    mutationFn: async ({ mainOp, compOp }: any) => {
      const res = await fetch("/api/op/complementares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mainOp, compOp })
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["complementares", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao_op", selectedOp] });
    }
  });

  const removeCompMutation = useMutation({
    mutationFn: async ({ mainOp, compOp }: any) => {
      const res = await fetch(`/api/op/complementares/${mainOp}/${compOp}`, { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["complementares", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao_op", selectedOp] });
    }
  });

  const [compInput, setCompInput] = useState("");

  const { data: allCompOps = [] } = useQuery({
    queryKey: ["all_complementares"],
    queryFn: async () => {
      const res = await fetch("/api/op/complementares/all");
      if (!res.ok) return [];
      return await res.json();
    }
  });

  const { data: consumedCompOps = {} } = useQuery({
    queryKey: ["consumed_complementares"],
    queryFn: async () => {
      const res = await fetch("/api/op/complementares/consumed");
      if (!res.ok) return {};
      return await res.json();
    }
  });

  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [importOpNum, setImportOpNum] = useState("");
  const [isComplementarUpload, setIsComplementarUpload] = useState(false);
  const [mainOpForUpload, setMainOpForUpload] = useState("");


  const [palletErrors, setPalletErrors] = useState<Record<string, Record<number, string>>>({});
  const [customPalletSizes, setCustomPalletSizes] = useState<Record<string, Record<number, number>>>({});
  const [unlockedOPs, setUnlockedOPs] = useState<Record<string, boolean>>({});
  const [authAction, setAuthAction] = useState<"save" | { type: "unlock" | "delete", opNum: string } | { type: "avaria", payload: any } | { type: "remove_comp", mainOp: string, compOp: string } | null>(null);
  
  const [danificadoDialog, setDanificadoDialog] = useState<{
    open: boolean;
    lote: string;
    opNum: string;
    usuario: string;
    data: string;
    motivo: string;
    setor: string;
    codigo: string;
    isDanificado: boolean;
  }>({ open: false, lote: "", opNum: "", usuario: "", data: "", motivo: "", setor: "", codigo: "", isDanificado: false });

  const saveMetadataMutation = useMutation({
    mutationFn: async (updates: any[]) => {
      const res = await fetch("/api/op/save-metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates })
      });
      if (!res.ok) throw new Error("Erro ao salvar informações");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Informações da OP salvas com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
    },
    onError: (err) => toast.error(err.message)
  });

  const toggleDanificadoMutation = useMutation({
    mutationFn: async ({ opNum, lote, isDanificado, usuario, data, motivo, setor, codigo }: { opNum: string, lote: string, isDanificado: boolean, usuario?: string, data?: string, motivo?: string, setor?: string, codigo?: string }) => {
      const res = await fetch("/api/op/medidor/danificado", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, lote, isDanificado, usuario, data, motivo, setor, codigo })
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Erro ao atualizar status de danificado.");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["global_uniao_op", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["avarias_stats"] });
      toast.success("Status atualizado.");
      setDanificadoDialog(prev => ({ ...prev, open: false }));
    },
    onError: (err) => toast.error(err.message)
  });

  const deleteOpMutation = useMutation({
    mutationFn: async (opNum: string) => {
      const res = await fetch(`/api/op/${opNum}`, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Erro HTTP ${res.status}: Não foi possível deletar a OP.`);
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("OP deletada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      if (typeof authAction === "object" && selectedOp === authAction?.opNum) setSelectedOp(null);
    },
    onError: (err) => toast.error(err.message)
  });

  const handleSaveAll = () => {
    const modifiedUpdates = ops.filter((op: any) => manualMedidores[op.op_num] !== undefined || manualDataProducao[op.op_num] !== undefined || manualApontados[op.op_num] !== undefined);
    if (modifiedUpdates.length > 0) {
      const role = localStorage.getItem("userRole");
      const canEdit = localStorage.getItem("userCanEdit");
      
      if (canEdit === "0") {
        toast.error("Você não tem permissão para editar registros.");
        return;
      }

      setAuthAction({ type: "save", opNum: "todas as OPs editadas" });
      setAuthUser(role === "ADMIN" ? (localStorage.getItem("currentUser") || "") : "");
      setShowAuthDialog(true);
      setAuthPass("");
      setAuthError("");
    } else {
      toast.info("Nenhuma alteração para salvar.");
    }
  };

  const confirmSave = async () => {
    setIsAuthLoading(true);
    setAuthError("");
    try {
      const res = await fetch("/api/verify-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: authUser, password: authPass })
      });
      if (!res.ok) {
        const errData = await res.json();
        setAuthError(errData.error || "Credenciais inválidas ou acesso negado.");
        setIsAuthLoading(false);
        return;
      }
    } catch (e) {
      setAuthError("Erro ao comunicar com o servidor.");
      setIsAuthLoading(false);
      return;
    }
    setIsAuthLoading(false);

    const currentUser = localStorage.getItem('currentUser') || "";
    const dataHora = new Date().toLocaleString("pt-BR");
    const modifiedUpdates = ops.filter((op: any) => manualMedidores[op.op_num] !== undefined || manualDataProducao[op.op_num] !== undefined || manualApontados[op.op_num] !== undefined).map((op: any) => {
      return {
        opNum: op.op_num,
        usuario: currentUser || "Usuário Sistema",
        dataHora,
        medidoresPallet: manualMedidores[op.op_num] !== undefined ? manualMedidores[op.op_num] : (op.medidores_pallet_manual || (meterSettings.find((m: any) => String(op.descricao).toUpperCase().includes(String(m.modelo).toUpperCase()))?.medidoresPorPallet || "")),
        dataProducao: manualDataProducao[op.op_num] !== undefined ? manualDataProducao[op.op_num] : op.data_producao,
        apontados: manualApontados[op.op_num] !== undefined ? manualApontados[op.op_num] : (op.apontados || "")
      };
    });
      
    setManualMedidores({});
    setManualDataProducao({});
    setManualApontados({});
    if (authAction === "save") {
      saveMetadataMutation.mutate(modifiedUpdates);
    } else if (typeof authAction === "object" && authAction?.type === "unlock") {
      setUnlockedOPs(prev => ({ ...prev, [authAction.opNum]: true }));
      toast.success("OP destravada para modificações.");
    } else if (typeof authAction === "object" && authAction?.type === "delete") {
      deleteOpMutation.mutate(authAction.opNum);
    } else if (typeof authAction === "object" && authAction?.type === "avaria") {
      toggleDanificadoMutation.mutate({ ...authAction.payload, supervisor: authUser });
    } else if (typeof authAction === "object" && authAction?.type === "remove_comp") {
      removeCompMutation.mutate({ mainOp: authAction.mainOp, compOp: authAction.compOp });
    }
    setShowAuthDialog(false);
    setAuthAction(null);
  };

  const cancelSave = () => {
    setManualMedidores({});
    setManualDataProducao({});
    setManualApontados({});
    setShowAuthDialog(false);
    setAuthAction(null);
  };

  const { data: meterSettings = [] } = useQuery({
    queryKey: ["meter_settings"],
    queryFn: async () => {
      const res = await fetch("/api/config/meter_settings");
      if (!res.ok) throw new Error("Erro ao buscar configurações de medidor");
      return await res.json();
    }
  });

  const { data: avariasConfig = [] } = useQuery({
    queryKey: ["avarias_config"],
    queryFn: async () => {
      const res = await fetch("/api/config/avarias");
      if (!res.ok) throw new Error("Erro ao buscar configurações de avarias");
      return await res.json();
    }
  });

  const setores = useMemo(() => {
    const unique = new Set(avariasConfig.map((a: any) => a.setor).filter(Boolean));
    return Array.from(unique) as string[];
  }, [avariasConfig]);
  const extendedDbColumns = useMemo(() => {
    if (dbColumns.length === 0) return [];
    if (dbColumns.some((c: any) => c.key === "_acoes")) return dbColumns;
    return [...dbColumns, { key: "_acoes", label: "Ações", type: "system", group: "Sistema" }];
  }, [dbColumns]);

  useEffect(() => {
    if (columnsSuccess && layoutSuccess && !initializedLayout) {
      const opKeys = extendedDbColumns.filter((c: any) => c.group === "Ordens de Produção").map((c: any) => c.key);
      
      if (layoutConfig?.visibleCols) {
        const visSet = new Set(layoutConfig.visibleCols);
        opKeys.forEach((k: string) => visSet.add(k));
        visSet.add("_acoes");
        setLocalVisibleCols(Array.from(visSet));
      } else if (extendedDbColumns.length > 0) {
        setLocalVisibleCols(extendedDbColumns.map((c: any) => c.key));
      }

      if (layoutConfig?.columnOrder) {
        const orderSet = new Set(layoutConfig.columnOrder);
        extendedDbColumns.forEach((c: any) => orderSet.add(c.key));
        setLocalColumnOrder(Array.from(orderSet));
      } else if (extendedDbColumns.length > 0) {
        setLocalColumnOrder(extendedDbColumns.map((c: any) => c.key));
      }
      
      setInitializedLayout(true);
    }
  }, [layoutConfig, extendedDbColumns, columnsSuccess, layoutSuccess, initializedLayout]);

  const toggleCol = (key: string) => {
    setLocalVisibleCols(prev => 
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleDragStart = (key: string) => setDraggedCol(key);
  const handleDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleDrop = (targetKey: string) => {
    if (!draggedCol || draggedCol === targetKey) return;
    setLocalColumnOrder((prev) => {
      const newOrder = [...prev];
      const draggedIdx = newOrder.indexOf(draggedCol);
      const targetIdx = newOrder.indexOf(targetKey);
      newOrder.splice(draggedIdx, 1);
      newOrder.splice(targetIdx, 0, draggedCol);
      return newOrder;
    });
    setDraggedCol(null);
  };

  const getLabel = (key: string, defaultLabel: string) => {
    let lbl = layoutConfig?.column_labels?.[key] || defaultLabel || key;
    return String(lbl).replace(/Lotes/g, "Seriais").replace(/LOTES/g, "SERIAIS").replace(/Lote/g, "Serial").replace(/LOTE/g, "SERIAL");
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev?.key === key) {
        if (prev.direction === "ASC") return { key, direction: "DESC" };
        return null;
      }
      return { key, direction: "ASC" };
    });
  };

  const saveLayoutMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/config/op_layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visibleCols: localVisibleCols,
          columnOrder: localColumnOrder.length > 0 ? localColumnOrder : (layoutConfig?.columnOrder || extendedDbColumns.map((c: any) => c.key))
        })
      });
      if (!res.ok) throw new Error("Erro ao salvar layout");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["op_layout_config"] });
      toast.success("Layout salvo com sucesso!");
    }
  });

  const hasLayoutChanges = 
    JSON.stringify(localVisibleCols) !== JSON.stringify(layoutConfig?.visibleCols || []) ||
    (localColumnOrder.length > 0 && JSON.stringify(localColumnOrder) !== JSON.stringify(layoutConfig?.columnOrder || []));

  const orderedColumns = useMemo(() => {
    const columnOrder = localColumnOrder.length > 0 ? localColumnOrder : (layoutConfig?.columnOrder || extendedDbColumns.map((c: any) => c.key));
    const ordered = [...extendedDbColumns].sort((a, b) => {
      const idxA = columnOrder.indexOf(a.key);
      const idxB = columnOrder.indexOf(b.key);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
    return ordered;
  }, [extendedDbColumns, localColumnOrder, layoutConfig]);

  const handleBarcodeRead = (e: React.KeyboardEvent<HTMLInputElement>, palIdx: number) => {
    if (e.key === "Enter") {
      const val = e.currentTarget.value.trim();
      if (!val || !selectedOp) return;
      
      const parts = val.split(';').map(s => s.trim()).filter(Boolean);
      
      const matchedIds: string[] = [];
      const missing: string[] = [];
      const notOk: string[] = [];

      parts.forEach(p => {
        const row = lotesUniao.find((r: any) => 
          String(r["ID_Mark"]) === String(p) || 
          String(r["LOTE PRODUTO"]) === String(p) ||
          String(r["Meter Number"]) === String(p) ||
          String(r["Lote"]) === String(p)
        );

        if (!row) {
          missing.push(p);
        } else if (row["Final conclusion"] !== "OK") {
          notOk.push(p);
        } else {
          matchedIds.push(p);
        }
      });
      
      if (missing.length > 0) {
         setPalletErrors(prev => ({
            ...prev,
            [selectedOp as string]: {
               ...(prev[selectedOp as string] || {}),
               [palIdx]: "Inexistente"
            }
         }));
         e.currentTarget.value = "";
         return;
      }
      
      if (notOk.length > 0) {
         toast.error(`Aviso: Seriais reprovados ou pendentes: ${notOk.slice(0, 5).join(', ')}...`);
         return;
      }

      const selectedOpData = ops.find(o => o.op_num === selectedOp);
      const mpVal = manualMedidores[selectedOp as string] !== undefined 
        ? manualMedidores[selectedOp as string] 
        : (selectedOpData?.medidores_pallet_manual || (meterSettings.find((m: any) => String(selectedOpData?.descricao).toUpperCase().includes(String(m.modelo).toUpperCase()))?.medidoresPorPallet || ""));
      const mpNum = Number(mpVal);
      const qty = Number(selectedOpData?.qtd_lotes);
      const totalPallets = (mpNum > 0 && qty > 0) ? Math.ceil(qty / mpNum) : 0;

      const currentReads = dbPalletReads[selectedOp as string] || {};
      
      // Check global usage of Complementary meters
      let usedGloballyInOtherOp = null;
      for (const [gOpNum, pallets] of Object.entries(dbPalletReads)) {
         if (gOpNum === selectedOp) continue;
         for (const items of Object.values(pallets as any)) {
             if (Array.isArray(items) && matchedIds.some(id => (items as string[]).includes(id))) {
                usedGloballyInOtherOp = gOpNum;
               break;
            }
         }
         if (usedGloballyInOtherOp) break;
      }
      if (usedGloballyInOtherOp) {
         toast.error(`Atenção: Medidor já foi utilizado na OP Mãe ${usedGloballyInOtherOp}!`);
         e.currentTarget.value = "";
         return;
      }

      let hasDuplicates = false;
      for (const [existingPalIdx, items] of Object.entries(currentReads)) {
         if (matchedIds.some(id => (items as string[]).includes(id))) {
            hasDuplicates = true;
            toast.warning(`Aviso: Seriais duplicados detectados no Pallet ${Number(existingPalIdx) + 1}!`);
         }
      }

      scanPalletMutation.mutate({ opNum: selectedOp as string, palletIndex: palIdx, serials: matchedIds });

      setPalletErrors(prev => {
         const opData = { ...(prev[selectedOp as string] || {}) };
         delete opData[palIdx];
         return { ...prev, [selectedOp as string]: opData };
      });

      toast.success(`Pallet ${palIdx + 1} lido! (${matchedIds.length} medidores)`);
      e.currentTarget.value = "";
    }
  };

  const clearPallet = (palIdx: number) => {
    clearPalletMutation.mutate({ opNum: selectedOp as string, palletIndex: palIdx });
    setPalletErrors(prev => {
      const opData = { ...(prev[selectedOp as string] || {}) };
      delete opData[palIdx];
      return { ...prev, [selectedOp as string]: opData };
    });
  };

  // Fetch list of OPs
  const { data: ops = [], isLoading: isLoadingOps } = useQuery({
    queryKey: ["ops_list"],
    queryFn: async () => {
      const res = await fetch("/api/op/list");
      if (!res.ok) throw new Error("Erro ao buscar OPs");
      return await res.json();
    },
    staleTime: 60000
  });

  // Fetch lotes from global_uniao for selected OP where conclusion is OK
  const { data: lotesUniaoResponse, isLoading: isLoadingLotes } = useQuery({
    queryKey: ["global_uniao_op", selectedOp],
    queryFn: async () => {
      if (!selectedOp) return { data: [] };
      const res = await fetch(`/api/op/${encodeURIComponent(selectedOp)}/medidores?resultadoFilter=OK`);
      if (!res.ok) throw new Error("Erro ao buscar Medidores");
      return await res.json();
    },
    enabled: !!selectedOp,
    staleTime: 60000
  });
  const [opPage, setOpPage] = useState(1);
  const [opPageSize, setOpPageSize] = useState(100);

  useEffect(() => {
    setOpPage(1);
  }, [selectedOp, sortConfig, opPageSize]);

  // Índice O(1) global de serial -> OP que utilizou o serial em pallet
  const globalSerialToOp = useMemo(() => {
    const map = new Map<string, string>();
    for (const [op, pallets] of Object.entries(dbPalletReads)) {
      if (!pallets || typeof pallets !== "object") continue;
      for (const arr of Object.values(pallets as any)) {
        if (!Array.isArray(arr)) continue;
        for (const s of arr) {
          const key = String(s);
          if (!map.has(key)) map.set(key, op);
        }
      }
    }
    return map;
  }, [dbPalletReads]);

  // Índice O(1) dos seriais bipados na OP atual -> { palletNumber, count }
  const currentOpSerialMap = useMemo(() => {
    const map = new Map<string, { palletNumber: number; count: number }>();
    const currentReads = dbPalletReads[selectedOp as string] || {};
    for (const [palIdx, items] of Object.entries(currentReads)) {
      if (!Array.isArray(items)) continue;
      const palNum = Number(palIdx);
      for (const p of items) {
        const key = String(p);
        const prev = map.get(key);
        if (prev) {
          prev.count += 1;
          prev.palletNumber = palNum;
        } else {
          map.set(key, { palletNumber: palNum, count: 1 });
        }
      }
    }
    return map;
  }, [dbPalletReads, selectedOp]);

  const lotesUniao = useMemo(() => {
    let base = lotesUniaoResponse?.data || [];
    if (complementarLotes && complementarLotes.length > 0) {
      const filteredComplementar = complementarLotes.filter((c: any) => {
        const serial = String(c["Meter Number"] || c["Lote"] || c["Serial Number"] || c.composite_id || "");
        return globalSerialToOp.get(serial) === selectedOp;
      });
      if (filteredComplementar.length > 0) {
        base = [...base, ...filteredComplementar.map((c: any) => ({ ...c, is_complementar: 1 }))];
      }
    }
    return base;
  }, [lotesUniaoResponse, complementarLotes, globalSerialToOp, selectedOp]);

  const sortedLotesUniao = useMemo(() => {
    const augmented = lotesUniao.map((row: any) => {
      let palletNumber: number | null = null;
      let matchCount = 0;

      // Verifica as 4 chaves possíveis em O(1) sem duplicar contagem se tiverem o mesmo valor
      const k1 = row["ID_Mark"] != null && row["ID_Mark"] !== "" ? String(row["ID_Mark"]) : "";
      const k2 = row["LOTE PRODUTO"] != null && row["LOTE PRODUTO"] !== "" ? String(row["LOTE PRODUTO"]) : "";
      const k3 = row["Meter Number"] != null && row["Meter Number"] !== "" ? String(row["Meter Number"]) : "";
      const k4 = row["Lote"] != null && row["Lote"] !== "" ? String(row["Lote"]) : "";

      if (k1) {
        const hit = currentOpSerialMap.get(k1);
        if (hit) { matchCount += hit.count; palletNumber = hit.palletNumber; }
      }
      if (k2 && k2 !== k1) {
        const hit = currentOpSerialMap.get(k2);
        if (hit) { matchCount += hit.count; palletNumber = hit.palletNumber; }
      }
      if (k3 && k3 !== k1 && k3 !== k2) {
        const hit = currentOpSerialMap.get(k3);
        if (hit) { matchCount += hit.count; palletNumber = hit.palletNumber; }
      }
      if (k4 && k4 !== k1 && k4 !== k2 && k4 !== k3) {
        const hit = currentOpSerialMap.get(k4);
        if (hit) { matchCount += hit.count; palletNumber = hit.palletNumber; }
      }

      return { ...row, _palletNumber: palletNumber, _matchCount: matchCount };
    });

    if (sortConfig) {
      augmented.sort((a, b) => {
        const valA = a[sortConfig.key];
        const valB = b[sortConfig.key];
        if (valA === valB) return 0;
        if (valA == null || valA === "") return 1;
        if (valB == null || valB === "") return -1;
        
        const aNum = Number(valA);
        const bNum = Number(valB);
        if (!isNaN(aNum) && !isNaN(bNum)) {
          return sortConfig.direction === "ASC" ? aNum - bNum : bNum - aNum;
        }
        
        const aStr = String(valA).toLowerCase();
        const bStr = String(valB).toLowerCase();
        return sortConfig.direction === "ASC" ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
      });
    }
    return augmented;
  }, [lotesUniao, sortConfig, currentOpSerialMap]);

  const visibleTableRows = useMemo(() => {
    return sortedLotesUniao.filter((row: any) => {
      if (!row.is_complementar) return true;
      const serial = String(row["Meter Number"] || row["Lote"] || row["Serial Number"] || row.composite_id || "");
      return currentOpSerialMap.has(serial);
    });
  }, [sortedLotesUniao, currentOpSerialMap]);

  const opTableStats = useMemo(() => {
    let ok = 0;
    let missing = 0;
    for (const r of visibleTableRows) {
      if (r.Danificado) continue;
      if (r["Final conclusion"] === "OK") ok++;
      else missing++;
    }
    return { total: visibleTableRows.length, ok, missing };
  }, [visibleTableRows]);

  const visibleOrderedColumns = useMemo(
    () => orderedColumns.filter(c => localVisibleCols.includes(c.key as string)),
    [orderedColumns, localVisibleCols]
  );

  const totalOpPages = opPageSize === 0 ? 1 : Math.max(1, Math.ceil(visibleTableRows.length / opPageSize));
  const safeOpPage = Math.min(opPage, totalOpPages);
  const paginatedTableRows = useMemo(() => {
    if (opPageSize === 0) return visibleTableRows;
    const start = (safeOpPage - 1) * opPageSize;
    return visibleTableRows.slice(start, start + opPageSize);
  }, [visibleTableRows, safeOpPage, opPageSize]);

  const handleExportExcel = () => {
    if (!selectedOp || sortedLotesUniao.length === 0) return;
    
    const opInfo = ops.find((o: any) => o.op_num === selectedOp);
    const sheetData: any[] = [];
    
    const validRows = sortedLotesUniao.filter(row => !row.Danificado);

    if (language === 'en') {
      sheetData.push(["PRODUCTION ORDER INFORMATION"]);
      sheetData.push(["PO No.:", selectedOp, "Product:", opInfo?.cod_produto]);
      sheetData.push(["Description:", opInfo?.descricao, "Production Date:", opInfo?.data_producao]);
      sheetData.push(["Total Valid Serials:", validRows.length, "Passed (OK):", validRows.filter((r: any) => r["Final conclusion"] === "OK").length, "Missing/Failed:", validRows.filter((r: any) => r["Final conclusion"] !== "OK").length]);
      sheetData.push([]);
    } else {
      sheetData.push(["INFORMAÇÕES DA OP"]);
      sheetData.push(["N° OP:", selectedOp, "Produto:", opInfo?.cod_produto]);
      sheetData.push(["Descrição:", opInfo?.descricao, "Data de Produção:", opInfo?.data_producao]);
      sheetData.push(["Total Seriais Válidos:", validRows.length, "Aprovados (OK):", validRows.filter((r: any) => r["Final conclusion"] === "OK").length, "Faltantes/Reprovados:", validRows.filter((r: any) => r["Final conclusion"] !== "OK").length]);
      sheetData.push([]);
    } 
    
    const visibleColKeys = orderedColumns.filter(c => localVisibleCols.includes(c.key as string)).map(c => c.key as string);
    const exportColKeys = visibleColKeys.filter(k => k !== "_acoes");
    const exportColLabels = exportColKeys.map(k => getLabel(k, extendedDbColumns.find((c: any) => c.key === k)?.label || k));
    
    sheetData.push(exportColLabels);
    
    validRows.forEach(row => {
      const rowData = exportColKeys.map(k => formatValue(row[k], k));
      sheetData.push(rowData);
    });
    
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "OP_" + selectedOp);
    XLSX.writeFile(wb, `OP_${selectedOp}_Export.xlsx`);
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/op/upload", {
        method: "POST",
        body: formData
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha no upload do CSV");
      }
      return data;
    },
    onSuccess: (data) => {
      if (isComplementarUpload && mainOpForUpload && importOpNum) {
         addCompMutation.mutate({ mainOp: mainOpForUpload, compOp: importOpNum });
      }
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao"] }); 
      queryClient.invalidateQueries({ queryKey: ["app_columns"] }); 
      queryClient.invalidateQueries({ queryKey: ["all_complementares"] });
      toast.success(`${data.count} registros carregados com sucesso!`);
      setPendingUploadFile(null);
      setIsComplementarUpload(false);
      setMainOpForUpload("");
      setImportOpNum("");
    },
    onError: (err) => {
      toast.error(`Erro: ${err.message}`);
    }
  });

  const updateDateMutation = useMutation({
    mutationFn: async ({ opNum, dataProducao }: { opNum: string, dataProducao: string }) => {
      const res = await fetch("/api/op/update-date", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, dataProducao })
      });
      if (!res.ok) throw new Error("Falha ao atualizar data");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      toast.success("Data de Produção atualizada!");
    },
    onError: (err) => {
      toast.error(`Erro: ${err.message}`);
    }
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.name.endsWith('.csv')) {
      toast.error("Por favor, selecione um arquivo .csv");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n');
      if (lines.length > 1) {
        const columns = lines[0].split(';');
        const opIndex = columns.findIndex(c => c.trim().replace(/['"]/g, '') === "N° OP" || c.trim().replace(/['"]/g, '') === "OP");
        if (opIndex >= 0) {
          const firstLineCols = lines[1].split(';');
          const opNum = firstLineCols[opIndex];
          if (opNum) setImportOpNum(opNum.replace(/['"]/g, '').trim());
        }
      }
      setPendingUploadFile(file);
    };
    reader.readAsText(file.slice(0, 1024));
    e.target.value = ""; 
  };

  const handleDateChange = (opNum: string, newDate: string, oldDate: string) => {
    if (newDate !== oldDate) {
      setManualDataProducao(prev => ({ ...prev, [opNum]: newDate }));
    }
  };

  const formatValue = (v: any, key: string): string => {
    if (v === null || v === undefined || v === "") return "—";
    
    const excludedKeys = ["ID Mark", "Meter Number", "composite_id", "bancada_id", "LACRE", "LOTE PRODUTO", "COD. LACRE", "SEQ. LOTE", "COD. INMETRO", "LOTE INMETRO", "Meter Position", "Save time", "Data/Hora Original", "timestamp", "sync_at", "DATA VINCULO", "Data Produção", "N° OP", "Cód. Produto", "Lote", "Sequencial"];
    
    if (!excludedKeys.includes(key)) {
      if (typeof v === "number") {
        return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      if (typeof v === "string" && v.trim() !== "" && !isNaN(Number(v))) {
        return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
    }

    if (key === "DATA VINCULO" || key === "Data Produção") {
      return formatJustDate(v as string, language);
    }

    if (key === "Save time" || key === "Data/Hora Original" || key === "timestamp" || key === "sync_at") {
      return formatAccessDate(v as string, language);
    }

    return String(v);
  };

  const renderCell = (r: any, key: string) => {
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
      const cls = String(v).includes("Aprovado") ? "bg-success/10 text-success border-success/30"
        : String(v).includes("Reprovado") ? "bg-destructive/10 text-destructive border-destructive/30"
        : "bg-warning/10 text-warning border-warning/30";
      return <Badge variant="outline" className={`${cls} text-[10px]`}>{translateStatus(v, language)}</Badge>;
    }
    
    if (key === "ID Mark" || key === "composite_id" || key === "Meter Number")
      return <span className="font-mono text-[11px] text-primary">{String(v ?? "—")}</span>;
    
    if (key === "_acoes") {
      const isLocked = (() => {
        const selectedOpData = ops.find((o: any) => o.op_num === selectedOp);
        const valApontados = manualApontados[selectedOp as string] !== undefined ? manualApontados[selectedOp as string] : selectedOpData?.apontados;
        const rawQty = (valApontados && Number(valApontados) > 0) ? Number(valApontados) : Number(selectedOpData?.qtd_lotes);
        const qty = rawQty;
        const currentOpReads = dbPalletReads[selectedOp as string] || {};
        let allScannedItems: string[] = [];
        for (const items of Object.values(currentOpReads)) {
            if (Array.isArray(items)) {
              allScannedItems.push(...(items as string[]));
            }
        }
        const itemFrequencies = allScannedItems.reduce((acc, val) => {
           acc[val] = (acc[val] || 0) + 1;
           return acc;
        }, {} as Record<string, number>);
        let selectedOpCorrect = 0;
        for (const count of Object.values(itemFrequencies)) {
           if (count === 1) selectedOpCorrect++;
        }
        return selectedOpCorrect > 0 && selectedOpCorrect === qty && !unlockedOPs[selectedOp as string];
      })();

      const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();

        if (!r.Danificado) {
          setDanificadoDialog({
            open: true,
            lote: r.Lote || r["Meter Number"],
            opNum: selectedOp as string,
            usuario: localStorage.getItem('currentUser') || "",
            data: new Date().toLocaleString("pt-BR"),
            motivo: "",
            setor: "",
            codigo: "",
            isDanificado: false
          });
        } else {
          setDanificadoDialog({
            open: true,
            lote: r.Lote || r["Meter Number"],
            opNum: selectedOp as string,
            usuario: r.Danificado_Usuario || "",
            data: r.Danificado_Data || new Date().toLocaleString("pt-BR"),
            motivo: r.Danificado_Motivo || "",
            setor: r.Danificado_Setor || "",
            codigo: r.Danificado_Codigo || "",
            isDanificado: true
          });
        }
      };

      if (r.Danificado) {
        return (
          <Button
            variant="default"
            size="sm"
            className="h-7 px-2 bg-destructive hover:bg-destructive/90 text-white flex items-center gap-1.5 shadow-sm mx-auto"
            title="Ver / Remover Avaria"
            onClick={handleClick}
            disabled={toggleDanificadoMutation.isPending}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span className="text-[10px] font-medium tracking-wide">AVARIADO</span>
          </Button>
        );
      }

      return (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground/30 hover:text-destructive hover:bg-destructive/10 mx-auto transition-colors"
          title="Registrar Avaria"
          onClick={handleClick}
          disabled={toggleDanificadoMutation.isPending}
        >
          <ShieldAlert className="h-4 w-4" />
        </Button>
      );
    }

    return formatValue(v, key);
  };

  const [showDamagedList, setShowDamagedList] = useState(false);
  const damagedLotes = useMemo(() => lotesUniao.filter((r: any) => r.Danificado), [lotesUniao]);

  const [paretoOpNum, setParetoOpNum] = useState<string | null>(null);
  const [showParetoModal, setShowParetoModal] = useState(false);

  const { data: paretoData = [] } = useQuery({
    queryKey: ["avarias_stats", paretoOpNum],
    queryFn: async () => {
      if (!paretoOpNum) return [];
      const url = paretoOpNum === 'GLOBAL' 
        ? `/api/op/avarias_stats/global`
        : `/api/op/${paretoOpNum}/avarias_stats`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Erro ao buscar estatísticas");
      return await res.json();
    },
    enabled: !!paretoOpNum,
    staleTime: 60000
  });

  const { paretoChartData, paretoTotal } = useMemo(() => {
    const total = paretoData.reduce((acc: number, item: any) => acc + Number(item.qtd), 0);
    let cumulative = 0;
    const chartData = paretoData.map((item: any) => {
      cumulative += Number(item.qtd);
      return {
        name: item.codigo || item.setor || "S/ Motivo",
        Quantidade: Number(item.qtd),
        Percentual: Number(((cumulative / total) * 100).toFixed(1))
      };
    });
    return { paretoChartData: chartData, paretoTotal: total };
  }, [paretoData]);

  const openParetoModal = (opNum: string) => {
    setParetoOpNum(opNum);
    setShowParetoModal(true);
  };

  return (
    <AppLayout>
      <div className="flex flex-col flex-1 h-full p-4 md:p-6 space-y-4 overflow-hidden w-full max-w-[calc(100vw-var(--sidebar-width,0px))]">
        {!selectedOp ? (
          <div className="w-full space-y-6 flex flex-col h-full overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-gradient">
                  {language === 'en' ? "Production Orders (PO)" : "Ordens de Produção (OP)"}
                </h1>
                <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary font-mono text-xs">
                  {language === 'en' ? "CSV Sync" : "Sincronismo CSV"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {language === 'en'
                  ? "Upload Production Serials to automatically cross-reference with Testing data (Meter Number)."
                  : "Carregue relações de Seriais de Produção para cruzar automaticamente com os dados dos Ensaios (Meter Number)."}
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <Button 
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10"
                onClick={handleSaveAll}
                disabled={saveMetadataMutation.isPending}
              >
                {saveMetadataMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {language === 'en' ? "Save Changes" : "Salvar Alterações"}
              </Button>
              <div>
                <input 
                  type="file" 
                  id="csv-upload" 
                  accept=".csv" 
                  className="hidden" 
                  onChange={handleFileUpload} 
                  disabled={uploadMutation.isPending}
                />
                <label htmlFor="csv-upload">
                  <Button 
                    asChild 
                    className="gradient-primary cursor-pointer w-full md:w-auto"
                    disabled={uploadMutation.isPending}
                  >
                    <div>
                      {uploadMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <UploadCloud className="mr-2 h-4 w-4" />
                      )}
                      {language === 'en' ? "Import POs CSV" : "Importar CSV de OPs"}
                    </div>
                  </Button>
                </label>
              </div>
            </div>
          </div>

          <Card className="gradient-card border-border overflow-hidden flex flex-col flex-1 min-h-0">
            <Table wrapperClassName="flex-1 overflow-auto">
              <TableHeader className="bg-card/95 sticky top-0 z-10 backdrop-blur-sm border-b border-border">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="60px">{language === 'en' ? "PO No." : "N° OP"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="70px">{language === 'en' ? "Product" : "Produto"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="150px">{language === 'en' ? "Description" : "Descrição"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="90px">{language === 'en' ? "Production Date" : "Data de Produção"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="80px" className="justify-center">{language === 'en' ? "Quantity" : "Quantidade"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="80px" className="justify-center">{language === 'en' ? "Logged" : "Apontados"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="100px" className="justify-center">{language === 'en' ? "Meters / Pallet" : "Med. / Pallet"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="80px" className="justify-center">{language === 'en' ? "Pallet Qty" : "Qtd. Pallets"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="80px" className="justify-center cursor-pointer hover:text-primary transition-colors group">
                      <div className="flex items-center gap-1" onClick={() => openParetoModal('GLOBAL')} title={language === 'en' ? "View General Defects Pareto" : "Ver Pareto Geral de Avarias"}>
                        {language === 'en' ? "Defects" : "Avarias"} <BarChart className="h-3 w-3 opacity-50 group-hover:opacity-100" />
                      </div>
                    </ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="70px">{language === 'en' ? "User" : "Usuário"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="80px" className="justify-center">{language === 'en' ? "Packaged" : "Embalados"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="120px">{language === 'en' ? "Packaging Date" : "Data Embalagem"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="font-semibold text-foreground whitespace-nowrap p-2">
                    <ResizableHeader minWidth="90px">{language === 'en' ? "Last Edit" : "Última Edição"}</ResizableHeader>
                  </TableHead>
                  <TableHead className="text-right whitespace-nowrap p-2 w-[120px]">{language === 'en' ? "Actions" : "Ações"}</TableHead>
                </TableRow>
              </TableHeader>
                <TableBody>
                  {isLoadingOps ? (
                    <TableRow>
                      <TableCell colSpan={13} className="h-32 text-center text-muted-foreground">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin mb-2" />
                        {language === 'en' ? "Loading POs..." : "Carregando OPs..."}
                      </TableCell>
                    </TableRow>
                  ) : ops.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} className="h-32 text-center text-muted-foreground">
                        <Database className="mx-auto h-8 w-8 opacity-20 mb-3" />
                        {language === 'en' ? "No POs imported yet. Please upload a CSV file above." : "Nenhuma OP importada ainda. Faça o upload do arquivo CSV acima."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    (Array.isArray(ops) ? ops : []).filter((op: any) => op.op_num && !(Array.isArray(allCompOps) ? allCompOps : []).some((c: any) => c.comp_op === op.op_num)).map((op: any) => {
                      const children = (Array.isArray(allCompOps) ? allCompOps : [])
                        .filter((c: any) => c.main_op === op.op_num)
                        .map((c: any) => (Array.isArray(ops) ? ops : []).find((o: any) => o.op_num === c.comp_op))
                        .filter(Boolean);
                        
                      const commonProps = {
                        opPalletReads: dbPalletReads,
                        consumedCompOps,
                        manualApontados,
                        manualDataProducao,
                        manualMedidores,
                        unlockedOPs,
                        meterSettings,
                        setAuthAction,
                        setShowAuthDialog,
                        setAuthPass,
                        setAuthError,
                        setManualDataProducao,
                        setManualApontados,
                        setManualMedidores,
                        openParetoModal,
                        setSelectedOp,
                        setAuthUser
                      };

                      return (
                        <Fragment key={op.op_num}>
                          <OpTableRow
                            key={op.op_num}
                            op={op}
                            {...commonProps}
                          />
                          {children.map((childOp: any) => (
                            <OpTableRow
                              key={childOp.op_num}
                              op={childOp}
                              isChild={true}
                              motherOpNum={op.op_num}
                              {...commonProps}
                            />
                          ))}
                        </Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
          </Card>
        </div>
        ) : (
        <div className="flex flex-col flex-1 h-full overflow-hidden space-y-4">
            <div className="flex flex-1 min-h-0 gap-4 overflow-hidden items-stretch">
              <Card className="flex-[7] min-h-0 gradient-card border-border overflow-hidden flex flex-col">
                <div className="p-4 border-b border-border bg-muted/10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => setSelectedOp(null)}>
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                      <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2">
                        <Package className="h-5 w-5 text-primary" />
                        OP <span className="font-mono text-primary">{selectedOp}</span>
                      </h2>
                      <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                        <span>{language === 'en' ? "Total in PO: " : "Total da OP: "}<strong className="text-foreground">{opTableStats.total}</strong></span>
                        <span>{language === 'en' ? "Tested (OK): " : "Ensaiados (OK): "}<strong className="text-success">{opTableStats.ok}</strong></span>
                        <span 
                           className={`cursor-pointer hover:underline ${damagedLotes.length > 0 ? "text-destructive font-semibold" : ""}`}
                           onClick={() => damagedLotes.length > 0 && setShowDamagedList(true)}
                        >
                           {language === 'en' ? "Damaged: " : "Danificados: "}<strong className="text-destructive">{damagedLotes.length}</strong>
                           {damagedLotes.length > 0 && <Eye className="inline h-3 w-3 ml-1 text-destructive" />}
                        </span>
                        <span>{language === 'en' ? "Missing/Failed: " : "Faltantes/Reprovados: "}<strong className="text-warning">{opTableStats.missing}</strong></span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="h-10">
                          <Columns3 className="mr-2 h-4 w-4" />
                          {language === 'en' ? "Columns" : "Colunas"} ({localVisibleCols.length}/{orderedColumns.length})
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="max-h-[400px] w-[260px] overflow-auto bg-popover" align="end">
                        <DropdownMenuLabel>{language === 'en' ? "Visible columns" : "Colunas visíveis"}</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {orderedColumns.map(c => (
                          <DropdownMenuCheckboxItem
                            key={c.key as string}
                            checked={localVisibleCols.includes(c.key as string)}
                            onCheckedChange={() => toggleCol(c.key as string)}
                            onSelect={(e) => e.preventDefault()}
                          >
                            {getLabel(c.key, c.label)}
                          </DropdownMenuCheckboxItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    
                    {hasLayoutChanges && (
                      <Button 
                        className="h-10 bg-success text-success-foreground hover:bg-success/90 shadow-glow animate-in fade-in zoom-in"
                        onClick={() => saveLayoutMutation.mutate()}
                        disabled={saveLayoutMutation.isPending}
                      >
                        <Save className="mr-2 h-4 w-4" />
                        {saveLayoutMutation.isPending ? (language === 'en' ? "Saving..." : "Salvando...") : (language === 'en' ? "Save Layout" : "Salvar Layout")}
                      </Button>
                    )}
                    
                    {damagedLotes.length > 0 && (
                      <Button 
                        variant="outline" 
                        className="h-10 border-destructive/50 text-destructive hover:bg-destructive/10"
                        onClick={() => setShowDamagedList(true)}
                      >
                        <ShieldAlert className="mr-2 h-4 w-4" />
                        {language === 'en' ? "View Defects" : "Ver Avarias"}
                      </Button>
                    )}
                    <Button 
                      variant="outline" 
                      className="h-10 border-success/30 text-success hover:bg-success/10"
                      onClick={handleExportExcel}
                      disabled={lotesUniao.length === 0}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {language === 'en' ? "Download Excel" : "Baixar Excel"}
                    </Button>
                  </div>
                </div>

                {isLoadingLotes ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground flex-1">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                ) : lotesUniao.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground flex-1">
                    {language === 'en' ? "No passed meters found for this PO in Testing." : "Nenhum medidor aprovado encontrado para esta OP em Ensaios."}
                  </div>
                ) : (
                  <>
                    <Table wrapperClassName="flex-1 overflow-auto border-b border-border">
                      <TableHeader className="bg-card/95 sticky top-0 z-20 backdrop-blur-sm border-b border-border">
                        <TableRow className="border-border hover:bg-transparent">
                          <TableHead 
                            className="whitespace-nowrap px-4 py-2 font-semibold w-12 text-center border-r border-border cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => handleSort("_palletNumber")}
                          >
                            <div className="flex items-center justify-center gap-1">
                              #
                              {sortConfig?.key === "_palletNumber" && (
                                sortConfig.direction === "ASC" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                              )}
                            </div>
                          </TableHead>
                          {visibleOrderedColumns.map(col => (
                            <TableHead 
                              key={col.key as string} 
                              className={`whitespace-nowrap px-2 py-1 font-semibold cursor-pointer hover:bg-muted/50 transition-colors ${draggedCol === col.key ? "opacity-50" : ""}`}
                              draggable
                              onDragStart={() => handleDragStart(col.key as string)}
                              onDragOver={handleDragOver}
                              onDrop={() => handleDrop(col.key as string)}
                              onClick={() => handleSort(col.key as string)}
                            >
                              <div className="flex flex-col items-start gap-0.5 resize-x overflow-hidden pr-2 min-w-[70px]" style={{ maxWidth: '400px' }}>
                                <span className="text-[9px] uppercase tracking-widest text-muted-foreground/70">{col.group}</span>
                                <div className="flex items-center justify-between gap-2 w-full">
                                   <div className="flex flex-col items-start gap-0">
                                     <div className="flex items-center gap-1">
                                       <span className="font-semibold text-foreground text-xs">{getLabel(col.key, col.label)}</span>
                                       {sortConfig?.key === col.key && (
                                         sortConfig.direction === "ASC" ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                                       )}
                                     </div>
                                     {layoutConfig?.column_labels?.[col.key] && (
                                       <span className="text-[9px] font-mono text-muted-foreground">({col.key})</span>
                                     )}
                                   </div>
                                   <Button 
                                     variant="ghost" 
                                     size="icon" 
                                     className="h-5 w-5 hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors ml-2"
                                     onClick={(e) => {
                                       e.stopPropagation();
                                       toggleCol(col.key as string);
                                     }}
                                     title="Ocultar coluna"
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
                        {paginatedTableRows.map((row: any, idx: number) => {
                          const palletNumber = row._palletNumber;
                          const isRead = palletNumber !== null;
                          const isDuplicate = row._matchCount > 1;
                          
                          let bgColor = "hover:bg-primary/5";
                          let badgeColor = "";
                          
                          if (row.Danificado) {
                            bgColor = "bg-destructive/30 hover:bg-destructive/40";
                            badgeColor = "bg-destructive text-destructive-foreground";
                          } else if (isDuplicate) {
                            bgColor = "bg-destructive/15 hover:bg-destructive/25";
                            badgeColor = "bg-destructive text-destructive-foreground";
                          } else if (isRead) {
                            bgColor = "bg-green-500/15 hover:bg-green-500/25";
                            badgeColor = "bg-green-500 text-white";
                          }
                          
                          return (
                            <TableRow key={row.composite_id || idx} className={`border-border transition-colors ${bgColor}`}>
                              <TableCell className="whitespace-nowrap px-4 py-1.5 text-xs text-center border-r border-border/20">
                                {isRead ? (
                                  <Badge className={`${badgeColor} border-transparent text-[10px] w-6 justify-center px-1`}>
                                    {palletNumber + 1}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground/50 font-mono">-</span>
                                )}
                              </TableCell>
                              {visibleOrderedColumns.map(col => (
                                <TableCell key={col.key as string} className="whitespace-nowrap px-4 py-1.5 text-xs text-center border-l border-border/20">
                                  {renderCell(row, col.key as string)}
                                </TableCell>
                              ))}
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    {visibleTableRows.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-card/80 text-xs text-muted-foreground shrink-0">
                        <div>
                          {opPageSize === 0
                            ? `${language === 'en' ? 'Showing all' : 'Exibindo todos os'} ${visibleTableRows.length} ${language === 'en' ? 'meters' : 'medidores'}`
                            : `${language === 'en' ? 'Showing' : 'Exibindo'} ${(safeOpPage - 1) * opPageSize + 1}–${Math.min(safeOpPage * opPageSize, visibleTableRows.length)} ${language === 'en' ? 'of' : 'de'} ${visibleTableRows.length} ${language === 'en' ? 'meters' : 'medidores'}`}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            <span>{language === 'en' ? 'Per page:' : 'Por página:'}</span>
                            <select
                              value={opPageSize}
                              onChange={(e) => setOpPageSize(Number(e.target.value))}
                              className="h-7 rounded border border-border bg-background px-2 text-xs text-foreground"
                            >
                              <option value={100}>100</option>
                              <option value={250}>250</option>
                              <option value={500}>500</option>
                              <option value={0}>{language === 'en' ? 'All' : 'Todos'}</option>
                            </select>
                          </div>
                          {opPageSize > 0 && totalOpPages > 1 && (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2"
                                disabled={safeOpPage <= 1}
                                onClick={() => setOpPage(p => Math.max(1, p - 1))}
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </Button>
                              <span className="px-2 font-mono text-foreground">
                                {safeOpPage} / {totalOpPages}
                              </span>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2"
                                disabled={safeOpPage >= totalOpPages}
                                onClick={() => setOpPage(p => Math.min(totalOpPages, p + 1))}
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </Card>

              {(() => {
                const selectedOpData = ops.find(o => o.op_num === selectedOp);
                const defaultMedidores = (() => {
                  if (!Array.isArray(meterSettings)) return "";
                  const desc = String(selectedOpData?.descricao || "").toUpperCase().replace(/\s/g, '').replace(/,/g, '.');
                  const sortedSettings = [...meterSettings].sort((a: any, b: any) => String(b.modelo || "").length - String(a.modelo || "").length);
                  const found = sortedSettings.find((m: any) => {
                    const mod = String(m.modelo || "").toUpperCase().replace(/\s/g, '').replace(/,/g, '.');
                    return mod !== "" && desc.includes(mod);
                  });
                  return found ? found.medidoresPorPallet : "";
                })();

                const rawMedPallet = String(selectedOpData?.medidores_pallet_manual || "").trim();
                const fallbackMedPallet = (rawMedPallet && rawMedPallet !== "-" && rawMedPallet !== "0") ? rawMedPallet : defaultMedidores;

                const mpVal = manualMedidores[selectedOp as string] !== undefined 
                  ? manualMedidores[selectedOp as string] 
                  : fallbackMedPallet;
                const mpNum = Number(mpVal);
                
                const valApontados = manualApontados[selectedOp as string] !== undefined ? manualApontados[selectedOp as string] : selectedOpData?.apontados;
                const rawQty = (valApontados && Number(valApontados) > 0) ? Number(valApontados) : Number(selectedOpData?.qtd_lotes);
                const qty = rawQty;
                
                const totalPallets = (mpNum > 0 && qty > 0) ? Math.ceil(qty / mpNum) : 0;

                const getPalletTarget = (palIdx: number) => {
                  const custom = customPalletSizes[selectedOp as string]?.[palIdx];
                  if (custom !== undefined) return custom;
                  if (palIdx === totalPallets - 1) {
                    const remainder = qty % mpNum;
                    return remainder === 0 ? mpNum : remainder;
                  }
                  return mpNum;
                };

                const currentOpReads = dbPalletReads[selectedOp as string] || {};
                const damagedSerials = new Set();
                const complementarSerials = new Set();
                (lotesUniao || []).forEach((row: any) => {
                   if (row.Danificado) {
                       if (row.composite_id) damagedSerials.add(row.composite_id);
                       if (row["LOTE PRODUTO"]) damagedSerials.add(row["LOTE PRODUTO"]);
                       if (row["Meter Number"]) damagedSerials.add(row["Meter Number"]);
                       if (row["Serial Number"]) damagedSerials.add(row["Serial Number"]);
                       if (row["ID Mark"]) damagedSerials.add(row["ID Mark"]);
                   }
                   if (row.is_complementar === 1) {
                       if (row.composite_id) complementarSerials.add(row.composite_id);
                       if (row["LOTE PRODUTO"]) complementarSerials.add(row["LOTE PRODUTO"]);
                       if (row["Meter Number"]) complementarSerials.add(row["Meter Number"]);
                       if (row["Serial Number"]) complementarSerials.add(row["Serial Number"]);
                       if (row["ID Mark"]) complementarSerials.add(row["ID Mark"]);
                   }
                });
                let allScannedItems: string[] = [];
                for (const items of Object.values(currentOpReads)) {
                  if (Array.isArray(items)) {
                    allScannedItems.push(...(items as string[]));
                  }
                }
                
                const itemFrequencies = allScannedItems.reduce((acc, val) => {
                   acc[val] = (acc[val] || 0) + 1;
                   return acc;
                }, {} as Record<string, number>);

                let selectedOpCorrect = 0;
                let totalRepeated = 0;
                for (const [item, count] of Object.entries(itemFrequencies)) {
                   if (count === 1) {
                      if (!damagedSerials.has(item)) selectedOpCorrect++;
                   }
                   else totalRepeated += count;
                }
                
                const isSelectedOpLocked = selectedOpCorrect > 0 && selectedOpCorrect === qty && !unlockedOPs[selectedOp as string];

                const totalInexistente = Object.values(palletErrors[selectedOp as string] || {}).filter(e => e === "Inexistente").length;

                let sumOfTargets = 0;
                let allGreen = true;
                for (let i = 0; i < totalPallets; i++) {
                   const target = getPalletTarget(i);
                   sumOfTargets += target;

                   const readItems = currentOpReads[i] || [];
                   const errorState = (palletErrors[selectedOp as string] || {})[i];
                   
                   let hasDup = false;
                   let uniqueInPallet = 0;
                   for (const p of readItems) {
                      if (itemFrequencies[p] > 1) {
                        hasDup = true;
                      } else {
                        if (!damagedSerials.has(p)) uniqueInPallet++;
                      }
                   }

                   const isGreen = !hasDup && errorState !== "Inexistente" && uniqueInPallet === target;
                   if (!isGreen) allGreen = false;
                }


                const damagedRows = (lotesUniao || []).filter((r: any) => r.Danificado && r.is_complementar !== 1);
                const compRows = (lotesUniao || []).filter((r: any) => r.is_complementar === 1);
                
                return (
                  <Card className="flex-[3] flex flex-col min-h-0 gradient-card border-border overflow-hidden relative">

                    <div className="p-3 border-b border-border bg-muted/10 flex flex-col gap-2 shrink-0">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Package className="h-4 w-4 text-primary" />
                        {language === 'en' ? "Pallet Assembly" : "Formação de Pallets"}
                      </h3>
                      <div className="flex gap-2 text-[10px] uppercase font-semibold flex-wrap">
                         <Badge variant="outline" className="border-green-500/30 text-green-500 bg-green-500/10">{language === 'en' ? "Correct: " : "Corretos: "}{selectedOpCorrect}</Badge>
                         <Badge variant="outline" className="border-destructive/30 text-destructive bg-destructive/10">{language === 'en' ? "Repeated: " : "Repetidos: "}{totalRepeated}</Badge>
                         <Badge variant="outline" className="border-pink-500/30 text-pink-500 bg-pink-500/10">{language === 'en' ? "Non-existent: " : "Inexistentes: "}{totalInexistente}</Badge>
                      </div>
                      
                      <div className="mt-2 pt-2 border-t border-border/50 flex flex-col gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">{language === 'en' ? "Complementary POs" : "OPs Complementares"}</span>
                        <div className="flex flex-wrap gap-2">
                           {complementares.map((c: string) => (
                             <Badge key={c} variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500 gap-1 pr-1">
                               {c}
                               <X className="h-3 w-3 cursor-pointer hover:text-blue-700" onClick={() => {
    setAuthAction({ type: "remove_comp", mainOp: selectedOp, compOp: c });
    setShowAuthDialog(true);
}} />
                             </Badge>
                           ))}
                           {!isSelectedOpLocked && (
                             <Select onValueChange={(val) => { addCompMutation.mutate({ mainOp: selectedOp as string, compOp: val }) }}>
                               <SelectTrigger className="h-6 w-32 text-[10px] bg-background">
                                 <SelectValue placeholder={language === 'en' ? "Add PO..." : "Adicionar OP..."} />
                               </SelectTrigger>
                               <SelectContent>
                                 {ops.map((o: any) => o.op_num).filter((num: string) => num !== selectedOp && !complementares.includes(num)).map((num: string) => (
                                   <SelectItem key={num} value={num} className="text-[10px]">{num}</SelectItem>
                                 ))}
                               </SelectContent>
                             </Select>
                           )}
                        </div>
                      </div>
                    </div>
                    {totalPallets > 0 ? (
                      <>
                      <Table wrapperClassName="flex-1 overflow-auto">
                        <TableHeader className="bg-card/95 sticky top-0 z-20 backdrop-blur-sm border-b border-border">
                          <TableRow className="border-border hover:bg-transparent">
                            <TableHead className="font-semibold px-4 py-2 text-center w-20">Pallet</TableHead>
                            <TableHead className="font-semibold px-4 py-2 text-center w-24">{language === 'en' ? "Qty" : "Qtd"}</TableHead>
                            <TableHead className="font-semibold px-4 py-2">Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {Array.from({ length: totalPallets }).map((_, i) => {
                            const readItems = currentOpReads[i] || [];
                            const target = getPalletTarget(i);
                            
                            let hasDuplicate = false;
                            let uniqueInPallet = 0;
                            for (const p of readItems) {
                              if (itemFrequencies[p] > 1) hasDuplicate = true;
                              else {
                                if (!damagedSerials.has(p)) uniqueInPallet++;
                              }
                            }
                            
                            const errorState = (palletErrors[selectedOp as string] || {})[i];
                            
                            let palBg = "hover:bg-muted/30";
                            let palBadge = "";
                            let palBadgeText = language === 'en' ? "Pending" : "Pendente";
                            
                            if (errorState === "Inexistente") {
                              palBg = "bg-pink-500/10 hover:bg-pink-500/20";
                              palBadge = "bg-pink-500 text-white";
                              palBadgeText = language === 'en' ? "Non-existent" : "Inexistente";
                            } else if (hasDuplicate) {
                              palBg = "bg-destructive/10 hover:bg-destructive/20";
                              palBadge = "bg-destructive text-white";
                              palBadgeText = language === 'en' ? `Scanned (${readItems.length}/${target})` : `Lido (${readItems.length}/${target})`;
                            } else if (uniqueInPallet === target) {
                              palBg = "bg-green-500/10 hover:bg-green-500/20";
                              palBadge = "bg-green-500 text-white";
                              palBadgeText = language === 'en' ? `Completed (${uniqueInPallet}/${target})` : `Concluído (${uniqueInPallet}/${target})`;
                            } else if (uniqueInPallet > target) {
                              palBg = "bg-destructive/10 hover:bg-destructive/20";
                              palBadge = "bg-destructive text-white";
                              palBadgeText = language === 'en' ? `Exceeded (${uniqueInPallet}/${target})` : `Excedente (${uniqueInPallet}/${target})`;
                            } else if (uniqueInPallet > 0) {
                              palBg = "bg-amber-500/10 hover:bg-amber-500/20";
                              palBadge = "bg-amber-500 text-white";
                              palBadgeText = language === 'en' ? `Partial (${uniqueInPallet}/${target})` : `Lido Parcial (${uniqueInPallet}/${target})`;
                            }
                            
                            return (
                            <TableRow key={i} className={`border-border/50 transition-colors ${palBg}`}>
                              <TableCell className="text-center font-mono text-sm py-2 px-2 whitespace-nowrap min-w-[80px]">
                                {i + 1} / {totalPallets}
                              </TableCell>
                              <TableCell className="text-center py-1 px-4 w-24">
                                <Input 
                                   type="number"
                                   min={1}
                                   className="h-7 w-16 text-center text-xs font-mono bg-background border-border"
                                   value={target}
                                   disabled={isSelectedOpLocked}
                                   onChange={(e) => {
                                      const val = parseInt(e.target.value);
                                      if (!isNaN(val)) {
                                         setCustomPalletSizes(prev => ({
                                            ...prev,
                                            [selectedOp as string]: {
                                               ...(prev[selectedOp as string] || {}),
                                               [i]: val
                                            }
                                         }));
                                      }
                                   }}
                                />
                              </TableCell>
                              <TableCell className="py-2 px-4 flex flex-col gap-2">
                                <div className="flex items-center gap-3 w-full">
                                  {readItems.length > 0 || errorState ? (
                                    <>
                                      <Badge className={`${palBadge} border-transparent text-[10px]`}>
                                        {palBadgeText}
                                      </Badge>
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-5 w-5 text-muted-foreground hover:text-destructive transition-colors ml-auto" 
                                        onClick={() => clearPallet(i)}
                                        title={language === 'en' ? "Delete entire pallet" : "Excluir o pallet inteiro"}
                                        disabled={isSelectedOpLocked}
                                      >
                                        <X className="h-3 w-3" />
                                      </Button>
                                    </>
                                  ) : (
                                    <>
                                      <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[10px]">
                                        {language === 'en' ? "Pending" : "Pendente"}
                                      </Badge>
                                      <Input 
                                        className="h-7 w-full text-xs font-mono bg-background ml-auto" 
                                        placeholder={language === 'en' ? "Scan barcode..." : "Bipe o código..."}
                                        onKeyDown={(e) => handleBarcodeRead(e, i)}
                                        disabled={isSelectedOpLocked}
                                      />
                                    </>
                                  )}
                                </div>
                                {readItems.length > 0 && (
                                  <div className="flex flex-wrap gap-1 max-w-full">
                                    {readItems.map((serial: string) => {
                                      const isDamaged = damagedSerials.has(serial);
                                      const isComp = complementarSerials.has(serial);
                                      let badgeClasses = 'bg-background text-foreground';
                                      let xClasses = 'hover:text-destructive text-muted-foreground';
                                      
                                      if (isDamaged) {
                                          badgeClasses = 'bg-destructive/20 text-destructive border-destructive';
                                          xClasses = 'text-destructive hover:text-destructive/70';
                                      } else if (isComp) {
                                          badgeClasses = 'bg-blue-500/20 text-blue-500 border-blue-500 font-semibold';
                                          xClasses = 'text-blue-500 hover:text-blue-700';
                                      }
                                      
                                      return (
                                      <Badge key={serial} variant="outline" className={`text-[9px] px-1.5 py-0 h-4 flex items-center gap-1 ${badgeClasses}`}>
                                        {serial}
                                        {!isSelectedOpLocked && (
                                          <X 
                                            className={`h-2 w-2 cursor-pointer ${xClasses}`} 
                                            onClick={() => removeScanMutation.mutate({ opNum: selectedOp, palletIndex: i, serial })} 
                                            title={language === 'en' ? "Delete this meter" : "Excluir este medidor"}
                                          />
                                        )}
                                      </Badge>
                                      );
                                    })}
                                    {!isSelectedOpLocked && readItems.length < target && (
                                      <Input 
                                        className="h-5 w-32 text-[10px] font-mono bg-background ml-auto px-1 py-0 placeholder:text-[9px]" 
                                        placeholder={language === 'en' ? "+ Scan more..." : "+ Bipar mais..."}
                                        onKeyDown={(e) => handleBarcodeRead(e, i)}
                                      />
                                    )}
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                      <div className="p-3 border-t border-border bg-muted/20 flex flex-col gap-2 shrink-0">
                        <div className="flex justify-between items-center text-xs px-1">
                           <span className="font-semibold text-muted-foreground">{language === 'en' ? "Total PO: " : "Total OP: "}<span className="text-foreground">{qty}</span></span>
                           <span className={`font-semibold ${sumOfTargets === qty ? "text-green-500" : "text-destructive"}`}>{language === 'en' ? "Sum Qty: " : "Soma Qtds: "}{sumOfTargets}</span>
                        </div>
                        <Button 
                           disabled={isSelectedOpLocked || !allGreen || sumOfTargets !== qty} 
                           className={`w-full h-8 text-xs ${!isSelectedOpLocked && allGreen && sumOfTargets === qty ? "bg-green-500 hover:bg-green-600 text-white" : ""}`}
                           onClick={() => toast.success("Leituras da OP validadas com sucesso!")}
                        >
                           {isSelectedOpLocked 
                             ? (language === 'en' ? "PO Locked (View Only)" : "OP Bloqueada (Somente Visualização)") 
                             : (language === 'en' ? "Save PO Assembly" : "Salvar Formação da OP")}
                        </Button>
                      </div>
                      
                      {/* RELOCATED ROWS WITH NEW NEUTRAL STYLING */}
                      {damagedRows.length > 0 && (
                        <div className="p-3 border-t border-border bg-background shrink-0">
                          <h4 className="text-[11px] uppercase tracking-wider font-semibold text-foreground/80 mb-2 flex items-center justify-between">
                             {language === 'en' ? "Mother PO Defects" : "Avarias da OP Mãe"}
                             <Badge variant="outline" className="h-4 text-[9px] px-1 bg-muted/30 text-foreground border-border">
                               {damagedRows.length}
                             </Badge>
                          </h4>
                          <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                             {damagedRows.map((r: any) => {
                               const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;
                               return (
                                 <Badge key={serial} variant="outline" className="text-[9px] px-1 py-0 h-4 bg-destructive/10 text-destructive border-destructive/30">
                                   {serial}
                                 </Badge>
                               );
                             })}
                          </div>
                        </div>
                      )}
                      {(() => {
                        const visibleCompRows = compRows.filter((r: any) => {
                          const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;
                          const globallyUsedByOp = Object.keys(dbPalletReads).find(op => 
                              Object.values(dbPalletReads[op] as any).some((arr: any) => Array.isArray(arr) && arr.includes(serial))
                          );
                          const isUsedByOther = globallyUsedByOp && globallyUsedByOp !== selectedOp;
                          return !isUsedByOther;
                        });
                        
                        if (visibleCompRows.length === 0) return null;
                        
                        return (
                          <div className="p-3 border-t border-border bg-background shrink-0">
                            <h4 className="text-[11px] uppercase tracking-wider font-semibold text-foreground/80 mb-2 flex items-center justify-between">
                               {language === 'en' ? "Complementary Meters" : "Medidores Complementares"}
                               <Badge variant="outline" className="h-4 text-[9px] px-1 bg-muted/30 text-foreground border-border">
                                 {visibleCompRows.length}
                               </Badge>
                            </h4>
                            <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                               {visibleCompRows.map((r: any) => {
                                 const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;
                                 const isUsedByCurrent = allScannedItems.includes(serial);
                                 let badgeClass = "bg-muted/10 text-foreground border-border/60";
                                 let suffix = "";
                                 if (isUsedByCurrent) {
                                   badgeClass = "bg-green-500/10 text-green-500 border-green-500/30 font-semibold";
                                   suffix = "✅";
                                 }
                                 return (
                                   <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${badgeClass}`}>
                                     {serial} {suffix}
                                   </Badge>
                                 );
                               })}
                            </div>
                          </div>
                        );
                      })()}
                      {/* END RELOCATED ROWS */}

                      </>
                    ) : (
                      <div className="flex items-center justify-center flex-1 p-4 text-muted-foreground text-sm text-center">
                        Informações de Qtd. da OP ou Medidores/Pallet ausentes para calcular os pallets.
                      </div>
                    )}
                  </Card>
                );
              })()}
            </div>
        </div>
        )}
      </div>

      <Dialog open={pendingUploadFile !== null} onOpenChange={(open) => !open && setPendingUploadFile(null)}>
        <DialogContent className="sm:max-w-[425px] border-primary/20 bg-card/95 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle>Importar OP</DialogTitle>
            <DialogDescription>
              Você está importando a OP: <strong className="text-foreground">{importOpNum || "Desconhecida"}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="flex items-center space-x-2">
              <input 
                type="checkbox" 
                id="isComp" 
                checked={isComplementarUpload} 
                onChange={(e) => setIsComplementarUpload(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <label htmlFor="isComp" className="text-sm font-medium cursor-pointer">
                Esta OP é Complementar?
              </label>
            </div>
            {isComplementarUpload && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label htmlFor="mainOp">Qual a OP Mãe?</Label>
                <Input 
                  id="mainOp" 
                  placeholder="Ex: 45590" 
                  value={mainOpForUpload}
                  onChange={(e) => setMainOpForUpload(e.target.value)}
                  className="uppercase font-mono"
                />
                <p className="text-xs text-muted-foreground">Esta OP não aparecerá na lista principal, sendo visualizada apenas dentro da OP Mãe.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingUploadFile(null)}>Cancelar</Button>
            <Button 
              onClick={() => {
                if (isComplementarUpload && !mainOpForUpload) {
                  toast.error("Por favor, informe a OP Mãe.");
                  return;
                }
                uploadMutation.mutate(pendingUploadFile as File);
              }}
              disabled={uploadMutation.isPending}
            >
              {uploadMutation.isPending ? "Importando..." : "Confirmar Importação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAuthDialog} onOpenChange={(open) => {
        if (!open) cancelSave();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {authAction?.type === "unlock" ? "Desbloquear OP" : 
               authAction?.type === "delete" ? "Excluir OP" : 
               "Confirmação de Segurança"}
            </DialogTitle>
            <DialogDescription>
              {authAction?.type === "unlock" 
                ? `Para desbloquear a OP ${authAction.opNum}, é necessária autorização do Administrador.` 
                : authAction?.type === "delete"
                ? `Para EXCLUIR a OP ${authAction.opNum}, é necessária autorização do Administrador.`
                : `Aprovação de Administrador necessária para confirmar as alterações.`
              }
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {localStorage.getItem("userRole") !== "ADMIN" && (
              <div className="space-y-2">
                <Label>Usuário Administrador</Label>
                <Input type="text" placeholder="Nome do Admin" value={authUser} onChange={e => setAuthUser(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <Label>Senha</Label>
              <Input type="password" placeholder="Senha do Admin" value={authPass} onChange={e => setAuthPass(e.target.value)} />
              {authError && <p className="text-xs text-destructive">{authError}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={cancelSave} disabled={isAuthLoading}>Cancelar Alterações</Button>
            <Button className="gradient-primary text-primary-foreground" onClick={confirmSave} disabled={isAuthLoading}>
              {isAuthLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={danificadoDialog.open} onOpenChange={(open) => !open && setDanificadoDialog(prev => ({ ...prev, open: false }))}>
        <DialogContent className="sm:max-w-[425px] border-destructive/20 bg-card/95 backdrop-blur-md">
          <DialogHeader className="flex flex-row items-center gap-4 space-y-0 pb-4 border-b border-border/50">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <ShieldAlert className="h-6 w-6 text-destructive" />
            </div>
            <div className="flex flex-col space-y-1">
              <DialogTitle className="text-xl">Registro de Avaria</DialogTitle>
              <DialogDescription className="text-sm font-mono text-primary font-bold">
                Medidor: {danificadoDialog.lote}
              </DialogDescription>
            </div>
          </DialogHeader>
          
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground mb-4">
              Preencha as informações do briefing obrigatório para confirmar o bloqueio deste medidor.
            </p>
            <div className="space-y-2">
              <Label>Usuário</Label>
              <Input 
                value={danificadoDialog.usuario} 
                onChange={(e) => setDanificadoDialog(prev => ({ ...prev, usuario: e.target.value }))}
                placeholder="Nome do responsável pela avaria"
              />
            </div>
            <div className="space-y-2">
              <Label>Setor</Label>
              <Select 
                value={danificadoDialog.setor} 
                onValueChange={(val) => {
                  setDanificadoDialog(prev => ({ ...prev, setor: val, codigo: "" }));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o setor da avaria" />
                </SelectTrigger>
                <SelectContent>
                  {setores.length === 0 ? (
                    <SelectItem value="Nenhum" disabled>Nenhum setor cadastrado</SelectItem>
                  ) : (
                    setores.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Código da Avaria</Label>
              <Select 
                value={danificadoDialog.codigo} 
                onValueChange={(val) => setDanificadoDialog(prev => ({ ...prev, codigo: val }))}
                disabled={!danificadoDialog.setor}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o código" />
                </SelectTrigger>
                <SelectContent>
                  {!danificadoDialog.setor ? (
                    <SelectItem value="Nenhum" disabled>Selecione um setor primeiro</SelectItem>
                  ) : (
                    avariasConfig.filter((a: any) => a.setor === danificadoDialog.setor).map((a: any, idx: number) => (
                      <SelectItem key={`${a.codigo}-${idx}`} value={a.codigo}>{a.codigo}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Motivo / Observações</Label>
              <Input 
                value={danificadoDialog.motivo} 
                onChange={(e) => setDanificadoDialog(prev => ({ ...prev, motivo: e.target.value }))}
                placeholder="Detalhes adicionais (opcional)"
              />
            </div>
          </div>
          
          <DialogFooter className="flex items-center justify-between pt-4 border-t border-border/50">
            <Button 
              variant="outline" 
              className="text-destructive hover:bg-destructive hover:text-destructive-foreground border-destructive/30"
              onClick={() => {
                const dialogOpInfo = ops.find(o => String(o.op_num) === String(danificadoDialog.opNum));
                const isOpLocked = dialogOpInfo?.status === "FECHADA" && !unlockedOPs[danificadoDialog.opNum];
                const payload = { opNum: danificadoDialog.opNum, lote: danificadoDialog.lote, isDanificado: false };
                if (isOpLocked) {
                  setDanificadoDialog(prev => ({ ...prev, open: false }));
                  setAuthAction({ type: "avaria", payload });
                  setAuthUser(localStorage.getItem("userRole") === "ADMIN" ? (localStorage.getItem("currentUser") || "") : "");
                  setAuthPass("");
                  setAuthError("");
                  setShowAuthDialog(true);
                } else {
                  toggleDanificadoMutation.mutate(payload);
                }
              }}
              disabled={toggleDanificadoMutation.isPending || !danificadoDialog.isDanificado}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remover Avaria
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setDanificadoDialog(prev => ({ ...prev, open: false }))}>
                Cancelar
              </Button>
              <Button 
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-glow"
                onClick={() => {
                  if (!danificadoDialog.usuario || !danificadoDialog.codigo || !danificadoDialog.setor) {
                    toast.error("Por favor, preencha o usuário, setor e o código.");
                    return;
                  }
                  const payload = {
                    opNum: danificadoDialog.opNum, 
                    lote: danificadoDialog.lote, 
                    isDanificado: true,
                    usuario: danificadoDialog.usuario,
                    data: danificadoDialog.data,
                    motivo: danificadoDialog.motivo,
                    setor: danificadoDialog.setor,
                    codigo: danificadoDialog.codigo
                  };
                  const dialogOpInfo = ops.find(o => String(o.op_num) === String(danificadoDialog.opNum));
                  const isOpLocked = dialogOpInfo?.status === "FECHADA" && !unlockedOPs[danificadoDialog.opNum];
                  if (isOpLocked) {
                    setDanificadoDialog(prev => ({ ...prev, open: false }));
                    setAuthAction({ type: "avaria", payload });
                    setAuthUser(localStorage.getItem("userRole") === "ADMIN" ? (localStorage.getItem("currentUser") || "") : "");
                    setAuthPass("");
                    setAuthError("");
                    setShowAuthDialog(true);
                  } else {
                    toggleDanificadoMutation.mutate(payload);
                  }
                }}
                disabled={toggleDanificadoMutation.isPending}
              >
                <Check className="mr-2 h-4 w-4" />
                Salvar Avaria
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={showDamagedList} onOpenChange={setShowDamagedList}>
        <DialogContent className="sm:max-w-[900px] max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Medidores Danificados na OP {selectedOp}
            </DialogTitle>
            <DialogDescription>
              Abaixo está a lista de medidores fisicamente avariados e seus respectivos motivos.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-auto py-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lote</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Setor</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {damagedLotes.map((row: any) => (
                  <TableRow key={row.Lote || row["Meter Number"]}>
                    <TableCell className="font-mono font-medium">{row.Lote || row["Meter Number"]}</TableCell>
                    <TableCell>{row.Danificado_Usuario}</TableCell>
                    <TableCell>{row.Danificado_Data}</TableCell>
                    <TableCell>{row.Danificado_Setor || "—"}</TableCell>
                    <TableCell>{row.Danificado_Codigo || "—"}</TableCell>
                    <TableCell className="max-w-[200px] truncate" title={row.Danificado_Motivo}>{row.Danificado_Motivo || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          
          <DialogFooter>
            <Button onClick={() => setShowDamagedList(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={showParetoModal} onOpenChange={setShowParetoModal}>
        <DialogContent className="sm:max-w-[800px] max-h-[90vh] flex flex-col border-primary/20 bg-card/95 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary text-xl">
              <BarChart className="h-6 w-6" />
              Pareto de Avarias - {paretoOpNum === 'GLOBAL' ? 'Geral (Todas as OPs)' : `OP ${paretoOpNum}`}
            </DialogTitle>
            <DialogDescription>
              Análise de Pareto para as avarias registradas {paretoOpNum === 'GLOBAL' ? 'em todas as Ordens de Produção' : 'nesta Ordem de Produção'}.
            </DialogDescription>
          </DialogHeader>
          
          <div className="h-[450px] w-full mt-4">
            {paretoData.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Nenhum dado encontrado ou carregando...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={paretoChartData}
                  margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                >
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00aeef" stopOpacity={1}/>
                      <stop offset="100%" stopColor="#004a80" stopOpacity={1}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#d1e0eb" opacity={0.3} />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 12 }}
                    tickLine={{ stroke: 'hsl(var(--border))' }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                  />
                  <YAxis 
                    yAxisId="left" 
                    domain={[0, paretoTotal === 0 ? 100 : paretoTotal]}
                    allowDecimals={false}
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 12 }}
                    tickLine={{ stroke: 'hsl(var(--border))' }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    label={{ value: 'Número de Avarias', angle: -90, position: 'insideLeft', fill: 'hsl(var(--foreground))', offset: -10 }}
                  />
                  <YAxis 
                    yAxisId="right" 
                    orientation="right" 
                    domain={[0, 100]}
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 12 }}
                    tickLine={{ stroke: 'hsl(var(--border))' }}
                    axisLine={{ stroke: 'hsl(var(--border))' }}
                    tickFormatter={(value) => `${value}%`}
                    label={{ value: 'Acumulado (%)', angle: 90, position: 'insideRight', fill: 'hsl(var(--foreground))', offset: -10 }}
                  />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <Bar yAxisId="left" dataKey="Quantidade" fill="url(#barGradient)" radius={[2, 2, 0, 0]} />
                  <Line 
                    yAxisId="right" 
                    type="linear" 
                    dataKey="Percentual" 
                    stroke="#e64c24" 
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#e64c24", strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: "#e64c24" }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
