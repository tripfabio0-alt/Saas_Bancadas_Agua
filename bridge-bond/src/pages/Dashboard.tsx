import { useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, XCircle, AlertTriangle, Database, PieChart as PieChartIcon, Package } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { useLanguage } from "@/i18n/LanguageContext";

const COLORS = {
  OK: "hsl(var(--primary))",
  NK: "hsl(var(--destructive))",
};

import React from 'react';

class ErrorBoundary extends React.Component<any, { hasError: boolean, error: any }> {
  constructor(props: any) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error: any) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-destructive">
          <h1>Erro no Dashboard:</h1>
          <pre>{this.state.error?.toString()}</pre>
          <pre>{this.state.error?.stack}</pre>
        </div>
      );
    }
    return this.props.children; 
  }
}

export default function Dashboard() {
  return (
    <ErrorBoundary>
      <DashboardContent />
    </ErrorBoundary>
  );
}

function DashboardContent() {
  const { t, language } = useLanguage();
  const [bancadaFilter, setBancadaFilter] = useState("all");

  const [modeloFilter, setModeloFilter] = useState("all");
  const [periodType, setPeriodType] = useState("tudo");
  const [localBancadaFilter, setLocalBancadaFilter] = useState("all");
  const [debugData, setDebugData] = useState<any>(null);

  useEffect(() => {
    fetch('/api/debug-db').then(r => r.json()).then(setDebugData).catch(console.error);
  }, []);

  const [timeRef, setTimeRef] = useState("fim");
  const [hoveredData, setHoveredData] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard_stats", bancadaFilter, modeloFilter, periodType, timeRef],
    queryFn: async () => {
      const params = new URLSearchParams({ bancadaFilter, modeloFilter, periodType, timeRef });
      const res = await fetch(`/api/dashboard/stats?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar stats do dashboard");
      return res.json();
    },
  });

  const kpis = data?.kpis || { total: 0, final_ok: 0, final_nk: 0, error_ok: 0, error_nk: 0, wme_ok: 0, wme_nk: 0, total_embalado: 0 };
  const timeline = data?.timeline || [];
  const embalagemTimeline = data?.embalagemTimeline || [];
  const perfBancadas = (data?.perfBancadas || []).slice().sort((a: any, b: any) => String(a.bancada).localeCompare(String(b.bancada)));

  const activeKpis = hoveredData ? {
    total: (hoveredData.aprovados || 0) + (hoveredData.reprovados || 0),
    final_ok: hoveredData.aprovados || 0,
    final_nk: hoveredData.reprovados || 0,
    error_ok: hoveredData.error_ok || 0,
    error_nk: hoveredData.error_nk || 0,
    wme_ok: hoveredData.wme_ok || 0,
    wme_nk: hoveredData.wme_nk || 0
  } : kpis;

  const finalRate = activeKpis.total > 0 ? ((activeKpis.final_ok / activeKpis.total) * 100).toFixed(1) : "0.0";
  const errorRate = (activeKpis.error_ok + activeKpis.error_nk) > 0 ? ((activeKpis.error_ok / (activeKpis.error_ok + activeKpis.error_nk)) * 100).toFixed(1) : "0.0";
  const wmeRate = (activeKpis.wme_ok + activeKpis.wme_nk) > 0 ? ((activeKpis.wme_ok / (activeKpis.wme_ok + activeKpis.wme_nk)) * 100).toFixed(1) : "0.0";

  const finalData = [
    { name: "OK", value: activeKpis.final_ok },
    { name: "NK", value: activeKpis.final_nk },
  ];
  const errorData = [
    { name: "OK", value: activeKpis.error_ok },
    { name: "NK", value: activeKpis.error_nk },
  ];
  const wmeData = [
    { name: "OK", value: activeKpis.wme_ok },
    { name: "NK", value: activeKpis.wme_nk },
  ];

  const renderDonut = (title: string, pieData: any[]) => {
    const total = pieData.reduce((acc, curr) => acc + curr.value, 0);
    if (total === 0) return (
      <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-xs">
        {language === 'en' ? "No data" : "Sem dados"}
      </div>
    );
    return (
      <div className="flex flex-col items-center">
        <h4 className="text-xs font-semibold text-muted-foreground mb-2">{title}</h4>
        <ResponsiveContainer width="100%" height={160}>
          <PieChart>
            <Pie 
              data={pieData} 
              innerRadius={35} 
              outerRadius={55} 
              paddingAngle={2} 
              dataKey="value" 
              stroke="none"
              isAnimationActive={false}
              cx="40%"
            >
              {pieData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.name === "OK" ? COLORS.OK : COLORS.NK} />
              ))}
            </Pie>
            <Tooltip 
              formatter={(value: any, name: any, props: any) => {
                const pct = total > 0 ? ((Number(value) / total) * 100).toFixed(1) : "0.0";
                return [`${value} (${pct}%)`, name];
              }}
              contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#f8fafc" }} 
              itemStyle={{ color: "#f8fafc" }}
            />
            <Legend 
              layout="vertical"
              verticalAlign="middle"
              align="right"
              formatter={(value, entry, index) => {
                const d = pieData[index];
                const pct = total > 0 ? ((d.value / total) * 100).toFixed(1) : "0.0";
                return `${value} (${pct}%)`;
              }}
              iconType="circle" wrapperStyle={{ fontSize: '10px' }} 
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <AppLayout>
      <div className="flex-1 overflow-auto">
        <div className="mx-auto max-w-[1600px] space-y-6 p-6">
          {/* Header & Filters */}
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-gradient">Dashboard</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {language === 'en' ? "Production and Meter Quality Metrics" : "Métricas de Produção e Qualidade de Medidores"}
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <RadioGroup value={periodType} onValueChange={setPeriodType} className="flex items-center space-x-2 mr-4 bg-background/50 p-1.5 rounded-lg border border-border">
                <div className="flex items-center space-x-1 px-2">
                  <RadioGroupItem value="tudo" id="tudo" />
                  <Label htmlFor="tudo" className="cursor-pointer text-sm">{language === 'en' ? "Total" : "Total"}</Label>
                </div>
                <div className="flex items-center space-x-1 px-2">
                  <RadioGroupItem value="anual" id="anual" />
                  <Label htmlFor="anual" className="cursor-pointer text-sm">{language === 'en' ? "Annual" : "Anual"}</Label>
                </div>
                <div className="flex items-center space-x-1 px-2">
                  <RadioGroupItem value="mensal" id="mensal" />
                  <Label htmlFor="mensal" className="cursor-pointer text-sm">{language === 'en' ? "Monthly" : "Mensal"}</Label>
                </div>
                <div className="flex items-center space-x-1 px-2">
                  <RadioGroupItem value="diario" id="diario" />
                  <Label htmlFor="diario" className="cursor-pointer text-sm">{language === 'en' ? "Daily" : "Diário"}</Label>
                </div>
              </RadioGroup>

              <Select value={bancadaFilter} onValueChange={setBancadaFilter}>
                <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder={language === 'en' ? "Bench" : "Bancada"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{language === 'en' ? "All Benches" : "Todas bancadas"}</SelectItem>
                  {["Bancada1", "Bancada2", "Bancada3", "Bancada4"].map(b => (
                    <SelectItem key={b} value={b}>{language === 'en' ? b.replace("Bancada", "Bench ") : b}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={modeloFilter} onValueChange={setModeloFilter}>
                <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder={language === 'en' ? "Model" : "Modelo"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{language === 'en' ? "All Models" : "Todos modelos"}</SelectItem>
                  {["G0.6", "G1.6", "G2.5", "G4", "G6", "G10", "G16", "G25", "G40", "G65", "G100"].map(m => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{language === 'en' ? "Total Tests" : "Ensaios Totais"}</p>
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
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{language === 'en' ? "Passed (Final)" : "Aprovação (Final)"}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.final_ok}</p>
                  <p className="mt-1 text-xs font-medium text-success">{finalRate}% {language === 'en' ? "success rate" : "de sucesso"}</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-success`}>
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{language === 'en' ? "Failed (Error)" : "Reprovação (Error)"}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.error_nk}</p>
                  <p className="mt-1 text-xs font-medium text-destructive">{(100 - parseFloat(errorRate)).toFixed(1)}% {language === 'en' ? "failures" : "falhas"}</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-destructive`}>
                  <XCircle className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{language === 'en' ? "Failed (WME)" : "Reprovação (WME)"}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : kpis.wme_nk}</p>
                  <p className="mt-1 text-xs font-medium text-warning">{(100 - parseFloat(wmeRate)).toFixed(1)}% {language === 'en' ? "failures" : "falhas"}</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-warning`}>
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
            </Card>

            <Card className="gradient-card shadow-card relative overflow-hidden border-border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{language === 'en' ? "Total Packaged" : "Total Embalado"}</p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{isLoading ? "..." : (kpis.total_embalado || 0)}</p>
                </div>
                <div className={`rounded-lg bg-secondary p-2.5 text-info`}>
                  <Package className="h-5 w-5" />
                </div>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Gráfico Timeline */}
            <Card className="gradient-card shadow-card border-border p-6 lg:col-span-2">
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{language === 'en' ? "Testing Evolution" : "Evolução de Ensaios"}</h3>
                  <p className="text-xs text-muted-foreground mb-2 sm:mb-0">{language === 'en' ? "Time distribution OK vs NK" : "Distribuição temporal OK vs NK"}</p>
                </div>
                <div className="flex items-center space-x-2">
                  {periodType === 'diario' && (
                    <>
                      <Select value={timeRef} onValueChange={setTimeRef}>
                        <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder={language === 'en' ? "Reference" : "Referência"} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fim">{language === 'en' ? "Ref: End (Default)" : "Ref: Fim (Padrão)"}</SelectItem>
                          <SelectItem value="inicio">{language === 'en' ? "Ref: Start" : "Ref: Início"}</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Select value={localBancadaFilter} onValueChange={setLocalBancadaFilter}>
                        <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder={language === 'en' ? "Bench" : "Bancada"} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{language === 'en' ? "All Benches" : "Todas Bancadas"}</SelectItem>
                          {perfBancadas.map((b: any) => (
                            <SelectItem key={b.bancada} value={b.bancada}>{language === 'en' ? String(b.bancada).replace(/Bancada\s*/i, 'Bench ') : b.bancada}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </>
                  )}
                  <Activity className="h-4 w-4 text-primary hidden sm:block" />
                </div>
              </div>
              <div className="w-full overflow-x-auto overflow-y-hidden pb-4 scrollbar-thin scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent">
                <div style={{ 
                  minWidth: periodType === 'diario' 
                    ? `${Math.max(100, timeline.length * (localBancadaFilter === 'all' ? (perfBancadas.length * 20 + 40) : 60))}px` 
                    : '100%', 
                  height: 300 
                }}>
                  <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={timeline}
                  onMouseMove={(state: any) => {
                    if (state?.isTooltipActive && state?.activePayload?.length > 0) {
                      setHoveredData(state.activePayload[0].payload);
                    } else {
                      setHoveredData(null);
                    }
                  }}
                  onMouseLeave={() => setHoveredData(null)}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(val) => {
                    if (periodType === 'diario') return `${val}h`;
                    return val;
                  }} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.08)' }}
                    contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#f8fafc" }}
                    itemStyle={{ color: "#f8fafc" }}
                    formatter={(value: any, name: any, props: any) => {
                      const total = Number(props.payload.aprovados || 0) + Number(props.payload.reprovados || 0);
                      const pct = total > 0 ? ((Number(value) / total) * 100).toFixed(1) : "0.0";
                      return [`${value} (${pct}%)`, name];
                    }}
                    labelFormatter={(label) => {
                      if (periodType === 'diario') {
                        const h = parseInt(label, 10);
                        let turnoName = language === 'en' ? "Off Shift" : "Sem Turno";
                        const turnos = data?.turnos || [];
                        // Encontrar o turno aplicável para a hora 'h'
                        // Como 'diario' é sempre hoje, usamos a data atual para comparar effective_date
                        const today = new Date().toISOString().split('T')[0];
                        const activeTurnos = turnos.filter((t: any) => t.effective_date <= today);
                        
                        // Ordenar por effective_date decrescente para pegar a regra mais recente
                        activeTurnos.sort((a: any, b: any) => new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime());
                        
                        // Pegar apenas os turnos da regra mais recente
                        const latestDate = activeTurnos.length > 0 ? activeTurnos[0].effective_date : null;
                        const currentRules = activeTurnos.filter((t: any) => t.effective_date === latestDate);

                        for (const t of currentRules) {
                          const startH = parseInt((t.hora_inicio || "00:00").split(':')[0], 10);
                          const endH = parseInt((t.hora_fim || "00:00").split(':')[0], 10);
                          
                          if (startH <= endH) {
                            if (h >= startH && h <= endH) turnoName = t.nome;
                          } else {
                            // Turno que vira a noite (ex: 22:00 as 05:00)
                            if (h >= startH || h <= endH) turnoName = t.nome;
                          }
                        }

                        if (language === 'en') {
                          if (turnoName.includes('1º')) turnoName = '1st Shift';
                          else if (turnoName.includes('2º')) turnoName = '2nd Shift';
                          else if (turnoName.includes('3º')) turnoName = '3rd Shift';
                        }

                        return `${label}:00 - ${turnoName}`;
                      }
                      return label;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  {periodType === 'diario' ? (
                    <>
                      {perfBancadas?.filter((b: any) => localBancadaFilter === 'all' || b.bancada === localBancadaFilter).flatMap((b: any, index: number) => {
                        const opacities = [1, 0.8, 0.6, 0.4, 0.3];
                        const opacity = opacities[index % opacities.length];
                        const bName = String(b.bancada || (language === 'en' ? 'Unknown' : 'Desconhecida'));
                        const shortName = bName.replace(/Bancada\s*/i, 'B').split(' ')[0];
                        return [
                          <Bar key={`${bName}_OK`} dataKey={`${bName}_OK`} name={`${shortName} OK`} fill="hsl(var(--primary))" opacity={opacity} />,
                          <Bar key={`${bName}_NK`} dataKey={`${bName}_NK`} name={`${shortName} NK`} fill="hsl(var(--destructive))" opacity={opacity} />
                        ];
                      })}
                    </>
                  ) : (
                    <>
                      <Bar dataKey="aprovados" name="OK" fill={COLORS.OK} radius={[4, 4, 4, 4]} />
                      <Bar dataKey="reprovados" name="NK" fill={COLORS.NK} radius={[4, 4, 4, 4]} />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
                </div>
              </div>
            </Card>

            {/* Donut Charts de Qualidade */}
            <Card className="gradient-card shadow-card border-border p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{language === 'en' ? "Conclusion Breakdown" : "Raio-X de Conclusão"}</h3>
                  <p className="text-xs text-muted-foreground">{language === 'en' ? "Test comparison" : "Comparativo de testes"}</p>
                </div>
                <PieChartIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                 {renderDonut("Final Conclusion", finalData)}
                 {renderDonut("Error Conclusion", errorData)}
              </div>
              <div className="mt-4 flex justify-center w-full">
                 <div className="w-1/2">
                    {renderDonut("WME Conclusion", wmeData)}
                 </div>
              </div>
            </Card>
          </div>

          {/* Embalagem Chart */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="gradient-card shadow-card border-border p-6 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{language === 'en' ? "Packaging Production" : "Produção da Embalagem"}</h3>
                  <p className="text-xs text-muted-foreground">{language === 'en' ? "Meters packaged over time" : "Medidores embalados ao longo do tempo"}</p>
                </div>
                <Package className="h-4 w-4 text-[#8b5cf6]" />
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={periodType === 'diario' ? embalagemTimeline : []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(val) => {
                    if (periodType === 'diario') return `${val}h`;
                    return val;
                  }} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card-elevated))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                    labelFormatter={(label) => {
                      if (periodType === 'diario') return `${label}:00`;
                      return label;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  {periodType === 'diario' ? (
                     <Bar dataKey="embalados" name={language === 'en' ? "Packaged" : "Embalados"} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  ) : (
                     <Bar dataKey="embalados" name={language === 'en' ? "Packaged (Unavailable in this period)" : "Embalados (Indisponível neste período)"} fill="#8b5cf6" opacity={0.3} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          {/* Performance por Bancada */}
          <Card className="gradient-card shadow-card border-border p-6">
             <h3 className="mb-4 text-base font-semibold text-foreground">{language === 'en' ? "Bench Performance" : "Performance por Bancada"}</h3>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {perfBancadas.map((b: any, idx: number) => {
                  const total = b.aprovados + b.reprovados;
                  const rate = total > 0 ? ((b.aprovados / total) * 100).toFixed(1) : "0";
                  const bDisplayName = language === 'en' ? String(b.bancada).replace(/Bancada\s*/i, 'Bench ') : b.bancada;
                  return (
                    <div key={idx} className="flex flex-col rounded-lg border border-border bg-background/40 p-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-semibold text-foreground">{bDisplayName}</span>
                        <Badge variant="outline" className={parseFloat(rate) > 90 ? "border-success/30 bg-success/10 text-success" : "border-warning/30 bg-warning/10 text-warning"}>
                          {rate}% OK
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground flex justify-between">
                        <span>Total: {total}</span>
                        <span><span className="text-success">{b.aprovados} OK</span> / <span className="text-destructive">{b.reprovados} NK</span></span>
                      </div>
                    </div>
                  );
                })}
             </div>
          </Card>

        </div>
      </div>
    </AppLayout>
  );
}
