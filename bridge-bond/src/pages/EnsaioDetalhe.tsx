import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Database, Activity, FileText, Link2, Loader2, BarChart } from "lucide-react";
import { type GlobalUniaoRow } from "@/lib/mockData";
import { useColumns } from "@/hooks/useGlobalUniao";
import { TempoPadraoCell, TempoRealCell, EtapasBarGraphCell } from "@/components/EtapasCells";
import { useLanguage } from "@/i18n/LanguageContext";
import { translateStatus } from "@/i18n/translations";
import {
  Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine,
} from "recharts";

export default function EnsaioDetalhe() {
  const { language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const compositeId = decodeURIComponent(id || "");
  const { data: dbColumns = [] } = useColumns();

  const { data: row, isLoading, error } = useQuery({
    queryKey: ["ensaio", compositeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("global_uniao")
        .select("*")
        .eq("composite_id", compositeId)
        .single();
      
      if (error) throw error;
      return data as GlobalUniaoRow;
    },
    enabled: !!compositeId,
  });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex h-[80vh] items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>{language === 'en' ? "Loading test details..." : "Carregando detalhes do ensaio..."}</span>
        </div>
      </AppLayout>
    );
  }

  if (error || !row) {
    return (
      <AppLayout>
        <div className="flex h-[80vh] flex-col items-center justify-center gap-4 text-muted-foreground">
          <p>{language === 'en' ? "An error occurred while loading data or test does not exist." : "Ocorreu um erro ao carregar os dados ou o ensaio não existe."}</p>
          <Button onClick={() => navigate("/ensaios")}>{language === 'en' ? "Back to Tests" : "Voltar aos Ensaios"}</Button>
        </div>
      </AppLayout>
    );
  }

  const vazaoChart = Array.from({ length: 30 }, (_, i) => ({
    t: i,
    vazao: (row.fd_qn || 0) + Math.sin(i / 3) * 80 + (Math.random() - 0.5) * 30,
    deltaP: (row.fd_perda_carga || 0) * 1000 + Math.cos(i / 4) * 30,
  }));

  const groupedCols = (group: "Data" | "Full Data" | "Relatório") =>
    dbColumns.filter((c) => c.group === group);

  const renderField = (label: string, value: any, mono = false) => (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-background/40 p-3">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className={`text-sm text-foreground ${mono ? "font-mono text-primary" : ""}`}>
        {value === null || value === undefined || value === "" ? "—" : String(value)}
      </span>
    </div>
  );

  return (
    <AppLayout>
      <div className="mx-auto max-w-[1600px] space-y-6 p-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/ensaios")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {language === 'en' ? "Test " : "Ensaio "}<span className="font-mono text-primary">#{row.id_mark}</span>
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {language === 'en' ? "Series " : "Série "}{row.data_serie} · {row.bancada_id} · {new Date(row.data_save_time).toLocaleString(language === 'en' ? "en-US" : "pt-BR")}
            </p>
          </div>
          <Badge variant="outline" className={
            row.data_resultado === "Aprovado" || row.data_resultado === "OK" ? "border-success/40 bg-success/10 text-success"
            : row.data_resultado === "Reprovado" || row.data_resultado === "NK" ? "border-destructive/40 bg-destructive/10 text-destructive"
            : "border-warning/40 bg-warning/10 text-warning"
          }>
            {translateStatus(row.data_resultado, language)}
          </Badge>
        </div>

        {/* Composite ID destaque */}
        <Card className="gradient-card border-border p-4 border-glow">
          <div className="flex items-center gap-3">
            <Link2 className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Chave de correlação · composite_id
              </p>
              <p className="font-mono text-base font-semibold text-primary">{row.composite_id}</p>
            </div>
            <div className="hidden gap-6 md:flex">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">ID Mark (técnico)</p>
                <p className="font-mono text-sm text-foreground">{row.id_mark}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Meter ↔ Serial (industrial)</p>
                <p className="font-mono text-sm text-foreground">{row.rel_lote_produto}</p>
              </div>
            </div>
          </div>
        </Card>

        <Tabs defaultValue="data">
          <TabsList className="bg-card-elevated">
            <TabsTrigger value="data"><Database className="mr-2 h-3.5 w-3.5" />Data</TabsTrigger>
            <TabsTrigger value="fulldata"><Activity className="mr-2 h-3.5 w-3.5" />Full Data</TabsTrigger>
            <TabsTrigger value="relatorio"><FileText className="mr-2 h-3.5 w-3.5" />Relatório</TabsTrigger>
            <TabsTrigger value="tempos"><BarChart className="mr-2 h-3.5 w-3.5" />Tempos e Etapas</TabsTrigger>
          </TabsList>

          <TabsContent value="tempos" className="space-y-4">
            <Card className="gradient-card border-border p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-primary">Análise de Produtividade</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/40 p-4">
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Tempo Padrão (Modelo)</span>
                  <div className="text-xl"><TempoPadraoCell row={row} /></div>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/40 p-4">
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Tempo Real (Execução)</span>
                  <div className="text-xl"><TempoRealCell row={row} /></div>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background/40 p-4">
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Proporção e Etapas</span>
                  <div className="pt-2"><EtapasBarGraphCell row={row} /></div>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="data">
            <Card className="gradient-card border-border p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-primary">Tabela Data (Access)</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {groupedCols("Data").map((c) =>
                  renderField(c.label, (row as any)[c.key], c.key === "data_serie" || c.key === "data_meter_number")
                )}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="fulldata" className="space-y-4">
            <Card className="gradient-card border-border p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-accent">Curva de vazão (raw_payload minerado)</h3>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={vazaoChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="t" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card-elevated))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <ReferenceLine y={row.fd_qn} stroke="hsl(var(--accent))" strokeDasharray="4 4" label={{ value: "Qn", fill: "hsl(var(--accent))", fontSize: 10 }} />
                  <Line type="monotone" dataKey="vazao" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="deltaP" stroke="hsl(var(--warning))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
            <Card className="gradient-card border-border p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-accent">Tabela Full Data (alta densidade)</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {groupedCols("Full Data").map((c) => renderField(c.label, (row as any)[c.key]))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="relatorio">
            <Card className="gradient-card border-border p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-warning">Relatorio.csv (histórico comercial)</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {groupedCols("Relatório").map((c) => renderField(c.label, (row as any)[c.key], c.key === "rel_lote_produto"))}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
