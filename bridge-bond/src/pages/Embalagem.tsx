import React, { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Loader2, CheckCircle2, XCircle, Box, AlertTriangle, ArrowRight, ListOrdered, Trash2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useLanguage } from "@/i18n/LanguageContext";

export default function Embalagem() {
  const { language } = useLanguage();
  const isEnglish = language === 'en';
  const queryClient = useQueryClient();
  const [selectedOp, setSelectedOp] = useState<string>("");
  const [scanFisico, setScanFisico] = useState("");
  const [scanEmbalagem, setScanEmbalagem] = useState("");
  const [lastScanAlert, setLastScanAlert] = useState<{
    isOk: boolean;
    serial: string;
    reasons: string[];
    time: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [adminUserInput, setAdminUserInput] = useState("");
  const [adminPassInput, setAdminPassInput] = useState("");
  const [deleteReasonInput, setDeleteReasonInput] = useState("");
  const [deleteAuthError, setDeleteAuthError] = useState("");

  const playFeedbackSound = (isOk: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (isOk) {
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(260, ctx.currentTime);
        osc.frequency.setValueAtTime(180, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.16, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.42);
      }
      setTimeout(() => ctx.close().catch(() => {}), 600);
    } catch {
      // Ignora bloqueio de áudio do navegador
    }
  };

  const fisicoRef = useRef<HTMLInputElement>(null);
  const embalagemRef = useRef<HTMLInputElement>(null);

  // Queries
  const { data: ops = [] } = useQuery({
    queryKey: ["ops_list"],
    queryFn: async () => {
      const res = await fetch("/api/op/list");
      if (!res.ok) throw new Error(isEnglish ? "Error loading POs" : "Erro ao carregar OPs");
      return res.json();
    }
  });

  const { data: medidores = [], isLoading: loadingMedidores } = useQuery({
    queryKey: ["op_medidores", selectedOp],
    queryFn: async () => {
      if (!selectedOp) return [];
      const res = await fetch(`/api/op/${encodeURIComponent(selectedOp)}/medidores`);
      if (!res.ok) throw new Error(isEnglish ? "Error loading meters for PO" : "Erro ao carregar medidores da OP");
      const json = await res.json();
      return json.data || json;
    },
    enabled: !!selectedOp
  });

  const todayBr = useMemo(() => new Date().toLocaleDateString('pt-BR'), []);

  const { data: embalagemStats = [] } = useQuery({
    queryKey: ["embalagem_dashboard", todayBr],
    queryFn: async () => {
      const res = await fetch(`/api/embalagem/dashboard?date=${encodeURIComponent(todayBr)}`);
      return res.json();
    }
  });

  const { data: embalagemRecords = [] } = useQuery({
    queryKey: ["embalagem_records", selectedOp],
    queryFn: async () => {
      if (!selectedOp) return [];
      const res = await fetch(`/api/embalagem/op/${encodeURIComponent(selectedOp)}`);
      return res.json();
    },
    enabled: !!selectedOp
  });

  const scanMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch("/api/embalagem/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || (isEnglish ? "Error saving scan" : "Erro ao salvar bipagem"));
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["embalagem_records", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["embalagem_dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["monitor_oee_all"] });
      queryClient.invalidateQueries({ queryKey: ["monitor_oee_bench"] });
      queryClient.invalidateQueries({ queryKey: ["oee"] });
    },
    onError: (err) => {
      toast.error(err.message);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (payload: {
      serialFisico: string;
      opNum: string;
      adminUsername: string;
      adminPassword: string;
      motivo: string;
    }) => {
      const res = await fetch("/api/embalagem/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json.error ||
            (isEnglish
              ? "Admin authorization failed."
              : "Falha na autorização de administrador (ADM).")
        );
      }
      return json;
    },
    onSuccess: (data) => {
      toast.success(
        isEnglish
          ? `Record ${data.deletedSerial} removed by ADM ${data.authorizedBy}. All counters recalculated.`
          : `Registro ${data.deletedSerial} excluído pelo ADM ${data.authorizedBy}. Contadores e OEE atualizados.`
      );
      if (lastScanAlert && lastScanAlert.serial === data.deletedSerial) {
        setLastScanAlert(null);
      }
      setDeleteTarget(null);
      setAdminPassInput("");
      setDeleteReasonInput("");
      setDeleteAuthError("");
      // Atualiza imediatamente todas as telas e cálculos envolvidos (Embalagem, OP, Monitor, OEE e Dashboard)
      queryClient.invalidateQueries({ queryKey: ["embalagem_records", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["embalagem_dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["op_medidores", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["monitor_oee_all"] });
      queryClient.invalidateQueries({ queryKey: ["monitor_oee_bench"] });
      queryClient.invalidateQueries({ queryKey: ["monitor_pendencias_op"] });
      queryClient.invalidateQueries({ queryKey: ["oee"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard_metrics"] });
      setTimeout(() => fisicoRef.current?.focus(), 100);
    },
    onError: (err: any) => {
      setDeleteAuthError(err?.message || (isEnglish ? "Invalid ADM credentials." : "Credenciais ADM inválidas."));
    },
  });

  const openDeleteModal = (row: any) => {
    setDeleteTarget(row);
    setDeleteAuthError("");
    setAdminPassInput("");
    setDeleteReasonInput("");
    try {
      const rawUser = sessionStorage.getItem("saas_user") || localStorage.getItem("saas_user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (String(parsed?.role || "").toUpperCase() === "ADMIN" && parsed?.username) {
          setAdminUserInput(String(parsed.username));
          return;
        }
      }
    } catch {
      // ignora
    }
    setAdminUserInput("");
  };

  const handleConfirmDelete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (!adminUserInput.trim() || !adminPassInput) {
      setDeleteAuthError(
        isEnglish
          ? "Enter an ADM username and password."
          : "Informe o usuário e a senha de um Administrador (ADM)."
      );
      return;
    }
    setDeleteAuthError("");
    deleteMutation.mutate({
      serialFisico: deleteTarget.serial_fisico,
      opNum: selectedOp || deleteTarget.op_num || "",
      adminUsername: adminUserInput.trim(),
      adminPassword: adminPassInput,
      motivo: deleteReasonInput.trim(),
    });
  };

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOp) {
      toast.error(isEnglish ? "Select a PO first!" : "Selecione uma OP primeiro!");
      return;
    }
    if (!scanFisico || !scanEmbalagem) {
      toast.error(isEnglish ? "Scan both codes (Physical and Packaging)." : "Bipe ambos os códigos (Físico e Embalagem).");
      return;
    }

    const fisico = scanFisico.trim().toUpperCase();
    const embalagem = scanEmbalagem.trim().toUpperCase();

    const isPassStatus = (val: any) => {
      const s = String(val || "").trim().toUpperCase();
      return s === "OK" || s === "PASS" || s === "APROVADO" || s === "PASSED";
    };

    // Encontrar o medidor na lista da OP (pelo Meter Number, Lote ou Lacre)
    const medidorInfo = medidores.find((m: any) => {
      const meterNum = String(m["Meter Number"] || "").trim().toUpperCase();
      const loteNum = String(m["Lote"] || "").trim().toUpperCase();
      const lacreNum = String(m["LACRE"] || m.v_lacre || "").trim().toUpperCase();
      return (
        meterNum === fisico ||
        (meterNum && meterNum === fisico.slice(1)) ||
        loteNum === fisico ||
        (loteNum && loteNum === fisico.slice(1)) ||
        (lacreNum && lacreNum === fisico)
      );
    });

    const errors: string[] = [];

    const finalRaw = medidorInfo ? String(medidorInfo["Final conclusion"] || "").trim() : "";
    const errorRaw = medidorInfo ? String(medidorInfo["Error conclusion"] || "").trim() : "";
    const wmeRaw = medidorInfo
      ? String(medidorInfo["WME conclusion"] ?? medidorInfo["WME Conclusion"] ?? "").trim()
      : "";
    const lacreVal = medidorInfo ? String(medidorInfo["LACRE"] || medidorInfo.v_lacre || "").trim() : "";
    const inmetroVal = medidorInfo
      ? String(medidorInfo["LOTE INMETRO"] || medidorInfo["COD. INMETRO"] || "").trim()
      : "";

    if (!medidorInfo) {
      errors.push(
        isEnglish
          ? "Physical serial does not belong to this PO."
          : "Serial físico não pertence a esta OP."
      );
    } else {
      if (fisico !== embalagem) {
        errors.push(
          isEnglish
            ? "Divergence: Physical serial differs from box."
            : "Divergência: Série da peça diferente da caixa."
        );
      }

      if (!isPassStatus(finalRaw)) {
        errors.push(
          finalRaw
            ? isEnglish
              ? `Final Conclusion failed (${finalRaw}).`
              : `Ensaio Final reprovado (${finalRaw}).`
            : isEnglish
            ? "Final Conclusion missing (not tested)."
            : "Sem Ensaio Final (não ensaiado)."
        );
      }

      if (!isPassStatus(errorRaw)) {
        errors.push(
          errorRaw
            ? isEnglish
              ? `Error Conclusion failed (${errorRaw}).`
              : `Ensaio de Erro reprovado (${errorRaw}).`
            : isEnglish
            ? "Error Conclusion missing."
            : "Resultado de Erro ausente."
        );
      }

      if (!isPassStatus(wmeRaw)) {
        errors.push(
          wmeRaw
            ? isEnglish
              ? `WME failed (${wmeRaw}).`
              : `EMP reprovado (${wmeRaw}).`
            : isEnglish
            ? "WME missing."
            : "EMP ausente."
        );
      }

      if (!lacreVal) {
        errors.push(isEnglish ? "Missing seal." : "Sem Lacre.");
      }

      if (!inmetroVal) {
        errors.push(isEnglish ? "Missing INMETRO mark." : "Sem marca do INMETRO.");
      }
    }

    const isValido = errors.length === 0;
    const naoConformeTexto = errors.join(" | ");

    const now = new Date();
    const dataEmbalagem = now.toLocaleDateString('pt-BR');
    const horaEmbalagem = now.toLocaleTimeString('pt-BR');

    playFeedbackSound(isValido);
    setLastScanAlert({
      isOk: isValido,
      serial: fisico,
      reasons: errors,
      time: horaEmbalagem,
    });

    if (!isValido) {
      toast.error(
        (isEnglish ? "NON-CONFORMING METER: " : "MEDIDOR NÃO CONFORME: ") + naoConformeTexto,
        { duration: 6000 }
      );
    } else {
      toast.success(
        isEnglish
          ? `Meter ${fisico} approved for packaging!`
          : `Medidor ${fisico} aprovado para embalagem!`
      );
    }

    const rawModelSource =
      (medidorInfo && (medidorInfo.modelo || medidorInfo["G Size"] || medidorInfo["Name"])) ||
      currentOpStats?.descricao ||
      (medidorInfo && medidorInfo.Customer) ||
      "";
    const resolvedModelo = (() => {
      const up = String(rawModelSource).toUpperCase().replace(/,/g, ".");
      if (up.includes("G1.6") || up.includes("IG1.6") || up.includes("HPG1.6")) return "G1.6";
      if (up.includes("G2.5") || up.includes("IG2.5") || up.includes("HPG2.5")) return "G2.5";
      if (up.includes("G0.6") || up.includes("IG0.6")) return "G0.6";
      if (up.includes("G1.0") || up.includes("IG1.0")) return "G1.0";
      if (up.includes("G16")) return "G16";
      if (up.includes("G25")) return "G25";
      if (up.includes("G10")) return "G10";
      if (up.includes("G6")) return "G6";
      if (up.includes("G4")) return "G4";
      return String(rawModelSource).trim();
    })();

    scanMutation.mutate({
      opNum: selectedOp,
      modelo: resolvedModelo,
      serialFisico: fisico,
      serialEmbalagem: embalagem,
      isValido,
      naoConformeTexto,
      statusFinal: finalRaw,
      statusError: errorRaw,
      statusWme: wmeRaw,
      lacre: lacreVal,
      inmetro: inmetroVal,
      dataEmbalagem,
      horaEmbalagem
    });

    setScanFisico("");
    setScanEmbalagem("");
    fisicoRef.current?.focus();
  };

  const currentOpStats = ops.find((o: any) => o.op_num === selectedOp);
  
  // Contadores dos cards do topo:
  // - Quando uma OP está selecionada, exibe exclusivamente os números daquela OP (ex: OP 45105),
  //   evitando somar registros antigos de testes ou de outras OPs.
  //   Medidores Embalados conta os aprovados (coerente com Progresso OP) e Não Conformidades conta os reprovados.
  // - Quando nenhuma OP está selecionada, exibe somente a produção embalada do dia atual.
  const totalEmbaladosDia = selectedOp
    ? embalagemRecords.filter((r: any) => Number(r.is_valido) !== 0).length
    : embalagemStats.reduce((acc: number, curr: any) => acc + (curr.total_embalados || 0), 0);
  const totalNC = selectedOp
    ? embalagemRecords.filter((r: any) => Number(r.is_valido) === 0).length
    : embalagemStats.reduce((acc: number, curr: any) => acc + (curr.total_nao_conforme || 0), 0);
  const statsScopeLabel = selectedOp
    ? `OP ${selectedOp}`
    : isEnglish
    ? `Today · ${todayBr}`
    : `Hoje · ${todayBr}`;

  // Mapa rápido dos medidores da OP para enriquecer registros antigos cujo EMP/WME estava vazio
  const medidoresBySerial = useMemo(() => {
    const map = new Map<string, any>();
    medidores.forEach((m: any) => {
      const mn = String(m["Meter Number"] || "").trim().toUpperCase();
      const lt = String(m["Lote"] || "").trim().toUpperCase();
      if (mn) map.set(mn, m);
      if (lt && !map.has(lt)) map.set(lt, m);
    });
    return map;
  }, [medidores]);

  // Mapear medidores com embalagem
  const displayList = useMemo(() => {
    if (!selectedOp) return [];

    return [...embalagemRecords]
      .map((r: any) => {
        const key = String(r.serial_fisico || "").trim().toUpperCase();
        const liveMeter = medidoresBySerial.get(key);
        return {
          ...r,
          status_final:
            String(r.status_final || "").trim() ||
            String(liveMeter?.["Final conclusion"] || "").trim(),
          status_error:
            String(r.status_error || "").trim() ||
            String(liveMeter?.["Error conclusion"] || "").trim(),
          status_wme:
            String(r.status_wme || "").trim() ||
            String(liveMeter?.["WME conclusion"] ?? liveMeter?.["WME Conclusion"] ?? "").trim(),
          lacre:
            String(r.lacre || "").trim() ||
            String(liveMeter?.["LACRE"] || liveMeter?.v_lacre || "").trim(),
          inmetro:
            String(r.inmetro || "").trim() ||
            String(liveMeter?.["LOTE INMETRO"] || liveMeter?.["COD. INMETRO"] || "").trim(),
        };
      })
      .sort((a: any, b: any) => {
        const dateA = new Date(a.data_embalagem.split('/').reverse().join('-') + 'T' + a.hora_embalagem).getTime();
        const dateB = new Date(b.data_embalagem.split('/').reverse().join('-') + 'T' + b.hora_embalagem).getTime();
        return dateB - dateA;
      });
  }, [embalagemRecords, selectedOp, medidoresBySerial]);

  return (
    <AppLayout title={isEnglish ? "Packaging" : "Embalagem"}>
      <div className="flex flex-col h-[calc(100vh-4rem)] p-4 space-y-4 max-w-7xl mx-auto overflow-hidden">
        {/* Top Dashboard */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 shrink-0">
          <Card className="gradient-card border-border shadow-md">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">
                  {isEnglish ? "Packaged Meters" : "Medidores Embalados"}
                  <span className="ml-1.5 text-xs font-mono text-primary/80">({statsScopeLabel})</span>
                </p>
                <h3 className="text-2xl font-bold text-foreground mt-1">{totalEmbaladosDia}</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                <Box className="h-5 w-5 text-primary" />
              </div>
            </CardContent>
          </Card>
          <Card className="gradient-card border-border shadow-md">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">
                  {isEnglish ? "Non-Conformities" : "Não Conformidades"}
                  <span className="ml-1.5 text-xs font-mono text-destructive/80">({statsScopeLabel})</span>
                </p>
                <h3 className="text-2xl font-bold text-destructive mt-1">{totalNC}</h3>
              </div>
              <div className="h-10 w-10 rounded-full bg-destructive/20 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
            </CardContent>
          </Card>
          <Card className="gradient-card border-border shadow-md md:col-span-2">
             <CardContent className="p-4 flex items-center justify-between h-full">
              <div className="flex items-center gap-4 w-full">
                 <div className="flex-1">
                    <Label className="text-xs text-muted-foreground mb-1 block">{isEnglish ? "Select PO for Packaging" : "Selecionar OP para Embalagem"}</Label>
                    <Select value={selectedOp} onValueChange={(val) => {
                      setSelectedOp(val);
                      setTimeout(() => fisicoRef.current?.focus(), 100);
                    }}>
                      <SelectTrigger className="bg-background border-input font-medium shadow-sm h-10">
                        <SelectValue placeholder={isEnglish ? "Select a PO..." : "Selecione uma OP..."} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px]">
                        {ops.map((op: any) => (
                          <SelectItem key={op.op_num} value={op.op_num} className="font-mono">
                            {op.op_num}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                 </div>
                 {selectedOp && currentOpStats && (
                   <div className="flex items-center gap-4 border-l border-border pl-4">
                     <div>
                       <p className="text-xs text-muted-foreground">{isEnglish ? "PO Progress" : "Progresso OP"}</p>
                       <p className="text-lg font-bold font-mono text-primary">
                         {currentOpStats.qtd_embalados || 0} / {currentOpStats.apontados || currentOpStats.qtd_lotes || 0}
                       </p>
                     </div>
                   </div>
                 )}
              </div>
             </CardContent>
          </Card>
        </div>

        {/* Bipagem Area */}
        <Card className="gradient-card border-border shrink-0 shadow-md">
          <CardHeader className="py-3 px-4 border-b border-border bg-black/10">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-primary" />
              {isEnglish ? "Physical Validation (Meter/Box)" : "Validação Física (Medidor/Caixa)"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <form onSubmit={handleScanSubmit} className="flex flex-col md:flex-row items-end gap-4">
              <div className="flex-1 w-full space-y-1">
                <Label htmlFor="fisico" className="text-sm font-medium">{isEnglish ? "Physical Scanner (Piece)" : "Scanner Físico (Peça)"}</Label>
                <Input 
                  id="fisico"
                  ref={fisicoRef}
                  value={scanFisico}
                  onChange={(e) => setScanFisico(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && scanFisico) {
                      e.preventDefault();
                      embalagemRef.current?.focus();
                    }
                  }}
                  className="font-mono text-lg bg-background border-input shadow-inner h-12"
                  placeholder={isEnglish ? "Scan piece serial number..." : "Bipe o número de série da peça..."}
                  disabled={!selectedOp || scanMutation.isPending}
                />
              </div>
              <div className="flex items-center justify-center shrink-0 h-12">
                <ArrowRight className="h-6 w-6 text-muted-foreground hidden md:block" />
              </div>
              <div className="flex-1 w-full space-y-1">
                <Label htmlFor="embalagem" className="text-sm font-medium">{isEnglish ? "Packaging Scanner (Box)" : "Scanner Embalagem (Caixa)"}</Label>
                <Input 
                  id="embalagem"
                  ref={embalagemRef}
                  value={scanEmbalagem}
                  onChange={(e) => setScanEmbalagem(e.target.value)}
                  className="font-mono text-lg bg-background border-input shadow-inner h-12"
                  placeholder={isEnglish ? "Scan box serial number..." : "Bipe o número de série da caixa..."}
                  disabled={!selectedOp || scanMutation.isPending}
                />
              </div>
              <Button 
                type="submit" 
                disabled={!selectedOp || !scanFisico || !scanEmbalagem || scanMutation.isPending}
                className="gradient-primary h-12 px-8 font-semibold w-full md:w-auto"
              >
                {scanMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (isEnglish ? "Validate" : "Validar")}
              </Button>
            </form>

            {lastScanAlert && (
              <div
                className={`mt-3 rounded-md border px-4 py-2.5 flex items-center justify-between gap-3 text-sm ${
                  lastScanAlert.isOk
                    ? "bg-green-500/15 border-green-500/40 text-green-400"
                    : "bg-red-500/20 border-red-500/60 text-red-200"
                }`}
              >
                <div className="flex items-center gap-2.5 flex-wrap">
                  {lastScanAlert.isOk ? (
                    <CheckCircle2 className="h-5 w-5 text-green-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 animate-pulse" />
                  )}
                  <span className="font-mono font-bold">{lastScanAlert.serial}</span>
                  {lastScanAlert.isOk ? (
                    <span className="font-medium">
                      {isEnglish
                        ? "APPROVED — Final, Error, WME, Seal and INMETRO verified OK."
                        : "APROVADO — Final, Erro, EMP, Lacre e INMETRO validados OK."}
                    </span>
                  ) : (
                    <span className="font-semibold text-red-100">
                      {isEnglish ? "DO NOT PACK — " : "NÃO EMBALAR — "}
                      {lastScanAlert.reasons.join(" | ")}
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono opacity-75 shrink-0">{lastScanAlert.time}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Histórico Recente */}
        <Card className="gradient-card border-border flex-1 flex flex-col min-h-0 shadow-md">
           <CardHeader className="py-3 px-4 border-b border-border flex flex-row items-center justify-between sticky top-0 bg-card/95 backdrop-blur z-10">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ListOrdered className="h-4 w-4 text-primary" />
              {isEnglish ? `Scan History (${selectedOp || "No PO"})` : `Histórico de Bipagens (${selectedOp || "Nenhuma OP"})`}
            </CardTitle>
          </CardHeader>
          <div className="flex-1 overflow-auto p-0">
            <Table>
              <TableHeader className="bg-card/95 sticky top-0 z-10 backdrop-blur-sm border-b border-border shadow-sm">
                <TableRow className="border-none hover:bg-transparent">
                  <TableHead className="font-semibold p-2 w-[50px]"></TableHead>
                  <TableHead className="font-semibold p-2">{isEnglish ? "Piece Serial" : "Série Peça"}</TableHead>
                  <TableHead className="font-semibold p-2">{isEnglish ? "Box Serial" : "Série Caixa"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">{isEnglish ? "Date/Time" : "Data/Hora"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">{isEnglish ? "Final" : "Final"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">{isEnglish ? "Error" : "Erro"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">{isEnglish ? "WME" : "EMP"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">{isEnglish ? "Seal" : "Lacre"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center">INMETRO</TableHead>
                  <TableHead className="font-semibold p-2">{isEnglish ? "Status" : "Status"}</TableHead>
                  <TableHead className="font-semibold p-2 text-center w-[64px]">{isEnglish ? "Action" : "Ação"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!selectedOp ? (
                  <TableRow>
                    <TableCell colSpan={11} className="h-32 text-center text-muted-foreground">
                      {isEnglish ? "Select a PO to start." : "Selecione uma OP para começar."}
                    </TableCell>
                  </TableRow>
                ) : displayList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="h-32 text-center text-muted-foreground">
                      {isEnglish ? "No meters packaged in this PO yet." : "Nenhum medidor embalado nesta OP ainda."}
                    </TableCell>
                  </TableRow>
                ) : (
                  displayList.map((row: any) => {
                    const isOk = row.is_valido === 1;
                    return (
                      <TableRow 
                        key={row.serial_fisico} 
                        className={`border-b border-border/30 transition-colors ${isOk ? 'bg-green-500/10 hover:bg-green-500/15' : 'bg-red-500/15 hover:bg-red-500/20'}`}
                      >
                        <TableCell className="p-2 text-center">
                          {isOk ? <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto" /> : <XCircle className="h-5 w-5 text-destructive mx-auto" />}
                        </TableCell>
                        <TableCell className="p-2 font-mono font-medium">{row.serial_fisico}</TableCell>
                        <TableCell className="p-2 font-mono">{row.serial_embalagem}</TableCell>
                        <TableCell className="p-2 text-center text-xs">
                          {row.data_embalagem}<br/>
                          <span className="text-muted-foreground">{row.hora_embalagem}</span>
                        </TableCell>
                        <TableCell className="p-2 text-center text-xs">
                          {(() => {
                            const v = String(row.status_final || "").trim().toUpperCase();
                            const pass = v === "OK" || v === "PASS" || v === "APROVADO" || v === "PASSED";
                            return (
                              <span className={pass ? "text-green-400 font-semibold" : "text-destructive font-semibold"}>
                                {row.status_final || (isEnglish ? "MISSING" : "AUSENTE")}
                              </span>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="p-2 text-center text-xs">
                          {(() => {
                            const v = String(row.status_error || "").trim().toUpperCase();
                            const pass = v === "OK" || v === "PASS" || v === "APROVADO" || v === "PASSED";
                            return (
                              <span className={pass ? "text-green-400 font-semibold" : "text-destructive font-semibold"}>
                                {row.status_error || (isEnglish ? "MISSING" : "AUSENTE")}
                              </span>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="p-2 text-center text-xs">
                          {(() => {
                            const v = String(row.status_wme || "").trim().toUpperCase();
                            const pass = v === "OK" || v === "PASS" || v === "APROVADO" || v === "PASSED";
                            return (
                              <span className={pass ? "text-green-400 font-semibold" : "text-destructive font-semibold"}>
                                {row.status_wme || (isEnglish ? "MISSING" : "AUSENTE")}
                              </span>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="p-2 text-center text-xs font-mono">
                          {row.lacre ? row.lacre : <span className="text-destructive font-semibold">{isEnglish ? "MISSING" : "AUSENTE"}</span>}
                        </TableCell>
                        <TableCell className="p-2 text-center text-xs font-mono">
                          {row.inmetro ? row.inmetro : <span className="text-destructive font-semibold">{isEnglish ? "MISSING" : "AUSENTE"}</span>}
                        </TableCell>
                        <TableCell className="p-2 text-xs">
                          {isOk ? (
                             <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">OK</Badge>
                          ) : (
                             <span className="text-destructive font-semibold flex items-center gap-1">
                               <AlertTriangle className="h-3 w-3 shrink-0" />
                               {row.nao_conforme_texto}
                             </span>
                          )}
                        </TableCell>
                        <TableCell className="p-2 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => openDeleteModal(row)}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/15"
                            title={
                              isEnglish
                                ? "Delete record (ADM authorization required)"
                                : "Excluir registro (requer senha de ADM)"
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      {/* Modal de Autorização ADM para Exclusão de Bipagem */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) {
            setDeleteTarget(null);
            setAdminPassInput("");
            setDeleteAuthError("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md border-destructive/40">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              {isEnglish ? "ADM Authorization Required" : "Autorização de Administrador (ADM)"}
            </DialogTitle>
            <DialogDescription>
              {isEnglish
                ? "Only users with ADM privileges can delete a packaging scan. All counters, PO progress, and OEE metrics will be automatically recalculated."
                : "Somente usuários com perfil ADM podem excluir uma bipagem da embalagem. Todos os contadores, progresso da OP e indicadores de OEE serão recalculados automaticamente."}
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className="rounded-md bg-muted/40 border border-border p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{isEnglish ? "PO:" : "OP:"}</span>
                <span className="font-mono font-semibold">{selectedOp || deleteTarget.op_num}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{isEnglish ? "Piece Serial:" : "Série Peça:"}</span>
                <span className="font-mono font-semibold">{deleteTarget.serial_fisico}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{isEnglish ? "Date/Time:" : "Data/Hora:"}</span>
                <span className="font-mono">
                  {deleteTarget.data_embalagem} {deleteTarget.hora_embalagem}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground shrink-0">Status:</span>
                <span className={deleteTarget.is_valido === 1 ? "text-green-400 font-semibold" : "text-destructive font-semibold text-right"}>
                  {deleteTarget.is_valido === 1 ? "OK" : deleteTarget.nao_conforme_texto || "Não Conforme"}
                </span>
              </div>
            </div>
          )}

          <form onSubmit={handleConfirmDelete} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="adm-user">{isEnglish ? "ADM Username" : "Usuário ADM"}</Label>
              <Input
                id="adm-user"
                value={adminUserInput}
                onChange={(e) => setAdminUserInput(e.target.value)}
                placeholder={isEnglish ? "e.g. ADM or FABIO" : "Ex.: ADM ou FABIO"}
                autoComplete="username"
                disabled={deleteMutation.isPending}
                autoFocus={!adminUserInput}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="adm-pass">{isEnglish ? "ADM Password" : "Senha ADM"}</Label>
              <Input
                id="adm-pass"
                type="password"
                value={adminPassInput}
                onChange={(e) => setAdminPassInput(e.target.value)}
                placeholder={isEnglish ? "Enter ADM password..." : "Digite a senha de administrador..."}
                autoComplete="current-password"
                disabled={deleteMutation.isPending}
                autoFocus={!!adminUserInput}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="del-reason">
                {isEnglish ? "Reason (optional)" : "Motivo da exclusão (opcional)"}
              </Label>
              <Input
                id="del-reason"
                value={deleteReasonInput}
                onChange={(e) => setDeleteReasonInput(e.target.value)}
                placeholder={
                  isEnglish
                    ? "e.g. Wrong barcode scanned by mistake"
                    : "Ex.: Erro de digitação / bipagem indevida"
                }
                disabled={deleteMutation.isPending}
              />
            </div>

            {deleteAuthError && (
              <div className="rounded-md bg-destructive/15 border border-destructive/40 px-3 py-2 text-xs text-destructive font-medium flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{deleteAuthError}</span>
              </div>
            )}

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                {isEnglish ? "Cancel" : "Cancelar"}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={deleteMutation.isPending || !adminUserInput.trim() || !adminPassInput}
              >
                {deleteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                {isEnglish ? "Authorize & Delete" : "Autorizar e Excluir"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
