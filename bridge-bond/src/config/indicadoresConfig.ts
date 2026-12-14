import { 
  TrendingUp, 
  ShieldCheck, 
  Settings, 
  Wrench, 
  LucideIcon 
} from "lucide-react";

export interface KpiItem {
  id: string;
  titulo: string;
  tituloEn: string;
  desc: string;
}

export interface KpiGroup {
  id: string;
  titulo: string;
  tituloEn: string;
  icon: LucideIcon;
  itens: KpiItem[];
}

export const INDICADORES_HIERARQUIA: KpiGroup[] = [
  {
    id: "producao",
    titulo: "Produção",
    tituloEn: "Production",
    icon: TrendingUp,
    itens: [
      { id: "oee", titulo: "OEE – Eficiência Global", tituloEn: "OEE – Overall Effectiveness", desc: "Disponibilidade × Performance × Qualidade" },
      { id: "fpy", titulo: "FPY – First Pass Yield", tituloEn: "FPY – First Pass Yield", desc: "Rendimento de 1ª passagem sem reensaio" },
      { id: "produtividade", titulo: "Produtividade", tituloEn: "Productivity", desc: "Cadência de ensaio em peças/hora" },
      { id: "volume", titulo: "Volume Produzido", tituloEn: "Volume Produced", desc: "Total ensaiado vs meta da OP" },
      { id: "eficiencia", titulo: "Eficiência de Produção", tituloEn: "Production Efficiency", desc: "Tempo teórico padrão vs real" }
    ]
  },
  {
    id: "qualidade",
    titulo: "Qualidade",
    tituloEn: "Quality",
    icon: ShieldCheck,
    itens: [
      { id: "reprovacao", titulo: "Índice de Reprovação", tituloEn: "Rejection Rate", desc: "% de medidores rejeitados" },
      { id: "retrabalho", titulo: "Índice de Retrabalho", tituloEn: "Rework Rate", desc: "% de medidores reensaiados" },
      { id: "ppm", titulo: "PPM", tituloEn: "PPM", desc: "Partes por Milhão com defeito" },
      { id: "nao_conformidades", titulo: "Não Conformidades", tituloEn: "Non-Conformities", desc: "Pareto de falhas Q1, Q2, Q3" }
    ]
  },
  {
    id: "processo",
    titulo: "Processo",
    tituloEn: "Process",
    icon: Settings,
    itens: [
      { id: "tempo_ciclo", titulo: "Tempo de Ciclo Médio", tituloEn: "Average Cycle Time", desc: "Duração média por batelada/peça" },
      { id: "estabilidade", titulo: "Estabilidade Metrológica", tituloEn: "Metrological Stability", desc: "CEP: dispersão e repetibilidade" },
      { id: "setup", titulo: "Tempo de Setup", tituloEn: "Setup / Changeover Time", desc: "Troca e fixação entre bateladas" },
      { id: "aderencia_op", titulo: "Aderência ao Plano de OP", tituloEn: "PO Adherence", desc: "Conformidade de sequência e lotes" }
    ]
  },
  {
    id: "manutencao",
    titulo: "Manutenção",
    tituloEn: "Maintenance",
    icon: Wrench,
    itens: [
      { id: "mtbf", titulo: "MTBF", tituloEn: "MTBF", desc: "Tempo Médio Entre Falhas das bancadas" },
      { id: "mttr", titulo: "MTTR", tituloEn: "MTTR", desc: "Tempo Médio Para Reparo das bancadas" },
      { id: "disponibilidade_tecnica", titulo: "Disponibilidade Técnica", tituloEn: "Technical Availability", desc: "% livre de quebras eletromecânicas" },
      { id: "paradas_pareto", titulo: "Paradas das Bancadas", tituloEn: "Stoppage Pareto", desc: "Causas de paradas não programadas" }
    ]
  }
];

