import re

with open('src/pages/Dashboard.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add imports
imports_target = """import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";"""
imports_replace = """import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Edit2, Save, X } from "lucide-react";"""
content = content.replace(imports_target, imports_replace)

# 2. Add queries and OEE calculations in Dashboard component
comp_start = """export default function Dashboard() {
  const [bancadaFilter, setBancadaFilter] = useState("all");"""
comp_start_replace = """export default function Dashboard() {
  const queryClient = useQueryClient();
  const [bancadaFilter, setBancadaFilter] = useState("all");"""
content = content.replace(comp_start, comp_start_replace)

hooks_target = """  const { data, isLoading } = useQuery({
    queryKey: ["dashboard_stats", bancadaFilter, modeloFilter, periodType, timeRef, activeTab],
    queryFn: async () => {
      const params = new URLSearchParams({ bancadaFilter, modeloFilter, periodType, timeRef, tab: activeTab });
      const res = await fetch(`/api/dashboard/stats?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar stats do dashboard");
      return res.json();
    },
  });

  const kpis = data?.kpis || { total: 0, final_ok: 0, final_nk: 0, error_ok: 0, error_nk: 0, wme_ok: 0, wme_nk: 0, total_embalado: 0 };
  const timeline = data?.timeline || [];"""
hooks_replace = """  const { data, isLoading } = useQuery({
    queryKey: ["dashboard_stats", bancadaFilter, modeloFilter, periodType, timeRef, activeTab],
    queryFn: async () => {
      const params = new URLSearchParams({ bancadaFilter, modeloFilter, periodType, timeRef, tab: activeTab });
      const res = await fetch(`/api/dashboard/stats?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar stats do dashboard");
      return res.json();
    },
  });

  const [editOperadores, setEditOperadores] = useState(false);
  const [operadoresTemp, setOperadoresTemp] = useState("1");
  const todayStr = new Date().toLocaleDateString('pt-BR');

  const { data: opData } = useQuery({
    queryKey: ["operadores_dia", todayStr],
    queryFn: async () => {
      const res = await fetch(`/api/operadores?date=${todayStr}`);
      if (!res.ok) return { quantidade: null };
      return res.json();
    }
  });

  const { data: appConfig } = useQuery({
    queryKey: ["app_config_oee"],
    queryFn: async () => {
      const { data, error } = await supabase.table("app_config").select("*").eq("id", 1).single();
      if (error) return null;
      return data;
    }
  });

  const saveOperadores = useMutation({
    mutationFn: async (val: string) => {
      await fetch('/api/operadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: todayStr, quantidade: parseInt(val) || 1 })
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["operadores_dia", todayStr] });
      setEditOperadores(false);
      toast.success("Quantidade de operadores salva!");
    }
  });

  const kpis = data?.kpis || { total: 0, final_ok: 0, final_nk: 0, error_ok: 0, error_nk: 0, wme_ok: 0, wme_nk: 0, total_embalado: 0 };
  const timeline = data?.timeline || [];
  const models_count = data?.models_count || [];
  const active_bancadas = data?.perfBancadas?.length || 1;
  const operadores = opData?.quantidade ?? active_bancadas;
  
  // Calcula OEE
  let elapsed_hours = 0;
  let active_hours = timeline.length;
  if (active_hours > 0) {
    const minH = Number(timeline[0].label);
    const maxH = Number(timeline[active_hours - 1].label);
    elapsed_hours = (maxH - minH + 1);
  }
  
  const meterSettings = appConfig?.meter_settings || [];
  let totalIdealTimeMinutes = 0;
  
  models_count.forEach((mc: any) => {
     // find setting that matches model
     const setting = meterSettings.find((m: any) => String(mc.modelo).toUpperCase().includes(String(m.modelo).toUpperCase()));
     if (setting && setting.medidoresPorPallet && (setting.tempoEnsaio || setting.tempoSetup)) {
        const tEnsaio = Number(setting.tempoEnsaio) || 0;
        const tSetup = Number(setting.tempoSetup) || 0;
        const porPallet = Number(setting.medidoresPorPallet) || 1;
        const ideal_cycle = (tEnsaio + tSetup) / porPallet;
        totalIdealTimeMinutes += (mc.count * ideal_cycle);
     }
  });

  const plannedTimeMinutes = elapsed_hours * 60 * operadores;
  const operatingTimeMinutes = active_hours * 60 * operadores;

  let availability = 0;
  let performance = 0;
  let quality = 0;
  let oee = 0;

  if (plannedTimeMinutes > 0) {
     availability = operatingTimeMinutes / plannedTimeMinutes;
  }
  if (operatingTimeMinutes > 0) {
     performance = totalIdealTimeMinutes / operatingTimeMinutes;
  }
  if (kpis.total > 0) {
     quality = kpis.final_ok / kpis.total;
  }
  
  oee = availability * performance * quality;

  // Cap values at 100% (1.0)
  availability = Math.min(1.0, availability);
  performance = Math.min(1.0, performance);
  oee = Math.min(1.0, oee);"""
content = content.replace(hooks_target, hooks_replace)

# 3. Add Top Right Operadores UI and KPI OEE row
kpi_section_target = """            <div className="flex flex-wrap items-center gap-3">
              <Select value={periodType} onValueChange={setPeriodType}>
                <SelectTrigger className="w-[140px] h-9 bg-background/50 backdrop-blur-sm border-border shadow-sm">
                  <SelectValue placeholder="Período" />"""
kpi_section_replace = """            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-secondary/50 rounded-lg p-1.5 px-3 border border-border shadow-sm">
                <span className="text-xs font-semibold text-muted-foreground mr-1">Operadores ({todayStr}):</span>
                {editOperadores ? (
                  <div className="flex items-center gap-1">
                    <Input className="h-7 w-16 text-center" value={operadoresTemp} onChange={e => setOperadoresTemp(e.target.value)} type="number" />
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-success" onClick={() => saveOperadores.mutate(operadoresTemp)}><Save className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setEditOperadores(false)}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-primary">{operadores}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={() => { setOperadoresTemp(String(operadores)); setEditOperadores(true); }}><Edit2 className="h-3 w-3" /></Button>
                  </div>
                )}
              </div>

              <Select value={periodType} onValueChange={setPeriodType}>
                <SelectTrigger className="w-[140px] h-9 bg-background/50 backdrop-blur-sm border-border shadow-sm">
                  <SelectValue placeholder="Período" />"""
content = content.replace(kpi_section_target, kpi_section_replace)

# 4. Replace regular KPIs with OEE KPI row
kpis_cards_target = """          {/* KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Ensaios Totais</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.total}</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-primary`}>
                  <Database className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Aprovação (Final)</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.final_ok}</p>
                  <p className="mt-1 text-xs font-medium text-success">{finalRate}% de sucesso</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-success`}>
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Reprovação (Error)</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.error_nk}</p>
                  <p className="mt-1 text-xs font-medium text-destructive">{(100 - parseFloat(errorRate)).toFixed(1)}% falhas</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-destructive`}>
                  <XCircle className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Reprovação (WME)</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.wme_nk}</p>
                  <p className="mt-1 text-xs font-medium text-destructive">{(100 - parseFloat(wmeRate)).toFixed(1)}% falhas</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-destructive`}>
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Total Embalado</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.total_embalado}</p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">Pronto para expedição</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-primary`}>
                  <Package className="h-5 w-5" />
                </div>
              </div>
            </Card>
          </div>"""
kpis_cards_replace = """          {/* KPIs Principais e OEE */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5 lg:col-span-2 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">OEE Global</p>
                  <div className="flex items-end gap-3 mt-1">
                    <p className="text-5xl font-bold tracking-tight text-primary">{(oee * 100).toFixed(1)}<span className="text-2xl">%</span></p>
                  </div>
                </div>
                <div className={`rounded-full border-4 border-primary/20 bg-secondary p-3 text-primary`}>
                  <Activity className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-4 flex gap-4 text-xs font-medium text-muted-foreground bg-black/20 p-2 rounded-md">
                <div>Uptime: <span className="text-foreground">{active_hours}h</span></div>
                <div>Esperado: <span className="text-foreground">{elapsed_hours}h</span></div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Disponibilidade</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{(availability * 100).toFixed(1)}%</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-blue-400`}>
                  <Clock className="h-5 w-5" />
                </div>
              </div>
            </Card>
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Performance</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{(performance * 100).toFixed(1)}%</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-orange-400`}>
                  <Settings2 className="h-5 w-5" />
                </div>
              </div>
            </Card>
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Qualidade</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{(quality * 100).toFixed(1)}%</p>
                  <p className="mt-1 text-[10px] text-success">{kpis.final_ok} OK / {kpis.final_nk} NK</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-success`}>
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>
            </Card>
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Totais / Emb.</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{kpis.total}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{kpis.total_embalado} embalados</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-primary`}>
                  <Database className="h-4 w-4" />
                </div>
              </div>
            </Card>
          </div>"""
# Note: Clock, Settings2 need to be imported. Let's add them to the imports replace.
imports_replace2 = """import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Edit2, Save, X, Clock, Settings2 } from "lucide-react";"""

content = content.replace(imports_replace, imports_replace2)
content = content.replace(kpis_cards_target, kpis_cards_replace)

with open('src/pages/Dashboard.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Dashboard.tsx patched for OEE")
