import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ReferenceLine,
  Cell,
  LabelList,
} from "recharts";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Gauge,
  HelpCircle,
  LockOpen,
  Maximize2,
  Minimize2,
  PackageCheck,
  Pause,
  Play,
  RefreshCw,
  TrendingUp,
  Tv,
  X,
  XCircle,
} from "lucide-react";

interface PendenciaOpItem {
  serial: string;
  bancada: string;
  save_time: string;
  hora: string;
  reprovado: boolean;
  sem_lacre: boolean;
  sem_inmetro: boolean;
  sem_emp: boolean;
  emp_missing: boolean;
  wme_result: string;
  motivos: string[];
}

interface PendenciasOpResponse {
  success: boolean;
  op: {
    op_num: string;
    descricao: string;
    total_op: number;
    total_ensaiados: number;
    total_ok_completo: number;
    total_embalados?: number;
    total_embalados_nc?: number;
    total_pendentes: number;
  } | null;
  availableOps: Array<{ op_num: string; descricao: string; ativa: boolean }>;
  resumo: {
    reprovado: number;
    sem_lacre: number;
    sem_inmetro: number;
    sem_emp: number;
  };
  pendencias: PendenciaOpItem[];
}

interface CenterData {
  id: string;
  nome: string;
  oee: number;
  disponibilidade: number;
  performance: number;
  qualidade: number;
  produzido: number;
  aprovados: number;
  refugo: number;
  bateladas: number;
  tempoParadoMin: number;
  tempoParadaNaoProgramadaMin?: number;
  tempoInspecaoMin?: number;
  status?: string;
  batchesList?: Array<{
    save_time: string;
    modelo: string;
    count: number;
    isInspection: boolean;
    aprovados: number;
    refugos: number;
    stopM: number;
    cDate: string;
  }>;
}

interface HourlyData {
  hora: string;
  oee: number;
  disponibilidade: number;
  performance: number;
  qualidade: number;
  produzido: number;
  refugo: number;
}

interface ParadaBatch {
  bancada_id: string;
  start_time: string;
  cTime: string;
  modelo: string;
  diffMin: number;
  theoric: number;
  theoric_setup: number;
  parada: number;
  motivo: string;
  is_inspecao?: boolean;
  total_meters?: number;
  stages?: Array<{ name: string; start: number; end: number }>;
}

interface TimelineSegment {
  type: "producing" | "setup" | "stop" | "scheduled";
  widthPct: number;
  startLabel: string;
  endLabel: string;
  durationMin: number;
  typeName: string;
  detail: string;
}

// Padrão de Cores Industriais ZENNER TV:
// - Meta OEE operacional: 65%
// - Dentro da meta: Verde (#22C55E / #4ADE80)
// - Fora da meta: Vermelho suave (#F87171 / #FCA5A5) com textos/números em Branco rgb(255,255,255)
const META_CRITERIO_PCT = 65;
const COLOR_OK_GREEN = "#22C55E";
const COLOR_OK_GREEN_LIGHT = "#4ADE80";
const COLOR_SOFT_RED = "#F87171";
const COLOR_WHITE = "rgb(255, 255, 255)";

const formatPct = (val: number | undefined | null, isEn: boolean) => {
  const n = Number(val || 0);
  const s = n.toFixed(1);
  return `${isEn ? s : s.replace(".", ",")}%`;
};

const formatInt = (val: number | undefined | null, isEn: boolean) => {
  return Math.round(Number(val || 0)).toLocaleString(isEn ? "en-US" : "pt-BR");
};

const getLocalTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const timeToMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const minToTime = (totalMin: number) => {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const getShortCenterName = (nome: string, isEn = false) => {
  if (/bancada\s*1/i.test(nome)) return "B01";
  if (/bancada\s*2/i.test(nome)) return "B02";
  if (/bancada\s*3/i.test(nome)) return "B03";
  if (/bancada\s*4/i.test(nome)) return "B04";
  if (/embalagem/i.test(nome)) return isEn ? "PKG" : "EMB";
  return nome.slice(0, 4).toUpperCase();
};

const translateBenchName = (nome: string, isEn: boolean) => {
  if (!isEn) return nome;
  if (/bancada\s*1/i.test(nome)) return "Bench 1";
  if (/bancada\s*2/i.test(nome)) return "Bench 2";
  if (/bancada\s*3/i.test(nome)) return "Bench 3";
  if (/bancada\s*4/i.test(nome)) return "Bench 4";
  if (/embalagem/i.test(nome)) return "Packaging";
  return nome;
};

const isWithinCriteria = (val: number, meta = META_CRITERIO_PCT) => {
  return Number(val || 0) >= meta;
};

// Balão Explicativo Sobreposto (exibido quando o botão "?" está ativo)
function HelpBalloon({
  show,
  title,
  text,
  positionClass = "top-2 right-2",
}: {
  show: boolean;
  title: string;
  text: string;
  positionClass?: string;
}) {
  if (!show) return null;
  return (
    <div
      className={`absolute ${positionClass} z-30 max-w-[270px] bg-[#012642]/95 backdrop-blur-md border-2 border-[#FDE047] rounded-lg px-3 py-2 shadow-2xl shadow-black/60 pointer-events-none animate-in fade-in zoom-in-95 duration-150`}
    >
      <div className="flex items-center gap-1.5 mb-0.5">
        <HelpCircle className="w-3.5 h-3.5 text-[#FDE047] shrink-0" />
        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#FDE047]">
          {title}
        </span>
      </div>
      <p className="text-[11px] leading-snug text-white font-medium">{text}</p>
    </div>
  );
}

// Gráfico Vetorial "Referência da Indústria — OEE" (5 faixas + ponteiro ao vivo no OEE atual)
function IndustryBenchmarkGauge({
  oeeValue,
  isEn,
}: {
  oeeValue: number;
  isEn: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number(oeeValue || 0)));
  const cx = 130;
  const cy = 112;
  const rOuter = 82;
  const rInner = 52;
  const rMid = (rOuter + rInner) / 2;
  const strokeW = rOuter - rInner;

  // 0% -> 180° (esquerda), 100% -> 360° (direita)
  const pctToRad = (pct: number) => ((180 + (pct / 100) * 180) * Math.PI) / 180;

  const arcSegment = (startPct: number, endPct: number, radius = rMid) => {
    const a1 = pctToRad(startPct);
    const a2 = pctToRad(endPct);
    const x1 = cx + radius * Math.cos(a1);
    const y1 = cy + radius * Math.sin(a1);
    const x2 = cx + radius * Math.cos(a2);
    const y2 = cy + radius * Math.sin(a2);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(
      2
    )} ${y2.toFixed(2)}`;
  };

  const bands = [
    { from: 0, to: 25, color: "#DC2626", labelEn: "Unacceptable", labelPt: "Inaceitável" },
    { from: 25, to: 55, color: "#EAB308", labelEn: "Needs Impr.", labelPt: "A Melhorar" },
    { from: 55, to: 70, color: "#0284C7", labelEn: "Typical", labelPt: "Típico" },
    { from: 70, to: 85, color: "#34D399", labelEn: "High Perf.", labelPt: "Alta Perf." },
    { from: 85, to: 100, color: "#15803D", labelEn: "World Class", labelPt: "Classe Mundial" },
  ];

  const currentBand =
    bands.find((b, idx) =>
      idx === bands.length - 1 ? clamped <= b.to : clamped < b.to
    ) || bands[0];

  const needleAngle = pctToRad(clamped);
  const needleLen = rOuter - 5;
  const nx = cx + needleLen * Math.cos(needleAngle);
  const ny = cy + needleLen * Math.sin(needleAngle);

  // Marcador da Meta 65%
  const targetAngle = pctToRad(META_CRITERIO_PCT);
  const tx1 = cx + (rInner - 4) * Math.cos(targetAngle);
  const ty1 = cy + (rInner - 4) * Math.sin(targetAngle);
  const tx2 = cx + (rOuter + 5) * Math.cos(targetAngle);
  const ty2 = cy + (rOuter + 5) * Math.sin(targetAngle);

  const ticks = [0, 25, 40, 55, 70, 85, 100];

  return (
    <div className="bg-[#014473] border border-[#7DD3FC]/55 rounded-md px-2.5 py-2 flex flex-col items-center gap-1">
      <div className="w-full flex items-center justify-between">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7DD3FC]">
          {isEn ? "Industry Benchmark · OEE" : "Referência da Indústria · OEE"}
        </span>
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
          style={{ backgroundColor: currentBand.color }}
        >
          {isEn ? currentBand.labelEn : currentBand.labelPt}
        </span>
      </div>

      <svg viewBox="0 0 260 124" className="w-full max-w-[250px] h-auto overflow-visible">
        {/* 5 Faixas Coloridas do Benchmark */}
        {bands.map((b) => (
          <path
            key={b.from}
            d={arcSegment(b.from, b.to)}
            fill="none"
            stroke={b.color}
            strokeWidth={strokeW}
            strokeLinecap="butt"
          />
        ))}

        {/* Divisórias sutis entre faixas */}
        {[25, 55, 70, 85].map((pct) => {
          const rad = pctToRad(pct);
          return (
            <line
              key={pct}
              x1={cx + rInner * Math.cos(rad)}
              y1={cy + rInner * Math.sin(rad)}
              x2={cx + rOuter * Math.cos(rad)}
              y2={cy + rOuter * Math.sin(rad)}
              stroke="#014473"
              strokeWidth="1.5"
            />
          );
        })}

        {/* Rótulos percentuais externos */}
        {ticks.map((pct) => {
          const rad = pctToRad(pct);
          const lx = cx + (rOuter + 13) * Math.cos(rad);
          const ly = cy + (rOuter + 13) * Math.sin(rad) + 3;
          return (
            <text
              key={pct}
              x={lx}
              y={ly}
              textAnchor="middle"
              fill="#D6EEFF"
              fontSize="9"
              fontWeight="700"
              className="font-mono"
            >
              {pct}%
            </text>
          );
        })}

        {/* Linha tracejada da Meta Operacional (65%) */}
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeDasharray="3 2"
        />

        {/* Ponteiro ao vivo apontando para o OEE atual */}
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transition: "all 0.5s ease-out" }}
        />
        <circle cx={cx} cy={cy} r="6" fill="#FFFFFF" stroke="#014473" strokeWidth="2" />

        {/* Valor OEE central */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="800"
          className="font-mono tabular-nums"
        >
          {formatPct(clamped, isEn)}
        </text>
      </svg>

      {/* Legenda compacta das 5 faixas */}
      <div className="w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[9px] font-semibold text-[#D6EEFF]">
        {bands.map((b) => (
          <span key={b.from} className="flex items-center gap-1">
            <span
              className="inline-block w-2 h-2 rounded-xs shrink-0"
              style={{ backgroundColor: b.color }}
            />
            <span>{isEn ? b.labelEn : b.labelPt}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// Semicircular 220° SCADA Arc Gauge:
// Verde (#4ADE80) quando dentro da meta (>= 65%), Vermelho suave (#F87171) quando fora
function ScadaGauge({
  label,
  value,
  meta = META_CRITERIO_PCT,
  hasData = true,
  detail,
  isEn,
}: {
  label: string;
  value: number;
  meta?: number;
  hasData?: boolean;
  detail: string;
  isEn: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number(value || 0)));
  const ok = !hasData || isWithinCriteria(clamped, meta);
  const radius = 34;
  const cx = 44;
  const cy = 46;
  const startAngle = 160;
  const sweepAngle = 220;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const arcPath = (startDeg: number, endDeg: number) => {
    const x1 = cx + radius * Math.cos(toRad(startDeg));
    const y1 = cy + radius * Math.sin(toRad(startDeg));
    const x2 = cx + radius * Math.cos(toRad(endDeg));
    const y2 = cy + radius * Math.sin(toRad(endDeg));
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(
      2
    )} ${y2.toFixed(2)}`;
  };

  const fullPath = arcPath(startAngle, startAngle + sweepAngle);
  const activeEnd = startAngle + (sweepAngle * clamped) / 100;
  const activePath = clamped > 0.5 ? arcPath(startAngle, activeEnd) : "";
  const strokeColor = ok ? COLOR_OK_GREEN_LIGHT : COLOR_SOFT_RED;

  return (
    <div
      className={`group relative flex flex-col items-center justify-center rounded-md py-1.5 px-1 transition-colors cursor-default ${
        !ok
          ? "bg-[#7F1D1D]/40 border border-[#F87171]/70"
          : "bg-transparent border border-transparent"
      }`}
      title={`${label}: ${formatPct(clamped, isEn)} (${isEn ? "Target" : "Meta"}: >= ${meta}%) · ${detail}`}
    >
      <svg viewBox="0 0 88 74" className="w-24 h-20 sm:w-28 sm:h-24 overflow-visible">
        <path
          d={fullPath}
          fill="none"
          stroke="#013860"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {activePath && (
          <path
            d={activePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            style={{ transition: "all 0.4s ease-out" }}
          />
        )}
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fill={COLOR_WHITE}
          fontSize="14"
          fontWeight="700"
          className="font-mono tabular-nums"
        >
          {formatPct(clamped, isEn)}
        </text>
      </svg>
      <span className="text-xs font-semibold text-white tracking-wide -mt-1">{label}</span>
      <span className="text-[10px] text-[#D6EEFF] truncate max-w-[115px]">{detail}</span>
    </div>
  );
}

