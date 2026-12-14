import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Check,
  Loader2,
  QrCode,
  Search,
  PackageSearch,
  Box,
  PackageOpen,
  Edit2,
  Info,
  Layers,
  Flame,
  ShieldCheck,
  Printer,
  Trash2,
  FileSpreadsheet,
  AlertTriangle,
  AlertOctagon,
  Lock,
  CheckCircle2,
  Clock,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  GripVertical,
  ArrowDownToLine,
  Undo2,
  Plus,
  RefreshCw,
  History,
  Play,
  ArrowRight,
  ArrowLeft,
  Database
} from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import * as XLSX from 'xlsx';
import { useLanguage } from '@/i18n/LanguageContext';

export default function Inspecao() {
  const { t, language } = useLanguage();
  const isEnglish = language === 'en';
  const [activeTab, setActiveTab] = useState<string>(() => {
    return localStorage.getItem('inspecao_nqa_active_tab') || 'agendamento';
  });

  useEffect(() => {
    if (activeTab) {
      localStorage.setItem('inspecao_nqa_active_tab', activeTab);
    }
  }, [activeTab]);

  const queryClient = useQueryClient();

  // ==========================================
  // TAB 1: Agendamento & NQA
  // ==========================================
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [selectedModelo, setSelectedModelo] = useState<string>("");
  const [selectedOps, setSelectedOps] = useState<string[]>([]);
  const [customAmostragem, setCustomAmostragem] = useState<number | null>(null);

  const { data: allOps = [] } = useQuery({
    queryKey: ['todas_ops'],
    queryFn: async () => {
      const res = await fetch('/api/op/list');
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: isCreatingNew,
    staleTime: 60000
  });

  const modelos = Array.from(new Set(allOps.map((op: any) => op.descricao).filter(Boolean))) as string[];

  const opsDisponiveis = selectedModelo
    ? allOps
        .filter((op: any) => op.descricao === selectedModelo)
        .map((op: any) => ({ op_num: op.op_num, total_qty: op.qtd_lotes }))
    : [];

  const totalQty = opsDisponiveis
    .filter((op: any) => selectedOps.includes(op.op_num))
    .reduce((sum: number, op: any) => sum + Number(op.total_qty || 0), 0);

  // Lógica NQA Tabela 1 (Nível II)
  let nqaLetra = "-";
  if (totalQty >= 2 && totalQty <= 8) nqaLetra = "A";
  else if (totalQty >= 9 && totalQty <= 15) nqaLetra = "B";
  else if (totalQty >= 16 && totalQty <= 25) nqaLetra = "C";
  else if (totalQty >= 26 && totalQty <= 50) nqaLetra = "D";
  else if (totalQty >= 51 && totalQty <= 90) nqaLetra = "E";
  else if (totalQty >= 91 && totalQty <= 150) nqaLetra = "F";
  else if (totalQty >= 151 && totalQty <= 280) nqaLetra = "G";
  else if (totalQty >= 281 && totalQty <= 500) nqaLetra = "H";
  else if (totalQty >= 501 && totalQty <= 1200) nqaLetra = "J";
  else if (totalQty >= 1201 && totalQty <= 3200) nqaLetra = "K";
  else if (totalQty >= 3201 && totalQty <= 10000) nqaLetra = "L";
  else if (totalQty >= 10001 && totalQty <= 35000) nqaLetra = "M";
  else if (totalQty >= 35001 && totalQty <= 150000) nqaLetra = "N";
  else if (totalQty >= 150001 && totalQty <= 500000) nqaLetra = "P";
  else if (totalQty > 500000) nqaLetra = "Q";

  // Lógica NQA Tabela 2 (NQA 2.5)
  const nqaTabela2: Record<string, number> = {
    "A": 2, "B": 3, "C": 5, "D": 8, "E": 13, "F": 20, "G": 32, "H": 50,
    "J": 80, "K": 125, "L": 200, "M": 315, "N": 500, "P": 800, "Q": 1250, "R": 2000
  };
  const amostragemCalculada = nqaLetra !== "-" ? nqaTabela2[nqaLetra] : 0;
  const amostragem = customAmostragem !== null ? customAmostragem : amostragemCalculada;

  const handleEditAmostragem = () => {
    requestAdminAction(
      "Editar Amostragem NQA",
      "A alteração manual da amostragem calculada pela norma NQA requer autorização de Administrador:",
      "Autorizar Edição",
      () => {
        const val = prompt(`Amostragem NQA Padrão é ${amostragemCalculada}. Digite o novo valor customizado para este lote:`);
        if (val && !isNaN(Number(val))) {
          setCustomAmostragem(Number(val));
          toast.success(`Amostragem alterada manualmente para ${val}.`);
        }
      }
    );
  };

  const createInspectionMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/inspecoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelo: selectedModelo,
          ops_list: selectedOps,
          total_qty: totalQty,
          letra_nqa: customAmostragem !== null ? nqaLetra + " (Editada)" : nqaLetra,
          amostra_nqa: amostragem
        })
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (data) => {
      toast.success("Inspeção agendada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ['inspecoes_list'] });
      if (data.id) setActiveInspectionId(data.id);
      setSelectedModelo("");
      setSelectedOps([]);
      setCustomAmostragem(null);
      setIsCreatingNew(false);
      setActiveTab("separacao");
    },
    onError: (err: any) => {
      toast.error(`Erro ao criar inspeção: ${err.message}`);
    }
  });

  // ==========================================
  // ESTADO GLOBAL DA INSPEÇÃO ATIVA
  // ==========================================
  const { data: inspecoes = [] } = useQuery({
    queryKey: ['inspecoes_list'],
    queryFn: async () => {
      const res = await fetch('/api/inspecoes');
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    staleTime: 10000,
    refetchInterval: 30000
  });

  // Sempre inicializa no Histórico de Inspeções (activeInspectionId = null)
  const [activeInspectionId, setActiveInspectionId] = useState<number | null>(null);

  // Escuta clique no menu lateral "Embalagem Inspeção" para sempre retornar ao Histórico
  useEffect(() => {
    const handleReset = () => {
      setActiveInspectionId(null);
      setIsCreatingNew(false);
    };
    window.addEventListener('reset_inspecao_view', handleReset);
    return () => window.removeEventListener('reset_inspecao_view', handleReset);
  }, []);

  const deleteInspectionMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/inspecoes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Erro ao excluir inspeção");
      return res.json();
    },
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['inspecoes_list'] });
      const previous = queryClient.getQueryData(['inspecoes_list']);
      queryClient.setQueryData(['inspecoes_list'], (old: any) =>
        Array.isArray(old) ? old.filter((item: any) => item.id !== id) : []
      );
      return { previous };
    },
    onSuccess: () => {
      toast.success(isEnglish ? "Inspection deleted successfully!" : "Inspeção excluída com sucesso!");
      queryClient.invalidateQueries({ queryKey: ['inspecoes_list'] });
      setActiveInspectionId(null);
      setIsCreatingNew(false);
    },
    onError: (err: any, _id: number, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData(['inspecoes_list'], context.previous);
      }
      toast.error(err.message || (isEnglish ? "Error deleting inspection" : "Erro ao excluir inspeção"));
    }
  });

  // Modal Centralizado de Confirmação com Senha de ADM para exclusões e edições críticas
  const [adminActionDialog, setAdminActionDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    actionLabel: string;
    actionFn: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    actionLabel: "Confirmar",
    actionFn: () => {}
  });
  const [adminPasswordInput, setAdminPasswordInput] = useState("");

  const requestAdminAction = (title: string, description: string, actionLabel: string, actionFn: () => void) => {
    setAdminPasswordInput("");
    setAdminActionDialog({
      isOpen: true,
      title,
      description,
      actionLabel,
      actionFn
    });
  };

  const handleExecuteAdminAction = () => {
    const raw = adminPasswordInput.trim();
    const upper = raw.toUpperCase();
    if (["ADM", "LIDER", "FABIO", "2444", "LUISA@2017"].includes(upper) || raw === "Luisa@2017") {
      const fn = adminActionDialog.actionFn;
      setAdminActionDialog(prev => ({ ...prev, isOpen: false }));
      setAdminPasswordInput("");
      fn();
    } else {
      toast.error(isEnglish ? "Incorrect administrator password!" : "Senha de Administrador incorreta!");
    }
  };

  const { data: activeInspectionData, refetch: refetchActive } = useQuery({
    queryKey: ['inspecao_active', activeInspectionId],
    queryFn: async () => {
      if (!activeInspectionId) return null;
      const res = await fetch(`/api/inspecoes/${activeInspectionId}`);
      if (!res.ok) throw new Error("Falha ao buscar detalhes");
      return res.json();
    },
    enabled: !!activeInspectionId,
    // Polling ágil apenas na aba de monitoramento de ensaio (evita lentidão em outras abas)
    refetchInterval: activeTab === 'ensaio' ? 3000 : false
  });

  // Pallets montados na tela de OP para as OPs da inspeção ativa
  const { data: palletsOp = [], refetch: refetchPalletsOp } = useQuery({
    queryKey: ['pallets_op_inspecao', activeInspectionId],
    queryFn: async () => {
      if (!activeInspectionId) return [];
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/pallets-op`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!activeInspectionId && activeTab === 'separacao',
    staleTime: 15000
  });

  // ==========================================
  // TAB: Separação de Pallets (Seleção Direta na Lista)
  // ==========================================
  const [expandedOps, setExpandedOps] = useState<Record<string, boolean>>({});

  // Modal de Desbloqueio por Senha quando o mesmo pallet for escolhido para Ensaio e Estanqueidade
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const [pendingPalletData, setPendingPalletData] = useState<{
    pallet_qr: string;
    tipo_inspecao: 'ensaio' | 'estanqueidade';
    op_num?: string;
    pallet_index?: number;
  } | null>(null);

  const separacaoMutation = useMutation({
    mutationFn: async (payload: {
      pallet_qr: string;
      tipo_inspecao: 'ensaio' | 'estanqueidade';
      op_num?: string;
      pallet_index?: number;
      override_password?: string;
    }) => {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/pallet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403 && data.requires_password) {
          throw { isPasswordRequired: true, message: data.error, payload };
        }
        throw new Error(data.error || "Erro ao separar pallet");
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(`${data.count} medidores adicionados à ${data.tipo === 'ensaio' ? 'Inspeção de Ensaio' : 'Inspeção de Estanqueidade'}!`);
      setPasswordDialogOpen(false);
      setPasswordValue("");
      setPendingPalletData(null);
      refetchActive();
      refetchPalletsOp();
    },
    onError: (err: any) => {
      if (err.isPasswordRequired) {
        setPendingPalletData(err.payload);
        setPasswordDialogOpen(true);
      } else {
        toast.error(err.message || "Erro ao separar pallet");
        setPasswordValue("");
      }
    }
  });

  const handleCancelPassword = () => {
    setPasswordDialogOpen(false);
    setPasswordValue("");
    setPendingPalletData(null);
  };

  const removePalletMutation = useMutation({
    mutationFn: async (palletId: number) => {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/pallet/${palletId}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error("Erro ao remover pallet");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Pallet removido da inspeção!");
      refetchActive();
      refetchPalletsOp();
    },
    onError: (err: any) => {
      toast.error(err.message);
    }
  });

  const handleConfirmPassword = () => {
    if (!pendingPalletData) return;
    if (!passwordValue) {
      toast.error("Por favor, digite a senha de supervisor/administrador.");
      return;
    }
    separacaoMutation.mutate({
      ...pendingPalletData,
      override_password: passwordValue
    });
  };

  // Toggle inteligente: 1 clique adiciona. Para desmarcar/remover, exige senha de administrador
  const handleTogglePallet = (pal: any, targetTipo: 'ensaio' | 'estanqueidade') => {
    if (targetTipo === 'ensaio') {
      const found = palletsEnsaio.find((p: any) => 
        (String(p.op_num) === String(pal.op_num) && Number(p.pallet_index) === Number(pal.pallet_index)) || 
        p.pallet_qr === pal.pallet_qr
      );
      if (found) {
        requestAdminAction(
          "Remover Pallet de Ensaio",
          `O Pallet ${pal.pallet_index} (OP ${pal.op_num}) já está alocado para Ensaio. Apenas administradores podem desalocar pallets. Digite sua senha para confirmar:`,
          "Remover Pallet",
          () => removePalletMutation.mutate(found.id)
        );
        return;
      }
    } else {
      const found = palletsEstanqueidade.find((p: any) => 
        (String(p.op_num) === String(pal.op_num) && Number(p.pallet_index) === Number(pal.pallet_index)) || 
        p.pallet_qr === pal.pallet_qr
      );
      if (found) {
        requestAdminAction(
          "Remover Pallet de Estanqueidade",
          `O Pallet ${pal.pallet_index} (OP ${pal.op_num}) já está alocado para Estanqueidade. Apenas administradores podem desalocar pallets. Digite sua senha para confirmar:`,
          "Remover Pallet",
          () => removePalletMutation.mutate(found.id)
        );
        return;
      }
    }

    separacaoMutation.mutate({
      pallet_qr: pal.pallet_qr,
      tipo_inspecao: targetTipo,
      op_num: pal.op_num,
      pallet_index: pal.pallet_index
    });
  };

  // Separar pallets e medidores por tipo
  const palletsEnsaio = (activeInspectionData?.pallets || []).filter((p: any) => p.tipo_inspecao === 'ensaio' || !p.tipo_inspecao);
  const palletsEstanqueidade = (activeInspectionData?.pallets || []).filter((p: any) => p.tipo_inspecao === 'estanqueidade');

  const medidoresEnsaio = (activeInspectionData?.medidores || []).filter((m: any) => m.tipo_inspecao === 'ensaio' || !m.tipo_inspecao);
  const medidoresEstanqueidade = (activeInspectionData?.medidores || []).filter((m: any) => m.tipo_inspecao === 'estanqueidade');

  const targetAmostragem = activeInspectionData?.inspecao?.amostra_nqa || 0;
  const opsDaInspecao = (activeInspectionData?.inspecao?.ops_list || []) as string[];

  // Agrupamento dos pallets por OP para a ramificação em árvore
  const palletsAgrupadosPorOp = useMemo(() => {
    const map: Record<string, any[]> = {};
    // Garantir que todas as OPs da inspeção apareçam
    opsDaInspecao.forEach((op: string) => {
      map[String(op)] = [];
    });

    palletsOp.forEach((p: any) => {
      const op = String(p.op_num);
      if (!map[op]) map[op] = [];
      map[op].push(p);
    });
    return map;
  }, [palletsOp, opsDaInspecao]);

  // Inicializar todas as OPs como expandidas
  useEffect(() => {
    if (opsDaInspecao.length > 0) {
      const init: Record<string, boolean> = {};
      opsDaInspecao.forEach((op: string) => {
        init[op] = true;
      });
      setExpandedOps(prev => ({ ...init, ...prev }));
    }
  }, [opsDaInspecao]);

  const toggleOpExpansion = (op: string) => {
    setExpandedOps(prev => ({ ...prev, [op]: !prev[op] }));
  };

  // ==========================================
  // TAB 3: Monitoramento
  // ==========================================
  const [tabMonitoramento, setTabMonitoramento] = useState<"ensaio" | "estanqueidade">("ensaio");
  const [filtroEstanqueidade, setFiltroEstanqueidade] = useState<"todos" | "pendentes" | "ok">("todos");

  const estanqueidadeCheckMutation = useMutation({
    mutationFn: async ({ serial_numbers, ok }: { serial_numbers: string[]; ok: boolean }) => {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/estanqueidade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial_numbers, ok })
      });
      if (!res.ok) throw new Error("Erro ao salvar status de estanqueidade");
      return res.json();
    },
    onSuccess: (data) => {
      toast.success(`${data.updated} medidor(es) atualizado(s) em estanqueidade!`);
      refetchActive();
    },
    onError: (err: any) => toast.error(err.message)
  });

  const allEstanqueidadeOk = medidoresEstanqueidade.length > 0 && medidoresEstanqueidade.every((m: any) => Number(m.estanqueidade_ok) === 1);

  const handleToggleAllEstanqueidade = () => {
    const targetOk = !allEstanqueidadeOk;
    const allSerials = medidoresEstanqueidade.map((m: any) => m.serial_number);
    estanqueidadeCheckMutation.mutate({ serial_numbers: allSerials, ok: targetOk });
  };

  const handleToggleSingleEstanqueidade = (serial: string, currentOk: boolean) => {
    estanqueidadeCheckMutation.mutate({ serial_numbers: [serial], ok: !currentOk });
  };

  // ==========================================
  // TAB 4: Recolocação
  // ==========================================
  const [recolocacaoTipo, setRecolocacaoTipo] = useState<"ensaio" | "estanqueidade">("ensaio");
  const [caixaQr, setCaixaQr] = useState("");
  const [medidorFisicoQr, setMedidorFisicoQr] = useState("");
  const [palletFinalQr, setPalletFinalQr] = useState("");
  const [etiquetaModalOpen, setEtiquetaModalOpen] = useState(false);
  const [etiquetaPalletData, setEtiquetaPalletData] = useState<any>(null);

  // Modal chamativo e de alta visibilidade quando o medidor não pertence à inspeção ou há divergência
  const [alertaRecolocacao, setAlertaRecolocacao] = useState<{
    isOpen: boolean;
    tipo: 'nao_pertence' | 'divergencia';
    serial: string;
    caixa?: string;
    mensagem: string;
  } | null>(null);

  const caixaInputRef = React.useRef<HTMLInputElement>(null);
  const medidorInputRef = React.useRef<HTMLInputElement>(null);

  // Efeito sonoro suave para leitura OK
  const playBeep = (isSuccess: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (isSuccess) {
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch (e) {}
  };

  // Alarme sonoro duplo e estridente para erros graves de fábrica
  const playAlarmeErro = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const tocarAlarme = (delay: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.35, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + delay + 0.2);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.2);
      };

      tocarAlarme(0);
      tocarAlarme(0.24);
    } catch (e) {}
  };

  const recolocacaoMutation = useMutation({
    mutationFn: async (payload: { serial_number: string; caixa_qr: string; tipo_inspecao: string }) => {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/caixa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro na conferência/recolocação");
      return data;
    },
    onSuccess: (data) => {
      playBeep(true);
      toast.success(`✓ Conferência OK! Medidor ${data.serial} conferido e vinculado à caixa.`);
      setCaixaQr("");
      setMedidorFisicoQr("");
      refetchActive();
      // Retorna o foco automaticamente para o campo 1 (Caixa) para permitir bipagens consecutivas sem tocar no mouse
      setTimeout(() => {
        caixaInputRef.current?.focus();
      }, 60);
    },
    onError: (err: any) => {
      playAlarmeErro();
      setAlertaRecolocacao({
        isOpen: true,
        tipo: 'nao_pertence',
        serial: medidorFisicoQr.trim().toUpperCase() || 'MEDIDOR',
        caixa: caixaQr.trim().toUpperCase(),
        mensagem: err.message || "Medidor não encontrado ou não faz parte desta inspeção!"
      });
      setMedidorFisicoQr("");
      setCaixaQr("");
    }
  });

  const handleExecutarConferencia = (cVal?: string, mVal?: string) => {
    const rawCaixa = (cVal !== undefined ? cVal : caixaQr).trim();
    const rawMedidor = (mVal !== undefined ? mVal : medidorFisicoQr).trim();

    if (!rawCaixa) {
      toast.warning("Bipe a etiqueta da caixa primeiro.");
      caixaInputRef.current?.focus();
      return;
    }
    if (!rawMedidor) {
      toast.warning("Bipe o medidor físico para conferência.");
      medidorInputRef.current?.focus();
      return;
    }

    // Normalização: remove sufixos acidentais -I / _I e espaços
    const cleanCaixa = rawCaixa.replace(/-I$/i, '').replace(/_I$/i, '').trim().toUpperCase();
    const cleanMedidor = rawMedidor.replace(/-I$/i, '').replace(/_I$/i, '').trim().toUpperCase();

    // 1. Validação estrita: O número da caixa e do medidor físico DEVEM ser idênticos (número original)
    if (cleanCaixa !== cleanMedidor) {
      playAlarmeErro();
      setAlertaRecolocacao({
        isOpen: true,
        tipo: 'divergencia',
        serial: cleanMedidor,
        caixa: cleanCaixa,
        mensagem: `A etiqueta da caixa (${cleanCaixa}) não corresponde ao código de barras do medidor físico (${cleanMedidor})!`
      });
      setMedidorFisicoQr("");
      return;
    }

    // 2. Validação se o medidor faz parte da listagem de pallets/medidores escolhidos para esta inspeção
    const medidoresDaInspecao = (activeInspectionData?.medidores || []);
    const pertence = medidoresDaInspecao.some((m: any) => {
      const s = String(m.serial_number || '').trim().replace(/-I$/i, '').toUpperCase();
      return s === cleanMedidor;
    });

    if (medidoresDaInspecao.length > 0 && !pertence) {
      playAlarmeErro();
      setAlertaRecolocacao({
        isOpen: true,
        tipo: 'nao_pertence',
        serial: cleanMedidor,
        caixa: cleanCaixa,
        mensagem: `O medidor ${cleanMedidor} NÃO FAZ PARTE da lista de pallets e medidores escolhidos para esta Inspeção!`
      });
      setCaixaQr("");
      setMedidorFisicoQr("");
      return;
    }

    recolocacaoMutation.mutate({
      serial_number: cleanMedidor,
      caixa_qr: cleanCaixa,
      tipo_inspecao: recolocacaoTipo
    });
  };

  // Foco automático ao entrar na aba de Recolocação
  useEffect(() => {
    if (activeTab === 'recolocacao') {
      setTimeout(() => caixaInputRef.current?.focus(), 150);
    }
  }, [activeTab]);

  const finalizarPalletMutation = useMutation({
    mutationFn: async (qr: string) => {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/finalizar_pallet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pallet_qr: qr.trim(),
          tipo_inspecao: recolocacaoTipo
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.missing) {
          throw new Error(`Divergência! Faltam ${data.missing.length} medidores no pallet: ${data.missing.slice(0, 5).join(', ')}...`);
        }
        throw new Error(data.error || "Erro na finalização do pallet");
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || "Pallet 100% validado e fechado!");
      setEtiquetaPalletData({
        pallet_qr: palletFinalQr,
        tipo_inspecao: recolocacaoTipo,
        total_medidores: data.total_recolocados || 0,
        data_fechamento: new Date().toLocaleString('pt-BR'),
        inspecao: activeInspectionData?.inspecao
      });
      setEtiquetaModalOpen(true);
      setPalletFinalQr("");
      refetchActive();
    },
    onError: (err: any) => {
      toast.error(err.message);
      setPalletFinalQr("");
    }
  });

  // Funções de exportação Excel
  const downloadExcel = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      toast.warning("Nenhum dado para exportar.");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Relatorio");
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  const handleDownloadEnsaiados = async () => {
    try {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/export/ensaiados`);
      if (!res.ok) throw new Error("Erro ao baixar dados");
      const data = await res.json();
      downloadExcel(data, `Entrega_Ensaiados_INSP_${activeInspectionId}`);
      toast.success("Relatório de Ensaiados gerado!");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDownloadInspecionados = async () => {
    try {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/export/inspecionados`);
      if (!res.ok) throw new Error("Erro ao baixar dados");
      const data = await res.json();
      downloadExcel(data, `Entrega_Inspecionados_INSP_${activeInspectionId}`);
      toast.success("Relatório de Inspecionados gerado!");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDownloadEstanqueidade = async () => {
    try {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/export/estanqueidade`);
      if (!res.ok) throw new Error("Erro ao baixar dados");
      const data = await res.json();
      downloadExcel(data, `Entrega_Estanqueidade_INSP_${activeInspectionId}`);
      toast.success("Relatório de Estanqueidade gerado!");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const formatDate = (val: string | null | undefined) => {
    if (!val) return "—";
    try {
      const d = new Date(val);
      return isNaN(d.getTime()) ? String(val) : d.toLocaleString(language === 'en' ? "en-US" : "pt-BR", { dateStyle: "short", timeStyle: "short" });
    } catch {
      return String(val);
    }
  };

  // =========================================================
  // RENDERIZAÇÃO UNIFICADA (LAYOUT PRINCIPAL + MODAIS SEMPRE PRESENTES)
  // =========================================================
  return (
    <AppLayout>
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {!activeInspectionId ? (
          <>
            {/* Cabeçalho da Tela do Histórico */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <PackageSearch className="h-8 w-8 text-primary" />
                {t("inspecao.history_title")}
              </h1>
              <p className="text-muted-foreground mt-1">
                {t("inspecao.history_desc")}
              </p>
            </div>

            <div>
              {!isCreatingNew ? (
                <Button onClick={() => setIsCreatingNew(true)} className="gap-2 h-10 px-4 font-semibold">
                  <Plus className="w-4 h-4" /> {t("inspecao.btn_new")}
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setIsCreatingNew(false)} className="gap-2 h-10 px-4 font-semibold">
                  <ArrowLeft className="w-4 h-4" /> {t("inspecao.btn_back_history")}
                </Button>
              )}
            </div>
          </div>

          {/* Modo 1A: Formulário de Configurar Nova Inspeção */}
          {isCreatingNew ? (
            <Card className="border-border/60 bg-card/60 backdrop-blur-sm shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{isEnglish ? "Configure New Inspection" : "Configurar Nova Inspeção"}</CardTitle>
                    <CardDescription>
                      {isEnglish 
                        ? "Select POs of the same model to combine the batch and calculate AQL sampling." 
                        : "Selecione as OPs do mesmo modelo para somar o lote e calcular a amostragem NQA."}
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setIsCreatingNew(false)}>
                    {isEnglish ? "Cancel" : "Cancelar"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>{isEnglish ? "Product Model" : "Modelo de Produto"}</Label>
                      <Select 
                        value={selectedModelo} 
                        onValueChange={(val) => { 
                          setSelectedModelo(val); 
                          setSelectedOps([]); 
                        }}
                      >
                        <SelectTrigger className="h-11">
                          <SelectValue placeholder={isEnglish ? "Select a model..." : "Selecione um modelo..."} />
                        </SelectTrigger>
                        <SelectContent>
                          {modelos.map((m: string) => (
                            <SelectItem key={m} value={m}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {selectedModelo && (
                      <div className="space-y-2 border rounded-md p-4 bg-background/60">
                        <div className="flex items-center justify-between pb-2 border-b">
                          <Label className="font-semibold">{isEnglish ? "Select participating POs:" : "Selecione as OPs participantes:"}</Label>
                          <span className="text-xs text-muted-foreground">{opsDisponiveis.length} {isEnglish ? "POs found" : "OPs encontradas"}</span>
                        </div>
                        <div className="space-y-2 mt-2 max-h-[300px] overflow-y-auto pr-1">
                          {opsDisponiveis.map((op: any) => (
                            <div key={op.op_num} className="flex items-center space-x-3 p-2 rounded hover:bg-muted/40 transition-colors">
                              <input 
                                type="checkbox" 
                                id={`op-${op.op_num}`}
                                checked={selectedOps.includes(op.op_num)}
                                onChange={(e) => {
                                  if (e.target.checked) setSelectedOps([...selectedOps, op.op_num]);
                                  else setSelectedOps(selectedOps.filter(o => o !== op.op_num));
                                }}
                                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                              />
                              <label htmlFor={`op-${op.op_num}`} className="text-sm cursor-pointer flex-1 flex justify-between">
                                <span>{isEnglish ? "PO:" : "OP:"} <strong>{op.op_num}</strong></span>
                                <span className="font-mono text-muted-foreground">({isEnglish ? "Qty:" : "Qtd:"} {op.total_qty})</span>
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4 border rounded-md p-6 bg-muted/20 flex flex-col justify-between">
                    <div>
                      <h3 className="font-semibold text-lg flex items-center gap-2 mb-4">
                        <Search className="w-5 h-5 text-primary" /> {isEnglish ? "AQL Summary" : "Resumo do NQA"}
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-card rounded border">
                          <p className="text-xs text-muted-foreground">{isEnglish ? "Selected POs Count" : "Qtd OPs Selecionadas"}</p>
                          <p className="text-2xl font-bold mt-1">{selectedOps.length}</p>
                        </div>
                        <div className="p-3 bg-card rounded border">
                          <p className="text-xs text-muted-foreground">{isEnglish ? "Total Batch Size" : "Tamanho Total do Lote"}</p>
                          <p className="text-2xl font-bold mt-1">{totalQty}</p>
                        </div>
                        <div className="p-3 bg-card rounded border">
                          <p className="text-xs text-muted-foreground">{isEnglish ? "AQL Letter (Level II)" : "Letra NQA (Nível II)"}</p>
                          <p className="text-2xl font-bold text-primary mt-1">{nqaLetra}</p>
                        </div>
                        <div className="p-3 bg-card rounded border">
                          <p className="text-xs text-muted-foreground">{isEnglish ? "Required Sampling" : "Amostragem Necessária"}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-2xl font-bold text-green-500">{amostragem}</p>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-7 w-7" 
                              onClick={handleEditAmostragem} 
                              title={isEnglish ? "Edit Sampling (Leader/Admin)" : "Editar Amostragem (Líder/ADM)"}
                            >
                              <Edit2 className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      <details className="mt-4 border rounded-md p-3 text-sm bg-background/50">
                        <summary className="font-semibold cursor-pointer select-none flex items-center gap-2">
                          <Info className="w-4 h-4 text-primary" /> {isEnglish ? "View AQL 2.5 Tables" : "Visualizar Tabelas NQA 2.5"}
                        </summary>
                        <div className="mt-4 grid grid-cols-2 gap-4">
                          <div>
                            <p className="font-bold border-b pb-1 mb-2 text-primary">{isEnglish ? "Batch Size ➞ Letter" : "Tamanho do Lote ➞ Letra"}</p>
                            <ul className="space-y-1 text-muted-foreground font-mono text-xs">
                              <li>{isEnglish ? "2 to 8 ➞ A" : "2 a 8 ➞ A"}</li>
                              <li>{isEnglish ? "9 to 15 ➞ B" : "9 a 15 ➞ B"}</li>
                              <li>{isEnglish ? "16 to 25 ➞ C" : "16 a 25 ➞ C"}</li>
                              <li>{isEnglish ? "26 to 50 ➞ D" : "26 a 50 ➞ D"}</li>
                              <li>{isEnglish ? "51 to 90 ➞ E" : "51 a 90 ➞ E"}</li>
                              <li>{isEnglish ? "91 to 150 ➞ F" : "91 a 150 ➞ F"}</li>
                              <li>{isEnglish ? "151 to 280 ➞ G" : "151 a 280 ➞ G"}</li>
                              <li>{isEnglish ? "281 to 500 ➞ H" : "281 a 500 ➞ H"}</li>
                              <li>{isEnglish ? "501 to 1200 ➞ J" : "501 a 1200 ➞ J"}</li>
                              <li>{isEnglish ? "1201 to 3200 ➞ K" : "1201 a 3200 ➞ K"}</li>
                              <li>{isEnglish ? "3201 to 10000 ➞ L" : "3201 a 10000 ➞ L"}</li>
                              <li>{isEnglish ? "10001 to 35000 ➞ M" : "10001 a 35000 ➞ M"}</li>
                            </ul>
                          </div>
                          <div>
                            <p className="font-bold border-b pb-1 mb-2 text-green-500">{isEnglish ? "Letter ➞ Sampling" : "Letra ➞ Amostragem"}</p>
                            <ul className="space-y-1 text-muted-foreground font-mono text-xs">
                              <li>A ➞ 2</li>
                              <li>B ➞ 3</li>
                              <li>C ➞ 5</li>
                              <li>D ➞ 8</li>
                              <li>E ➞ 13</li>
                              <li>F ➞ 20</li>
                              <li>G ➞ 32</li>
                              <li>H ➞ 50</li>
                              <li>J ➞ 80</li>
                              <li>K ➞ 125</li>
                              <li>L ➞ 200</li>
                              <li>M ➞ 315</li>
                            </ul>
                          </div>
                        </div>
                      </details>
                    </div>

                    <Button 
                      className="w-full mt-6 h-11 text-base font-semibold" 
                      disabled={selectedOps.length === 0 || amostragem === 0 || createInspectionMutation.isPending}
                      onClick={() => createInspectionMutation.mutate()}
                    >
                      {createInspectionMutation.isPending ? (
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      ) : (
                        <Check className="mr-2 h-5 w-5" />
                      )}
                      {isEnglish ? "Schedule Inspection" : "Agendar Inspeção"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* Modo 1B: Arquivo e Histórico de Inspeções Registradas (Estilo Tela de OP) */
            <Card className="border-border/60 bg-card/60 backdrop-blur-sm shadow-sm">
              <CardHeader className="pb-3 border-b border-border/40">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                      <History className="w-5 h-5 text-primary" />
                      {isEnglish ? "Archive and History of Registered Inspections" : "Arquivo e Histórico de Inspeções Registradas"}
                    </CardTitle>
                    <CardDescription>
                      {isEnglish 
                        ? "All selections, separated pallets, and tests remain permanently archived. Select an inspection to continue working."
                        : "Todas as escolhas, pallets separados e ensaios ficam permanentemente arquivados. Selecione uma inspeção para continuar trabalhando."}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs px-2.5 py-1 bg-primary/10 text-primary border-primary/30 font-semibold">
                      {inspecoes.length} {isEnglish ? "Registered" : "Registradas"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40 border-b border-border/50">
                        <TableHead className="w-24 text-xs font-semibold">{t("inspecao.table.id")}</TableHead>
                        <TableHead className="text-xs font-semibold">{t("inspecao.table.datetime")}</TableHead>
                        <TableHead className="text-xs font-semibold">{t("inspecao.table.model")}</TableHead>
                        <TableHead className="text-xs font-semibold">{t("inspecao.table.ops")}</TableHead>
                        <TableHead className="text-center text-xs font-semibold">{t("inspecao.table.total_qty")}</TableHead>
                        <TableHead className="text-center text-xs font-semibold">{t("inspecao.table.nqa_sample")}</TableHead>
                        <TableHead className="text-center text-xs font-semibold">{t("inspecao.table.pallets")}</TableHead>
                        <TableHead className="text-center text-xs font-semibold">{t("inspecao.table.status")}</TableHead>
                        <TableHead className="text-right text-xs font-semibold pr-4">{t("common.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inspecoes.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-10 text-muted-foreground text-sm">
                            <PackageSearch className="w-8 h-8 mx-auto mb-2 opacity-40 text-muted-foreground" />
                            {t("inspecao.table.empty")}
                          </TableCell>
                        </TableRow>
                      ) : (
                        inspecoes.map((insp: any) => {
                          const isSelected = activeInspectionId === insp.id;
                          const pEnsaio = Number(insp.pallets_ensaio_count || 0);
                          const pEstanq = Number(insp.pallets_estanqueidade_count || 0);
                          const isConcluida = insp.status_calc === 'Concluída' || insp.status === 'Concluída';
                          const isAgendada = insp.status_calc === 'Agendada' || insp.status === 'Agendada';
                          const statusLabel = isConcluida ? t("common.completed") : isAgendada ? t("common.scheduled") : t("common.in_progress");

                          return (
                            <TableRow
                              key={insp.id}
                              className={`transition-colors cursor-pointer border-b border-border/40 ${
                                isSelected
                                  ? "bg-primary/10 border-l-4 border-l-primary font-medium"
                                  : "hover:bg-muted/30"
                              }`}
                              onClick={() => {
                                setActiveInspectionId(insp.id);
                                if (isConcluida || Number(insp.medidores_recolocados || 0) > 0) {
                                  setActiveTab('recolocacao');
                                } else if (Number(insp.medidores_ensaiados || 0) > 0) {
                                  setActiveTab('ensaio');
                                } else {
                                  setActiveTab('separacao');
                                }
                                toast.success(`Inspeção #${insp.id} carregada!`);
                              }}
                            >
                              <TableCell className="font-mono text-xs font-bold text-primary">
                                <Badge variant={isSelected ? "default" : "secondary"} className="text-xs font-mono">
                                  #{insp.id}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {formatDate(insp.data_criacao)}
                              </TableCell>
                              <TableCell className="text-xs font-medium max-w-[200px] truncate" title={insp.modelo}>
                                {insp.modelo || "—"}
                              </TableCell>
                              <TableCell className="text-xs">
                                <div className="flex flex-wrap gap-1 max-w-[170px]">
                                  {(insp.ops_list || []).map((op: string) => (
                                    <span key={op} className="text-[10px] px-1.5 py-0.5 rounded bg-muted/80 font-mono border border-border/50">
                                      {op}
                                    </span>
                                  ))}
                                </div>
                              </TableCell>
                              <TableCell className="text-center font-mono text-xs font-semibold">
                                {insp.total_qty ? Number(insp.total_qty).toLocaleString('pt-BR') : "—"}
                              </TableCell>
                              <TableCell className="text-center text-xs">
                                <Badge variant="outline" className="border-sky-500/40 text-sky-400 bg-sky-500/10 font-bold">
                                  {insp.letra_nqa || "-"} ({insp.amostra_nqa || 0})
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center text-xs">
                                <div className="flex items-center justify-center gap-1 text-[11px]">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-semibold" title="Pallets para Ensaio">
                                    ⚡ {pEnsaio}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 border border-blue-500/20 font-semibold" title="Pallets para Estanqueidade">
                                    💧 {pEstanq}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center text-xs">
                                <Badge
                                  variant="outline"
                                  className={`text-xs font-semibold ${
                                    statusLabel === 'Concluída'
                                      ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                                      : statusLabel === 'Em Andamento'
                                      ? "border-purple-500/40 text-purple-400 bg-purple-500/10"
                                      : "border-slate-500/40 text-slate-400 bg-slate-500/10"
                                  }`}
                                >
                                  {statusLabel}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right pr-4">
                                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                  <Button
                                    size="sm"
                                    variant={isSelected ? "default" : "outline"}
                                    className="h-8 text-xs font-semibold gap-1.5"
                                    onClick={() => {
                                      setActiveInspectionId(insp.id);
                                      if (isConcluida || Number(insp.medidores_recolocados || 0) > 0) {
                                        setActiveTab('recolocacao');
                                      } else if (Number(insp.medidores_ensaiados || 0) > 0) {
                                        setActiveTab('ensaio');
                                      } else {
                                        setActiveTab('separacao');
                                      }
                                      toast.success(`Inspeção #${insp.id} carregada!`);
                                    }}
                                  >
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                    {language === 'en' ? "Continue" : "Continuar"}
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                    title={isEnglish ? "Delete Inspection from Archive" : "Excluir Inspeção do Arquivo"}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      requestAdminAction(
                                        isEnglish ? `Delete Inspection #${insp.id}` : `Excluir Inspeção #${insp.id}`,
                                        isEnglish
                                          ? `Warning: Only administrators can delete a registered inspection from the archive. Confirm by entering your password:`
                                          : `Atenção: Apenas administradores podem excluir uma inspeção registrada do arquivo. Confirme digitando sua senha:`,
                                        isEnglish ? "Delete Inspection" : "Excluir Inspeção",
                                        () => deleteInspectionMutation.mutate(insp.id)
                                      );
                                    }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
          </>
        ) : (
          <>
            {/* BARRA SUPERIOR DE CONTROLE DA INSPEÇÃO ATIVA (ESTILO OP COM VOLTAR) */}
            <div className="p-4 bg-card/70 border border-border/80 rounded-xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 font-semibold shrink-0"
              onClick={() => {
                setActiveInspectionId(null);
                setIsCreatingNew(false);
                toast.info("Retornando ao histórico de inspeções.");
              }}
            >
              <ArrowLeft className="w-4 h-4" /> {t("inspecao.btn_back_history")}
            </Button>

            <div className="h-6 w-px bg-border/70 hidden sm:block shrink-0" />

            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <Badge variant="default" className="text-xs font-mono font-bold px-2 py-0.5 shrink-0">
                #{activeInspectionId}
              </Badge>
              <span className="font-semibold text-foreground text-sm truncate max-w-md" title={activeInspectionData?.inspecao?.modelo}>
                {activeInspectionData?.inspecao?.modelo || t("common.loading")}
              </span>
              <span className="text-muted-foreground text-xs hidden lg:inline">•</span>
              <span className="text-xs text-muted-foreground font-mono hidden lg:inline">
                OPs: {activeInspectionData?.inspecao?.ops_list?.join(', ')}
              </span>
              <Badge variant="outline" className="border-sky-500/40 text-sky-400 bg-sky-500/10 text-[11px] py-0 px-2 font-mono shrink-0">
                {t("inspecao.active.sample_target", { qty: targetAmostragem })}
              </Badge>
              <Badge variant="outline" className="border-purple-500/40 text-purple-400 bg-purple-500/10 text-[11px] py-0 px-2 font-semibold shrink-0">
                {activeInspectionData?.inspecao?.status === 'Concluída' ? t("common.completed") : t("common.in_progress")}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => refetchPalletsOp()}
              className="h-9 text-xs gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {language === 'en' ? "Refresh Pallets" : "Atualizar Pallets"}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-xs text-destructive hover:bg-destructive/10 gap-1.5"
              title="Excluir esta inspeção"
              onClick={() => {
                requestAdminAction(
                  `Excluir Inspeção #${activeInspectionId}`,
                  `Esta ação apagará todo o registro e vinculações da Inspeção #${activeInspectionId}. Digite sua senha de Administrador:`,
                  "Excluir Inspeção",
                  () => deleteInspectionMutation.mutate(activeInspectionId)
                );
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> {t("common.delete")}
            </Button>
          </div>
        </div>

        {/* ABAS DE TRABALHO DA INSPEÇÃO ATIVA */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid grid-cols-3 bg-muted/60 max-w-xl">
            <TabsTrigger value="separacao" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-medium text-xs sm:text-sm">
              {t("inspecao.tabs.separacao")}
            </TabsTrigger>
            <TabsTrigger value="ensaio" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-medium text-xs sm:text-sm">
              {t("inspecao.tabs.ensaio")}
            </TabsTrigger>
            <TabsTrigger value="recolocacao" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-medium text-xs sm:text-sm">
              {t("inspecao.tabs.recolocacao")}
            </TabsTrigger>
          </TabsList>

          {/* ========================================================= */}
          {/* ABA 1: SEPARAÇÃO DE PALLETS (ESCOLHA RÁPIDA NA LISTA)     */}
          {/* ========================================================= */}
          <TabsContent value="separacao" className="space-y-5 pt-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LADO ESQUERDO: RAMIFICAÇÃO DE OPS E PALLETS */}
              <div className="lg:col-span-5 flex flex-col h-[740px]">
                <Card className="border-border/70 bg-card/50 shadow-xs flex flex-col h-full">
                  <CardHeader className="pb-3 border-b border-border/40">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Layers className="w-5 h-5 text-primary" /> Ramificação de OPs e Pallets
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Selecione os pallets para Inspeção de Ensaio ou Estanqueidade.
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className="font-mono text-xs">
                        {palletsOp.length} Pallets
                      </Badge>
                    </div>
                  </CardHeader>

                  {/* Árvore com Scroll */}
                  <CardContent className="flex-1 overflow-y-auto pt-3 pr-2 space-y-3">
                    {opsDaInspecao.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic text-center py-8">Nenhuma OP configurada.</p>
                    ) : (
                      opsDaInspecao.map((opNum: string) => {
                        const palletsDaOp = palletsAgrupadosPorOp[opNum] || [];
                        const isExpanded = expandedOps[opNum] !== false;
                        const totalPecasOp = palletsDaOp.reduce((sum: number, p: any) => sum + Number(p.total_medidores || 0), 0);

                        return (
                          <div key={opNum} className="border border-border/50 rounded-lg bg-background/40 overflow-hidden">
                            {/* NÓ RAIZ DA ÁRVORE: OP */}
                            <div 
                              className="flex items-center justify-between p-2.5 bg-muted/40 hover:bg-muted/70 cursor-pointer select-none transition-colors border-b border-border/30"
                              onClick={() => toggleOpExpansion(opNum)}
                            >
                              <div className="flex items-center gap-2">
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                )}
                                {isExpanded ? (
                                  <FolderOpen className="w-4 h-4 text-amber-400" />
                                ) : (
                                  <Folder className="w-4 h-4 text-amber-400" />
                                )}
                                <span className="font-bold text-sm text-foreground">
                                  OP: {opNum}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span className="font-mono">{palletsDaOp.length} pallets</span>
                                <span className="text-[10px] bg-background px-1.5 py-0.5 rounded border">
                                  {totalPecasOp} peças
                                </span>
                              </div>
                            </div>

                            {/* NÓS FILHOS DA ÁRVORE: PALLETS DA OP */}
                            {isExpanded && (
                              <div className="p-2 space-y-1.5 ml-3 pl-3 border-l-2 border-border/50">
                                {palletsDaOp.length === 0 ? (
                                  <p className="text-[11px] text-muted-foreground italic py-1">Nenhum pallet encontrado.</p>
                                ) : (
                                  palletsDaOp.map((pal: any) => {
                                    const foundEnsaio = palletsEnsaio.find((p: any) => 
                                      (String(p.op_num) === String(pal.op_num) && Number(p.pallet_index) === Number(pal.pallet_index)) || 
                                      p.pallet_qr === pal.pallet_qr
                                    );
                                    const foundEstanqueidade = palletsEstanqueidade.find((p: any) => 
                                      (String(p.op_num) === String(pal.op_num) && Number(p.pallet_index) === Number(pal.pallet_index)) || 
                                      p.pallet_qr === pal.pallet_qr
                                    );

                                    const isAlocadoEnsaio = !!foundEnsaio;
                                    const isAlocadoEstanqueidade = !!foundEstanqueidade;
                                    const isAlocadoAmbos = isAlocadoEnsaio && isAlocadoEstanqueidade;

                                    let itemStyle = "border-border/50 bg-background/80 hover:border-primary/50 hover:bg-card";
                                    if (isAlocadoAmbos) itemStyle = "border-amber-500/50 bg-amber-500/10 text-amber-200";
                                    else if (isAlocadoEnsaio) itemStyle = "border-sky-500/50 bg-sky-500/10 text-sky-200";
                                    else if (isAlocadoEstanqueidade) itemStyle = "border-emerald-500/50 bg-emerald-500/10 text-emerald-200";

                                    return (
                                      <div
                                        key={`${pal.op_num}-${pal.pallet_index}`}
                                        className={`p-2.5 rounded-md border flex items-center justify-between text-xs transition-all select-none shadow-2xs ${itemStyle}`}
                                      >
                                        {/* Informações do Pallet */}
                                        <div className="flex items-center gap-2">
                                          <Box className="w-4 h-4 text-primary shrink-0" />
                                          <div>
                                            <span className="font-semibold text-foreground text-sm">
                                              Pallet {pal.pallet_index}
                                            </span>
                                            <span className="text-[11px] text-muted-foreground ml-1.5 font-mono">
                                              ({pal.total_medidores} peças)
                                            </span>
                                          </div>
                                        </div>

                                        {/* Botões Rápidos de Alocação com 1 Clique */}
                                        <div className="flex items-center gap-1.5">
                                          {/* Botão Ensaio */}
                                          <Button
                                            size="sm"
                                            variant={isAlocadoEnsaio ? "default" : "outline"}
                                            className={`h-7 px-2.5 text-xs gap-1 font-semibold transition-all ${
                                              isAlocadoEnsaio
                                                ? "bg-sky-500 hover:bg-sky-600 text-white border-sky-400 shadow-xs"
                                                : "border-sky-500/40 text-sky-400 hover:bg-sky-500/10 hover:text-sky-300"
                                            }`}
                                            title={isAlocadoEnsaio ? "Clique para desmarcar da Inspeção de Ensaio" : "Adicionar à Inspeção de Ensaio"}
                                            disabled={separacaoMutation.isPending || removePalletMutation.isPending}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleTogglePallet(pal, 'ensaio');
                                            }}
                                          >
                                            {isAlocadoEnsaio ? (
                                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            ) : (
                                              <Flame className="w-3.5 h-3.5" />
                                            )}
                                            Ensaio
                                          </Button>

                                          {/* Botão Estanqueidade */}
                                          <Button
                                            size="sm"
                                            variant={isAlocadoEstanqueidade ? "default" : "outline"}
                                            className={`h-7 px-2.5 text-xs gap-1 font-semibold transition-all ${
                                              isAlocadoEstanqueidade
                                                ? "bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400 shadow-xs"
                                                : "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300"
                                            }`}
                                            title={isAlocadoEstanqueidade ? "Clique para desmarcar da Inspeção de Estanqueidade" : "Adicionar à Inspeção de Estanqueidade"}
                                            disabled={separacaoMutation.isPending || removePalletMutation.isPending}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleTogglePallet(pal, 'estanqueidade');
                                            }}
                                          >
                                            {isAlocadoEstanqueidade ? (
                                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            ) : (
                                              <ShieldCheck className="w-3.5 h-3.5" />
                                            )}
                                            Estanq.
                                          </Button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* LADO DIREITO: OS 2 GRANDES RETÂNGULOS (ENSAIO E ESTANQUEIDADE) */}
              <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5 h-[740px]">
                {/* RETÂNGULO 1: INSPEÇÃO DE ENSAIO */}
                <Card className="border-2 border-sky-500/30 bg-card/40 flex flex-col h-full shadow-xs">
                  <CardHeader className="pb-3 border-b border-border/40">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-bold text-sky-400 flex items-center gap-2">
                        <Flame className="w-4 h-4 text-sky-400" /> Inspeção de Ensaio
                      </CardTitle>
                      <Badge variant="outline" className="border-sky-500/40 text-sky-300 bg-sky-500/10 text-xs">
                        Meta: {targetAmostragem} peças
                      </Badge>
                    </div>
                    <CardDescription className="text-xs">
                      Bancada com sufixo "-I" no final do serial.
                    </CardDescription>

                    {/* Placar de Progresso */}
                    <div className="pt-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground font-medium">Medidores Separados:</span>
                        <span className="font-bold text-sky-400 font-mono">
                          {medidoresEnsaio.length} / {targetAmostragem} ({Math.round(targetAmostragem > 0 ? (medidoresEnsaio.length / targetAmostragem) * 100 : 0)}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-sky-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, targetAmostragem > 0 ? (medidoresEnsaio.length / targetAmostragem) * 100 : 0)}%` }}
                        />
                      </div>
                    </div>
                  </CardHeader>

                  {/* LISTAGEM DE PALLETS ENSAIO */}
                  <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Pallets Alocados ({palletsEnsaio.length}):
                      </span>
                      <span className="text-xs font-mono text-sky-400 font-bold">{medidoresEnsaio.length} medidores</span>
                    </div>

                    {palletsEnsaio.length === 0 ? (
                      <div className="text-center py-10 px-4 border border-dashed rounded-lg bg-background/30 space-y-2">
                        <Box className="w-8 h-8 mx-auto text-sky-400/40" />
                        <p className="text-xs font-medium text-foreground">Nenhum pallet alocado ainda</p>
                        <p className="text-[11px] text-muted-foreground">
                          Clique no botão <strong className="text-sky-400">⚡ Ensaio</strong> na lista de pallets ao lado para selecionar.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {palletsEnsaio.map((p: any) => {
                          let seriais = [];
                          try { seriais = JSON.parse(p.seriais_json); } catch(e) { seriais = []; }
                          return (
                            <div key={p.id} className="p-2.5 bg-background/90 rounded-md border border-sky-500/30 flex items-center justify-between text-xs shadow-2xs">
                              <div>
                                <p className="font-semibold text-foreground">
                                  {p.op_num ? `OP ${p.op_num} - Pallet ${p.pallet_index}` : p.pallet_qr.slice(0, 22) + '...'}
                                </p>
                                <p className="text-muted-foreground font-mono text-[11px]">{seriais.length} medidores</p>
                              </div>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  requestAdminAction(
                                    "Remover Pallet de Ensaio",
                                    `Apenas administradores podem desalocar pallets. Deseja remover o Pallet ${p.pallet_index} (OP ${p.op_num}) da Inspeção de Ensaio?`,
                                    "Remover Pallet",
                                    () => removePalletMutation.mutate(p.id)
                                  );
                                }}
                                title="Remover este pallet de Ensaio"
                                disabled={removePalletMutation.isPending}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* RETÂNGULO 2: INSPEÇÃO DE ESTANQUEIDADE */}
                <Card className="border-2 border-emerald-500/30 bg-card/40 flex flex-col h-full shadow-xs">
                  <CardHeader className="pb-3 border-b border-border/40">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" /> Inspeção de Estanqueidade
                      </CardTitle>
                      <Badge variant="outline" className="border-emerald-500/40 text-emerald-300 bg-emerald-500/10 text-xs">
                        Meta: {targetAmostragem} peças
                      </Badge>
                    </div>
                    <CardDescription className="text-xs">
                      Inspeção de estanqueidade física e checklist.
                    </CardDescription>

                    {/* Placar de Progresso */}
                    <div className="pt-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground font-medium">Medidores Separados:</span>
                        <span className="font-bold text-emerald-400 font-mono">
                          {medidoresEstanqueidade.length} / {targetAmostragem} ({Math.round(targetAmostragem > 0 ? (medidoresEstanqueidade.length / targetAmostragem) * 100 : 0)}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, targetAmostragem > 0 ? (medidoresEstanqueidade.length / targetAmostragem) * 100 : 0)}%` }}
                        />
                      </div>
                    </div>
                  </CardHeader>

                  {/* LISTAGEM DE PALLETS ESTANQUEIDADE */}
                  <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Pallets Alocados ({palletsEstanqueidade.length}):
                      </span>
                      <span className="text-xs font-mono text-emerald-400 font-bold">{medidoresEstanqueidade.length} medidores</span>
                    </div>

                    {palletsEstanqueidade.length === 0 ? (
                      <div className="text-center py-10 px-4 border border-dashed rounded-lg bg-background/30 space-y-2">
                        <Box className="w-8 h-8 mx-auto text-emerald-400/40" />
                        <p className="text-xs font-medium text-foreground">Nenhum pallet alocado ainda</p>
                        <p className="text-[11px] text-muted-foreground">
                          Clique no botão <strong className="text-emerald-400">💧 Estanq.</strong> na lista de pallets ao lado para selecionar.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {palletsEstanqueidade.map((p: any) => {
                          let seriais = [];
                          try { seriais = JSON.parse(p.seriais_json); } catch(e) { seriais = []; }
                          return (
                            <div key={p.id} className="p-2.5 bg-background/90 rounded-md border border-emerald-500/30 flex items-center justify-between text-xs shadow-2xs">
                              <div>
                                <p className="font-semibold text-foreground">
                                  {p.op_num ? `OP ${p.op_num} - Pallet ${p.pallet_index}` : p.pallet_qr.slice(0, 22) + '...'}
                                </p>
                                <p className="text-muted-foreground font-mono text-[11px]">{seriais.length} medidores</p>
                              </div>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  requestAdminAction(
                                    "Remover Pallet de Estanqueidade",
                                    `Apenas administradores podem desalocar pallets. Deseja remover o Pallet ${p.pallet_index} (OP ${p.op_num}) da Inspeção de Estanqueidade?`,
                                    "Remover Pallet",
                                    () => removePalletMutation.mutate(p.id)
                                  );
                                }}
                                title="Remover este pallet de Estanqueidade"
                                disabled={removePalletMutation.isPending}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* ========================================================= */}
          {/* ABA 3: MONITORAMENTO (ENSAIO SUFIXO -I E ESTANQUEIDADE)    */}
          {/* ========================================================= */}
          <TabsContent value="ensaio" className="space-y-6 pt-4">
            {activeInspectionId && activeInspectionData ? (
              <div className="space-y-6">
                {/* Seletor entre Inspeção de Ensaio e Inspeção de Estanqueidade */}
                <div className="flex border-b border-border gap-4">
                  <button
                    className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      tabMonitoramento === 'ensaio'
                        ? 'border-sky-500 text-sky-400'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                    onClick={() => setTabMonitoramento('ensaio')}
                  >
                    <Flame className="w-4 h-4" /> {language === 'en' ? "Testing Inspection (Bench -I)" : "Inspeção de Ensaio (Bancada -I)"}
                    <Badge variant="secondary" className="ml-1 text-xs">
                      {medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').length} / {targetAmostragem}
                    </Badge>
                  </button>

                  <button
                    className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      tabMonitoramento === 'estanqueidade'
                        ? 'border-emerald-500 text-emerald-400'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                    onClick={() => setTabMonitoramento('estanqueidade')}
                  >
                    <ShieldCheck className="w-4 h-4" /> {language === 'en' ? "Leak Test Inspection" : "Inspeção de Estanqueidade"}
                    <Badge variant="secondary" className="ml-1 text-xs">
                      {medidoresEstanqueidade.filter((m: any) => Number(m.estanqueidade_ok) === 1).length} / {targetAmostragem}
                    </Badge>
                  </button>
                </div>

                {/* VISUALIZAÇÃO A: INSPEÇÃO DE ENSAIO */}
                {tabMonitoramento === 'ensaio' && (
                  <Card className="border-border/60">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sky-400">
                          <Flame className="w-5 h-5" /> {language === 'en' ? "Bench Testing Progress" : "Progresso dos Ensaios na Bancada"}
                        </span>
                        <span className="text-xs font-normal text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-primary" /> {language === 'en' ? "Automatic tracking every 4s" : "Rastreamento automático a cada 4s"}
                        </span>
                      </CardTitle>
                      <CardDescription>
                        {language === 'en'
                          ? "The system tracks passed meters on the bench containing the suffix \"-I\" in their serial (e.g. SERIAL-I)."
                          : "O sistema rastreia os medidores aprovados na bancada que contêm o sufixo \"-I\" no serial (ex: SERIAL-I)."}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Placar de Aprovados */}
                      <div className="flex items-center justify-between p-6 bg-muted/30 rounded-lg border">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">{language === 'en' ? "Passed / Sampling" : "Aprovados / Amostragem"}</p>
                          <p className="text-4xl font-bold text-sky-400">
                            {medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').length} 
                            <span className="text-2xl text-muted-foreground font-normal"> / {targetAmostragem}</span>
                          </p>
                        </div>
                        <div className="w-72 h-4 bg-muted rounded-full overflow-hidden border">
                          <div 
                            className="h-full bg-sky-500 transition-all duration-500"
                            style={{ 
                              width: `${Math.min(100, targetAmostragem > 0 
                                ? (medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').length / targetAmostragem) * 100 
                                : 0)}%` 
                            }}
                          />
                        </div>
                      </div>

                      {/* Listas Aguardando Ensaio vs Testado OK */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="border rounded-lg p-4 bg-card">
                          <h4 className="font-semibold text-sm mb-3 text-amber-500 flex items-center gap-1.5">
                            <Clock className="w-4 h-4" /> {language === 'en' ? "Awaiting Test" : "Aguardando Ensaio"} ({medidoresEnsaio.filter((m: any) => m.test_status === 'Aguardando Ensaio').length})
                          </h4>
                          <div className="space-y-1.5 max-h-[350px] overflow-y-auto pr-1">
                            {medidoresEnsaio.filter((m: any) => m.test_status === 'Aguardando Ensaio').map((m: any) => (
                              <div key={m.id} className="text-xs font-mono p-2 bg-muted/60 rounded flex justify-between items-center">
                                <span>{m.serial_number}</span>
                                <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/40">
                                  {language === 'en' ? "Bench: " : "Bancada: "}{m.serial_number}-I
                                </Badge>
                              </div>
                            ))}
                            {medidoresEnsaio.filter((m: any) => m.test_status === 'Aguardando Ensaio').length === 0 && (
                              <p className="text-xs text-muted-foreground italic py-2">{language === 'en' ? "No meters awaiting test." : "Nenhum medidor aguardando ensaio."}</p>
                            )}
                          </div>
                        </div>

                        <div className="border rounded-lg p-4 bg-card">
                          <h4 className="font-semibold text-sm mb-3 text-green-500 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" /> {language === 'en' ? "Tested OK" : "Testado OK"} ({medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').length})
                          </h4>
                          <div className="space-y-1.5 max-h-[350px] overflow-y-auto pr-1">
                            {medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').map((m: any) => (
                              <div key={m.id} className="text-xs font-mono p-2 bg-green-500/10 text-green-700 dark:text-green-400 rounded flex justify-between items-center border border-green-500/20">
                                <span>{m.serial_number}</span>
                                <Badge className="bg-green-600 text-white text-[10px]">
                                  {m.test_status === 'Recolocado' ? (language === 'en' ? 'Replaced' : 'Recolocado') : (language === 'en' ? 'Tested OK (-I)' : 'Testado OK (-I)')}
                                </Badge>
                              </div>
                            ))}
                            {medidoresEnsaio.filter((m: any) => m.test_status === 'Testado OK' || m.test_status === 'Recolocado').length === 0 && (
                              <p className="text-xs text-muted-foreground italic py-2">{language === 'en' ? "No meters tested OK yet." : "Nenhum medidor testado OK ainda."}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* VISUALIZAÇÃO B: INSPEÇÃO DE ESTANQUEIDADE */}
                {tabMonitoramento === 'estanqueidade' && (
                  <Card className="border-border/60">
                    <CardHeader>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <CardTitle className="flex items-center gap-2 text-emerald-400">
                            <ShieldCheck className="w-5 h-5" /> {language === 'en' ? "Leak Test Inspection" : "Inspeção de Estanqueidade"}
                          </CardTitle>
                          <CardDescription>
                            {language === 'en'
                              ? "Check meters tested and passed in physical leak test."
                              : "Marque os medidores testados e aprovados no ensaio de estanqueidade física."}
                          </CardDescription>
                        </div>

                        {/* Barra de Ações Rápidas */}
                        <div className="flex items-center gap-3">
                          <Button
                            variant={allEstanqueidadeOk ? "outline" : "default"}
                            size="sm"
                            className={allEstanqueidadeOk ? "" : "bg-emerald-600 hover:bg-emerald-700 text-white"}
                            onClick={handleToggleAllEstanqueidade}
                            disabled={medidoresEstanqueidade.length === 0 || estanqueidadeCheckMutation.isPending}
                          >
                            {allEstanqueidadeOk
                              ? (language === 'en' ? "Uncheck All" : "Desmarcar Todos")
                              : (language === 'en' ? "Mark All as OK" : "Marcar Todos como OK")}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Placar de Estanqueidade */}
                      <div className="flex items-center justify-between p-6 bg-muted/30 rounded-lg border">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">{language === 'en' ? "Passed in Leak Test" : "Aprovados em Estanqueidade"}</p>
                          <p className="text-4xl font-bold text-emerald-400">
                            {medidoresEstanqueidade.filter((m: any) => Number(m.estanqueidade_ok) === 1).length} 
                            <span className="text-2xl text-muted-foreground font-normal"> / {targetAmostragem}</span>
                          </p>
                        </div>
                        <div className="w-72 h-4 bg-muted rounded-full overflow-hidden border">
                          <div 
                            className="h-full bg-emerald-500 transition-all duration-500"
                            style={{ 
                              width: `${Math.min(100, targetAmostragem > 0 
                                ? (medidoresEstanqueidade.filter((m: any) => Number(m.estanqueidade_ok) === 1).length / targetAmostragem) * 100 
                                : 0)}%` 
                            }}
                          />
                        </div>
                      </div>

                      {/* Tabela de Medidores de Estanqueidade */}
                      <div className="border rounded-lg overflow-hidden">
                        <div className="p-3 bg-muted/40 border-b flex items-center justify-between">
                          <span className="text-xs font-semibold text-muted-foreground">
                            {language === 'en' ? "Leak Test Meters List" : "Lista de Medidores de Estanqueidade"} ({medidoresEstanqueidade.length}):
                          </span>
                          <div className="flex gap-2">
                            <Button 
                              variant={filtroEstanqueidade === 'todos' ? 'secondary' : 'ghost'} 
                              size="sm" 
                              className="h-7 text-xs"
                              onClick={() => setFiltroEstanqueidade('todos')}
                            >
                              {language === 'en' ? "All" : "Todos"}
                            </Button>
                            <Button 
                              variant={filtroEstanqueidade === 'pendentes' ? 'secondary' : 'ghost'} 
                              size="sm" 
                              className="h-7 text-xs"
                              onClick={() => setFiltroEstanqueidade('pendentes')}
                            >
                              {language === 'en' ? "Pending" : "Pendentes"}
                            </Button>
                            <Button 
                              variant={filtroEstanqueidade === 'ok' ? 'secondary' : 'ghost'} 
                              size="sm" 
                              className="h-7 text-xs"
                              onClick={() => setFiltroEstanqueidade('ok')}
                            >
                              {language === 'en' ? "Passed OK" : "Aprovados OK"}
                            </Button>
                          </div>
                        </div>

                        <div className="max-h-[400px] overflow-y-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-muted/80 sticky top-0 z-10 text-muted-foreground font-semibold">
                              <tr>
                                <th className="p-3 w-12 text-center">
                                  <input 
                                    type="checkbox"
                                    checked={allEstanqueidadeOk}
                                    onChange={handleToggleAllEstanqueidade}
                                    className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                                  />
                                </th>
                                <th className="p-3">{language === 'en' ? "Meter Serial" : "Serial do Medidor"}</th>
                                <th className="p-3">{language === 'en' ? "Origin Pallet" : "Pallet Origem"}</th>
                                <th className="p-3">{language === 'en' ? "Status" : "Status"}</th>
                                <th className="p-3">{language === 'en' ? "Inspection Date" : "Data da Inspeção"}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {medidoresEstanqueidade
                                .filter((m: any) => {
                                  if (filtroEstanqueidade === 'pendentes') return Number(m.estanqueidade_ok) !== 1;
                                  if (filtroEstanqueidade === 'ok') return Number(m.estanqueidade_ok) === 1;
                                  return true;
                                })
                                .map((m: any) => {
                                  const isOk = Number(m.estanqueidade_ok) === 1;
                                  return (
                                    <tr 
                                      key={m.id} 
                                      className={`hover:bg-muted/30 transition-colors ${isOk ? 'bg-emerald-500/5' : ''}`}
                                    >
                                      <td className="p-3 text-center">
                                        <input 
                                          type="checkbox"
                                          checked={isOk}
                                          onChange={() => handleToggleSingleEstanqueidade(m.serial_number, isOk)}
                                          className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                                        />
                                      </td>
                                      <td className="p-3 font-mono font-semibold">{m.serial_number}</td>
                                      <td className="p-3 text-muted-foreground font-mono">{m.pallet_qr ? m.pallet_qr.slice(0, 20) + '...' : '-'}</td>
                                      <td className="p-3">
                                        {isOk ? (
                                          <Badge className="bg-emerald-600 text-white text-[10px]">OK</Badge>
                                        ) : (
                                          <Badge variant="outline" className="text-muted-foreground text-[10px]">{language === 'en' ? "Pending" : "Pendente"}</Badge>
                                        )}
                                      </td>
                                      <td className="p-3 text-muted-foreground">
                                        {m.estanqueidade_data || '-'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              {medidoresEstanqueidade.length === 0 && (
                                <tr>
                                  <td colSpan={5} className="p-6 text-center text-muted-foreground italic">
                                    {language === 'en' ? "No leak test meters separated yet." : "Nenhum medidor de estanqueidade separado ainda."}
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <div className="text-center p-12 text-muted-foreground border rounded-lg bg-card/30">
                {language === 'en' ? "Select an inspection in the Separation tab." : "Selecione uma inspeção na aba Separação."}
              </div>
            )}
          </TabsContent>

          {/* ========================================================= */}
          {/* ABA 4: RECOLOCAÇÃO E FECHAR PALLET (CONFORME IMAGEM 4)     */}
          {/* ========================================================= */}
          <TabsContent value="recolocacao" className="space-y-6 pt-4">
            {activeInspectionId && activeInspectionData ? (
              <div className="space-y-6">
                {/* Seletor do Tipo de Inspeção a Recolocar */}
                <div className="flex items-center justify-between p-4 bg-card rounded-lg border">
                  <div>
                    <Label className="text-xs text-muted-foreground">{language === 'en' ? "Inspection Type for Return" : "Tipo de Inspeção para Recolocação"}</Label>
                    <div className="flex gap-3 mt-1">
                      <Button
                        variant={recolocacaoTipo === 'ensaio' ? 'default' : 'outline'}
                        size="sm"
                        className={recolocacaoTipo === 'ensaio' ? 'bg-sky-600 hover:bg-sky-700 text-white' : ''}
                        onClick={() => setRecolocacaoTipo('ensaio')}
                      >
                        <Flame className="w-4 h-4 mr-1.5" /> {language === 'en' ? "Testing Inspection" : "Inspeção de Ensaio"}
                      </Button>
                      <Button
                        variant={recolocacaoTipo === 'estanqueidade' ? 'default' : 'outline'}
                        size="sm"
                        className={recolocacaoTipo === 'estanqueidade' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
                        onClick={() => setRecolocacaoTipo('estanqueidade')}
                      >
                        <ShieldCheck className="w-4 h-4 mr-1.5" /> {language === 'en' ? "Leak Test Inspection" : "Inspeção de Estanqueidade"}
                      </Button>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{language === 'en' ? "Sample Status" : "Status da Amostra"}</p>
                    <p className="text-sm font-bold text-foreground">
                      {recolocacaoTipo === 'ensaio' 
                        ? `${medidoresEnsaio.filter((m: any) => m.test_status === 'Recolocado').length} / ${medidoresEnsaio.length} ${language === 'en' ? 'Replaced' : 'Recolocados'}`
                        : `${medidoresEstanqueidade.filter((m: any) => m.test_status === 'Recolocado').length} / ${medidoresEstanqueidade.length} ${language === 'en' ? 'Replaced' : 'Recolocados'}`
                      }
                    </p>
                  </div>
                </div>

                {/* Grid com os 2 Cards (Recolocar na Caixa e Fechar Pallet) Conforme Imagem 4 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* CARD 1: RECOLOCAR NA CAIXA */}
                  <Card className="border-border/60">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Box className="w-5 h-5 text-primary" /> {language === 'en' ? "Return to Box" : "Recolocar na Caixa"}
                      </CardTitle>
                      <CardDescription>
                        {language === 'en'
                          ? "Scan the box, then scan the meter serial to link them."
                          : "Bipe a caixa, e em seguida bipe o serial do medidor para vinculá-los."}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Status visual do passo atual */}
                      <div className="p-3 rounded-lg border bg-muted/40 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{language === 'en' ? "Scanning Flow:" : "Fluxo de Leitura:"}</span>
                          {!caixaQr ? (
                            <span className="text-sky-400 font-medium animate-pulse flex items-center gap-1">
                              {language === 'en' ? "• Scan Box label [1]" : "• Bipe a etiqueta da Caixa [1]"}
                            </span>
                          ) : (
                            <span className="text-emerald-400 font-medium animate-pulse flex items-center gap-1">
                              {language === 'en' ? "• Box OK! Scan Physical Meter [2]" : "• Caixa OK! Bipe o Medidor Físico [2]"}
                            </span>
                          )}
                        </div>
                        {caixaQr && (
                          <Badge variant="outline" className="font-mono text-[11px] bg-background">
                            {language === 'en' ? "Box: " : "Caixa: "}{caixaQr.replace(/-I$/i, '').toUpperCase()}
                          </Badge>
                        )}
                      </div>

                      {/* 1. Bipar Caixa */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <Label className="text-xs font-semibold flex items-center gap-1.5">
                            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/20 text-primary text-[11px]">1</span>
                            {language === 'en' ? "Box Label (Barcode)" : "Etiqueta da Caixa (Código de Barras)"}
                          </Label>
                          <span className="text-[10px] text-muted-foreground font-mono">{language === 'en' ? "Jumps to meter when scanned" : "Pula para o medidor ao bipar"}</span>
                        </div>
                        <Input 
                          ref={caixaInputRef}
                          value={caixaQr}
                          onChange={e => setCaixaQr(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const val = caixaQr.trim();
                              if (val) {
                                // Pula o cursor automaticamente para o Medidor Físico
                                setTimeout(() => {
                                  medidorInputRef.current?.focus();
                                  medidorInputRef.current?.select();
                                }, 20);
                              }
                            }
                          }}
                          placeholder={language === 'en' ? "Scan box barcode..." : "Bipe o código de barras da caixa..."}
                          className="h-11 font-mono text-sm bg-background/90"
                          autoComplete="off"
                        />
                      </div>

                      {/* 2. Bipar Medidor Físico */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <Label className="text-xs font-semibold flex items-center gap-1.5">
                            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/20 text-primary text-[11px]">2</span>
                            {language === 'en' ? "Physical Meter (Meter Barcode)" : "Medidor Físico (Código de Barras do Medidor)"}
                          </Label>
                          <span className="text-[10px] text-emerald-400 font-semibold font-mono">{language === 'en' ? "Enter and auto validation" : "Enter e validação automática"}</span>
                        </div>
                        <Input 
                          ref={medidorInputRef}
                          value={medidorFisicoQr}
                          onChange={e => setMedidorFisicoQr(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleExecutarConferencia(caixaQr, e.currentTarget.value);
                            }
                          }}
                          placeholder={language === 'en' ? "Scan physical meter barcode..." : "Bipe o código de barras do medidor físico..."}
                          className="h-11 font-mono text-sm bg-background/90"
                          autoComplete="off"
                        />
                      </div>

                      <div className="pt-2">
                        <Button 
                          className="w-full h-11 text-sm font-semibold bg-primary hover:bg-primary/90"
                          disabled={!caixaQr.trim() || !medidorFisicoQr.trim() || recolocacaoMutation.isPending}
                          onClick={() => handleExecutarConferencia()}
                        >
                          {recolocacaoMutation.isPending ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4 mr-2" />
                          )}
                          {language === 'en' ? "Check and Link Box & Meter" : "Conferir e Vincular Caixa e Medidor"}
                        </Button>
                      </div>

                      {/* Lista de Medidores Recolocados */}
                      <div className="mt-6 p-4 border rounded-md bg-muted/20">
                        <h4 className="font-semibold text-xs mb-2 flex items-center gap-2 text-primary uppercase tracking-wider">
                          <Check className="w-4 h-4" /> {language === 'en' ? `Replaced Meters (${recolocacaoTipo === 'ensaio' ? 'Testing' : 'Leak Test'})` : `Medidores Recolocados (${recolocacaoTipo})`}
                        </h4>
                        <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                          {(recolocacaoTipo === 'ensaio' ? medidoresEnsaio : medidoresEstanqueidade)
                            .filter((m: any) => m.test_status === 'Recolocado')
                            .map((m: any) => (
                              <div key={m.id} className="text-xs font-mono flex justify-between p-2 bg-background rounded border">
                                <span className="font-semibold">{m.serial_number}</span>
                                <Badge variant="outline" className="text-muted-foreground">{m.caixa_qr}</Badge>
                              </div>
                            ))}
                          {(recolocacaoTipo === 'ensaio' ? medidoresEnsaio : medidoresEstanqueidade)
                            .filter((m: any) => m.test_status === 'Recolocado').length === 0 && (
                            <p className="text-xs text-muted-foreground italic py-2">{language === 'en' ? "No meters replaced yet." : "Nenhum medidor recolocado ainda."}</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* CARD 2: FECHAR PALLET (VALIDAÇÃO) CONFORME IMAGEM 4 */}
                  <Card className="border-primary/40 bg-card/60 flex flex-col justify-between">
                    <div>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <PackageOpen className="w-5 h-5 text-primary" /> {language === 'en' ? "Close Pallet (Validation)" : "Fechar Pallet (Validação)"}
                        </CardTitle>
                        <CardDescription>
                          {language === 'en'
                            ? "To finalize, scan the original pallet QR Code. The system will match replaced meters."
                            : "Para finalizar, bipe o QR Code original do pallet. O sistema cruzará os medidores recolocados."}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <form onSubmit={(e) => {
                          e.preventDefault();
                          if (palletFinalQr.trim()) finalizarPalletMutation.mutate(palletFinalQr.trim());
                        }}>
                          <div className="flex gap-2">
                            <Input 
                              value={palletFinalQr}
                              onChange={e => setPalletFinalQr(e.target.value)}
                              placeholder={language === 'en' ? "Scan Pallet QR Code..." : "Bipe o QR Code do Pallet..."}
                              className="h-12 text-sm"
                            />
                            <Button 
                              type="submit" 
                              className="h-12 px-6 bg-sky-500 hover:bg-sky-600 text-white font-semibold"
                              disabled={!palletFinalQr.trim() || finalizarPalletMutation.isPending}
                            >
                              {finalizarPalletMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (language === 'en' ? "Validate" : "Validar")}
                            </Button>
                          </div>
                        </form>

                        {/* Status Medidores Recolocados com Sucesso */}
                        <div className="p-4 border rounded-md bg-muted/20">
                          <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm mb-2">
                            <Check className="w-4 h-4" /> {language === 'en' ? "Meters Successfully Replaced" : "Medidores Recolocados com Sucesso"}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {language === 'en'
                              ? "After replacing all boxes, validate the pallet to generate official AQL release label."
                              : "Após a recolocação de todas as caixas, valide o pallet para gerar a etiqueta oficial de liberação NQA."}
                          </p>
                        </div>
                      </CardContent>
                    </div>

                    {/* Botões de Relatórios Finais de Entrega (Conforme Imagem 4) */}
                    <div className="p-6 border-t border-border mt-6 space-y-3">
                      <h3 className="font-semibold text-base text-foreground mb-3 flex items-center gap-2">
                        <Box className="h-5 w-5 text-primary" /> {language === 'en' ? "Final Handover Reports" : "Relatórios Finais de Entrega"}
                      </h3>
                      
                      <Button 
                        variant="outline" 
                        className="w-full h-10 border-green-600/40 text-green-500 hover:bg-green-600/10 justify-center" 
                        onClick={handleDownloadEnsaiados}
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-2" /> {language === 'en' ? "Download Report (Tested Handover)" : "Baixar Relatório (Entrega de Ensaiados)"}
                      </Button>

                      <Button 
                        variant="outline" 
                        className="w-full h-10 border-blue-600/40 text-blue-500 hover:bg-blue-600/10 justify-center" 
                        onClick={handleDownloadInspecionados}
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-2" /> {language === 'en' ? "Download Report (Inspected Handover - AQL Sample)" : "Baixar Relatório (Entrega de Inspecionados - Amostra NQA)"}
                      </Button>

                      <Button 
                        variant="outline" 
                        className="w-full h-10 border-emerald-600/40 text-emerald-500 hover:bg-emerald-600/10 justify-center" 
                        onClick={handleDownloadEstanqueidade}
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-2" /> {language === 'en' ? "Download Report (Leak Test Handover)" : "Baixar Relatório (Entrega de Estanqueidade)"}
                      </Button>
                    </div>
                  </Card>
                </div>
              </div>
            ) : (
              <div className="text-center p-12 text-muted-foreground border rounded-lg bg-card/30">
                {language === 'en' ? "Select an inspection at the top to start pallet separation." : "Selecione uma inspeção no topo para iniciar a separação dos pallets."}
              </div>
            )}
          </TabsContent>
        </Tabs>
          </>
        )}

        {/* ========================================================= */}
        {/* MODAL 1: AUTORIZAÇÃO POR SENHA (REGRA DE PALLET CONFLITANTE) */}
        {/* ========================================================= */}
        <Dialog open={passwordDialogOpen} onOpenChange={(open) => { if (!open) handleCancelPassword(); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Bloqueio de Amostragem NQA
              </DialogTitle>
              <DialogDescription>
                Por regra de amostragem NQA, os pallets da <strong>Inspeção de Ensaio</strong> e da <strong>Inspeção de Estanqueidade</strong> não podem ser os mesmos.
              </DialogDescription>
            </DialogHeader>

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmPassword();
              }}
              className="space-y-4 py-3"
            >
              {/* Dummy input oculto para absorver o autofill do navegador e impedir que jogue email no filtro de pallets */}
              <input
                type="text"
                name="fake_autofill_preventer"
                autoComplete="username"
                style={{ position: 'absolute', opacity: 0, height: 0, width: 0, pointerEvents: 'none' }}
                tabIndex={-1}
                readOnly
              />

              <div className="p-3 bg-muted rounded-md text-xs space-y-1">
                <p><strong>Tipo de Alocação:</strong> {pendingPalletData?.tipo_inspecao === 'ensaio' ? 'Inspeção de Ensaio' : 'Inspeção de Estanqueidade'}</p>
                <p className="text-muted-foreground">Para liberar a utilização deste mesmo pallet em ambas as inspeções, digite a senha de supervisor/administrador.</p>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5" htmlFor="input_admin_password">
                  <Lock className="w-3.5 h-3.5 text-primary" /> Senha de Administrador
                </Label>
                <Input 
                  id="input_admin_password"
                  name="password_admin_supervisor"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Digite a senha..."
                  value={passwordValue}
                  onChange={e => setPasswordValue(e.target.value)}
                  autoFocus
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={handleCancelPassword}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={separacaoMutation.isPending}>
                  {separacaoMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Check className="w-4 h-4 mr-2" />}
                  Liberar Pallet
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* ========================================================= */}
        {/* MODAL 2: ETIQUETA OFICIAL DE PALLET FECHADO (IMPRESSÃO)    */}
        {/* ========================================================= */}
        <Dialog open={etiquetaModalOpen} onOpenChange={setEtiquetaModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-primary" /> Etiqueta de Pallet Fechado
              </DialogTitle>
              <DialogDescription>
                Pallet 100% validado e recolocado. Pronto para emissão de etiqueta de identificação.
              </DialogDescription>
            </DialogHeader>

            {etiquetaPalletData && (
              <div id="etiqueta-pallet-print" className="p-6 border-2 border-dashed border-border rounded-lg bg-background space-y-4">
                <div className="flex justify-between items-start border-b pb-3">
                  <div>
                    <h2 className="text-lg font-black tracking-wider text-primary">PALLET DE INSPEÇÃO NQA</h2>
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      {etiquetaPalletData.tipo_inspecao === 'ensaio' ? 'INSPEÇÃO DE ENSAIO (BANCADA)' : 'INSPEÇÃO DE ESTANQUEIDADE'}
                    </p>
                  </div>
                  <Badge className="bg-green-600 text-white font-bold">LIBERADO NQA</Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Inspeção Nº:</p>
                    <p className="font-bold font-mono">#{etiquetaPalletData.inspecao?.id}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">OPs Vinculadas:</p>
                    <p className="font-bold font-mono">{etiquetaPalletData.inspecao?.ops_list?.join(', ')}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Modelo:</p>
                    <p className="font-semibold">{etiquetaPalletData.inspecao?.modelo}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Medidores no Pallet:</p>
                    <p className="font-bold text-sm text-primary">{etiquetaPalletData.total_medidores} peças</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Data/Hora Fechamento:</p>
                    <p className="font-mono">{etiquetaPalletData.data_fechamento}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Amostragem Lote:</p>
                    <p className="font-bold">{etiquetaPalletData.inspecao?.amostra_nqa} medidores</p>
                  </div>
                </div>

                <div className="border-t pt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-12 h-12 text-primary" />
                    <span className="text-[10px] font-mono text-muted-foreground break-all max-w-[240px]">
                      {etiquetaPalletData.pallet_qr ? etiquetaPalletData.pallet_qr.slice(0, 45) + '...' : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground">Visto do Inspetor</p>
                    <div className="w-28 border-b border-foreground mt-4" />
                  </div>
                </div>
              </div>
            )}

            <DialogFooter className="flex justify-between items-center sm:justify-between">
              <Button variant="outline" onClick={() => setEtiquetaModalOpen(false)}>
                Fechar
              </Button>
              <Button 
                onClick={() => {
                  window.print();
                }} 
                className="bg-primary hover:bg-primary/90"
              >
                <Printer className="w-4 h-4 mr-2" /> Imprimir Etiqueta
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ========================================================= */}
        {/* MODAL 3: ALERTA EVIDENTE DE MEDIDOR NÃO PERTENCENTE       */}
        {/* ========================================================= */}
        <Dialog 
          open={!!alertaRecolocacao?.isOpen} 
          onOpenChange={(open) => {
            if (!open) {
              setAlertaRecolocacao(null);
              setTimeout(() => caixaInputRef.current?.focus(), 80);
            }
          }}
        >
          <DialogContent className="max-w-lg border-4 border-red-500 bg-background shadow-2xl p-6 sm:rounded-2xl">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-4 rounded-full bg-red-500/20 text-red-500 animate-pulse border-2 border-red-500/50">
                <AlertOctagon className="w-16 h-16 stroke-[2.5]" />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-black text-red-500 tracking-tight uppercase">
                  {alertaRecolocacao?.tipo === 'nao_pertence' 
                    ? "🚨 MEDIDOR NÃO PERTENCE À INSPEÇÃO!" 
                    : "⚠️ DIVERGÊNCIA DE IDENTIFICAÇÃO!"}
                </h2>
                <p className="text-sm font-semibold text-foreground leading-relaxed">
                  {alertaRecolocacao?.mensagem}
                </p>
              </div>

              <div className="w-full p-4 rounded-xl bg-red-500/10 border-2 border-red-500/30 space-y-2 text-left font-mono text-xs">
                <div className="flex justify-between items-center py-1 border-b border-red-500/20">
                  <span className="text-muted-foreground font-semibold">Código Medidor Físico:</span>
                  <span className="font-extrabold text-red-400 text-base">{alertaRecolocacao?.serial}</span>
                </div>
                {alertaRecolocacao?.caixa && (
                  <div className="flex justify-between items-center py-1 border-b border-red-500/20">
                    <span className="text-muted-foreground font-semibold">Etiqueta da Caixa:</span>
                    <span className="font-bold text-foreground text-sm">{alertaRecolocacao?.caixa}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 text-[11px] text-muted-foreground">
                  <span>Inspeção Ativa:</span>
                  <span className="font-bold text-foreground">
                    #{activeInspectionId} ({activeInspectionData?.inspecao?.modelo})
                  </span>
                </div>
              </div>

              <div className="p-3 bg-muted/60 rounded-lg text-xs text-muted-foreground border">
                👉 <strong>Atenção Inspetor:</strong> Este medidor não foi selecionado na amostragem NQA desta inspeção. Separe a peça e valide o pallet correto.
              </div>

              <Button
                size="lg"
                className="w-full bg-red-600 hover:bg-red-700 text-white font-extrabold h-12 text-base shadow-lg transition-all"
                autoFocus
                onClick={() => {
                  setAlertaRecolocacao(null);
                  setTimeout(() => caixaInputRef.current?.focus(), 80);
                }}
              >
                Entendido / Bipar Próximo (Pressione Enter)
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ========================================================= */}
        {/* MODAL: AUTORIZAÇÃO DE ADMINISTRADOR PARA EXCLUSÃO/EDIÇÃO   */}
        {/* ========================================================= */}
        <Dialog 
          open={adminActionDialog.isOpen} 
          onOpenChange={(open) => {
            if (!open) {
              setAdminActionDialog(prev => ({ ...prev, isOpen: false }));
              setAdminPasswordInput("");
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Lock className="w-5 h-5 text-destructive" />
                {adminActionDialog.title}
              </DialogTitle>
              <DialogDescription>
                {adminActionDialog.description}
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleExecuteAdminAction();
              }}
              className="space-y-4 pt-2"
            >
              <div className="space-y-2">
                <Label htmlFor="admin_action_password">
                  {isEnglish ? "Administrator / Leader Password:" : "Senha de Administrador / Líder:"}
                </Label>
                <Input
                  id="admin_action_password"
                  name="admin_action_password"
                  type="password"
                  placeholder={isEnglish ? "Enter authorization password..." : "Digite sua senha de autorização..."}
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  autoFocus
                  autoComplete="off"
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setAdminActionDialog(prev => ({ ...prev, isOpen: false }));
                    setAdminPasswordInput("");
                  }}
                >
                  {isEnglish ? "Cancel" : "Cancelar"}
                </Button>
                <Button type="submit" variant="destructive">
                  {adminActionDialog.actionLabel}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
