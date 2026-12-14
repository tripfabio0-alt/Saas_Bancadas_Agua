import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Cpu, Eye, EyeOff, Link2, Plus, Save, Trash2, GripVertical, BookOpen, Loader2, RefreshCw, Settings2, ShieldAlert, Users, Lock, ScrollText, Clock, Filter, History, CheckCircle2, KeyRound, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BANCADAS_STATUS, type GlobalUniaoRow } from "@/lib/mockData";
import { useColumns, useLayoutConfig } from "@/hooks/useGlobalUniao";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";


function NomenclaturasTableContent() {
  const queryClient = useQueryClient();
  const [newMascara, setNewMascara] = useState("");
  const [newDescricao, setNewDescricao] = useState("");

  const { data: nomenclaturas, isLoading } = useQuery({
    queryKey: ["nomenclaturas_list"],
    queryFn: async () => {
      const res = await fetch("/api/nomenclaturas");
      if (!res.ok) throw new Error("Erro ao buscar nomenclaturas");
      return res.json();
    }
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!newMascara) throw new Error("Máscara é obrigatória");
      const res = await fetch("/api/nomenclaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mascara: newMascara, descricao: newDescricao })
      });
      if (!res.ok) throw new Error("Erro ao adicionar");
    },
    onSuccess: () => {
      toast.success("Nomenclatura adicionada!");
      setNewMascara("");
      setNewDescricao("");
      queryClient.invalidateQueries({ queryKey: ["nomenclaturas_list"] });
    },
    onError: (err: any) => toast.error(err.message)
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/nomenclaturas/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir");
    },
    onSuccess: () => {
      toast.success("Nomenclatura excluída!");
      queryClient.invalidateQueries({ queryKey: ["nomenclaturas_list"] });
    },
    onError: (err: any) => toast.error(err.message)
  });

  return (
    <>
      <div className="flex gap-2 p-4 bg-muted/20 border-b border-border">
        <Input placeholder="Máscara GLOB (Ex: [A-I][0-9][0-9]Z[0-9][0-9][0-9][0-9][0-9][0-9][0-9][DS])" value={newMascara} onChange={e => setNewMascara(e.target.value)} className="flex-1" />
        <Input placeholder="Descrição (Opcional)" value={newDescricao} onChange={e => setNewDescricao(e.target.value)} className="flex-1" />
        <Button onClick={() => addMutation.mutate()} disabled={addMutation.isPending}><Plus className="h-4 w-4 mr-2" /> Adicionar</Button>
      </div>
      <Table>
        <TableHeader className="bg-muted/30">
          <TableRow>
            <TableHead>Máscara (Padrão de Busca SQLite)</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead className="w-[100px] text-center">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow><TableCell colSpan={3} className="text-center p-8 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" />Carregando...</TableCell></TableRow>
          ) : !nomenclaturas || nomenclaturas.length === 0 ? (
            <TableRow><TableCell colSpan={3} className="text-center p-8 text-muted-foreground">Nenhuma regra cadastrada.</TableCell></TableRow>
          ) : (
            nomenclaturas.map((n: any) => (
              <TableRow key={n.id}>
                <TableCell className="font-mono font-medium">{n.mascara}</TableCell>
                <TableCell>{n.descricao}</TableCell>
                <TableCell className="text-center">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => { if (confirm("Excluir esta regra?")) deleteMutation.mutate(n.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </>
  );
}

function UsersTableContent() {
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useQuery({
    queryKey: ["users_list"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Erro ao buscar usuários");
      return res.json();
    }
  });

  const updatePermissionsMutation = useMutation({
    mutationFn: async ({ username, role, can_edit }: any) => {
      const res = await fetch(`/api/users/${username}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, can_edit })
      });
      if (!res.ok) throw new Error("Erro ao atualizar permissões");
    },
    onSuccess: () => {
      toast.success("Permissões atualizadas!");
      queryClient.invalidateQueries({ queryKey: ["users_list"] });
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (username: string) => {
      const res = await fetch(`/api/users/${username}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir usuário");
    },
    onSuccess: () => {
      toast.success("Usuário excluído (poderá logar novamente via Tecnicon).");
      queryClient.invalidateQueries({ queryKey: ["users_list"] });
    }
  });

  if (isLoading) return <TableRow><TableCell colSpan={4} className="text-center p-8 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" />Carregando usuários...</TableCell></TableRow>;
  if (!users || users.length === 0) return <TableRow><TableCell colSpan={4} className="text-center p-8 text-muted-foreground">Nenhum usuário encontrado.</TableCell></TableRow>;

  return (
    <>
      {users.map((u: any) => (
        <TableRow key={u.username}>
          <TableCell className="font-semibold">{u.username}</TableCell>
          <TableCell className="text-center">
            <Switch
              checked={u.role === "ADMIN"}
              disabled={u.username === "ADM"}
              onCheckedChange={(v) => updatePermissionsMutation.mutate({ username: u.username, role: v ? "ADMIN" : "USER", can_edit: u.can_edit })}
            />
          </TableCell>
          <TableCell className="text-center">
            <Switch
              checked={u.can_edit === 1}
              disabled={u.username === "ADM" || u.role === "ADMIN"}
              onCheckedChange={(v) => updatePermissionsMutation.mutate({ username: u.username, role: u.role, can_edit: v ? 1 : 0 })}
            />
          </TableCell>
          <TableCell className="text-center">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              disabled={u.username === "ADM"}
              onClick={() => {
                if (confirm(`Tem certeza que deseja desativar/excluir o acesso do usuário ${u.username}?`)) {
                  deleteUserMutation.mutate(u.username);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function AuditoriaTableContent() {
  const { data: auditoria, isLoading } = useQuery({
    queryKey: ["auditoria_op"],
    queryFn: async () => {
      const res = await fetch("/api/op/auditoria");
      if (!res.ok) throw new Error("Erro ao buscar auditoria");
      return res.json();
    },
    refetchInterval: 30000
  });

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>;
  }

  return (
    <div className="rounded-md border border-border bg-card overflow-x-auto max-h-[500px]">
      <Table>
        <TableHeader className="sticky top-0 bg-secondary/50 backdrop-blur z-10">
          <TableRow>
            <TableHead>N° OP</TableHead>
            <TableHead>Lote</TableHead>
            <TableHead>Ação</TableHead>
            <TableHead>Supervisor Autorizador</TableHead>
            <TableHead>Motivo</TableHead>
            <TableHead>Data/Hora</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!auditoria || auditoria.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum registro de auditoria encontrado.</TableCell>
            </TableRow>
          ) : (
            auditoria.map((item: any) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.op_num}</TableCell>
                <TableCell>{item.lote}</TableCell>
                <TableCell>
                  <Badge variant={item.acao.includes("Remoção") ? "outline" : "destructive"} className="text-[10px]">
                    {item.acao}
                  </Badge>
                </TableCell>
                <TableCell className="font-semibold text-primary">{item.supervisor}</TableCell>
                <TableCell className="text-xs max-w-[200px] truncate" title={item.motivo_avaria}>{item.motivo_avaria}</TableCell>
                <TableCell className="text-xs whitespace-nowrap">{new Date(item.data_hora).toLocaleString('pt-BR')}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function TurnosTableContent() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [newTurno, setNewTurno] = useState({ nome: "", hora_inicio: "", hora_fim: "", effective_date: new Date().toISOString().split('T')[0] });

  const { data: turnos, isLoading } = useQuery({
    queryKey: ["turnos_list"],
    queryFn: async () => {
      const res = await fetch("/api/turnos");
      if (!res.ok) throw new Error("Erro ao buscar turnos");
      return res.json();
    }
  });

  const createTurnoMutation = useMutation({
    mutationFn: async (turno: any) => {
      const res = await fetch("/api/turnos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(turno)
      });
      if (!res.ok) throw new Error("Erro ao criar turno");
    },
    onSuccess: () => {
      toast.success("Turno cadastrado com sucesso!");
      setModalOpen(false);
      setNewTurno({ nome: "", hora_inicio: "", hora_fim: "", effective_date: new Date().toISOString().split('T')[0] });
      queryClient.invalidateQueries({ queryKey: ["turnos_list"] });
    },
    onError: (err) => {
      toast.error(`Falha ao cadastrar: ${err.message}`);
    }
  });

  const deleteTurnoMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/turnos/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir turno");
    },
    onSuccess: () => {
      toast.success("Turno excluído com sucesso.");
      queryClient.invalidateQueries({ queryKey: ["turnos_list"] });
    }
  });

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>;
  }

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setModalOpen(true)} className="bg-primary hover:bg-primary/90 text-primary-foreground">
          <Plus className="mr-2 h-4 w-4" /> Novo Turno
        </Button>
      </div>

      <div className="rounded-md border border-border overflow-hidden bg-card/50">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead className="text-center">Hora Início</TableHead>
              <TableHead className="text-center">Hora Fim</TableHead>
              <TableHead className="text-center">Data Vigência</TableHead>
              <TableHead className="text-center w-[100px]">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!turnos || turnos.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center p-8 text-muted-foreground">Nenhum turno configurado.</TableCell></TableRow>
            ) : (
              turnos.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell className="font-semibold">{t.nome}</TableCell>
                  <TableCell className="text-center font-mono">{t.hora_inicio}</TableCell>
                  <TableCell className="text-center font-mono">{t.hora_fim}</TableCell>
                  <TableCell className="text-center">{new Date(t.effective_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        if (confirm(`Tem certeza que deseja excluir o ${t.nome}? O histórico ficará sem essa regra.`)) {
                          deleteTurnoMutation.mutate(t.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle>Configurar Novo Turno</DialogTitle>
            <DialogDescription>
              Defina o nome, os horários e a data a partir da qual este turno passa a valer para o dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="t-nome">Nome do Turno</Label>
              <Input
                id="t-nome"
                value={newTurno.nome}
                onChange={(e) => setNewTurno({ ...newTurno, nome: e.target.value })}
                placeholder="Ex: Turno 1"
                className="bg-background/50"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="t-inicio">Hora Início</Label>
                <Input
                  id="t-inicio"
                  type="time"
                  value={newTurno.hora_inicio}
                  onChange={(e) => setNewTurno({ ...newTurno, hora_inicio: e.target.value })}
                  className="bg-background/50"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="t-fim">Hora Fim</Label>
                <Input
                  id="t-fim"
                  type="time"
                  value={newTurno.hora_fim}
                  onChange={(e) => setNewTurno({ ...newTurno, hora_fim: e.target.value })}
                  className="bg-background/50"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-data">Data de Vigência</Label>
              <Input
                id="t-data"
                type="date"
                value={newTurno.effective_date}
                onChange={(e) => setNewTurno({ ...newTurno, effective_date: e.target.value })}
                className="bg-background/50"
              />
            </div>
            <Button
              className="w-full mt-4"
              onClick={() => {
                if (!newTurno.nome || !newTurno.hora_inicio || !newTurno.hora_fim || !newTurno.effective_date) {
                  toast.error("Preencha todos os campos!");
                  return;
                }
                createTurnoMutation.mutate(newTurno);
              }}
              disabled={createTurnoMutation.isPending}
            >
              {createTurnoMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Salvar Turno
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function Engenharia() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = localStorage.getItem("currentUser") || "";
  const isFabio = currentUser.toUpperCase() === "FABIO";

  const [openHistoricalModal, setOpenHistoricalModal] = useState(false);
  const [histBancada, setHistBancada] = useState("all");
  const [histMonth, setHistMonth] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [histYear, setHistYear] = useState(String(new Date().getFullYear()));
  const [histForce, setHistForce] = useState(true);
  const [isHistSyncing, setIsHistSyncing] = useState(false);
  const [histStatusText, setHistStatusText] = useState("");
  const [histResult, setHistResult] = useState<any>(null);

  const startHistoricalSync = async () => {
    setIsHistSyncing(true);
    setHistStatusText("Iniciando requisição...");
    setHistResult(null);
    try {
      const res = await fetch("/api/sync-historical", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: currentUser,
          bancada_id: histBancada,
          year: parseInt(histYear),
          month: parseInt(histMonth),
          force: histForce
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 404 || (data.error && data.error.includes("Endpoint não encontrado"))) {
          throw new Error("O servidor Node.js precisa ser reiniciado para ativar a nova rota. Feche a janela 'Servidor SaaS' e execute INICIAR_SISTEMA.bat.");
        }
        throw new Error(data.error || "Erro ao iniciar sincronização histórica");
      }
      toast.info("Importação histórica iniciada! Comparando registros em velocidade máxima...");

      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch("/api/sync-historical-status");
          const statusData = await statusRes.json();
          if (statusData.progress) {
            setHistStatusText(statusData.progress);
          }
          if (!statusData.isRunning) {
            clearInterval(pollInterval);
            setIsHistSyncing(false);
            if (statusData.error) {
              toast.error("Erro na sincronização: " + statusData.error);
            } else {
              const res = statusData.lastResult;
              const msg = `Sincronização concluída! +${res?.inserted ?? 0} novos, ${res?.modified ?? 0} alterados. Atualizando tela...`;
              toast.success(msg, { duration: 4000 });
              setOpenHistoricalModal(false);
              setHistResult(null);
              setHistStatusText("");
              queryClient.invalidateQueries();
              setTimeout(() => {
                window.location.reload();
              }, 1200);
            }
          }
        } catch (e) {
          // ignore transient poll error
        }
      }, 1500);
    } catch (err: any) {
      setIsHistSyncing(false);
      setHistStatusText("");
      toast.error(err.message, { duration: 8000 });
    }
  };
  const [bancadas, setBancadas] = useState<any[]>([]);
  const [version, setVersion] = useState<string>("v16.49.0 - " + (import.meta.env.VITE_APP_ENV_NAME || "Principal"));

  const [csvPath, setCsvPath] = useState<string>("C:\\Users\\User\\Downloads\\tecnicon\\Relatorio.csv");
  const { data: syncConfig } = useQuery({
    queryKey: ["sync_config"],
    queryFn: async () => {
      const response = await fetch("/api/config/csv_path");
      if (!response.ok) throw new Error("Erro ao buscar config de csv");
      return await response.json();
    },
  });

  useEffect(() => {
    if (syncConfig && syncConfig.csvPath) {
      setCsvPath(syncConfig.csvPath);
    }
  }, [syncConfig]);

  const updateCsvPathMutation = useMutation({
    mutationFn: async (pathValue: string) => {
      const response = await fetch("/api/config/csv_path", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvPath: pathValue })
      });
      if (!response.ok) throw new Error("Erro ao salvar config do CSV");
      return await response.json();
    },
    onSuccess: () => {
      toast.success("Caminho do CSV salvo com sucesso!");
    },
    onError: (err) => toast.error(err.message),
  });

  const [activeTab, setActiveTab] = useState("infra");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [validating, setValidating] = useState(false);

  const handleTabChange = (val: string) => {
    if (val === "users") {
      if (sessionStorage.getItem("usersTabVerified") === "true") {
        setActiveTab(val);
      } else {
        setAuthModalOpen(true);
      }
    } else {
      setActiveTab(val);
    }
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidating(true);
    try {
      const response = await fetch("/api/verify-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: adminUser, password: adminPass })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Credenciais inválidas");

      sessionStorage.setItem("usersTabVerified", "true");
      setAuthModalOpen(false);
      setActiveTab("users");
      toast.success("Acesso ao controle de usuários liberado.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    const user = localStorage.getItem("currentUser");
    const userRole = localStorage.getItem("userRole");
    const isTempAdmin = sessionStorage.getItem("tempAdmin") === "true";
    const isAdmin = isTempAdmin || userRole === "ADMIN" || (user && (user.toUpperCase() === "FABIO" || user.toUpperCase() === "ADMIN" || user.toUpperCase() === "ADM"));
    if (!isAdmin) {
      toast.error("Acesso restrito apenas para administradores.");
      navigate("/dashboard");
    }
  }, [navigate]);

  const { data: dbColumns = [], isLoading: columnsLoading } = useColumns();
  const { data: layoutConfig } = useLayoutConfig();
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>({});
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [initializedCols, setInitializedCols] = useState(false);

  const [meterSettings, setMeterSettings] = useState<any[]>([]);
  const [draggedMeterIdx, setDraggedMeterIdx] = useState<number | null>(null);

  const handleMeterDragStart = (idx: number) => setDraggedMeterIdx(idx);
  const handleMeterDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleMeterDrop = (targetIdx: number) => {
    if (draggedMeterIdx === null || draggedMeterIdx === targetIdx) return;
    const newArr = [...meterSettings];
    const draggedItem = newArr[draggedMeterIdx];
    newArr.splice(draggedMeterIdx, 1);
    newArr.splice(targetIdx, 0, draggedItem);
    setMeterSettings(newArr);
    setDraggedMeterIdx(null);
  };
  const { data: meterConfig, isLoading: isLoadingMeters } = useQuery({
    queryKey: ["meter_settings"],
    queryFn: async () => {
      const res = await fetch("/api/config/meter_settings");
      if (!res.ok) throw new Error("Erro ao buscar configurações de medidores");
      return await res.json();
    }
  });

  useEffect(() => {
    if (meterConfig) setMeterSettings(meterConfig);
  }, [meterConfig]);

  const saveMetersMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/config/meter_settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(meterSettings)
      });
      if (!res.ok) throw new Error("Erro ao salvar configuração dos medidores");
    },
    onSuccess: () => {
      toast.success("Configuração salva com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["meter_settings"] });
    }
  });

  const [avariasSettings, setAvariasSettings] = useState<any[]>([]);
  const { data: avariasConfig, isLoading: isLoadingAvarias } = useQuery({
    queryKey: ["avarias_config"],
    queryFn: async () => {
      const res = await fetch("/api/config/avarias");
      if (!res.ok) throw new Error("Erro ao buscar configurações de avarias");
      return await res.json();
    }
  });

  useEffect(() => {
    if (avariasConfig) setAvariasSettings(avariasConfig);
  }, [avariasConfig]);

  const saveAvariasMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/config/avarias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(avariasSettings)
      });
      if (!res.ok) throw new Error("Erro ao salvar configuração das avarias");
    },
    onSuccess: () => {
      toast.success("Configuração de avarias salva com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["avarias_config"] });
    },
    onError: (err) => {
      toast.error(`Falha ao salvar: ${err.message}. O backend foi reiniciado?`);
    }
  });

  useEffect(() => {
    if (dbColumns.length > 0 && !initializedCols) {
      const vis: Record<string, boolean> = {};
      if (layoutConfig?.visibleCols) {
        layoutConfig.visibleCols.forEach(k => vis[k] = true);
      } else {
        dbColumns.forEach(c => vis[c.key as string] = true);
      }
      setVisibleCols(vis);
      setColumnOrder(layoutConfig?.columnOrder || dbColumns.map(c => c.key));
      setInitializedCols(true);
    }
  }, [dbColumns, layoutConfig, initializedCols]);

  const orderedColumns = useMemo(() => {
    if (columnOrder.length === 0) return dbColumns;
    return [...dbColumns].sort((a, b) => {
      const idxA = columnOrder.indexOf(a.key as string);
      const idxB = columnOrder.indexOf(b.key as string);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  }, [dbColumns, columnOrder]);

  const saveLayoutMutation = useMutation({
    mutationFn: async () => {
      const visibleArray = Object.keys(visibleCols).filter(k => visibleCols[k]);
      const response = await fetch("/api/config/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibleCols: visibleArray, columnOrder }),
      });
      if (!response.ok) throw new Error("Erro ao salvar layout");
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["layout_config"] });
      toast.success("Layout salvo globalmente com sucesso!");
    },
    onError: (err) => toast.error(err.message),
  });

  const { data: configBancadas, isLoading: isLoadingBancadas } = useQuery({
    queryKey: ["config_bancadas"],
    queryFn: async () => {
      const response = await fetch("/api/config/bancadas");
      if (!response.ok) throw new Error("Erro ao buscar configurações das bancadas");
      return await response.json();
    },
  });

  useEffect(() => {
    if (configBancadas) {
      setBancadas(configBancadas);
    }
  }, [configBancadas]);

  const updateBancadasMutation = useMutation({
    mutationFn: async (newBancadas: any[]) => {
      const response = await fetch("/api/config/bancadas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newBancadas)
      });
      if (!response.ok) throw new Error("Erro ao salvar infraestrutura");
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["config_bancadas"] });
      toast.success("Infraestrutura salva com sucesso!");
    },
    onError: (err) => {
      toast.error(`Falha ao salvar: ${err.message}`);
    }
  });

  // Fetch Mapping
  const { data: config, isLoading: isLoadingConfig } = useQuery({
    queryKey: ["app_config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_config").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });

  const [labels, setLabels] = useState<Record<string, string>>({});

  // Sync internal state when config loads
  useEffect(() => {
    if (config?.column_labels) {
      setLabels(config.column_labels);
    }
  }, [config]);

  const updateLabelsMutation = useMutation({
    mutationFn: async (newLabels: Record<string, string>) => {
      const { error } = await supabase
        .from("app_config")
        .update({ column_labels: newLabels })
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app_config"] });
      toast.success("Mapeamento de colunas salvo com sucesso!");
    },
  });

  const syncNetworkMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/sync-network", {
        method: "POST",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Erro de conexão");
      }
      const data = await response.json();
      return data;
    },
    onSuccess: (data) => {
      const results = data.results;
      if (data.version) {

      }

      setBancadas((prev) =>
        prev.map((b) => {
          const res = results.find((r: any) => r.nome === b.nome);
          if (res) {
            return {
              ...b,
              status: res.status === "success" ? "online" : "offline",
            };
          }
          return b;
        })
      );

      let successCount = 0;
      let errorCount = 0;
      results.forEach((r: any) => {
        if (r.status === "success") successCount++;
        else errorCount++;
      });
      if (errorCount > 0) {
        toast.warning(`Sincronismo concluído: ${successCount} bancadas atualizadas, ${errorCount} com erro/offline.`);
      } else {
        toast.success(`Sincronismo concluído com sucesso! (Versão: ${data.version})`);
      }
    },
    onError: (err) => {
      toast.error(`Falha ao iniciar sincronismo: ${err.message}`);
    }
  });

  return (
    <AppLayout>
      <div className="flex-1 overflow-auto">
        <div className="mx-auto max-w-[1600px] space-y-6 p-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-gradient">Configurações do SaaS</h1>
                <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary font-mono text-xs">
                  {version}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Gerencie infraestrutura física (caminhos Access) e inteligência visual (exibição de dados).
              </p>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="bg-card-elevated">
              <TabsTrigger value="infra"><Cpu className="mr-2 h-3.5 w-3.5" />Infraestrutura</TabsTrigger>
              <TabsTrigger value="nomenclaturas"><Filter className="mr-2 h-3.5 w-3.5" />Filtro Dashboard</TabsTrigger>
              <TabsTrigger value="users"><Users className="mr-2 h-3.5 w-3.5" />Usuários</TabsTrigger>
              <TabsTrigger value="view"><Eye className="mr-2 h-3.5 w-3.5" />Visualização</TabsTrigger>
              <TabsTrigger value="dict"><BookOpen className="mr-2 h-3.5 w-3.5" />Dicionário</TabsTrigger>
              <TabsTrigger value="meters"><Settings2 className="mr-2 h-3.5 w-3.5" />Configuração Medidor</TabsTrigger>
              <TabsTrigger value="avarias" className="data-[state=active]:text-destructive data-[state=active]:border-destructive/50"><ShieldAlert className="mr-2 h-3.5 w-3.5" />Avarias</TabsTrigger>
              <TabsTrigger value="auditoria"><ScrollText className="mr-2 h-3.5 w-3.5" />Auditoria OPs</TabsTrigger>
              <TabsTrigger value="turnos"><Clock className="mr-2 h-3.5 w-3.5" />Turnos</TabsTrigger>
            </TabsList>

            {/* NOMENCLATURAS */}
            <TabsContent value="nomenclaturas" className="space-y-4">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Filter className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                      Filtro Dashboard (Nomenclaturas Válidas)
                    </h3>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Cadastre as regras de numeração de série que o sistema deve considerar como "Produção" oficial no Dashboard de Ensaios. Medidores que não baterem com as máscaras abaixo (ou não tiverem 12 caracteres) cairão na aba "Ensaios Diversos". O padrão de busca é o GLOB do SQLite.
                </p>

                <div className="rounded-md border border-border overflow-hidden bg-card/50">
                  <NomenclaturasTableContent />
                </div>
              </Card>
            </TabsContent>

            {/* USUÁRIOS */}
            <TabsContent value="users" className="space-y-4">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                      Controle de Acesso e Permissões
                    </h3>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Gerencie os privilégios de quem já acessou o sistema. Para novos usuários, basta que eles façam login pela primeira vez com a senha do Tecnicon.
                </p>

                <div className="rounded-md border border-border overflow-hidden bg-card/50">
                  <Table>
                    <TableHeader className="bg-muted/30">
                      <TableRow>
                        <TableHead>Usuário</TableHead>
                        <TableHead className="text-center">É Administrador?</TableHead>
                        <TableHead className="text-center">Pode Editar OPs?</TableHead>
                        <TableHead className="text-center w-[100px]">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <UsersTableContent />
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </TabsContent>

            {/* TURNOS */}
            <TabsContent value="turnos" className="space-y-4">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                      Configuração de Turnos (Dashboard)
                    </h3>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Gerencie os horários dos turnos de trabalho. As alterações feitas aqui afetarão a forma como o Dashboard classifica o histórico de produção. O histórico anterior será mantido com base nas datas de vigência das regras.
                </p>
                <TurnosTableContent />
              </Card>
            </TabsContent>

            {/* INFRAESTRUTURA */}
            <TabsContent value="infra" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Bancadas */}
                <Card className="gradient-card border-border p-6 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                        Nós de Bancada (Sincronismo)
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {isFabio && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-primary/40 text-primary hover:bg-primary/10 font-semibold gap-1.5 shadow-sm"
                          onClick={() => setOpenHistoricalModal(true)}
                          title="Importar ensaios anteriores selecionando mês, ano e bancada"
                        >
                          <History className="h-4 w-4" />
                          Sincronismo Histórico
                        </Button>
                      )}
                      <Button
                        size="sm"
                        className="gradient-primary text-primary-foreground font-semibold"
                        onClick={() => syncNetworkMutation.mutate()}
                        disabled={syncNetworkMutation.isPending}
                      >
                        {syncNetworkMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                        Sincronizar Arquivos da Rede
                      </Button>
                      <Button size="sm" variant="outline">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {isLoadingBancadas ? (
                      <div className="text-center text-muted-foreground p-4">Carregando infraestrutura...</div>
                    ) : bancadas.map((b, idx) => (
                      <div key={b.id} className="rounded-xl border border-border bg-background/40 p-4">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-[120px_1fr_1fr_auto]">
                          <div>
                            <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">Identificador</Label>
                            <p className="mt-1 text-sm font-semibold text-foreground">{b.nome}</p>
                            <Badge variant="outline" className={`mt-1 text-[9px] ${b.status === "online" ? "border-success/30 bg-success/10 text-success"
                                : b.status === "instavel" ? "border-warning/30 bg-warning/10 text-warning"
                                  : "border-muted/30 bg-muted/10 text-muted-foreground"
                              }`}>{b.status || "config"}</Badge>
                          </div>
                          <div>
                            <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">Caminho Origem (Rede)</Label>
                            <Input
                              className="mt-1 h-9 font-mono text-xs"
                              value={b.Origem || ""}
                              onChange={(e) => {
                                const newB = [...bancadas];
                                newB[idx].Origem = e.target.value;
                                setBancadas(newB);
                              }}
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">Caminho Destino (Local)</Label>
                            <Input
                              className="mt-1 h-9 font-mono text-xs"
                              value={b.destino || ""}
                              onChange={(e) => {
                                const newB = [...bancadas];
                                newB[idx].destino = e.target.value;
                                setBancadas(newB);
                              }}
                            />
                          </div>
                          <div className="flex items-end">
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Relacionamento + Salvar */}
                <div className="space-y-4">
                  <Card className="gradient-card border-border p-6 border-glow">
                    <div className="mb-3 flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">Relacionamento</h3>
                    </div>
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-primary">Chave Industrial Mestre</p>
                      <p className="mt-1 text-2xl font-bold text-foreground">ID Mark</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Esta chave é o único identificador usado pelo SaaS para cruzar o
                        Data com o Full Data em tempo real.
                      </p>
                    </div>
                    <div className="mt-3 rounded-lg border border-warning/30 bg-warning/5 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-warning">Chave Comercial</p>
                      <p className="mt-1 text-base font-semibold text-foreground">Meter Number ↔ SERIAL PRODUTO</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Cruza Data.Meter Number com Relatorio.csv.SERIAL PRODUTO.
                      </p>
                    </div>
                  </Card>

                  <Card className="gradient-card border-border p-6">
                    <Button
                      className="h-12 w-full gradient-primary text-primary-foreground shadow-glow"
                      onClick={() => updateBancadasMutation.mutate(bancadas)}
                      disabled={updateBancadasMutation.isPending}
                    >
                      {updateBancadasMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                      Salvar Infraestrutura
                    </Button>
                    <p className="mt-3 text-center text-[11px] uppercase tracking-widest text-muted-foreground">
                      Monitor em espera
                    </p>
                  </Card>

                  <Card className="gradient-card border-border p-6">
                    <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Caminho do Relatorio.csv
                    </Label>
                    <Input
                      className="mt-2 h-9 font-mono text-xs"
                      value={csvPath}
                      onChange={(e) => setCsvPath(e.target.value)}
                      onBlur={(e) => updateCsvPathMutation.mutate(e.target.value)}
                    />
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Watch automático (watchdog)</span>
                      <Switch defaultChecked />
                    </div>
                    <div className="mt-5">
                      <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        Intervalo de Auto-Sincronismo (segundos)
                      </Label>
                      <Input
                        type="number"
                        className="mt-2 h-9 font-mono text-xs w-32"
                        defaultValue={localStorage.getItem("auto_sync_interval") || "300"}
                        onChange={(e) => localStorage.setItem("auto_sync_interval", e.target.value)}
                      />
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Tempo para atualizar automaticamente todas as telas (padrão: 300 = 5 min).
                      </p>
                    </div>
                  </Card>
                </div>
              </div>
            </TabsContent>

            {/* VISUALIZAÇÃO */}
            <TabsContent value="view">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                      Colunas exibidas em Ensaios
                    </h3>
                  </div>
                  <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                    {Object.values(visibleCols).filter(Boolean).length} / {dbColumns.length} ativas
                  </Badge>
                </div>

                {(["ID", "Data", "Full Data", "Relatório"] as const).map((g) => (
                  <div key={g} className="mb-6">
                    <p className="mb-2 text-[10px] uppercase tracking-widest text-muted-foreground">{g}</p>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                      {orderedColumns.filter((c) => c.group === g).map((c) => (
                        <div key={c.key as string} className="flex items-center justify-between rounded-lg border border-border bg-background/40 p-3">
                          <div className="flex items-center gap-2">
                            <GripVertical className="h-3 w-3 text-muted-foreground" />
                            <span className="text-sm text-foreground">{labels[c.key as string] || c.label}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">{c.key as string}</span>
                          </div>
                          <Switch
                            checked={visibleCols[c.key as string] || false}
                            onCheckedChange={(v) =>
                              setVisibleCols((p) => ({ ...p, [c.key as string]: v }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <Button
                  className="w-full gradient-primary text-primary-foreground shadow-glow"
                  onClick={() => saveLayoutMutation.mutate()}
                  disabled={saveLayoutMutation.isPending}
                >
                  {saveLayoutMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  {saveLayoutMutation.isPending ? "Salvando..." : "Salvar visualização global"}
                </Button>
              </Card>
            </TabsContent>
            {/* DICIONÁRIO DE DADOS */}
            <TabsContent value="dict">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                      Dicionário de Nomes (Original ↔ Visível)
                    </h3>
                  </div>
                  <Button
                    size="sm"
                    className="gradient-primary text-primary-foreground"
                    onClick={() => updateLabelsMutation.mutate(labels)}
                    disabled={updateLabelsMutation.isPending}
                  >
                    {updateLabelsMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Salvar Dicionário
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {dbColumns.map((col) => (
                    <div key={col.key as string} className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/40 p-3">
                      <Label className="text-[10px] uppercase tracking-widest text-muted-foreground">Nome no Banco (Original)</Label>
                      <code className="text-xs font-mono text-primary">{col.key as string}</code>

                      <Label className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">Nome de Exibição (Dashboard)</Label>
                      <Input
                        className="h-8 text-sm"
                        placeholder={col.label}
                        value={labels[col.key as string] || ""}
                        onChange={(e) => setLabels(p => ({ ...p, [col.key as string]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>
            {/* CONFIGURAÇÃO MEDIDOR */}
            <TabsContent value="meters">
              <Card className="gradient-card border-border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Settings2 className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                      Configuração de Variáveis por Modelo de Medidor
                    </h3>
                  </div>
                  <Button
                    size="sm"
                    className="gradient-primary text-primary-foreground"
                    onClick={() => saveMetersMutation.mutate()}
                    disabled={saveMetersMutation.isPending}
                  >
                    {saveMetersMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Salvar Configurações
                  </Button>
                </div>

                <div className="rounded-xl border border-border bg-background/40 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-card/95">
                      <TableRow className="border-border">
                        <TableHead className="font-semibold px-4 py-3">Modelo</TableHead>
                        <TableHead className="font-semibold px-4 py-3 text-center">Medidores / Pallet</TableHead>
                        <TableHead className="font-semibold px-4 py-3 text-center">Tempo de Ensaio (min)</TableHead>
                        <TableHead className="font-semibold px-4 py-3 text-center">Tempo de Setup (min)</TableHead>
                        <TableHead className="font-semibold px-4 py-3 text-center w-[60px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingMeters ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Carregando...</TableCell>
                        </TableRow>
                      ) : (
                        meterSettings.map((row, idx) => (
                          <TableRow
                            key={idx}
                            className={`border-border hover:bg-muted/30 ${draggedMeterIdx === idx ? "opacity-50" : ""}`}
                            draggable
                            onDragStart={() => handleMeterDragStart(idx)}
                            onDragOver={handleMeterDragOver}
                            onDrop={() => handleMeterDrop(idx)}
                          >
                            <TableCell className="px-4 py-2 bg-muted/10">
                              <div className="flex items-center gap-2">
                                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab active:cursor-grabbing shrink-0" />
                                <Input
                                  className="h-9 w-full bg-background/50 font-semibold min-w-[80px]"
                                  placeholder="Modelo"
                                  value={row.modelo}
                                  onChange={(e) => {
                                    const newArr = [...meterSettings];
                                    newArr[idx].modelo = e.target.value;
                                    setMeterSettings(newArr);
                                  }}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-2">
                              <Input
                                className="h-9 w-full bg-background/50 text-center mx-auto max-w-[120px]"
                                placeholder="Ex: 80"
                                value={row.medidoresPorPallet}
                                onChange={(e) => {
                                  const newArr = [...meterSettings];
                                  newArr[idx].medidoresPorPallet = e.target.value;
                                  setMeterSettings(newArr);
                                }}
                              />
                            </TableCell>
                            <TableCell className="px-4 py-2">
                              <Input
                                className="h-9 w-full bg-background/50 text-center mx-auto max-w-[120px]"
                                placeholder="Ex: 15"
                                value={row.tempoEnsaio}
                                onChange={(e) => {
                                  const newArr = [...meterSettings];
                                  newArr[idx].tempoEnsaio = e.target.value;
                                  setMeterSettings(newArr);
                                }}
                              />
                            </TableCell>
                            <TableCell className="px-4 py-2">
                              <Input
                                className="h-9 w-full bg-background/50 text-center mx-auto max-w-[120px]"
                                placeholder="Ex: 5"
                                value={row.tempoSetup}
                                onChange={(e) => {
                                  const newArr = [...meterSettings];
                                  newArr[idx].tempoSetup = e.target.value;
                                  setMeterSettings(newArr);
                                }}
                              />
                            </TableCell>
                            <TableCell className="px-4 py-2 text-center">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                                onClick={() => {
                                  const newArr = meterSettings.filter((_, i) => i !== idx);
                                  setMeterSettings(newArr);
                                }}
                                title="Remover modelo"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  <div className="p-4 border-t border-border bg-muted/5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-dashed border-2 hover:border-primary/50 text-muted-foreground hover:text-primary transition-colors"
                      onClick={() => {
                        setMeterSettings([...meterSettings, { modelo: "", medidoresPorPallet: "", tempoEnsaio: "", tempoSetup: "" }]);
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Adicionar Novo Modelo
                    </Button>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* AVARIAS */}
            <TabsContent value="avarias">
              <Card className="gradient-card border-border p-6 border-destructive/20">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-destructive" />
                    <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                      Cadastro de Avarias
                    </h3>
                  </div>
                  <Button
                    className="gradient-primary text-primary-foreground font-semibold shadow-glow"
                    onClick={() => saveAvariasMutation.mutate()}
                    disabled={saveAvariasMutation.isPending}
                  >
                    {saveAvariasMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Salvar Avarias
                  </Button>
                </div>

                <p className="text-sm text-muted-foreground mb-6">
                  Cadastre os Setores e os Códigos de Setor. Estes dados aparecerão como opções estruturadas no momento em que um usuário marcar um medidor como avariado em uma Ordem de Produção.
                </p>

                <div className="rounded-md border border-border overflow-hidden bg-card/50">
                  <Table>
                    <TableHeader className="bg-muted/30">
                      <TableRow>
                        <TableHead className="w-[200px]">Setor</TableHead>
                        <TableHead>Código do Setor</TableHead>
                        <TableHead className="w-[80px] text-center">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingAvarias ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground p-8">
                            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                            Carregando cadastro...
                          </TableCell>
                        </TableRow>
                      ) : avariasSettings.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground p-8">
                            Nenhum código de avaria cadastrado. Clique em Adicionar Novo Código.
                          </TableCell>
                        </TableRow>
                      ) : (
                        avariasSettings.map((row, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="px-4 py-2 bg-muted/5 border-r border-border/50">
                              <Input
                                className="h-9 w-full bg-background/50 font-semibold"
                                placeholder="Ex: Montagem"
                                value={row.setor}
                                onChange={(e) => {
                                  const newArr = [...avariasSettings];
                                  newArr[idx].setor = e.target.value;
                                  setAvariasSettings(newArr);
                                }}
                              />
                            </TableCell>
                            <TableCell className="px-4 py-2">
                              <Input
                                className="h-9 w-full bg-background/50"
                                placeholder="Ex: C01"
                                value={row.codigo}
                                onChange={(e) => {
                                  const newArr = [...avariasSettings];
                                  newArr[idx].codigo = e.target.value;
                                  setAvariasSettings(newArr);
                                }}
                              />
                            </TableCell>
                            <TableCell className="px-4 py-2 text-center">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                                onClick={() => {
                                  const newArr = avariasSettings.filter((_, i) => i !== idx);
                                  setAvariasSettings(newArr);
                                }}
                                title="Remover linha"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  <div className="p-4 border-t border-border bg-muted/5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-dashed border-2 hover:border-destructive/50 text-muted-foreground hover:text-destructive transition-colors"
                      onClick={() => {
                        setAvariasSettings([...avariasSettings, { setor: "", codigo: "" }]);
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Adicionar Novo Código
                    </Button>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* AUDITORIA */}
            <TabsContent value="auditoria">
              <Card className="gradient-card border-border p-6 shadow-glow">
                <div className="mb-6 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ScrollText className="h-5 w-5 text-primary" />
                    <div>
                      <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                        Briefing de Auditoria (OPs Fechadas)
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Histórico de modificações em OPs que já estavam fechadas, liberadas mediante senha de supervisor.
                      </p>
                    </div>
                  </div>
                </div>

                <AuditoriaTableContent />
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={authModalOpen} onOpenChange={(open) => {
        if (open) { setAdminUser(""); setAdminPass(""); }
        setAuthModalOpen(open);
      }}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Autenticação Necessária
            </DialogTitle>
            <DialogDescription>
              O gerenciamento de usuários é restrito. Insira credenciais de Administrador para acessar esta aba.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdminAuth} className="space-y-4 py-4" autoComplete="off">
            <div className="space-y-2">
              <Label htmlFor="tab-admin-user">Usuário Administrador</Label>
              <Input
                id="tab-admin-user"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value.toUpperCase())}
                placeholder="Ex: ADM"
                className="bg-background/50"
                autoComplete="off"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tab-admin-pass">Senha</Label>
              <Input
                id="tab-admin-pass"
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                className="bg-background/50"
                autoComplete="new-password"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAuthModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={validating} className="gradient-primary">
                {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {validating ? "Validando..." : "Acessar Aba"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Sincronismo Histórico - Exclusivo FABIO */}
      {isFabio && (
        <Dialog open={openHistoricalModal} onOpenChange={(open) => { if (!isHistSyncing) { setOpenHistoricalModal(open); if (!open && histResult) { window.location.reload(); } } }}>
          <DialogContent className="max-w-lg bg-card border-border">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-primary" />
                  <DialogTitle className="text-lg font-bold text-foreground">
                    Sincronismo Histórico de Bancada
                  </DialogTitle>
                </div>
                <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary font-mono text-[10px]">
                  Exclusivo: FABIO
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                Sincronização diferencial de alta performance: compara os ensaios do mês selecionado com a base do SaaS,
                incluindo apenas novos registros e atualizando somente os dados que foram modificados.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Bancada Alvo</Label>
                <Select value={histBancada} onValueChange={setHistBancada} disabled={isHistSyncing}>
                  <SelectTrigger className="h-10 bg-background/50">
                    <SelectValue placeholder="Selecione a bancada" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as Bancadas</SelectItem>
                    {bancadas.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">Mês do Ensaio</Label>
                  <Select value={histMonth} onValueChange={setHistMonth} disabled={isHistSyncing}>
                    <SelectTrigger className="h-10 bg-background/50">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="01">01 - Janeiro</SelectItem>
                      <SelectItem value="02">02 - Fevereiro</SelectItem>
                      <SelectItem value="03">03 - Março</SelectItem>
                      <SelectItem value="04">04 - Abril</SelectItem>
                      <SelectItem value="05">05 - Maio</SelectItem>
                      <SelectItem value="06">06 - Junho</SelectItem>
                      <SelectItem value="07">07 - Julho</SelectItem>
                      <SelectItem value="08">08 - Agosto</SelectItem>
                      <SelectItem value="09">09 - Setembro</SelectItem>
                      <SelectItem value="10">10 - Outubro</SelectItem>
                      <SelectItem value="11">11 - Novembro</SelectItem>
                      <SelectItem value="12">12 - Dezembro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">Ano do Ensaio</Label>
                  <Select value={histYear} onValueChange={setHistYear} disabled={isHistSyncing}>
                    <SelectTrigger className="h-10 bg-background/50">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2027">2027</SelectItem>
                      <SelectItem value="2026">2026</SelectItem>
                      <SelectItem value="2025">2025</SelectItem>
                      <SelectItem value="2024">2024</SelectItem>
                      <SelectItem value="2023">2023</SelectItem>
                      <SelectItem value="2022">2022</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-background/40 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-foreground">Forçar Releitura Completa</p>
                    <p className="text-[11px] text-muted-foreground">
                      Sobrescreve e relê mesmo tabelas já marcadas como sincronizadas.
                    </p>
                  </div>
                  <Switch
                    checked={histForce}
                    onCheckedChange={setHistForce}
                    disabled={isHistSyncing}
                  />
                </div>
              </div>

              {isHistSyncing && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 flex items-center gap-3 animate-pulse">
                  <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />
                  <div className="text-xs text-foreground font-medium">
                    {histStatusText || "Comparando e sincronizando registros..."}
                  </div>
                </div>
              )}

              {histResult && (
                <div className="rounded-xl border border-success/30 bg-success/5 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-success font-semibold text-xs">
                    <CheckCircle2 className="h-4 w-4" />
                    Sincronização Diferencial Concluída ({histResult.period})
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {histResult.summary || "Base atualizada com sucesso!"}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-lg bg-background/60 p-2.5 border border-border">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Novos Incluídos</p>
                      <p className="text-lg font-bold text-success">+{histResult.inserted ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-background/60 p-2.5 border border-border">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Modificados</p>
                      <p className="text-lg font-bold text-warning">{histResult.modified ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-background/60 p-2.5 border border-border">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Inalterados</p>
                      <p className="text-lg font-bold text-muted-foreground">{histResult.unchanged ?? 0}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              {histResult ? (
                <Button
                  className="gradient-primary text-primary-foreground font-semibold px-6 shadow-md hover:opacity-90"
                  onClick={() => {
                    setOpenHistoricalModal(false);
                    setHistResult(null);
                    setHistStatusText("");
                    window.location.reload();
                  }}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Concluir e Atualizar Tela
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOpenHistoricalModal(false);
                      setHistStatusText("");
                    }}
                    disabled={isHistSyncing}
                  >
                    Cancelar
                  </Button>
                  <Button
                    className="gradient-primary text-primary-foreground font-semibold"
                    onClick={startHistoricalSync}
                    disabled={isHistSyncing}
                  >
                    {isHistSyncing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sincronizando...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Iniciar Importação
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </AppLayout>
  );
}