// Tooltips customizados para Recharts (bilíngue EN/PT)
function TrendTooltip({ active, payload, label, isEn }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const ok = isWithinCriteria(d.oee);
  return (
    <div
      className={`rounded-md px-3 py-2 text-xs shadow-xl text-white border ${
        ok ? "bg-[#01365D] border-[#4ADE80]/80" : "bg-[#3B1522] border-[#F87171]/85"
      }`}
    >
      <div className="font-mono font-bold text-white mb-1 border-b border-white/20 pb-1 flex items-center justify-between gap-3">
        <span>{isEn ? `Hour ${label}` : `Faixa ${label}`}</span>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
            ok ? "bg-[#22C55E]/25 text-[#4ADE80]" : "bg-[#F87171]/25 text-[#FCA5A5]"
          }`}
        >
          {ok ? (isEn ? "ON TARGET" : "DENTRO") : isEn ? "BELOW" : "FORA"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">OEE:</span>
        <span className="font-mono font-bold text-white">{formatPct(d.oee, isEn)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Availability:" : "Disponibilidade:"}</span>
        <span className="font-mono font-semibold text-white">
          {formatPct(d.disponibilidade, isEn)}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">Performance:</span>
        <span className="font-mono font-semibold text-white">
          {formatPct(d.performance, isEn)}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Quality:" : "Qualidade:"}</span>
        <span className="font-mono font-semibold text-white">
          {formatPct(d.qualidade, isEn)}
        </span>
      </div>
      <div className="flex justify-between gap-4 mt-1 pt-1 border-t border-white/20">
        <span className="text-white/85">{isEn ? "Produced:" : "Produzido:"}</span>
        <span className="font-mono font-bold text-white">
          {formatInt(d.produzido, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
    </div>
  );
}

function CenterOeeTooltip({ active, payload, isEn }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const hasProd = (d.produzido || 0) > 0;
  const ok = !hasProd || isWithinCriteria(d.oee);
  return (
    <div
      className={`rounded-md px-3 py-2 text-xs shadow-xl text-white border ${
        ok ? "bg-[#01365D] border-[#4ADE80]/80" : "bg-[#3B1522] border-[#F87171]/85"
      }`}
    >
      <div className="font-bold text-white mb-1 border-b border-white/20 pb-1">
        {translateBenchName(d.nome, isEn)} ({d.bateladas} {isEn ? "batches" : "bateladas"})
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">OEE:</span>
        <span className={`font-mono font-bold ${ok ? "text-[#4ADE80]" : "text-[#FCA5A5]"}`}>
          {formatPct(d.oee, isEn)}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">
          {isEn ? "Avail. / Perf. / Qual.:" : "Disp. / Perf. / Qual.:"}
        </span>
        <span className="font-mono font-semibold text-white">
          {Math.round(d.disponibilidade)}% / {Math.round(d.performance)}% /{" "}
          {Math.round(d.qualidade)}%
        </span>
      </div>
      <div className="flex justify-between gap-4 mt-1 pt-1 border-t border-white/20">
        <span className="text-white/85">
          {isEn ? "Passed / Rework:" : "Aprovados / Retrabalho:"}
        </span>
        <span className="font-mono font-bold text-white">
          <span className="text-[#4ADE80]">{formatInt(d.aprovados, isEn)}</span> /{" "}
          <span className="text-[#FCA5A5]">{formatInt(d.refugo, isEn)}</span>
        </span>
      </div>
      <div className="text-[10px] text-white/75 mt-1">
        {isEn ? "Click bar to filter this bench" : "Clique na barra para filtrar esta bancada"}
      </div>
    </div>
  );
}

function HourlyProdTooltip({ active, payload, label, meta, isEn }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const ok = d.produzido >= meta;
  return (
    <div
      className={`rounded-md px-3 py-2 text-xs shadow-xl text-white border ${
        ok ? "bg-[#01365D] border-[#4ADE80]/80" : "bg-[#3B1522] border-[#F87171]/85"
      }`}
    >
      <div className="font-mono font-bold text-white mb-1 border-b border-white/20 pb-1 flex items-center justify-between gap-3">
        <span>{isEn ? `Hour ${label}` : `Hora ${label}`}</span>
        <span
          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
            ok ? "bg-[#22C55E]/25 text-[#4ADE80]" : "bg-[#F87171]/25 text-[#FCA5A5]"
          }`}
        >
          {ok
            ? isEn
              ? "ON TARGET"
              : "DENTRO DA META"
            : isEn
            ? "BELOW TARGET"
            : "ABAIXO DA META"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Produced:" : "Produzido:"}</span>
        <span className="font-mono font-bold text-white">
          {formatInt(d.produzido, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Passed:" : "Aprovados:"}</span>
        <span className="font-mono font-semibold text-[#4ADE80]">
          {formatInt(d.aprovados, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Rework:" : "Retrabalho:"}</span>
        <span className="font-mono font-semibold text-[#FCA5A5]">
          {formatInt(d.refugo, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-white/85">{isEn ? "Hourly Target:" : "Meta/Hora:"}</span>
        <span className="font-mono font-semibold text-white">
          {formatInt(meta, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4 mt-1 pt-1 border-t border-white/20">
        <span className="text-white/85">{isEn ? "Hourly OEE:" : "OEE da Hora:"}</span>
        <span className="font-mono font-bold text-white">{formatPct(d.oee, isEn)}</span>
      </div>
    </div>
  );
}

// Dot customizado da Tendência OEE: Verde se >= 65%, Vermelho suave se < 65%
function TrendPointDot(props: any) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload) return null;
  const ok = isWithinCriteria(payload.oee);
  return (
    <circle
      cx={cx}
      cy={cy}
      r={4.2}
      fill={ok ? COLOR_OK_GREEN_LIGHT : COLOR_SOFT_RED}
      stroke={COLOR_WHITE}
      strokeWidth={1.5}
    />
  );
}

export default function Monitor() {
  const [searchParams] = useSearchParams();
  // Idioma exclusivo do Monitor iniciando em PORTUGUÊS por padrão (com troca instantânea PT / EN)
  const [lang, setLang] = useState<"en" | "pt">("pt");
  const isEn = lang === "en";
  // Zoom padrão original 100% (com opção de ajuste no cabeçalho)
  const [zoomPct, setZoomPct] = useState<number>(100);

  const [selectedDate, setSelectedDate] = useState<string>(getLocalTodayStr);
  const [selectedBancada, setSelectedBancada] = useState<string>("all");
  const [selectedTurno, setSelectedTurno] = useState<string>("all");
  const [isTvMode, setIsTvMode] = useState<boolean>(searchParams.get("tv") === "1");
  const [showHelpBalloons, setShowHelpBalloons] = useState<boolean>(false);
  const [nowTime, setNowTime] = useState<Date>(() => new Date());
  const [hoveredSegment, setHoveredSegment] = useState<TimelineSegment | null>(null);
  const [selectedOpMonitor, setSelectedOpMonitor] = useState<string>("auto");
  const [pendenciaFilter, setPendenciaFilter] = useState<
    "all" | "reprovado" | "sem_lacre" | "sem_inmetro" | "sem_emp"
  >("all");
  const [autoScrollEnabled, setAutoScrollEnabled] = useState<boolean>(true);
  const [isHoveringPendencias, setIsHoveringPendencias] = useState<boolean>(false);
  const pendenciasScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isTvMode && searchParams.get("tv") !== "1") {
        setIsTvMode(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showHelpBalloons) setShowHelpBalloons(false);
        else if (isTvMode) setIsTvMode(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isTvMode, showHelpBalloons, searchParams]);

  const toggleTvMode = async () => {
    if (!isTvMode) {
      setIsTvMode(true);
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fallback overlay
      }
    } else {
      setIsTvMode(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  const {
    data: oeeAllData,
    isFetching: isFetchingAll,
    refetch: refetchAll,
  } = useQuery({
    queryKey: ["monitor_oee_all", selectedDate, selectedTurno],
    queryFn: async () => {
      const url = `/api/oee?period=day&date=${selectedDate}&bancada_id=all&turno=${selectedTurno}&op=all&tipo=normal`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Error loading global OEE Monitor data");
      return res.json();
    },
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const {
    data: oeeBenchData,
    isFetching: isFetchingBench,
    refetch: refetchBench,
  } = useQuery({
    queryKey: ["monitor_oee_bench", selectedDate, selectedBancada, selectedTurno],
    queryFn: async () => {
      const url = `/api/oee?period=day&date=${selectedDate}&bancada_id=${encodeURIComponent(
        selectedBancada
      )}&turno=${selectedTurno}&op=all&tipo=normal`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Error loading bench OEE data");
      return res.json();
    },
    enabled: selectedBancada !== "all",
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const {
    data: paradasData,
    isFetching: isFetchingParadas,
    refetch: refetchParadas,
  } = useQuery<ParadaBatch[]>({
    queryKey: ["monitor_paradas", selectedDate],
    queryFn: async () => {
      const res = await fetch(`/api/paradas?date=${selectedDate}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const {
    data: pendenciasData,
    isFetching: isFetchingPendencias,
    refetch: refetchPendencias,
  } = useQuery<PendenciasOpResponse>({
    queryKey: ["monitor_pendencias_op", selectedDate, selectedOpMonitor],
    queryFn: async () => {
      const res = await fetch(
        `/api/monitor/pendencias-op?date=${selectedDate}&op_num=${encodeURIComponent(
          selectedOpMonitor
        )}`
      );
      if (!res.ok) {
        return {
          success: false,
          op: null,
          availableOps: [],
          resumo: { reprovado: 0, sem_lacre: 0, sem_inmetro: 0, sem_emp: 0 },
          pendencias: [],
        };
      }
      return res.json();
    },
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const filteredPendencias = useMemo(() => {
    const list = pendenciasData?.pendencias || [];
    if (pendenciaFilter === "reprovado") return list.filter((p) => p.reprovado);
    if (pendenciaFilter === "sem_lacre") return list.filter((p) => p.sem_lacre);
    if (pendenciaFilter === "sem_inmetro") return list.filter((p) => p.sem_inmetro);
    if (pendenciaFilter === "sem_emp") return list.filter((p) => p.sem_emp);
    return list;
  }, [pendenciasData, pendenciaFilter]);

  useEffect(() => {
    if (!autoScrollEnabled || isHoveringPendencias) return;
    const el = pendenciasScrollRef.current;
    if (!el) return;

    const timer = setInterval(() => {
      if (!el || el.scrollHeight <= el.clientHeight + 4) return;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        el.scrollTop = 0;
      } else {
        el.scrollTop += 1;
      }
    }, 65);

    return () => clearInterval(timer);
  }, [autoScrollEnabled, isHoveringPendencias, filteredPendencias.length]);

  const activeOeeData = selectedBancada === "all" ? oeeAllData : oeeBenchData || oeeAllData;
  const isFetching =
    isFetchingAll || isFetchingBench || isFetchingParadas || isFetchingPendencias;

  const kpis = activeOeeData?.kpis || {
    oee: 0,
    disponibilidade: 0,
    performance: 0,
    qualidade: 0,
    totalProduzido: 0,
    totalAprovados: 0,
    totalRefugo: 0,
    numCentrosAtivos: 0,
    tempoProduzidoMin: 0,
    tempoParadoMin: 0,
    tempoPlanejadoMin: 0,
  };

  const hasProcessData = (kpis.totalProduzido || 0) > 0;
  const oeeIsOk = !hasProcessData || isWithinCriteria(kpis.oee);

  const allCentros: CenterData[] = oeeAllData?.porCentroTrabalho || [];
  const porHora: HourlyData[] = activeOeeData?.porHora || [];

  // Separação clara entre Produção das Bancadas (B01–B04) e Produção da Embalagem (EMB)
  const separatedProduction = useMemo(() => {
    const benchList = allCentros.filter((c) => c.id !== "embalagem");
    const targetBenches =
      selectedBancada !== "all" && selectedBancada.toLowerCase() !== "embalagem"
        ? benchList.filter((c) => c.nome.toLowerCase() === selectedBancada.toLowerCase())
        : benchList;

    const embCenter = allCentros.find((c) => c.id === "embalagem");

    const bancadasTotal = targetBenches.reduce((acc, c) => acc + (c.produzido || 0), 0);
    const bancadasBoas = targetBenches.reduce((acc, c) => acc + (c.aprovados || 0), 0);
    const bancadasRetrabalho = targetBenches.reduce((acc, c) => acc + (c.refugo || 0), 0);

    const embTotal = embCenter?.produzido || 0;
    const embBoas = embCenter?.aprovados || 0;
    const embNc = embCenter?.refugo || 0;

    return {
      bancadasTotal,
      bancadasBoas,
      bancadasRetrabalho,
      embTotal,
      embBoas,
      embNc,
    };
  }, [allCentros, selectedBancada]);
  const turnosVigentes = activeOeeData?.turnosVigentes || [
    { key: "t1", label: "1º Turno", hora_inicio: "05:42", hora_fim: "15:00" },
    { key: "t2", label: "2º Turno", hora_inicio: "15:00", hora_fim: "23:59" },
  ];
  const opsList: Array<{ op_num: string; descricao: string; total_medidores: number }> =
    activeOeeData?.opsList || [];
  const motivosParada: Array<{ motivo: string; horas: number; minutos: number }> =
    activeOeeData?.motivosParada || [];
  const inspecaoResumo = activeOeeData?.inspecaoResumo || null;

  const activeShiftSubtitle = useMemo(() => {
    const t1 = turnosVigentes.find((t: any) => t.key === "t1");
    const t2 = turnosVigentes.find((t: any) => t.key === "t2");
    if (selectedTurno === "t1" && t1) {
      return `${isEn ? "1st Shift" : t1.label} (${t1.hora_inicio}–${t1.hora_fim})`;
    }
    if (selectedTurno === "t2" && t2) {
      return `${isEn ? "2nd Shift" : t2.label} (${t2.hora_inicio}–${t2.hora_fim})`;
    }
    return `${isEn ? "Full Day" : "Dia Completo"} (${t1?.hora_inicio || "05:42"}–${
      t2?.hora_fim || "23:59"
    })`;
  }, [selectedTurno, turnosVigentes, isEn]);

  const timelineWindow = useMemo(() => {
    const t1 = turnosVigentes.find((t: any) => t.key === "t1");
    const t2 = turnosVigentes.find((t: any) => t.key === "t2");
    if (selectedTurno === "t1") {
      return {
        startMin: timeToMin(t1?.hora_inicio || "05:42"),
        endMin: timeToMin(t1?.hora_fim || "15:00"),
      };
    }
    if (selectedTurno === "t2") {
      return {
        startMin: timeToMin(t2?.hora_inicio || "15:00"),
        endMin: timeToMin(t2?.hora_fim || "23:59"),
      };
    }
    return {
      startMin: timeToMin(t1?.hora_inicio || "05:42"),
      endMin: timeToMin(t2?.hora_fim || "23:59"),
    };
  }, [selectedTurno, turnosVigentes]);

  const nowMarkerPct = useMemo(() => {
    if (selectedDate !== getLocalTodayStr()) return null;
    const nowMin = nowTime.getHours() * 60 + nowTime.getMinutes();
    if (nowMin < timelineWindow.startMin || nowMin > timelineWindow.endMin) return null;
    return (
      ((nowMin - timelineWindow.startMin) /
        Math.max(1, timelineWindow.endMin - timelineWindow.startMin)) *
      100
    );
  }, [selectedDate, nowTime, timelineWindow]);

  const timelineTicks = useMemo(() => {
    const count = 9;
    const span = timelineWindow.endMin - timelineWindow.startMin;
    const ticks: string[] = [];
    for (let i = 0; i < count; i++) {
      const m = timelineWindow.startMin + (span * i) / (count - 1);
      ticks.push(minToTime(m));
    }
    return ticks;
  }, [timelineWindow]);

  const timelineSegments = useMemo<TimelineSegment[]>(() => {
    const { startMin, endMin } = timelineWindow;
    const totalSpan = Math.max(1, endMin - startMin);
    const bucketSize = 5;
    const numBuckets = Math.ceil(totalSpan / bucketSize);

    const normalizedBench = selectedBancada.replace(/\s+/g, "").toLowerCase();
    const batches = (paradasData || []).filter((b) => {
      if (selectedBancada === "all" || selectedBancada === "Embalagem") return true;
      return (b.bancada_id || "").replace(/\s+/g, "").toLowerCase() === normalizedBench;
    });

    const isToday = selectedDate === getLocalTodayStr();
    const currentMin = nowTime.getHours() * 60 + nowTime.getMinutes();

    if (batches.length === 0) {
      return [
        {
          type: "scheduled",
          widthPct: 100,
          startLabel: minToTime(startMin),
          endLabel: minToTime(endMin),
          durationMin: totalSpan,
          typeName: isEn ? "Scheduled" : "Horário Programado",
          detail: isEn
            ? "No tests registered in this shift window."
            : "Nenhum ensaio registrado nesta janela de turno.",
        },
      ];
    }

    const intervals = batches
      .map((b) => {
        const endDt = new Date(b.cTime);
        const endM = endDt.getHours() * 60 + endDt.getMinutes();
        const startDt = new Date(b.start_time);
        const startM = startDt.getHours() * 60 + startDt.getMinutes();
        const setupM = Math.max(2, Number(b.theoric_setup || 6));
        const paradaM = Math.max(0, Number(b.parada || 0));

        let stageStartM = startM + paradaM + setupM;
        if (b.stages && b.stages.length > 0) {
          const s0 = new Date(b.stages[0].start);
          stageStartM = s0.getHours() * 60 + s0.getMinutes();
        }
        return {
          bancada: b.bancada_id,
          modelo: b.modelo,
          motivo: b.motivo || "",
          startM,
          endM,
          stageStartM: Math.min(stageStartM, endM),
          paradaEndM: Math.min(startM + paradaM, endM),
          setupStartM: Math.max(startM, Math.min(stageStartM - setupM, endM)),
          paradaM,
          isInspecao: Boolean(b.is_inspecao),
        };
      })
      .filter((it) => !isNaN(it.endM) && it.endM > it.startM);

    const maxBatchEnd = intervals.reduce((acc, it) => Math.max(acc, it.endM), startMin);
    const cutoffMin = isToday ? Math.min(endMin, Math.max(currentMin, maxBatchEnd)) : maxBatchEnd;

    type BucketInfo = {
      state: "producing" | "setup" | "stop" | "scheduled";
      benches: Set<string>;
      motivo: string;
    };

    const buckets: BucketInfo[] = [];

    for (let i = 0; i < numBuckets; i++) {
      const bStart = startMin + i * bucketSize;
      const bMid = bStart + bucketSize / 2;

      if (bMid > cutoffMin) {
        buckets.push({ state: "scheduled", benches: new Set(), motivo: "" });
        continue;
      }

      const activeBenches = new Set<string>();
      let isProducing = false;
      let isSetup = false;
      let isStop = false;
      let foundMotivo = "";

      for (const it of intervals) {
        if (bMid >= it.stageStartM && bMid <= it.endM) {
          activeBenches.add(it.bancada);
          if (it.isInspecao) isSetup = true;
          else isProducing = true;
        } else if (bMid >= it.setupStartM && bMid < it.stageStartM) {
          activeBenches.add(it.bancada);
          isSetup = true;
        } else if (it.paradaM >= 5 && bMid >= it.startM && bMid < it.paradaEndM) {
          isStop = true;
          if (it.motivo) foundMotivo = it.motivo;
        }
      }

      if (isProducing) {
        buckets.push({ state: "producing", benches: activeBenches, motivo: "" });
      } else if (isSetup) {
        buckets.push({
          state: "setup",
          benches: activeBenches,
          motivo: isEn ? "Setup / Audit" : "Setup / Inspeção",
        });
      } else if (isStop) {
        buckets.push({ state: "stop", benches: activeBenches, motivo: foundMotivo });
      } else {
        buckets.push({
          state: "stop",
          benches: new Set(),
          motivo: isEn ? "Idle gap without saved batch" : "Intervalo sem ensaio salvo",
        });
      }
    }

    const merged: TimelineSegment[] = [];
    let idx = 0;
    while (idx < buckets.length) {
      const st = buckets[idx].state;
      const benchesUnion = new Set<string>();
      let motivoText = "";
      let j = idx;
      while (j < buckets.length && buckets[j].state === st) {
        buckets[j].benches.forEach((bn) => benchesUnion.add(bn));
        if (!motivoText && buckets[j].motivo) motivoText = buckets[j].motivo;
        j++;
      }

      const segStart = startMin + idx * bucketSize;
      const segEnd = Math.min(endMin, startMin + j * bucketSize);
      const dur = Math.max(1, Math.round(segEnd - segStart));
      const widthPct = ((j - idx) / buckets.length) * 100;

      const typeName =
        st === "producing"
          ? isEn
            ? "Producing"
            : "Produzindo"
          : st === "setup"
          ? isEn
            ? "Setup / Adjust"
            : "Setup / Ajuste"
          : st === "stop"
          ? isEn
            ? "Downtime"
            : "Parada"
          : isEn
          ? "Scheduled"
          : "Horário Programado";

      const benchesStr =
        benchesUnion.size > 0
          ? `${isEn ? "Active" : "Ativas"}: ${Array.from(benchesUnion).sort().join(", ")}`
          : "";
      const detail =
        st === "producing"
          ? benchesStr || (isEn ? "Benches testing" : "Bancadas em ensaio")
          : st === "scheduled"
          ? isEn
            ? "Upcoming scheduled period"
            : "Período ainda não decorrido no turno"
          : motivoText || benchesStr || (isEn ? "Downtime recorded" : "Parada registrada");

      merged.push({
        type: st,
        widthPct,
        startLabel: minToTime(segStart),
        endLabel: minToTime(segEnd),
        durationMin: dur,
        typeName,
        detail,
      });
      idx = j;
    }

    return merged;
  }, [paradasData, selectedBancada, selectedDate, timelineWindow, nowTime, isEn]);

  const selectedEquipmentInfo = useMemo(() => {
    const activeCenters = allCentros.filter(
      (c) => (c.produzido || 0) > 0 || (c.bateladas || 0) > 0
    );
    const chosenCenter =
      selectedBancada === "all"
        ? null
        : allCentros.find((c) => c.nome.toLowerCase() === selectedBancada.toLowerCase()) ||
          null;

    const batchesSource = chosenCenter
      ? chosenCenter.batchesList || []
      : allCentros.flatMap((c) => c.batchesList || []);
    const modelosSet = Array.from(
      new Set(batchesSource.map((b) => b.modelo).filter(Boolean))
    );

    const equipLabel = chosenCenter
      ? `${getShortCenterName(chosenCenter.nome, isEn)} · ${chosenCenter.bateladas || 0} ${
          isEn ? "batches" : "bateladas"
        }`
      : `${activeCenters.length} ${isEn ? "Benches" : "Bancadas"} · ${allCentros.reduce(
          (acc, c) => acc + (c.bateladas || 0),
          0
        )} ${isEn ? "batches" : "bateladas"}`;

    const produtoLabel =
      modelosSet.length > 0
        ? `${isEn ? "Gas Meter" : "Medidor Gás"} ${modelosSet.slice(0, 3).join(", ")}`
        : isEn
        ? "Awaiting tests"
        : "Aguardando ensaios";

    const topOp = opsList.length > 0 ? opsList[0] : null;

    let obsText = "";
    if (!hasProcessData) {
      obsText = isEn
        ? "No production logged for this date/shift. Change date or shift above to view history."
        : "Sem produção apontada para a data/turno atual. Altere o turno ou data acima para consultar histórico.";
    } else {
      const topStop = motivosParada
        .filter((m) => m.minutos > 0)
        .sort((a, b) => b.minutos - a.minutos)[0];
      const stability = isWithinCriteria(kpis.oee)
        ? isEn
          ? `On target: OEE at ${formatPct(kpis.oee, true)} (Target >= ${META_CRITERIO_PCT}%).`
          : `Dentro da meta: OEE em ${formatPct(kpis.oee, false)} (Meta ≥ ${META_CRITERIO_PCT}%).`
        : isEn
        ? `Below target: OEE at ${formatPct(kpis.oee, true)} (Target >= ${META_CRITERIO_PCT}%).`
        : `Abaixo da meta: OEE em ${formatPct(kpis.oee, false)} (Meta ≥ ${META_CRITERIO_PCT}%).`;
      const stopNote = topStop
        ? isEn
          ? ` Top loss: ${topStop.motivo} (${topStop.minutos} min).`
          : ` Principal desvio: ${topStop.motivo} (${topStop.minutos} min).`
        : "";
      const inspNote =
        inspecaoResumo?.detectada && inspecaoResumo.totalMedidores > 0
          ? isEn
            ? ` AQL Audit (-I): ${inspecaoResumo.totalMedidores} meters segregated.`
            : ` Inspeção NQA (-I): ${inspecaoResumo.totalMedidores} medidores segregados.`
          : "";
      obsText = `${stability}${stopNote}${inspNote}`;
    }

    return { equipLabel, produtoLabel, topOp, obsText };
  }, [
    allCentros,
    selectedBancada,
    opsList,
    kpis,
    motivosParada,
    inspecaoResumo,
    hasProcessData,
    isEn,
  ]);

  const hourlyRechartsData = useMemo(() => {
    const startH = Math.floor(timelineWindow.startMin / 60);
    const endH = Math.floor(timelineWindow.endMin / 60);
    const filtered = porHora.filter((h) => {
      const hr = parseInt((h.hora || "0").split(":")[0], 10);
      return hr >= startH && hr <= endH;
    });

    const active = filtered.filter((h) => h.produzido > 0 || h.oee > 0);
    const base = active.length > 0 ? active : filtered.slice(0, 8);

    return base.map((h) => ({
      horaCurta: `${(h.hora || "00").slice(0, 2)}h`,
      hora: h.hora,
      oee: Number(h.oee || 0),
      disponibilidade: Number(h.disponibilidade || 0),
      performance: Number(h.performance || 0),
      qualidade: Number(h.qualidade || 0),
      produzido: Number(h.produzido || 0),
      refugo: Number(h.refugo || 0),
      aprovados: Math.max(0, Number(h.produzido || 0) - Number(h.refugo || 0)),
    }));
  }, [porHora, timelineWindow]);

  const metaHoraUn = useMemo(() => {
    const activeBenches = Math.max(
      1,
      selectedBancada === "all"
        ? allCentros.filter((c) => c.produzido > 0).length || 4
        : 1
    );
    return activeBenches * 12;
  }, [selectedBancada, allCentros]);

  const centerRechartsData = useMemo(() => {
    return allCentros.map((c) => ({
      ...c,
      shortName: getShortCenterName(c.nome, isEn),
      oeeNum: Number(c.oee || 0),
      oeeLabel: (c.produzido || 0) > 0 ? `${Math.round(Number(c.oee || 0))}%` : "0%",
    }));
  }, [allCentros, isEn]);

  const benchTableRows = useMemo(() => {
    return allCentros.map((c) => {
      const lastBatch =
        c.batchesList && c.batchesList.length > 0
          ? c.batchesList[c.batchesList.length - 1]
          : null;
      const modelo = lastBatch?.modelo || "—";
      const hasProd = (c.produzido || 0) > 0;
      const meetsCriteria = isWithinCriteria(c.oee);

      let statusLabel = isEn ? "Idle" : "Inativo";
      let isAlertRow = false;

      if (hasProd) {
        if (lastBatch?.isInspection) {
          statusLabel = isEn ? "Audit" : "Inspeção";
          isAlertRow = !meetsCriteria;
        } else if (!meetsCriteria) {
          statusLabel = isEn ? "Below Target" : "Fora Meta";
          isAlertRow = true;
        } else {
          statusLabel = isEn ? "Producing" : "Produzindo";
          isAlertRow = false;
        }
      }

      return {
        nome: c.nome,
        short: getShortCenterName(c.nome, isEn),
        modelo,
        realizado: c.produzido || 0,
        oee: Number(c.oee || 0),
        hasProd,
        isAlertRow,
        statusLabel,
      };
    });
  }, [allCentros, isEn]);

  const clockStr = nowTime.toLocaleTimeString(isEn ? "en-GB" : "pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const maxHourlyDomain = useMemo(() => {
    const highest = hourlyRechartsData.reduce(
      (acc, d) => Math.max(acc, d.produzido),
      metaHoraUn
    );
    return Math.max(20, Math.ceil((highest * 1.2) / 10) * 10);
  }, [hourlyRechartsData, metaHoraUn]);

  const trendStrokeColor = oeeIsOk ? COLOR_OK_GREEN_LIGHT : COLOR_SOFT_RED;

  // Textos dos balões de ajuda sobrepostos (EN / PT)
  const helpTexts = useMemo(
    () => ({
      timeline: {
        title: isEn ? "1. Shift Timeline" : "1. Linha do Tempo do Turno",
        text: isEn
          ? "Real-time operating status built from bench test batches: Green = Producing, Yellow = Setup/Audit, Soft Red = Downtime. The white line shows current time."
          : "Status em tempo real gerado pelas bateladas das bancadas: Verde = Produzindo, Amarelo = Setup/Inspeção, Vermelho = Parada. A linha branca marca o horário atual.",
      },
      equipment: {
        title: isEn ? "2. Equipment & Industry Benchmark" : "2. Equipamento e Referência OEE",
        text: isEn
          ? "Filter the entire panel by plant or individual bench. The Industry Benchmark gauge moves live to show the current OEE tier (Target >= 65%) plus automatic shift diagnosis."
          : "Filtre todo o painel pela planta ou bancada específica. O ponteiro da Referência da Indústria mostra em tempo real a faixa do OEE (Meta ≥ 65%) e o diagnóstico automático.",
      },
      pillars: {
        title: isEn ? "3. OEE Pillars" : "3. Pilares do OEE",
        text: isEn
          ? "Availability × Performance × Quality. Green indicates >= 65% target met; soft red highlights which pillar needs immediate action."
          : "Disponibilidade × Performance × Qualidade. Verde indica meta ≥ 65% atingida; vermelho suave destaca qual pilar precisa de ação imediata.",
      },
      trend: {
        title: isEn ? "4. Hourly OEE Trend (%)" : "4. Tendência OEE (%)",
        text: isEn
          ? "Tracks OEE evolution hour by hour against the dashed 65% target line. Hover any dot for full pillar breakdown."
          : "Acompanha a evolução do OEE hora a hora contra a linha tracejada da Meta 65%. Passe o mouse nos pontos para ver os 3 pilares.",
      },
      metrics: {
        title: isEn ? "5. Overall Metrics" : "5. Índices Gerais",
        text: isEn
          ? "Consolidated KPI cards for the selected date/shift. Cards turn soft red automatically whenever a metric drops below 65%."
          : "Cartões consolidados do dia/turno selecionado. Ficam destacados em vermelho suave automaticamente sempre que algum índice estiver abaixo de 65%.",
      },
      benchOee: {
        title: isEn ? "6. OEE by Bench (%)" : "6. OEE por Bancada (%)",
        text: isEn
          ? "Compares every test bench (B01–B04) and Packaging against the 65% dashed target. Click any bar to isolate that bench across all charts."
          : "Compara todas as bancadas (B01–B04) e Embalagem contra a meta tracejada de 65%. Clique em qualquer barra para isolar aquela bancada.",
      },
      shiftProd: {
        title: isEn ? "7. Active PO & Shift Production" : "7. OP Ativa e Produção do Turno",
        text: isEn
          ? "Shows the Active PO (Tested, Cleared for packaging, and Packed) plus separated counts for Test Benches (Good vs. Rework) and Packaging (Packed vs. Non-Conf.)."
          : "Exibe a OP Ativa (Ensaiados, Liberados p/ embalagem e Embalados) e separa claramente os totais das Bancadas (Boas vs. Retrabalho) da Embalagem (Embalados vs. Não Conf.).",
      },
      hourlyProd: {
        title: isEn ? "8. Hourly Production" : "8. Produção por Hora",
        text: isEn
          ? "Displays meters tested per hour compared to the dynamic Hourly Target line. Green bars met the hourly pace; soft red bars fell short."
          : "Mostra os medidores ensaiados por hora frente à linha dinâmica de Meta/Hora. Barras verdes bateram o ritmo; vermelhas ficaram abaixo.",
      },
      pending: {
        title: isEn ? "9. Active PO Pending Matrix (1–4)" : "9. Pendências da OP (Matriz 1–4)",
        text: isEn
          ? "Lists ONLY already-tested meters in the active PO needing operator fix: (1) Failed, (2) No Seal, (3) No INMETRO, (4) No/Failed EMP. Meters vanish automatically once fixed."
          : "Lista SOMENTE medidores já ensaiados da OP ativa que exigem correção: (1) Reprovado, (2) Sem Lacre, (3) Sem Inmetro, (4) Sem/Erro EMP. Ao corrigir, somem automaticamente.",
      },
    }),
    [isEn]
  );

  const zoomScale = zoomPct / 100;

  const monitorCanvas = (
    <div
      className={`${
        isTvMode ? "fixed inset-0 z-50 overflow-y-auto" : "min-h-full w-full overflow-x-auto"
      } bg-[#018AD2] text-white antialiased selection:bg-white/25`}
    >
      <div
        className="flex flex-col gap-3 p-3 sm:p-4 mx-auto relative"
        style={{
          zoom: zoomScale,
          minHeight: isTvMode
            ? `calc(100vh / ${zoomScale})`
            : `calc((100vh - 56px) / ${zoomScale})`,
          maxWidth: zoomPct < 100 ? "none" : "1920px",
        }}
      >
        {/* Banner flutuante quando os balões de ajuda (?) estão ativos */}
        {showHelpBalloons && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-[#012642] border-2 border-[#FDE047] text-white px-4 py-2 rounded-full shadow-2xl">
            <HelpCircle className="w-4 h-4 text-[#FDE047]" />
            <span className="text-xs font-bold">
              {isEn
                ? "Help callouts active — Click '?' or press ESC to hide"
                : "Balões explicativos ativos — Clique em '?' ou pressione ESC para ocultar"}
            </span>
            <button
              type="button"
              onClick={() => setShowHelpBalloons(false)}
              className="flex items-center justify-center w-5 h-5 rounded-full bg-[#FDE047] text-[#012642] hover:brightness-110 cursor-pointer"
              title={isEn ? "Hide callouts" : "Ocultar balões"}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TOP HEADER BAR — FUNDO PADRÃO ZENNER #018AD2 */}
        <header
          data-tour="monitor-header"
          className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-md shadow-[#004470]/35"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-32 sm:w-36 h-10 rounded overflow-hidden border border-white/80 bg-white shrink-0 shadow-sm">
              <img
                src="/Banner_Esquerdo.png"
                alt="Logo ZENNER"
                className="w-full h-full object-cover object-[50%_11%]"
              />
            </div>
            <div className="flex flex-col">
              <h1 className="text-base sm:text-xl font-bold text-white tracking-tight leading-tight">
                {isEn
                  ? "OEE Dashboard · Production Monitoring"
                  : "Painel OEE · Monitoramento de Produção"}
              </h1>
              <span className="text-xs font-semibold text-[#D6EEFF] tracking-wide">
                {isEn
                  ? `Metering Solutions · Industrial Plant · ${activeShiftSubtitle}`
                  : `Soluções em Medição · Planta Industrial · ${activeShiftSubtitle}`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Legenda rápida de critérios */}
            <div className="hidden 2xl:flex items-center gap-2.5 bg-[#014473] border border-[#7DD3FC]/45 rounded px-2.5 py-1.5 text-[11px] font-bold">
              <span className="flex items-center gap-1 text-white">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
                {isEn ? `On Target (≥${META_CRITERIO_PCT}%)` : `Dentro Meta (≥${META_CRITERIO_PCT}%)`}
              </span>
              <span className="flex items-center gap-1 text-white">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F87171]" />
                {isEn ? "Below Target" : "Fora Meta"}
              </span>
            </div>

            {/* Seletor de Idioma PT / EN (PT como padrão no Monitor) */}
            <div className="flex items-center gap-0.5 bg-[#014473] border border-[#7DD3FC]/55 rounded p-0.5">
              <button
                type="button"
                onClick={() => setLang("pt")}
                className={`px-2 py-1 rounded text-[11px] font-extrabold transition-colors cursor-pointer ${
                  !isEn
                    ? "bg-white text-[#014473] shadow-xs"
                    : "text-white/80 hover:text-white hover:bg-[#0369A1]"
                }`}
                title="Português"
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2 py-1 rounded text-[11px] font-extrabold transition-colors cursor-pointer ${
                  isEn
                    ? "bg-white text-[#014473] shadow-xs"
                    : "text-white/80 hover:text-white hover:bg-[#0369A1]"
                }`}
                title="English"
              >
                EN
              </button>
            </div>

            {/* Controle de Zoom do Monitor TV (Padrão 67%) */}
            <select
              value={zoomPct}
              onChange={(e) => setZoomPct(Number(e.target.value))}
              className="bg-[#014473] border border-[#7DD3FC]/55 rounded px-2 py-1.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-white cursor-pointer"
              title={isEn ? "Monitor TV Zoom" : "Zoom do Monitor TV"}
            >
              <option value={67} className="bg-[#014473]">67%</option>
              <option value={75} className="bg-[#014473]">75%</option>
              <option value={85} className="bg-[#014473]">85%</option>
              <option value={100} className="bg-[#014473]">100%</option>
            </select>

            {/* Botão "?" — Liga / Desliga Balões Explicativos Sobrepostos */}
            <button
              type="button"
              onClick={() => setShowHelpBalloons((v) => !v)}
              className={`flex items-center justify-center w-8 h-8 rounded-full border font-extrabold text-sm transition-all cursor-pointer ${
                showHelpBalloons
                  ? "bg-[#FDE047] text-[#012642] border-white ring-2 ring-[#FDE047]/60 scale-105"
                  : "bg-[#014473] hover:bg-[#0369A1] text-[#FDE047] border-[#FDE047]/75"
              }`}
              title={
                isEn
                  ? "Toggle explanatory help callouts over each panel"
                  : "Mostrar/ocultar balões explicativos sobre cada área da tela"
              }
              aria-pressed={showHelpBalloons}
            >
              ?
            </button>

            {/* Seletor de Data */}
            <div className="flex items-center gap-1.5 bg-[#014473] border border-[#7DD3FC]/55 rounded px-2 py-1">
              <Calendar className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-mono font-semibold text-white focus:outline-none [color-scheme:dark] cursor-pointer"
                title={isEn ? "Select Date" : "Selecionar Data"}
              />
            </div>

            {/* Seletor de Turno (Padrão: Dia Completo / Full Day) */}
            <select
              value={selectedTurno}
              onChange={(e) => setSelectedTurno(e.target.value)}
              className="bg-[#014473] border border-[#7DD3FC]/55 rounded px-2 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-white cursor-pointer"
              title={isEn ? "Filter Shift" : "Filtrar Turno"}
            >
              <option value="all" className="bg-[#014473]">
                {isEn ? "Full Day (All)" : "Dia Completo (Todos)"}
              </option>
              <option value="t1" className="bg-[#014473]">
                {isEn ? "1st Shift (05:42–15:00)" : "1º Turno (05:42–15:00)"}
              </option>
              <option value="t2" className="bg-[#014473]">
                {isEn ? "2nd Shift (15:00–23:59)" : "2º Turno (15:00–23:59)"}
              </option>
            </select>

            {/* Atualizar agora */}
            <button
              type="button"
              onClick={() => {
                refetchAll();
                if (selectedBancada !== "all") refetchBench();
                refetchParadas();
                refetchPendencias();
              }}
              className="flex items-center justify-center bg-[#014473] hover:bg-[#0369A1] border border-[#7DD3FC]/55 rounded px-2 py-1.5 text-xs font-semibold text-[#7DD3FC] transition-colors cursor-pointer"
              title={isEn ? "Refresh data now" : "Atualizar dados agora"}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            </button>

            {/* Modo TV */}
            <button
              type="button"
              onClick={toggleTvMode}
              className="flex items-center gap-1.5 bg-[#014473] hover:bg-[#0369A1] border border-white/55 rounded px-2.5 py-1.5 text-xs font-bold text-white transition-colors cursor-pointer"
              title={
                isTvMode
                  ? isEn
                    ? "Exit TV Mode (ESC)"
                    : "Sair do Modo TV (ESC)"
                  : isEn
                  ? "Expand to Full-Screen TV Mode"
                  : "Expandir para Modo TV (Tela Cheia)"
              }
            >
              {isTvMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span className="hidden sm:inline">{isEn ? "Exit TV" : "Sair TV"}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span className="hidden sm:inline">{isEn ? "TV Mode" : "Modo TV"}</span>
                </>
              )}
            </button>

            {/* Selo TEMPO REAL */}
            <div className="flex items-center gap-1.5 bg-[#014473] border border-[#7DD3FC]/60 rounded px-2.5 py-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#4ADE80] animate-pulse shadow-[0_0_8px_#4ADE80]" />
              <span className="text-xs font-bold text-[#4ADE80] uppercase tracking-wider">
                {isEn ? "Live" : "Tempo Real"}
              </span>
            </div>

            {/* Relógio Digital */}
            <div className="bg-[#014473] border border-[#7DD3FC]/60 rounded px-2.5 py-1">
              <time className="font-mono text-base sm:text-lg font-bold text-white tabular-nums tracking-wider">
                {clockStr}
              </time>
            </div>
          </div>
        </header>

        {/* CORPO PRINCIPAL + TABELA DE PENDÊNCIAS DA OP À DIREITA */}
        <div className="flex flex-col xl:flex-row gap-3 flex-1 min-h-0">
          {/* COLUNA PRINCIPAL ESQUERDA (PAINEL OEE SCADA) */}
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            {/* ROW 1: STATUS DO TURNO HOJE */}
            <section
              data-tour="monitor-timeline"
              aria-label={isEn ? "Daily Shift Timeline" : "Linha do Tempo Diária"}
              className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg px-4 py-3 flex flex-col gap-2 shadow-md shadow-[#004470]/30 relative"
            >
              <HelpBalloon
                show={showHelpBalloons}
                title={helpTexts.timeline.title}
                text={helpTexts.timeline.text}
                positionClass="top-2 left-1/2 -translate-x-1/2"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#7DD3FC]" />
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    {isEn ? "Shift Status Today" : "Status do Turno Hoje"}
                  </h2>
                  {selectedBancada !== "all" && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#014473] border border-[#7DD3FC]/70 text-white">
                      {translateBenchName(selectedBancada, isEn)}
                    </span>
                  )}
                  {hoveredSegment && (
                    <span
                      className={`text-xs font-mono border text-white px-2.5 py-0.5 rounded shadow ${
                        hoveredSegment.type === "stop"
                          ? "bg-[#3B1522] border-[#F87171]"
                          : "bg-[#01365D] border-[#7DD3FC]"
                      }`}
                    >
                      {hoveredSegment.startLabel}–{hoveredSegment.endLabel} (
                      {hoveredSegment.durationMin} min) ·{" "}
                      <strong>{hoveredSegment.typeName}</strong> — {hoveredSegment.detail}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-sm bg-[#22C55E]" />
                    <span className="text-white">{isEn ? "Producing" : "Produzindo"}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-sm bg-[#FACC15]" />
                    <span className="text-white">
                      {isEn ? "Setup / Adjust" : "Setup / Ajuste"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-sm bg-[#F87171]" />
                    <span className="text-white">{isEn ? "Downtime" : "Parada"}</span>
                  </div>
                </div>
              </div>

              <div className="relative w-full h-7 bg-[#014473] border border-[#7DD3FC]/60 rounded-full overflow-hidden flex">
                {timelineSegments.map((seg, idx) => {
                  const bgClass =
                    seg.type === "producing"
                      ? "bg-[#22C55E] hover:brightness-110"
                      : seg.type === "setup"
                      ? "bg-[#FACC15] hover:brightness-110"
                      : seg.type === "stop"
                      ? "bg-[#F87171] hover:brightness-110"
                      : "bg-[#014473]";
                  return (
                    <div
                      key={`${seg.startLabel}-${idx}`}
                      className={`h-full ${bgClass} transition-all duration-200 cursor-pointer`}
                      style={{ width: `${seg.widthPct}%` }}
                      onMouseEnter={() => setHoveredSegment(seg)}
                      onMouseLeave={() => setHoveredSegment(null)}
                    />
                  );
                })}
                {nowMarkerPct !== null && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#FFFFFF] pointer-events-none"
                    style={{ left: `${nowMarkerPct}%` }}
                    title={`${isEn ? "Now" : "Agora"}: ${clockStr}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-9 text-center">
                {timelineTicks.map((tick, idx) => (
                  <span
                    key={`${tick}-${idx}`}
                    className="font-mono text-xs font-semibold text-white tabular-nums"
                  >
                    {tick}
                  </span>
                ))}
              </div>
            </section>

            {/* ROW 2: 3-COLUMN SCADA GRID */}
            <div data-tour="monitor-oee" className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* COLUNA ESQUERDA (3 cols): Equipamento Atual + Referência da Indústria OEE + Observação */}
              <section className="lg:col-span-3 bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-3.5 flex flex-col justify-between gap-2.5 shadow-md shadow-[#004470]/30 relative">
                <HelpBalloon
                  show={showHelpBalloons}
                  title={helpTexts.equipment.title}
                  text={helpTexts.equipment.text}
                  positionClass="top-2 left-2 right-2"
                />
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#7DD3FC]" />
                    <h2 className="text-base font-bold text-white">
                      {isEn ? "Active Equipment" : "Equipamento Atual"}
                    </h2>
                  </div>

                  <select
                    value={selectedBancada}
                    onChange={(e) => setSelectedBancada(e.target.value)}
                    className="w-full bg-[#014473] border border-[#7DD3FC]/65 rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-white cursor-pointer"
                  >
                    <option value="all" className="bg-[#014473]">
                      {isEn ? "All Benches (Plant)" : "Todas as Bancadas (Planta)"}
                    </option>
                    <option value="Bancada 1" className="bg-[#014473]">
                      {isEn ? "Bench 01 · Gas Testing" : "Bancada 01 · Ensaio Gás"}
                    </option>
                    <option value="Bancada 2" className="bg-[#014473]">
                      {isEn ? "Bench 02 · Gas Testing" : "Bancada 02 · Ensaio Gás"}
                    </option>
                    <option value="Bancada 3" className="bg-[#014473]">
                      {isEn ? "Bench 03 · Gas Testing" : "Bancada 03 · Ensaio Gás"}
                    </option>
                    <option value="Bancada 4" className="bg-[#014473]">
                      {isEn ? "Bench 04 · Gas Testing" : "Bancada 04 · Ensaio Gás"}
                    </option>
                    <option value="Embalagem" className="bg-[#014473]">
                      {isEn ? "Packaging · Final Line" : "Embalagem · Linha Final"}
                    </option>
                  </select>

                  <div className="flex flex-col gap-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#CDEAFF] font-medium">
                        {isEn ? "Equipment:" : "Equipamento:"}
                      </span>
                      <span className="font-mono font-bold text-white text-right truncate">
                        {selectedEquipmentInfo.equipLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#CDEAFF] font-medium">
                        {isEn ? "Product:" : "Produto:"}
                      </span>
                      <span className="font-semibold text-white text-right truncate">
                        {selectedEquipmentInfo.produtoLabel}
                      </span>
                    </div>
                    {(pendenciasData?.op?.op_num || selectedEquipmentInfo.topOp) && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#CDEAFF] font-medium">
                          {isEn ? "Active PO:" : "OP em Trabalho:"}
                        </span>
                        <span className="font-mono font-bold text-[#7DD3FC] text-right">
                          {isEn ? "PO-" : "OP-"}
                          {pendenciasData?.op?.op_num || selectedEquipmentInfo.topOp?.op_num}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Gráfico Aprimorado: Referência da Indústria — OEE (na área demarcada) */}
                <IndustryBenchmarkGauge oeeValue={kpis.oee} isEn={isEn} />

                {/* Observação */}
                <div
                  className={`rounded-md p-2.5 flex flex-col gap-1 border transition-colors ${
                    !oeeIsOk
                      ? "bg-[#7F1D1D]/45 border-[#F87171]/80"
                      : "bg-[#014473] border-[#7DD3FC]/55"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {!oeeIsOk ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                    )}
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        !oeeIsOk ? "text-[#FCA5A5]" : "text-[#7DD3FC]"
                      }`}
                    >
                      {!oeeIsOk
                        ? isEn
                          ? "Note · Attention"
                          : "Observação · Atenção"
                        : isEn
                        ? "Observation"
                        : "Observação"}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-white">
                    {selectedEquipmentInfo.obsText}
                  </p>
                </div>
              </section>

              {/* COLUNA CENTRAL (4 cols): Pilares do OEE + Tendência OEE (%) */}
              <div className="lg:col-span-4 flex flex-col gap-3">
                {/* Pilares do OEE */}
                <section className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-4 flex flex-col gap-2 shadow-md shadow-[#004470]/30 relative">
                  <HelpBalloon
                    show={showHelpBalloons}
                    title={helpTexts.pillars.title}
                    text={helpTexts.pillars.text}
                    positionClass="top-2 right-2"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-[#7DD3FC]" />
                      <h2 className="text-base font-bold text-white">
                        {isEn ? "OEE Pillars" : "Pilares do OEE"}
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#D6EEFF]">
                      {isEn ? "Target" : "Meta"} ≥ {META_CRITERIO_PCT}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <ScadaGauge
                      label={isEn ? "Availability" : "Disponibilidade"}
                      value={kpis.disponibilidade}
                      hasData={hasProcessData}
                      detail={`${isEn ? "Down" : "Parado"}: ${kpis.tempoParadoMin || 0} min`}
                      isEn={isEn}
                    />
                    <ScadaGauge
                      label="Performance"
                      value={kpis.performance}
                      hasData={hasProcessData}
                      detail={`${isEn ? "Out" : "Prod"}: ${formatInt(
                        kpis.totalProduzido,
                        isEn
                      )} ${isEn ? "pcs" : "un"}`}
                      isEn={isEn}
                    />
                    <ScadaGauge
                      label={isEn ? "Quality" : "Qualidade"}
                      value={kpis.qualidade}
                      hasData={hasProcessData}
                      detail={`${isEn ? "Rework" : "Retrabalho"}: ${formatInt(
                        kpis.totalRefugo,
                        isEn
                      )} ${isEn ? "pcs" : "un"}`}
                      isEn={isEn}
                    />
                  </div>
                </section>

                {/* Tendência OEE (%) */}
                <section className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-4 flex-1 flex flex-col justify-between gap-2 shadow-md shadow-[#004470]/30 relative">
                  <HelpBalloon
                    show={showHelpBalloons}
                    title={helpTexts.trend.title}
                    text={helpTexts.trend.text}
                    positionClass="top-2 right-2"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#7DD3FC]" />
                      <h2 className="text-base font-bold text-white">
                        {isEn ? "OEE Trend (%)" : "Tendência OEE (%)"}
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-bold text-white">
                      {isEn ? "Target" : "Meta"} {META_CRITERIO_PCT}%
                    </span>
                  </div>

                  <div className="w-full h-36">
                    {hourlyRechartsData.length === 0 ? (
                      <div className="w-full h-full flex items-center justify-center text-xs text-white/80">
                        {isEn
                          ? "No hourly history for selected filter"
                          : "Sem histórico horário para o filtro selecionado"}
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={hourlyRechartsData}
                          margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="oeeTrendGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop
                                offset="5%"
                                stopColor={trendStrokeColor}
                                stopOpacity={0.38}
                              />
                              <stop
                                offset="95%"
                                stopColor={trendStrokeColor}
                                stopOpacity={0.03}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            stroke="#FFFFFF"
                            strokeOpacity={0.18}
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="horaCurta"
                            stroke={COLOR_WHITE}
                            tick={{ fill: COLOR_WHITE, fontSize: 11, fontFamily: "monospace" }}
                            axisLine={{ stroke: COLOR_WHITE, strokeOpacity: 0.45 }}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            ticks={[0, 25, 50, 65, 100]}
                            stroke={COLOR_WHITE}
                            tick={{ fill: COLOR_WHITE, fontSize: 10, fontFamily: "monospace" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <RechartsTooltip content={<TrendTooltip isEn={isEn} />} />
                          <ReferenceLine
                            y={META_CRITERIO_PCT}
                            stroke={COLOR_WHITE}
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                          />
                          <Area
                            type="monotone"
                            dataKey="oee"
                            stroke={trendStrokeColor}
                            strokeWidth={2.5}
                            fill="url(#oeeTrendGrad)"
                            dot={<TrendPointDot />}
                            activeDot={{
                              r: 6,
                              fill: COLOR_WHITE,
                              stroke: trendStrokeColor,
                              strokeWidth: 2,
                            }}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>
              </div>

              {/* COLUNA DIREITA (5 cols): Índices Gerais + OEE por Bancada (%) */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {/* Índices Gerais */}
                <section className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-4 flex flex-col gap-2.5 shadow-md shadow-[#004470]/30 relative">
                  <HelpBalloon
                    show={showHelpBalloons}
                    title={helpTexts.metrics.title}
                    text={helpTexts.metrics.text}
                    positionClass="top-2 right-2"
                  />
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#7DD3FC]" />
                    <h2 className="text-base font-bold text-white">
                      {isEn ? "Overall Metrics" : "Índices Gerais"}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: isEn ? "Global OEE" : "OEE Global", val: kpis.oee },
                      {
                        label: isEn ? "Shift Avail." : "Disp. Turno",
                        val: kpis.disponibilidade,
                      },
                      { label: isEn ? "Shift Perf." : "Perf. Turno", val: kpis.performance },
                      { label: isEn ? "Quality" : "Qualidade", val: kpis.qualidade },
                    ].map((item) => {
                      const ok = !hasProcessData || isWithinCriteria(item.val);
                      return (
                        <div
                          key={item.label}
                          className={`rounded-md px-2.5 py-2.5 flex flex-col items-center justify-center gap-1 border transition-colors ${
                            !ok
                              ? "bg-[#7F1D1D]/50 border-[#F87171]/85"
                              : "bg-[#014473] border-[#7DD3FC]/55"
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            {!ok ? (
                              <AlertCircle className="w-4 h-4 shrink-0 text-[#FCA5A5]" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4ADE80]" />
                            )}
                            <span className="font-mono text-base sm:text-lg font-bold text-white tabular-nums">
                              {formatPct(item.val, isEn)}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-white/95 text-center">
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* OEE por Bancada (%) */}
                <section className="bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-4 flex-1 flex flex-col justify-between gap-2 shadow-md shadow-[#004470]/30 relative">
                  <HelpBalloon
                    show={showHelpBalloons}
                    title={helpTexts.benchOee.title}
                    text={helpTexts.benchOee.text}
                    positionClass="top-2 right-2"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#7DD3FC]" />
                      <h2 className="text-base font-bold text-white">
                        {isEn ? "OEE by Bench (%)" : "OEE por Bancada (%)"}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-[#D6EEFF]">
                      {allCentros.filter((c) => (c.produzido || 0) > 0).length}{" "}
                      {isEn ? "Active Benches" : "Bancadas Ativas"}
                    </span>
                  </div>

                  <div className="w-full h-40">
                    {centerRechartsData.length === 0 ? (
                      <div className="w-full h-full flex items-center justify-center text-xs text-white/80">
                        {isEn
                          ? "No work centers available"
                          : "Sem centros de trabalho disponíveis"}
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={centerRechartsData}
                          margin={{ top: 22, right: 12, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke="#FFFFFF"
                            strokeOpacity={0.18}
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="shortName"
                            stroke={COLOR_WHITE}
                            tick={{
                              fill: COLOR_WHITE,
                              fontSize: 11,
                              fontFamily: "monospace",
                              fontWeight: 700,
                            }}
                            axisLine={{ stroke: COLOR_WHITE, strokeOpacity: 0.5 }}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            ticks={[0, 35, 65, 100]}
                            stroke={COLOR_WHITE}
                            tick={{ fill: COLOR_WHITE, fontSize: 10, fontFamily: "monospace" }}
                            tickFormatter={(v) => `${v}%`}
                            axisLine={false}
                            tickLine={false}
                          />
                          <RechartsTooltip
                            content={<CenterOeeTooltip isEn={isEn} />}
                            cursor={{ fill: "rgba(255,255,255,0.08)" }}
                          />
                          <ReferenceLine
                            y={META_CRITERIO_PCT}
                            stroke={COLOR_WHITE}
                            strokeDasharray="4 4"
                            strokeWidth={1.6}
                          />
                          <Bar
                            dataKey="oeeNum"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={42}
                            isAnimationActive={false}
                            className="cursor-pointer"
                            onClick={(barData: any) => {
                              if (!barData?.nome) return;
                              setSelectedBancada((prev) =>
                                prev.toLowerCase() === barData.nome.toLowerCase()
                                  ? "all"
                                  : barData.nome
                              );
                            }}
                          >
                            {centerRechartsData.map((entry) => {
                              const isSelected =
                                selectedBancada.toLowerCase() === entry.nome.toLowerCase();
                              const hasProd = (entry.produzido || 0) > 0;
                              const fill = !hasProd
                                ? "#014473"
                                : isWithinCriteria(entry.oeeNum)
                                ? COLOR_OK_GREEN
                                : COLOR_SOFT_RED;
                              return (
                                <Cell
                                  key={entry.id || entry.nome}
                                  fill={fill}
                                  stroke={
                                    isSelected ? COLOR_WHITE : "rgba(255,255,255,0.28)"
                                  }
                                  strokeWidth={isSelected ? 2.2 : 1}
                                  fillOpacity={
                                    selectedBancada === "all" || isSelected ? 0.96 : 0.42
                                  }
                                />
                              );
                            })}
                            <LabelList
                              dataKey="oeeLabel"
                              position="top"
                              fill={COLOR_WHITE}
                              fontSize={11}
                              fontWeight={700}
                              fontFamily="monospace"
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>
              </div>
            </div>

            {/* ROW 3: 2-COLUMN BOTTOM GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1">
              {/* ESQUERDA (5 cols): Produção do Turno + OP Ativa (Separado: Bancadas x Embalagem) */}
              <section className="lg:col-span-5 bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-3.5 flex flex-col justify-between gap-2.5 shadow-md shadow-[#004470]/30 relative">
                <HelpBalloon
                  show={showHelpBalloons}
                  title={helpTexts.shiftProd.title}
                  text={helpTexts.shiftProd.text}
                  positionClass="top-2 right-2"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="w-4 h-4 text-[#7DD3FC]" />
                    <h2 className="text-base font-bold text-white">
                      {isEn ? "Shift Production" : "Produção do Turno"}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono font-bold">
                    <span className="px-2 py-0.5 rounded bg-[#014473] border border-[#7DD3FC]/45 text-white">
                      {isEn ? "Benches:" : "Bancadas:"}{" "}
                      {formatInt(separatedProduction.bancadasTotal, isEn)}{" "}
                      {isEn ? "pcs" : "un"}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#014473] border border-[#4ADE80]/55 text-[#4ADE80]">
                      {isEn ? "Pack:" : "Emb.:"}{" "}
                      {formatInt(separatedProduction.embBoas, isEn)}{" "}
                      {isEn ? "pcs" : "un"}
                    </span>
                  </div>
                </div>

                {/* Bloco OP Ativa (movido da lateral direita para área inferior esquerda) */}
                <div className="bg-[#014473] border border-[#7DD3FC]/50 rounded-md px-2.5 py-2 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC] shrink-0">
                      {isEn ? "Active PO" : "OP Ativa"}
                    </span>
                    <select
                      value={selectedOpMonitor}
                      onChange={(e) => {
                        setSelectedOpMonitor(e.target.value);
                        setPendenciaFilter("all");
                      }}
                      className="bg-[#025C96] border border-[#7DD3FC]/60 rounded px-2 py-0.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-white cursor-pointer max-w-[230px]"
                      title={isEn ? "Select active PO" : "Selecionar OP em trabalho"}
                    >
                      <option value="auto" className="bg-[#014473]">
                        Auto: {isEn ? "PO-" : "OP-"}
                        {pendenciasData?.op?.op_num || "—"}
                      </option>
                      {(pendenciasData?.availableOps || []).map((opItem) => (
                        <option
                          key={opItem.op_num}
                          value={opItem.op_num}
                          className="bg-[#014473]"
                        >
                          {isEn ? "PO-" : "OP-"}
                          {opItem.op_num}
                          {opItem.ativa ? (isEn ? " (Running)" : " (Em trabalho)") : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  {pendenciasData?.op?.descricao && (
                    <p
                      className="text-[11px] text-[#D6EEFF] truncate"
                      title={pendenciasData.op.descricao}
                    >
                      {pendenciasData.op.descricao}
                    </p>
                  )}
                  {pendenciasData?.op && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-1 border-t border-white/15">
                      <span className="text-[#CDEAFF]">
                        {isEn ? "Tested:" : "Ensaiados:"}{" "}
                        <strong className="text-white">
                          {formatInt(pendenciasData.op.total_ensaiados, isEn)}/
                          {formatInt(pendenciasData.op.total_op, isEn)}
                        </strong>
                      </span>
                      <span className="text-[#7DD3FC] font-semibold">
                        {isEn ? "Cleared:" : "Liberados:"}{" "}
                        <strong className="text-white">
                          {formatInt(pendenciasData.op.total_ok_completo, isEn)}
                        </strong>
                      </span>
                      <span className="text-[#4ADE80] font-bold">
                        {isEn ? "Packed:" : "Embalados:"}{" "}
                        {formatInt(
                          pendenciasData.op.total_embalados ?? separatedProduction.embBoas,
                          isEn
                        )}
                        /{formatInt(pendenciasData.op.total_op, isEn)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch my-auto">
                  {/* Coluna Esquerda (5 cols): Totais Separados — Bancadas vs Embalagem */}
                  <div className="sm:col-span-5 flex flex-col gap-2 justify-between">
                    {/* Bloco Bancadas (Ensaios B01–B04) */}
                    <div className="bg-[#014473] border border-[#7DD3FC]/55 rounded-md p-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#7DD3FC]">
                        <span>{isEn ? "Test Benches" : "Bancadas (Ensaios)"}</span>
                        <span className="font-mono text-white">
                          {formatInt(separatedProduction.bancadasTotal, isEn)} {isEn ? "pcs" : "un"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="bg-[#013860] border border-[#4ADE80]/45 rounded px-2 py-1.5 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono text-base font-bold text-[#4ADE80] tabular-nums leading-none">
                              {formatInt(separatedProduction.bancadasBoas, isEn)}
                            </span>
                            <span className="text-[10px] font-semibold text-white truncate">
                              {isEn ? "Good" : "Boas"}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`rounded px-2 py-1.5 flex items-center gap-1.5 border ${
                            separatedProduction.bancadasRetrabalho > 0
                              ? "bg-[#7F1D1D]/50 border-[#F87171]/80"
                              : "bg-[#013860] border-[#7DD3FC]/35"
                          }`}
                        >
                          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono text-base font-bold text-white tabular-nums leading-none">
                              {formatInt(separatedProduction.bancadasRetrabalho, isEn)}
                            </span>
                            <span className="text-[10px] font-semibold text-[#FCA5A5] truncate">
                              {isEn ? "Rework" : "Retrabalho"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bloco Embalagem (Separado das Bancadas) */}
                    <div className="bg-[#014473] border border-[#4ADE80]/55 rounded-md p-2 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#4ADE80]">
                        <span>{isEn ? "Packaging" : "Embalagem"}</span>
                        <span className="font-mono text-white">
                          {formatInt(separatedProduction.embTotal, isEn)} {isEn ? "pcs" : "un"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="bg-[#013860] border border-[#4ADE80]/45 rounded px-2 py-1.5 flex items-center gap-1.5">
                          <PackageCheck className="w-4 h-4 text-[#4ADE80] shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono text-base font-bold text-[#4ADE80] tabular-nums leading-none">
                              {formatInt(separatedProduction.embBoas, isEn)}
                            </span>
                            <span className="text-[10px] font-semibold text-white truncate">
                              {isEn ? "Packed" : "Embalados"}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`rounded px-2 py-1.5 flex items-center gap-1.5 border ${
                            separatedProduction.embNc > 0
                              ? "bg-[#7F1D1D]/50 border-[#F87171]/80"
                              : "bg-[#013860] border-[#7DD3FC]/35"
                          }`}
                        >
                          <AlertCircle className="w-4 h-4 text-[#FCA5A5] shrink-0" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono text-base font-bold text-white tabular-nums leading-none">
                              {formatInt(separatedProduction.embNc, isEn)}
                            </span>
                            <span className="text-[10px] font-semibold text-[#FCA5A5] truncate">
                              {isEn ? "Non-Conf." : "Não Conf."}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Coluna Direita (7 cols): Tabela por Bancada + Linha Separada da Embalagem */}
                  <div className="sm:col-span-7 overflow-x-auto flex items-center">
                    <table className="w-full text-left border-collapse border border-[#7DD3FC]/45 text-xs">
                      <thead>
                        <tr className="bg-[#014473] text-white">
                          <th className="py-1.5 px-2 border-b border-r border-[#7DD3FC]/35 font-bold">
                            {isEn ? "Station" : "Posto"}
                          </th>
                          <th className="py-1.5 px-2 border-b border-r border-[#7DD3FC]/35 font-bold">
                            {isEn ? "Model" : "Modelo"}
                          </th>
                          <th className="py-1.5 px-2 border-b border-r border-[#7DD3FC]/35 font-bold text-right">
                            {isEn ? "Act." : "Real."}
                          </th>
                          <th className="py-1.5 px-2 border-b border-[#7DD3FC]/35 font-bold">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {benchTableRows.map((row) => {
                          const isSel =
                            selectedBancada.toLowerCase() === row.nome.toLowerCase();
                          const isEmbRow = row.nome.toLowerCase() === "embalagem";
                          return (
                            <tr
                              key={row.nome}
                              onClick={() =>
                                setSelectedBancada((prev) =>
                                  prev.toLowerCase() === row.nome.toLowerCase()
                                    ? "all"
                                    : row.nome
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isEmbRow ? "border-t-2 border-t-[#7DD3FC]/80" : ""
                              } ${
                                row.isAlertRow
                                  ? "bg-[#7F1D1D]/45 hover:bg-[#7F1D1D]/65"
                                  : isSel
                                  ? "bg-[#018AD2]/65"
                                  : "bg-[#014473]/75 hover:bg-[#0369A1]"
                              }`}
                            >
                              <td className="py-1.5 px-2 border-b border-r border-white/20 font-mono font-bold text-white">
                                {row.short}
                              </td>
                              <td className="py-1.5 px-2 border-b border-r border-white/20 font-mono text-white">
                                {row.modelo}
                              </td>
                              <td className="py-1.5 px-2 border-b border-r border-white/20 font-mono font-bold text-white text-right tabular-nums">
                                {formatInt(row.realizado, isEn)}
                              </td>
                              <td className="py-1.5 px-2 border-b border-white/20 font-bold">
                                {row.hasProd ? (
                                  <span
                                    className={
                                      row.isAlertRow ? "text-[#FCA5A5]" : "text-[#4ADE80]"
                                    }
                                  >
                                    {row.statusLabel}
                                  </span>
                                ) : (
                                  <span className="text-white/60">
                                    {isEn ? "Idle" : "Inativo"}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* DIREITA (7 cols): Produção por Hora */}
              <section className="lg:col-span-7 bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-4 flex flex-col justify-between gap-3 shadow-md shadow-[#004470]/30 relative">
                <HelpBalloon
                  show={showHelpBalloons}
                  title={helpTexts.hourlyProd.title}
                  text={helpTexts.hourlyProd.text}
                  positionClass="top-2 right-2"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tv className="w-4 h-4 text-[#7DD3FC]" />
                    <h2 className="text-base font-bold text-white">
                      {isEn ? "Hourly Production (pcs)" : "Produção por Hora (un)"}
                    </h2>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-semibold">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 rounded-sm bg-[#22C55E]" />
                      <span className="text-white">
                        {isEn ? "On Target" : "Dentro da Meta"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 rounded-sm bg-[#F87171]" />
                      <span className="text-white">
                        {isEn ? "Below Target" : "Abaixo da Meta"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block w-4 h-0.5 bg-white" />
                      <span className="text-white">
                        {isEn ? "Target/Hr" : "Meta/Hora"} ({formatInt(metaHoraUn, isEn)}{" "}
                        {isEn ? "pcs" : "un"})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="w-full h-52 sm:h-56">
                  {hourlyRechartsData.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-xs text-white/80">
                      {isEn
                        ? "Awaiting hourly production for selected date/shift"
                        : "Aguardando produção horária para a data/turno selecionado"}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={hourlyRechartsData}
                        margin={{ top: 22, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid
                          stroke="#FFFFFF"
                          strokeOpacity={0.18}
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="horaCurta"
                          stroke={COLOR_WHITE}
                          tick={{ fill: COLOR_WHITE, fontSize: 11, fontFamily: "monospace" }}
                          axisLine={{ stroke: COLOR_WHITE, strokeOpacity: 0.5 }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, maxHourlyDomain]}
                          stroke={COLOR_WHITE}
                          tick={{ fill: COLOR_WHITE, fontSize: 11, fontFamily: "monospace" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <RechartsTooltip
                          content={<HourlyProdTooltip meta={metaHoraUn} isEn={isEn} />}
                          cursor={{ fill: "rgba(255,255,255,0.08)" }}
                        />
                        <ReferenceLine
                          y={metaHoraUn}
                          stroke={COLOR_WHITE}
                          strokeWidth={2}
                          strokeDasharray="5 4"
                        />
                        <Bar
                          dataKey="produzido"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={38}
                          isAnimationActive={false}
                        >
                          {hourlyRechartsData.map((entry, idx) => {
                            const ok = entry.produzido >= metaHoraUn;
                            return (
                              <Cell
                                key={`hr-${idx}`}
                                fill={ok ? COLOR_OK_GREEN : COLOR_SOFT_RED}
                                stroke="rgba(255,255,255,0.28)"
                                strokeWidth={1}
                              />
                            );
                          })}
                          <LabelList
                            dataKey="produzido"
                            position="top"
                            fill={COLOR_WHITE}
                            fontSize={11}
                            fontWeight={700}
                            fontFamily="monospace"
                          />
                        </Bar>
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>
            </div>
          </div>

          {/* PAINEL LATERAL DIREITO: MEDIDORES ENSAIADOS COM PENDÊNCIA NA OP EM TRABALHO */}
          <aside
            data-tour="monitor-pendencias"
            aria-label={
              isEn ? "Active PO Pending Meters" : "Pendências da OP em Trabalho"
            }
            className="w-full xl:w-[370px] 2xl:w-[410px] shrink-0 bg-[#025C96] border border-[#7DD3FC]/55 rounded-lg p-3.5 flex flex-col gap-2.5 shadow-md shadow-[#004470]/30 xl:self-stretch relative"
          >
            <HelpBalloon
              show={showHelpBalloons}
              title={helpTexts.pending.title}
              text={helpTexts.pending.text}
              positionClass="top-12 left-3 right-3"
            />
            {/* Cabeçalho do Painel Lateral */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardList className="w-4 h-4 text-[#7DD3FC] shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  {isEn ? "PO Pending Meters" : "Pendências da OP"}
                </h2>
                {pendenciasData?.op?.op_num && (
                  <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#014473] border border-[#7DD3FC]/55 text-[#7DD3FC] shrink-0">
                    {isEn ? "PO-" : "OP-"}
                    {pendenciasData.op.op_num}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoScrollEnabled((v) => !v)}
                  className="flex items-center justify-center bg-[#014473] hover:bg-[#0369A1] border border-[#7DD3FC]/50 rounded p-1 text-[#7DD3FC] transition-colors cursor-pointer"
                  title={
                    autoScrollEnabled
                      ? isEn
                        ? "Pause TV auto-scroll"
                        : "Pausar rolagem automática TV"
                      : isEn
                      ? "Enable TV auto-scroll"
                      : "Ativar rolagem automática TV"
                  }
                >
                  {autoScrollEnabled ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                </button>
                <span
                  className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                    (pendenciasData?.op?.total_pendentes || 0) > 0
                      ? "bg-[#7F1D1D]/55 border-[#F87171]/85 text-white"
                      : "bg-[#014473] border-[#4ADE80]/80 text-[#4ADE80]"
                  }`}
                >
                  {formatInt(filteredPendencias.length, isEn)}
                </span>
              </div>
            </div>

            {/* Legenda Numerada e Filtros Rápidos (1=Reprovado, 2=Sem Lacre, 3=Sem Inmetro, 4=EMP) */}
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setPendenciaFilter("all")}
                className={`col-span-2 flex items-center justify-between px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                  pendenciaFilter === "all"
                    ? "bg-white text-[#014473] border-white"
                    : "bg-[#014473] hover:bg-[#0369A1] text-white border-[#7DD3FC]/45"
                }`}
              >
                <span>{isEn ? "All Pending" : "Todos os Pendentes"}</span>
                <span className="font-mono">
                  {formatInt(pendenciasData?.op?.total_pendentes || 0, isEn)}
                </span>
              </button>

              {[
                {
                  key: "reprovado" as const,
                  num: "1",
                  label: isEn ? "Failed" : "Reprovado",
                  count: pendenciasData?.resumo?.reprovado || 0,
                  Icon: XCircle,
                  badgeBg: "bg-[#F87171] text-[#01365D]",
                  activeRing: "ring-2 ring-[#F87171]",
                  alertBg: "bg-[#7F1D1D]/45 border-[#F87171]/80 hover:bg-[#7F1D1D]/65",
                  iconColor: "text-[#F87171]",
                },
                {
                  key: "sem_lacre" as const,
                  num: "2",
                  label: isEn ? "No Seal" : "Sem Lacre",
                  count: pendenciasData?.resumo?.sem_lacre || 0,
                  Icon: LockOpen,
                  badgeBg: "bg-[#FB923C] text-[#01365D]",
                  activeRing: "ring-2 ring-[#FB923C]",
                  alertBg: "bg-[#7C2D12]/45 border-[#FB923C]/80 hover:bg-[#7C2D12]/65",
                  iconColor: "text-[#FB923C]",
                },
                {
                  key: "sem_inmetro" as const,
                  num: "3",
                  label: isEn ? "No INMETRO" : "Sem Inmetro",
                  count: pendenciasData?.resumo?.sem_inmetro || 0,
                  Icon: Award,
                  badgeBg: "bg-[#FACC15] text-[#01365D]",
                  activeRing: "ring-2 ring-[#FACC15]",
                  alertBg: "bg-[#713F12]/45 border-[#FACC15]/80 hover:bg-[#713F12]/65",
                  iconColor: "text-[#FACC15]",
                },
                {
                  key: "sem_emp" as const,
                  num: "4",
                  label: isEn ? "No/Fail EMP" : "Sem / Erro EMP",
                  count: pendenciasData?.resumo?.sem_emp || 0,
                  Icon: Gauge,
                  badgeBg: "bg-[#C084FC] text-[#01365D]",
                  activeRing: "ring-2 ring-[#C084FC]",
                  alertBg: "bg-[#581C87]/45 border-[#C084FC]/80 hover:bg-[#581C87]/65",
                  iconColor: "text-[#C084FC]",
                },
              ].map((pill) => {
                const isActive = pendenciaFilter === pill.key;
                const hasAlerts = pill.count > 0;
                const PillIcon = pill.Icon;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() =>
                      setPendenciaFilter((prev) => (prev === pill.key ? "all" : pill.key))
                    }
                    className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded border transition-all cursor-pointer ${
                      isActive
                        ? `bg-white text-[#014473] border-white ${pill.activeRing}`
                        : hasAlerts
                        ? `${pill.alertBg} text-white`
                        : "bg-[#014473] hover:bg-[#0369A1] text-white/90 border-[#7DD3FC]/40"
                    }`}
                    title={`${isEn ? "Filter column" : "Filtrar coluna"} ${pill.num}: ${
                      pill.label
                    }`}
                  >
                    <span className="flex items-center gap-1 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-extrabold shrink-0 ${pill.badgeBg}`}
                      >
                        {pill.num}
                      </span>
                      <PillIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? "text-[#014473]" : pill.iconColor
                        }`}
                      />
                      <span className="truncate">{pill.label}</span>
                    </span>
                    <span className="font-mono shrink-0">{formatInt(pill.count, isEn)}</span>
                  </button>
                );
              })}
            </div>

            {/* Tabela Visual por Colunas (Medidor + Colunas 1 | 2 | 3 | 4 com Ícones Coloridos) */}
            <div
              ref={pendenciasScrollRef}
              onMouseEnter={() => setIsHoveringPendencias(true)}
              onMouseLeave={() => setIsHoveringPendencias(false)}
              className="flex-1 min-h-[260px] overflow-y-auto rounded-md border border-[#7DD3FC]/45 bg-[#014473]/85 flex flex-col"
            >
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 z-10 bg-[#013860] text-white shadow-sm">
                  <tr>
                    <th className="py-2 px-2 border-b border-r border-[#7DD3FC]/35 font-bold">
                      {isEn ? "Meter Serial" : "Medidor"}
                    </th>
                    <th
                      className="py-1.5 px-1 w-10 border-b border-r border-[#7DD3FC]/35 text-center"
                      title={isEn ? "1 - Failed" : "1 - Reprovado"}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#F87171] text-[#01365D] text-[10px] font-extrabold">
                          1
                        </span>
                        <XCircle className="w-3 h-3 text-[#F87171]" />
                      </div>
                    </th>
                    <th
                      className="py-1.5 px-1 w-10 border-b border-r border-[#7DD3FC]/35 text-center"
                      title={isEn ? "2 - No Seal" : "2 - Sem Lacre"}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FB923C] text-[#01365D] text-[10px] font-extrabold">
                          2
                        </span>
                        <LockOpen className="w-3 h-3 text-[#FB923C]" />
                      </div>
                    </th>
                    <th
                      className="py-1.5 px-1 w-10 border-b border-r border-[#7DD3FC]/35 text-center"
                      title={isEn ? "3 - No INMETRO Mark" : "3 - Sem Marca do Inmetro"}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#FACC15] text-[#01365D] text-[10px] font-extrabold">
                          3
                        </span>
                        <Award className="w-3 h-3 text-[#FACC15]" />
                      </div>
                    </th>
                    <th
                      className="py-1.5 px-1 w-10 border-b border-[#7DD3FC]/35 text-center"
                      title={isEn ? "4 - No/Failed EMP (WME)" : "4 - Sem / Erro EMP (WME)"}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#C084FC] text-[#01365D] text-[10px] font-extrabold">
                          4
                        </span>
                        <Gauge className="w-3 h-3 text-[#C084FC]" />
                      </div>
                    </th>
                  </tr>
                </thead>
                {filteredPendencias.length > 0 && (
                  <tbody>
                    {filteredPendencias.map((item, idx) => (
                      <tr
                        key={`${item.serial}-${idx}`}
                        className={`border-b border-white/15 transition-colors ${
                          item.reprovado
                            ? "bg-[#7F1D1D]/35 hover:bg-[#7F1D1D]/55"
                            : "bg-[#014473]/60 hover:bg-[#0369A1]/70"
                        }`}
                      >
                        <td className="py-1.5 px-2 border-r border-white/15">
                          <div className="font-mono font-bold text-white text-xs leading-tight tracking-tight">
                            {item.serial}
                          </div>
                          <div className="font-mono text-[10px] text-[#CDEAFF]/85 flex items-center gap-1.5">
                            <span className="text-[#7DD3FC] font-bold">{item.bancada}</span>
                            <span>·</span>
                            <span>{item.hora}</span>
                          </div>
                        </td>

                        {/* Coluna 1: Reprovado */}
                        <td className="py-1.5 px-1 border-r border-white/15 text-center align-middle">
                          {item.reprovado ? (
                            <span
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F87171]/25 border border-[#F87171] text-[#F87171]"
                              title={isEn ? "1 - Failed test" : "1 - Reprovado no ensaio"}
                            >
                              <XCircle className="w-4 h-4" />
                            </span>
                          ) : (
                            <Check className="w-3.5 h-3.5 text-[#4ADE80]/35 mx-auto" />
                          )}
                        </td>

                        {/* Coluna 2: Sem Lacre */}
                        <td className="py-1.5 px-1 border-r border-white/15 text-center align-middle">
                          {item.sem_lacre ? (
                            <span
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FB923C]/25 border border-[#FB923C] text-[#FB923C]"
                              title={
                                isEn ? "2 - Missing security seal" : "2 - Sem Lacre vinculado"
                              }
                            >
                              <LockOpen className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <Check className="w-3.5 h-3.5 text-[#4ADE80]/35 mx-auto" />
                          )}
                        </td>

                        {/* Coluna 3: Sem Marca do Inmetro */}
                        <td className="py-1.5 px-1 border-r border-white/15 text-center align-middle">
                          {item.sem_inmetro ? (
                            <span
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FACC15]/25 border border-[#FACC15] text-[#FACC15]"
                              title={
                                isEn
                                  ? "3 - Missing INMETRO mark/batch"
                                  : "3 - Sem Marca / Lote do Inmetro"
                              }
                            >
                              <Award className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <Check className="w-3.5 h-3.5 text-[#4ADE80]/35 mx-auto" />
                          )}
                        </td>

                        {/* Coluna 4: Sem / Erro EMP */}
                        <td className="py-1.5 px-1 text-center align-middle">
                          {item.sem_emp ? (
                            <span
                              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#C084FC]/25 border border-[#C084FC] text-[#C084FC]"
                              title={
                                item.emp_missing
                                  ? isEn
                                    ? "4 - Missing EMP (WME)"
                                    : "4 - Sem EMP (WME ausente)"
                                  : isEn
                                  ? `4 - EMP Failed (${item.wme_result || "NK"})`
                                  : `4 - EMP Reprovado (${item.wme_result || "NK"})`
                              }
                            >
                              <Gauge className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <Check className="w-3.5 h-3.5 text-[#4ADE80]/35 mx-auto" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>

              {filteredPendencias.length === 0 && (
                <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center text-center p-4 gap-2">
                  <CheckCircle2 className="w-8 h-8 text-[#4ADE80]" />
                  <p className="text-xs font-bold text-[#4ADE80]">
                    {isEn ? "No pending meters!" : "Nenhuma pendência encontrada!"}
                  </p>
                  <p className="text-[11px] text-[#D6EEFF] leading-relaxed">
                    {isEn
                      ? "All tested meters in this PO filter are approved, sealed, with INMETRO mark and valid EMP."
                      : "Todos os medidores ensaiados desta OP neste filtro estão aprovados, lacrados, com Marca do Inmetro e EMP OK."}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );

  if (isTvMode) {
    return monitorCanvas;
  }

  return <AppLayout>{monitorCanvas}</AppLayout>;
}
