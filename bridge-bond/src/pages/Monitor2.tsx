import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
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
  Tv,
  X,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppLayout } from "@/components/AppLayout";

// Paleta ZENNER Industrial TV Andon (Alta Legibilidade a 5–10m)
const META_CRITERIO_PCT = 65;
const COLOR_OK_GREEN = "#22C55E";
const COLOR_OK_GREEN_LIGHT = "#4ADE80";
const COLOR_SOFT_RED = "#F87171";
const COLOR_CYAN = "#38BDF8";
const COLOR_WHITE = "#FFFFFF";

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
  modelo: string;
  start_time: string;
  cTime: string;
  parada: number;
  motivo: string;
  theoric_setup: number;
  is_inspecao?: boolean;
  stages?: Array<{ name: string; start: string; end: string; duration_min: number }>;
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

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatPct(value: number | undefined | null, isEn: boolean): string {
  const num = Number(value || 0);
  const fixed = num.toFixed(1);
  return isEn ? `${fixed}%` : `${fixed.replace(".", ",")}%`;
}

function formatInt(value: number | undefined | null, isEn: boolean): string {
  return Number(value || 0).toLocaleString(isEn ? "en-US" : "pt-BR");
}

function timeToMin(hhmm: string): number {
  const [h, m] = (hhmm || "00:00").split(":").map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function minToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getShortCenterName(nome: string, isEn: boolean): string {
  const n = (nome || "").toLowerCase();
  if (n.includes("1")) return "B01";
  if (n.includes("2")) return "B02";
  if (n.includes("3")) return "B03";
  if (n.includes("4")) return "B04";
  if (n.includes("embal")) return isEn ? "PKG" : "EMB";
  return nome.slice(0, 4).toUpperCase();
}

function translateBenchName(nome: string, isEn: boolean): string {
  if (!isEn) return nome;
  const n = (nome || "").toLowerCase();
  if (n.includes("1")) return "Bench 1";
  if (n.includes("2")) return "Bench 2";
  if (n.includes("3")) return "Bench 3";
  if (n.includes("4")) return "Bench 4";
  if (n.includes("embal")) return "Packaging";
  return nome;
}

function isWithinCriteria(val: number, meta = META_CRITERIO_PCT): boolean {
  return Number(val || 0) >= meta;
}

// Balão flutuante de ajuda (?)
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
      className={`absolute ${positionClass} z-40 max-w-[310px] bg-[#012642]/96 border-2 border-[#FDE047] rounded-lg px-3.5 py-2.5 shadow-2xl pointer-events-none`}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <HelpCircle className="w-4 h-4 text-[#FDE047] shrink-0" />
        <span className="text-xs font-extrabold uppercase tracking-wide text-[#FDE047]">
          {title}
        </span>
      </div>
      <p className="text-xs leading-snug text-white font-medium">{text}</p>
    </div>
  );
}

// Velocímetro Industrial 180° (mesmo padrão visual do OEE Global) para os Pilares
function TvPillarGauge({
  label,
  value,
  detail,
  hasData = true,
  isEn,
  compact = false,
}: {
  label: string;
  value: number;
  detail: string;
  hasData?: boolean;
  isEn: boolean;
  compact?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number(value || 0)));
  const ok = !hasData || isWithinCriteria(clamped);
  const cx = 135;
  const cy = 104;
  const rMid = 74;
  const strokeW = 22;
  const rInner = rMid - strokeW / 2;
  const rOuter = rMid + strokeW / 2;

  const pctToRad = (pct: number) => ((180 + (pct / 100) * 180) * Math.PI) / 180;
  const arcSegment = (startPct: number, endPct: number) => {
    const a1 = pctToRad(startPct);
    const a2 = pctToRad(endPct);
    const x1 = cx + rMid * Math.cos(a1);
    const y1 = cy + rMid * Math.sin(a1);
    const x2 = cx + rMid * Math.cos(a2);
    const y2 = cy + rMid * Math.sin(a2);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rMid} ${rMid} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  // Mesma paleta de faixas industriais do velocímetro OEE Global
  const bands = [
    { from: 0, to: 25, color: "#DC2626", labelEn: "Critical", labelPt: "Crítico" },
    { from: 25, to: 55, color: "#EAB308", labelEn: "Attention", labelPt: "Atenção" },
    { from: 55, to: 70, color: "#0284C7", labelEn: "Typical", labelPt: "Regular" },
    { from: 70, to: 85, color: "#34D399", labelEn: "High Perf.", labelPt: "Ótimo" },
    { from: 85, to: 100, color: "#15803D", labelEn: "World Class", labelPt: "Excelente" },
  ];

  const currentBand =
    bands.find((b, idx) => (idx === bands.length - 1 ? clamped <= b.to : clamped < b.to)) ||
    bands[0];

  // Ponteiro afilado (estilo instrumento industrial igual ao OEE Global)
  const needleAngle = pctToRad(clamped);
  const perpAngle = needleAngle + Math.PI / 2;
  const tipLen = rOuter - 2;
  const baseHalfW = 4.2;
  const tipX = cx + tipLen * Math.cos(needleAngle);
  const tipY = cy + tipLen * Math.sin(needleAngle);
  const b1X = cx + baseHalfW * Math.cos(perpAngle);
  const b1Y = cy + baseHalfW * Math.sin(perpAngle);
  const b2X = cx - baseHalfW * Math.cos(perpAngle);
  const b2Y = cy - baseHalfW * Math.sin(perpAngle);

  // Marcação tracejada da Meta 65%
  const targetAngle = pctToRad(META_CRITERIO_PCT);
  const tx1 = cx + (rInner - 5) * Math.cos(targetAngle);
  const ty1 = cy + (rInner - 5) * Math.sin(targetAngle);
  const tx2 = cx + (rOuter + 6) * Math.cos(targetAngle);
  const ty2 = cy + (rOuter + 6) * Math.sin(targetAngle);

  const ticks = [0, 25, 55, 70, 85, 100];

  return (
    <div
      className={`rounded-lg border-2 shadow-md flex flex-col justify-between ${
        compact ? "p-2 gap-0.5" : "p-2.5 gap-1"
      } ${
        !ok
          ? "bg-[#6B1A22]/75 border-[#F87171]"
          : "bg-[#014A7A] border-[#7DD3FC]/65"
      }`}
    >
      {/* Topo: Nome do Pilar + Selo da Faixa */}
      <div className="w-full flex items-center justify-between gap-1">
        <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-tight text-[#E0F2FE] whitespace-nowrap">
          {label}
        </span>
        <span
          className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded text-white shrink-0 shadow-xs"
          style={{ backgroundColor: currentBand.color }}
        >
          {isEn ? currentBand.labelEn : currentBand.labelPt}
        </span>
      </div>

      {/* Centro: Velocímetro 180° + Percentual Grande */}
      <div className="flex flex-col items-center justify-center my-auto">
        <svg
          viewBox="0 0 270 116"
          className={`w-full ${compact ? "max-w-[175px]" : "max-w-[205px]"} h-auto overflow-visible`}
          aria-label={`${label}: ${formatPct(clamped, isEn)}`}
        >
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
          {[25, 55, 70, 85].map((pct) => {
            const rad = pctToRad(pct);
            return (
              <line
                key={pct}
                x1={cx + rInner * Math.cos(rad)}
                y1={cy + rInner * Math.sin(rad)}
                x2={cx + rOuter * Math.cos(rad)}
                y2={cy + rOuter * Math.sin(rad)}
                stroke="#01355A"
                strokeWidth="2"
              />
            );
          })}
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
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="800"
                className="font-mono"
              >
                {pct}%
              </text>
            );
          })}
          {/* Linha da Meta 65% */}
          <line
            x1={tx1}
            y1={ty1}
            x2={tx2}
            y2={ty2}
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeDasharray="3 2"
          />
          {/* Ponteiro afilado */}
          <polygon
            points={`${tipX.toFixed(1)},${tipY.toFixed(1)} ${b1X.toFixed(1)},${b1Y.toFixed(1)} ${b2X.toFixed(1)},${b2Y.toFixed(1)}`}
            fill="#FFFFFF"
            style={{ transition: "all 0.45s ease-out" }}
          />
          <circle cx={cx} cy={cy} r="7" fill="#FFFFFF" stroke="#01355A" strokeWidth="2.5" />
        </svg>

        <div className="flex items-baseline justify-between w-full px-1 -mt-1">
          <span className="font-mono text-2xl xl:text-3xl font-black text-white tabular-nums leading-none">
            {formatPct(clamped, isEn)}
          </span>
          <span className="text-[11px] font-bold text-[#D6EEFF] truncate ml-2">
            {detail}
          </span>
        </div>
      </div>
    </div>
  );
}

// Velocímetro compacto Referência da Indústria · OEE (Alta Legibilidade TV)
function TvBenchmarkGauge({
  value,
  isEn,
}: {
  value: number;
  isEn: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number(value || 0)));
  const cx = 135;
  const cy = 104;
  const rMid = 74;
  const strokeW = 24;
  const rInner = rMid - strokeW / 2;
  const rOuter = rMid + strokeW / 2;

  const pctToRad = (pct: number) => ((180 + (pct / 100) * 180) * Math.PI) / 180;
  const arcSegment = (startPct: number, endPct: number) => {
    const a1 = pctToRad(startPct);
    const a2 = pctToRad(endPct);
    const x1 = cx + rMid * Math.cos(a1);
    const y1 = cy + rMid * Math.sin(a1);
    const x2 = cx + rMid * Math.cos(a2);
    const y2 = cy + rMid * Math.sin(a2);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rMid} ${rMid} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  const bands = [
    { from: 0, to: 25, color: "#DC2626", labelEn: "Unacceptable", labelPt: "Inaceitável" },
    { from: 25, to: 55, color: "#EAB308", labelEn: "Needs Impr.", labelPt: "A Melhorar" },
    { from: 55, to: 70, color: "#0284C7", labelEn: "Typical", labelPt: "Típico" },
    { from: 70, to: 85, color: "#34D399", labelEn: "High Perf.", labelPt: "Alta Perf." },
    { from: 85, to: 100, color: "#15803D", labelEn: "World Class", labelPt: "Classe Mundial" },
  ];

  const currentBand =
    bands.find((b, idx) => (idx === bands.length - 1 ? clamped <= b.to : clamped < b.to)) ||
    bands[0];

  const needleAngle = pctToRad(clamped);
  const nx = cx + (rOuter - 4) * Math.cos(needleAngle);
  const ny = cy + (rOuter - 4) * Math.sin(needleAngle);

  const targetAngle = pctToRad(META_CRITERIO_PCT);
  const tx1 = cx + (rInner - 5) * Math.cos(targetAngle);
  const ty1 = cy + (rInner - 5) * Math.sin(targetAngle);
  const tx2 = cx + (rOuter + 6) * Math.cos(targetAngle);
  const ty2 = cy + (rOuter + 6) * Math.sin(targetAngle);

  const ticks = [0, 25, 55, 70, 85, 100];

  return (
    <div className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 270 120" className="w-full max-w-[235px] h-auto overflow-visible">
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
        {[25, 55, 70, 85].map((pct) => {
          const rad = pctToRad(pct);
          return (
            <line
              key={pct}
              x1={cx + rInner * Math.cos(rad)}
              y1={cy + rInner * Math.sin(rad)}
              x2={cx + rOuter * Math.cos(rad)}
              y2={cy + rOuter * Math.sin(rad)}
              stroke="#01355A"
              strokeWidth="2"
            />
          );
        })}
        {ticks.map((pct) => {
          const rad = pctToRad(pct);
          const lx = cx + (rOuter + 14) * Math.cos(rad);
          const ly = cy + (rOuter + 14) * Math.sin(rad) + 3;
          return (
            <text
              key={pct}
              x={lx}
              y={ly}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.5"
              fontWeight="800"
              className="font-mono"
            >
              {pct}%
            </text>
          );
        })}
        <line
          x1={tx1}
          y1={ty1}
          x2={tx2}
          y2={ty2}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeDasharray="3 2"
        />
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          style={{ transition: "all 0.5s ease-out" }}
        />
        <circle cx={cx} cy={cy} r="6.5" fill="#FFFFFF" stroke="#01355A" strokeWidth="2.5" />
      </svg>
      <span
        className="text-xs font-extrabold uppercase tracking-wide px-2.5 py-0.5 rounded text-white -mt-1 shadow-sm"
        style={{ backgroundColor: currentBand.color }}
      >
        {isEn ? currentBand.labelEn : currentBand.labelPt}
      </span>
    </div>
  );
}

// Tooltips legíveis para os gráficos
function CenterBarTooltip({ active, payload, isEn }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const ok = isWithinCriteria(d.oeeNum);
  return (
    <div className="bg-[#012E4F] border-2 border-[#7DD3FC] rounded-md px-3.5 py-2.5 text-sm shadow-2xl text-white">
      <div className="font-bold border-b border-white/20 pb-1 mb-1.5 flex items-center justify-between gap-4">
        <span>{translateBenchName(d.nome, isEn)}</span>
        <span className={`font-mono font-black ${ok ? "text-[#4ADE80]" : "text-[#FCA5A5]"}`}>
          {formatPct(d.oeeNum, isEn)}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">{isEn ? "Produced:" : "Produzido:"}</span>
        <span className="font-mono font-bold">
          {formatInt(d.produzido, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">{isEn ? "Availability:" : "Disponibilidade:"}</span>
        <span className="font-mono font-bold">{formatPct(d.disponibilidade, isEn)}</span>
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">Performance:</span>
        <span className="font-mono font-bold">{formatPct(d.performance, isEn)}</span>
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">{isEn ? "Quality:" : "Qualidade:"}</span>
        <span className="font-mono font-bold">{formatPct(d.qualidade, isEn)}</span>
      </div>
    </div>
  );
}

function HourlyComboTooltip({ active, payload, meta, isEn }: any) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const ok = d.produzido >= meta;
  return (
    <div className="bg-[#012E4F] border-2 border-[#7DD3FC] rounded-md px-3.5 py-2.5 text-sm shadow-2xl text-white">
      <div className="font-mono font-bold border-b border-white/20 pb-1 mb-1.5">
        {isEn ? "Hour" : "Faixa"} {d.hora}
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">{isEn ? "Produced:" : "Produzido:"}</span>
        <span className={`font-mono font-black ${ok ? "text-[#4ADE80]" : "text-[#FCA5A5]"}`}>
          {formatInt(d.produzido, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-xs">
        <span className="text-white/85">{isEn ? "Target/Hr:" : "Meta/Hora:"}</span>
        <span className="font-mono font-bold">
          {formatInt(meta, isEn)} {isEn ? "pcs" : "un"}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-xs mt-1 pt-1 border-t border-white/20">
        <span className="text-[#38BDF8] font-bold">{isEn ? "Hourly OEE:" : "OEE da Hora:"}</span>
        <span className="font-mono font-black text-white">{formatPct(d.oee, isEn)}</span>
      </div>
    </div>
  );
}

function TrendDot(props: any) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload) return null;
  const ok = isWithinCriteria(payload.oee);
  return (
    <circle
      cx={cx}
      cy={cy}
      r={5}
      fill={ok ? COLOR_OK_GREEN_LIGHT : COLOR_SOFT_RED}
      stroke={COLOR_WHITE}
      strokeWidth={2}
    />
  );
}

export default function Monitor2() {
  const [searchParams] = useSearchParams();
  // Padrão oficial em PORTUGUÊS, Zoom 100% nativo e layout 1·Velocímetros oficializado
  const [lang, setLang] = useState<"pt" | "en">("pt");
  const isEn = lang === "en";
  const [zoomPct, setZoomPct] = useState<number>(100);
  const layoutMode: "gauges" | "bars" | "executive" | "shopfloor" = "gauges";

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
        // fallback overlay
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

  // Consultas em tempo real (mesmas APIs oficiais do Monitor)
  const {
    data: oeeAllData,
    isFetching: isFetchingAll,
    refetch: refetchAll,
  } = useQuery({
    queryKey: ["monitor_oee_all", selectedDate, selectedTurno],
    queryFn: async () => {
      const url = `/api/oee?period=day&date=${selectedDate}&bancada_id=all&turno=${selectedTurno}&op=all&tipo=normal`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Error loading OEE data");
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
    }, 60);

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
  const turnosVigentes = activeOeeData?.turnosVigentes || [
    { key: "t1", label: "1º Turno", hora_inicio: "05:42", hora_fim: "15:00" },
    { key: "t2", label: "2º Turno", hora_inicio: "15:00", hora_fim: "23:59" },
  ];
  const motivosParada: Array<{ motivo: string; horas: number; minutos: number }> =
    activeOeeData?.motivosParada || [];
  const inspecaoResumo = activeOeeData?.inspecaoResumo || null;

  const separatedProduction = useMemo(() => {
    const benchList = allCentros.filter((c) => c.id !== "embalagem");
    const targetBenches =
      selectedBancada !== "all" && selectedBancada.toLowerCase() !== "embalagem"
        ? benchList.filter((c) => c.nome.toLowerCase() === selectedBancada.toLowerCase())
        : benchList;
    const embCenter = allCentros.find((c) => c.id === "embalagem");

    return {
      bancadasTotal: targetBenches.reduce((acc, c) => acc + (c.produzido || 0), 0),
      bancadasBoas: targetBenches.reduce((acc, c) => acc + (c.aprovados || 0), 0),
      bancadasRetrabalho: targetBenches.reduce((acc, c) => acc + (c.refugo || 0), 0),
      embTotal: embCenter?.produzido || 0,
      embBoas: embCenter?.aprovados || 0,
      embNc: embCenter?.refugo || 0,
    };
  }, [allCentros, selectedBancada]);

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
      ticks.push(minToTime(timelineWindow.startMin + (span * i) / (count - 1)));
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

  const diagnosisText = useMemo(() => {
    if (!hasProcessData) {
      return isEn
        ? "No production logged for this date/shift."
        : "Sem produção apontada para a data/turno atual.";
    }
    const topStop = motivosParada
      .filter((m) => m.minutos > 0)
      .sort((a, b) => b.minutos - a.minutos)[0];
    const stopNote = topStop
      ? isEn
        ? `Top loss: ${topStop.motivo} (${topStop.minutos} min).`
        : `Principal desvio: ${topStop.motivo} (${topStop.minutos} min).`
      : isEn
      ? "Running smoothly within schedule."
      : "Operação dentro do previsto.";
    const inspNote =
      inspecaoResumo?.detectada && inspecaoResumo.totalMedidores > 0
        ? isEn
          ? ` AQL (-I): ${inspecaoResumo.totalMedidores} pcs.`
          : ` NQA (-I): ${inspecaoResumo.totalMedidores} un.`
        : "";
    return `${stopNote}${inspNote}`;
  }, [hasProcessData, motivosParada, inspecaoResumo, isEn]);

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
      produzido: Number(h.produzido || 0),
      refugo: Number(h.refugo || 0),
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

  const maxHourlyDomain = useMemo(() => {
    const highest = hourlyRechartsData.reduce(
      (acc, d) => Math.max(acc, d.produzido),
      metaHoraUn
    );
    return Math.max(20, Math.ceil((highest * 1.22) / 10) * 10);
  }, [hourlyRechartsData, metaHoraUn]);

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

  const embaladosOp =
    pendenciasData?.op?.total_embalados ?? separatedProduction.embBoas;
  const totalOp = pendenciasData?.op?.total_op || 0;
  const embProgressPct = totalOp > 0 ? Math.min(100, Math.round((embaladosOp / totalOp) * 100)) : 0;

  const helpTexts = useMemo(
    () => ({
      timeline: {
        title: isEn ? "1. Shift Timeline" : "1. Linha do Tempo do Turno",
        text: isEn
          ? "Real-time operating bar: Green = Producing, Yellow = Setup/Audit, Red = Downtime."
          : "Status ao vivo do turno: Verde = Produzindo, Amarelo = Setup/Inspeção, Vermelho = Parada.",
      },
      heroOee: {
        title: isEn ? "2. Global OEE & Benchmark" : "2. OEE Global e Referência",
        text: isEn
          ? "Big TV-readable Global OEE paired with the live Industry Benchmark gauge (Target >= 65%)."
          : "OEE Global ampliado para TV junto ao velocímetro de Referência da Indústria (Meta ≥ 65%).",
      },
      pillars: {
        title: isEn ? "3. OEE Pillars" : "3. Pilares do OEE",
        text: isEn
          ? "Availability, Performance, and Quality with 65% target mark. Soft red highlights immediate attention."
          : "Disponibilidade, Performance e Qualidade com marca da meta de 65%. Vermelho destaca desvios.",
      },
      benchOee: {
        title: isEn ? "4. OEE by Station" : "4. OEE por Posto (%)",
        text: isEn
          ? "Click any bar (B01–B04 or PKG) to filter the entire dashboard for that station."
          : "Clique em qualquer barra (B01–B04 ou EMB) para filtrar todo o painel para aquele posto.",
      },
      hourlyCombo: {
        title: isEn ? "5. Hourly Production + OEE Trend" : "5. Produção/Hora + Tendência OEE",
        text: isEn
          ? "Combines hourly output bars (Green >= target, Red < target) with the cyan Hourly OEE % line."
          : "Combina barras de produção por hora (Verde/Vermelho vs. Meta) com a linha ciano de Tendência OEE (%).",
      },
      opAndProd: {
        title: isEn ? "6. Active PO & Separated Totals" : "6. OP Ativa e Totais Separados",
        text: isEn
          ? "Shows Active PO (Tested, Cleared, Packed) and separates Test Benches from Packaging totals."
          : "Exibe a OP Ativa (Ensaiados, Liberados e Embalados) e separa os totais de Bancadas e Embalagem.",
      },
      pending: {
        title: isEn ? "7. Active PO Pending Matrix" : "7. Pendências da OP (1–4)",
        text: isEn
          ? "High-contrast serial list of tested meters needing fix: (1) Failed, (2) Seal, (3) INMETRO, (4) EMP."
          : "Lista ampliada de medidores ensaiados com pendência: (1) Reprovado, (2) Lacre, (3) Inmetro, (4) EMP.",
      },
    }),
    [isEn]
  );

  const zoomScale = zoomPct / 100;

  const pillarsList = [
    {
      key: "disp",
      label: isEn ? "Availability" : "Disponibilidade",
      value: kpis.disponibilidade,
      detail: `${isEn ? "Downtime:" : "Parado:"} ${formatInt(kpis.tempoParadoMin, isEn)} min`,
    },
    {
      key: "perf",
      label: "Performance",
      value: kpis.performance,
      detail: `${isEn ? "Benches:" : "Bancadas:"} ${formatInt(
        separatedProduction.bancadasTotal,
        isEn
      )} ${isEn ? "pcs" : "un"}`,
    },
    {
      key: "qual",
      label: isEn ? "Quality" : "Qualidade",
      value: kpis.qualidade,
      detail: `${isEn ? "Rework:" : "Retrabalho:"} ${formatInt(
        separatedProduction.bancadasRetrabalho,
        isEn
      )} ${isEn ? "pcs" : "un"}`,
    },
  ];

  const monitorCanvas = (
    <div
      className={`${
        isTvMode ? "fixed inset-0 z-50 overflow-y-auto" : "min-h-full w-full overflow-x-auto"
      } bg-[#018AD2] text-white antialiased selection:bg-white/25`}
    >
      <div
        className="flex flex-col gap-2.5 p-2.5 sm:p-3 mx-auto relative"
        style={{
          zoom: zoomScale,
          height: isTvMode
            ? `calc(100vh / ${zoomScale})`
            : `calc((100vh - 56px) / ${zoomScale})`,
          minHeight: "760px",
          maxWidth: "none",
        }}
      >
        {/* Banner flutuante quando balões (?) ativos */}
        {showHelpBalloons && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-[#012642] border-2 border-[#FDE047] text-white px-5 py-2 rounded-full shadow-2xl">
            <HelpCircle className="w-4 h-4 text-[#FDE047]" />
            <span className="text-sm font-bold">
              {isEn
                ? "Help callouts active — Click '?' or press ESC to hide"
                : "Balões explicativos ativos — Clique em '?' ou pressione ESC para ocultar"}
            </span>
            <button
              type="button"
              onClick={() => setShowHelpBalloons(false)}
              className="flex items-center justify-center w-6 h-6 rounded-full bg-[#FDE047] text-[#012642] hover:brightness-110 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* HEADER TV EM LINHA ÚNICA LIMPA E COMPACTA */}
        <header className="bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg px-3 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 shadow-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-28 sm:w-32 h-9 sm:h-10 rounded overflow-hidden border border-white/85 bg-white shrink-0 shadow-sm">
              <img
                src="/Banner_Esquerdo.png"
                alt="Logo ZENNER"
                className="w-full h-full object-cover object-[50%_11%]"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="text-base sm:text-lg font-black text-white tracking-tight leading-none truncate">
                {isEn ? "OEE TV Monitor · Production" : "Monitor TV OEE · Produção"}
              </h1>
              <span className="text-[11px] sm:text-xs font-bold text-[#D6EEFF] mt-0.5 truncate">
                {activeShiftSubtitle}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 shrink-0">
            {/* Filtro de Posto integrado no Header */}
            <div className="flex items-center gap-1 bg-[#01355A] border border-[#7DD3FC]/60 rounded px-2 py-1">
              <Cpu className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
              <select
                value={selectedBancada}
                onChange={(e) => setSelectedBancada(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                title={isEn ? "Filter Station" : "Filtrar Posto"}
              >
                <option value="all" className="bg-[#01355A]">
                  {isEn ? "All Benches (Plant)" : "Todas as Bancadas (Planta)"}
                </option>
                <option value="Bancada 1" className="bg-[#01355A]">
                  {isEn ? "Bench 1" : "Bancada 1"}
                </option>
                <option value="Bancada 2" className="bg-[#01355A]">
                  {isEn ? "Bench 2" : "Bancada 2"}
                </option>
                <option value="Bancada 3" className="bg-[#01355A]">
                  {isEn ? "Bench 3" : "Bancada 3"}
                </option>
                <option value="Bancada 4" className="bg-[#01355A]">
                  {isEn ? "Bench 4" : "Bancada 4"}
                </option>
                <option value="Embalagem" className="bg-[#01355A]">
                  {isEn ? "Packaging" : "Embalagem"}
                </option>
              </select>
            </div>

            {/* Idioma PT / EN */}
            <div className="flex items-center gap-0.5 bg-[#01355A] border border-[#7DD3FC]/60 rounded p-0.5">
              <button
                type="button"
                onClick={() => setLang("pt")}
                className={`px-2 py-1 rounded text-xs font-extrabold cursor-pointer ${
                  !isEn ? "bg-white text-[#01355A]" : "text-white/80 hover:text-white"
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2 py-1 rounded text-xs font-extrabold cursor-pointer ${
                  isEn ? "bg-white text-[#01355A]" : "text-white/80 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            {/* Zoom */}
            <select
              value={zoomPct}
              onChange={(e) => setZoomPct(Number(e.target.value))}
              className="bg-[#01355A] border border-[#7DD3FC]/60 rounded px-2 py-1.5 text-xs font-mono font-bold text-white focus:outline-none cursor-pointer"
              title={isEn ? "TV Screen Zoom" : "Ajustar Zoom da TV"}
            >
              <option value={100} className="bg-[#01355A]">100%</option>
              <option value={90} className="bg-[#01355A]">90%</option>
              <option value={80} className="bg-[#01355A]">80%</option>
              <option value={67} className="bg-[#01355A]">67%</option>
            </select>

            {/* Botão ? */}
            <button
              type="button"
              onClick={() => setShowHelpBalloons((v) => !v)}
              className={`w-8 h-8 rounded-full border font-extrabold text-sm cursor-pointer ${
                showHelpBalloons
                  ? "bg-[#FDE047] text-[#012642] border-white"
                  : "bg-[#01355A] hover:bg-[#0369A1] text-[#FDE047] border-[#FDE047]/80"
              }`}
              title={isEn ? "Toggle Help Callouts" : "Exibir/ocultar balões de ajuda"}
            >
              ?
            </button>

            {/* Data */}
            <div className="flex items-center gap-1 bg-[#01355A] border border-[#7DD3FC]/60 rounded px-2 py-1">
              <Calendar className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-mono font-bold text-white focus:outline-none [color-scheme:dark] cursor-pointer"
              />
            </div>

            {/* Turno */}
            <select
              value={selectedTurno}
              onChange={(e) => setSelectedTurno(e.target.value)}
              className="bg-[#01355A] border border-[#7DD3FC]/60 rounded px-2 py-1.5 text-xs font-bold text-white focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#01355A]">
                {isEn ? "Full Day" : "Dia Completo"}
              </option>
              <option value="t1" className="bg-[#01355A]">
                {isEn ? "1st Shift" : "1º Turno"}
              </option>
              <option value="t2" className="bg-[#01355A]">
                {isEn ? "2nd Shift" : "2º Turno"}
              </option>
            </select>

            {/* Refresh */}
            <button
              type="button"
              onClick={() => {
                refetchAll();
                if (selectedBancada !== "all") refetchBench();
                refetchParadas();
                refetchPendencias();
              }}
              className="bg-[#01355A] hover:bg-[#0369A1] border border-[#7DD3FC]/60 rounded p-1.5 text-[#7DD3FC] cursor-pointer"
              title={isEn ? "Refresh now" : "Atualizar agora"}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            </button>

            {/* Modo TV */}
            <button
              type="button"
              onClick={toggleTvMode}
              className="flex items-center gap-1 bg-[#01355A] hover:bg-[#0369A1] border border-white/60 rounded px-2.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
            >
              {isTvMode ? <Minimize2 className="w-4 h-4 text-[#7DD3FC]" /> : <Maximize2 className="w-4 h-4 text-[#7DD3FC]" />}
              <span>{isTvMode ? (isEn ? "Exit TV" : "Sair TV") : isEn ? "TV Mode" : "Modo TV"}</span>
            </button>

            {/* Relógio Grande TV */}
            <div className="flex items-center gap-2 bg-[#01355A] border border-[#4ADE80]/65 rounded px-3 py-1">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#4ADE80] animate-pulse shadow-[0_0_8px_#4ADE80]" />
              <time className="font-mono text-lg sm:text-xl font-black text-white tabular-nums tracking-wider">
                {clockStr}
              </time>
            </div>
          </div>
        </header>

        {/* CORPO PRINCIPAL (ESQUERDA: PAINEL OEE TV | DIREITA: PENDÊNCIAS DA OP AMPLIADAS) */}
        <div className="flex flex-col xl:flex-row gap-2.5 flex-1 min-h-0">
          {/* COLUNA ESQUERDA */}
          <div className="flex-1 min-w-0 flex flex-col gap-2.5 min-h-0">
            {/* LINHA 1: STATUS DO TURNO HOJE (COMPACTO + BARRA GROSSA) */}
            <section className="bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg px-3.5 py-2 flex flex-col gap-1.5 shadow-md shrink-0 relative">
              <HelpBalloon
                show={showHelpBalloons}
                title={helpTexts.timeline.title}
                text={helpTexts.timeline.text}
                positionClass="top-2 left-1/2 -translate-x-1/2"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#7DD3FC]" />
                  <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
                    {isEn ? "Shift Status Today" : "Status do Turno Hoje"}
                  </h2>
                  {hoveredSegment && (
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-[#01355A] border border-[#7DD3FC] text-white">
                      {hoveredSegment.startLabel}–{hoveredSegment.endLabel} ({hoveredSegment.durationMin}m) ·{" "}
                      <strong>{hoveredSegment.typeName}</strong>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#22C55E]" />
                    {isEn ? "Producing" : "Produzindo"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#FACC15]" />
                    {isEn ? "Setup / Audit" : "Setup / Ajuste"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#F87171]" />
                    {isEn ? "Downtime" : "Parada"}
                  </span>
                </div>
              </div>

              <div
                className="relative w-full h-5 bg-[#01355A] border border-[#7DD3FC]/60 rounded-full overflow-hidden flex"
                onMouseLeave={() => setHoveredSegment(null)}
              >
                {timelineSegments.map((seg, idx) => {
                  const bg =
                    seg.type === "producing"
                      ? "bg-[#22C55E]"
                      : seg.type === "setup"
                      ? "bg-[#FACC15]"
                      : seg.type === "stop"
                      ? "bg-[#F87171]"
                      : "bg-[#01355A]";
                  return (
                    <div
                      key={`${seg.startLabel}-${idx}`}
                      style={{ width: `${seg.widthPct}%` }}
                      onMouseEnter={() => setHoveredSegment(seg)}
                      className={`h-full ${bg} hover:brightness-110 transition-all cursor-pointer`}
                      title={`${seg.startLabel}–${seg.endLabel} (${seg.durationMin} min) · ${seg.typeName}: ${seg.detail}`}
                    />
                  );
                })}
                {nowMarkerPct !== null && (
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_8px_#FFFFFF] pointer-events-none"
                    style={{ left: `${nowMarkerPct}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-9 text-center">
                {timelineTicks.map((tk, idx) => (
                  <span
                    key={`${tk}-${idx}`}
                    className="font-mono text-xs font-extrabold text-[#E0F2FE] tabular-nums"
                  >
                    {tk}
                  </span>
                ))}
              </div>
            </section>

            {/* LINHA 2: HERO OEE + PILARES (Varia conforme Modelo Selecionado) */}
            {(() => {
              const opAndProdSection = (
                <section className="bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg p-3 shadow-md shrink-0 relative">
                  <HelpBalloon
                    show={showHelpBalloons}
                    title={helpTexts.opAndProd.title}
                    text={helpTexts.opAndProd.text}
                    positionClass="top-2 right-2"
                  />
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                    {/* 1. OP ATIVA (4 cols) */}
                    <div className="lg:col-span-4 bg-[#01355A] border border-[#7DD3FC]/55 rounded-md p-2.5 flex flex-col justify-between gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#7DD3FC]">
                          {isEn ? "Active PO" : "OP Ativa"}
                        </span>
                        <select
                          value={selectedOpMonitor}
                          onChange={(e) => {
                            setSelectedOpMonitor(e.target.value);
                            setPendenciaFilter("all");
                          }}
                          className="bg-[#014A7A] border border-[#7DD3FC]/70 rounded px-2 py-1 text-xs sm:text-sm font-mono font-extrabold text-white focus:outline-none cursor-pointer max-w-[210px]"
                        >
                          <option value="auto" className="bg-[#01355A]">
                            Auto: {isEn ? "PO-" : "OP-"}
                            {pendenciasData?.op?.op_num || "—"}
                          </option>
                          {(pendenciasData?.availableOps || []).map((opItem) => (
                            <option key={opItem.op_num} value={opItem.op_num} className="bg-[#01355A]">
                              {isEn ? "PO-" : "OP-"}
                              {opItem.op_num}
                              {opItem.ativa ? (isEn ? " (Active)" : " (Em trabalho)") : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      {pendenciasData?.op?.descricao && (
                        <p
                          className="text-xs font-semibold text-[#E0F2FE] line-clamp-2 leading-snug"
                          title={pendenciasData.op.descricao}
                        >
                          {pendenciasData.op.descricao}
                        </p>
                      )}

                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="bg-[#014A7A] rounded px-1.5 py-1.5 border border-white/15">
                          <div className="text-[10px] font-bold uppercase text-[#CDEAFF]">
                            {isEn ? "Tested" : "Ensaiados"}
                          </div>
                          <div className="font-mono text-sm sm:text-base font-black text-white tabular-nums">
                            {formatInt(pendenciasData?.op?.total_ensaiados || 0, isEn)}/
                            {formatInt(totalOp, isEn)}
                          </div>
                        </div>
                        <div className="bg-[#014A7A] rounded px-1.5 py-1.5 border border-[#7DD3FC]/40">
                          <div className="text-[10px] font-bold uppercase text-[#7DD3FC]">
                            {isEn ? "Cleared" : "Liberados"}
                          </div>
                          <div className="font-mono text-sm sm:text-base font-black text-white tabular-nums">
                            {formatInt(pendenciasData?.op?.total_ok_completo || 0, isEn)}
                          </div>
                        </div>
                        <div className="bg-[#014A7A] rounded px-1.5 py-1.5 border border-[#4ADE80]/55">
                          <div className="text-[10px] font-bold uppercase text-[#4ADE80]">
                            {isEn ? "Packed" : "Embalados"}
                          </div>
                          <div className="font-mono text-sm sm:text-base font-black text-[#4ADE80] tabular-nums">
                            {formatInt(embaladosOp, isEn)}/{formatInt(totalOp, isEn)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-[#012642] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#4ADE80] rounded-full transition-all duration-500"
                            style={{ width: `${embProgressPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-extrabold text-[#4ADE80]">
                          {embProgressPct}%
                        </span>
                      </div>
                    </div>

                    {/* 2. PRODUÇÃO SEPARADA: BANCADAS vs EMBALAGEM (4 cols) */}
                    <div className="lg:col-span-4 flex flex-col justify-between gap-2">
                      <div className="bg-[#01355A] border border-[#7DD3FC]/55 rounded-md p-2.5 flex flex-col gap-1.5 flex-1 justify-center">
                        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#7DD3FC]">
                          <span>{isEn ? "Test Benches (B01–B04)" : "Bancadas (Ensaios)"}</span>
                          <span className="font-mono text-white">
                            {formatInt(separatedProduction.bancadasTotal, isEn)} {isEn ? "pcs" : "un"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-[#014A7A] border border-[#4ADE80]/50 rounded px-2.5 py-1.5 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#E0F2FE]">
                              {isEn ? "Good" : "Boas"}
                            </span>
                            <span className="font-mono text-2xl font-black text-[#4ADE80] tabular-nums leading-none">
                              {formatInt(separatedProduction.bancadasBoas, isEn)}
                            </span>
                          </div>
                          <div
                            className={`rounded px-2.5 py-1.5 flex items-center justify-between border ${
                              separatedProduction.bancadasRetrabalho > 0
                                ? "bg-[#7F1D1D]/55 border-[#F87171]"
                                : "bg-[#014A7A] border-white/20"
                            }`}
                          >
                            <span className="text-xs font-bold text-[#FCA5A5]">
                              {isEn ? "Rework" : "Retrab."}
                            </span>
                            <span className="font-mono text-2xl font-black text-white tabular-nums leading-none">
                              {formatInt(separatedProduction.bancadasRetrabalho, isEn)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#01355A] border border-[#4ADE80]/55 rounded-md p-2.5 flex flex-col gap-1.5 flex-1 justify-center">
                        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#4ADE80]">
                          <span>{isEn ? "Packaging (PKG)" : "Embalagem (EMB)"}</span>
                          <span className="font-mono text-white">
                            {formatInt(separatedProduction.embTotal, isEn)} {isEn ? "pcs" : "un"}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-[#014A7A] border border-[#4ADE80]/50 rounded px-2.5 py-1.5 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#E0F2FE]">
                              {isEn ? "Packed" : "Embalados"}
                            </span>
                            <span className="font-mono text-2xl font-black text-[#4ADE80] tabular-nums leading-none">
                              {formatInt(separatedProduction.embBoas, isEn)}
                            </span>
                          </div>
                          <div
                            className={`rounded px-2.5 py-1.5 flex items-center justify-between border ${
                              separatedProduction.embNc > 0
                                ? "bg-[#7F1D1D]/55 border-[#F87171]"
                                : "bg-[#014A7A] border-white/20"
                            }`}
                          >
                            <span className="text-xs font-bold text-[#FCA5A5]">
                              {isEn ? "Non-Conf." : "Não Conf."}
                            </span>
                            <span className="font-mono text-2xl font-black text-white tabular-nums leading-none">
                              {formatInt(separatedProduction.embNc, isEn)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. TABELA RESUMO POR POSTO (4 cols) */}
                    <div className="lg:col-span-4 overflow-x-auto flex items-center">
                      <table className="w-full text-left border-collapse border border-[#7DD3FC]/55 text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#01355A] text-white">
                            <th className="py-1.5 px-2.5 border-b border-r border-[#7DD3FC]/40 font-extrabold">
                              {isEn ? "Station" : "Posto"}
                            </th>
                            <th className="py-1.5 px-2.5 border-b border-r border-[#7DD3FC]/40 font-extrabold">
                              {isEn ? "Model" : "Modelo"}
                            </th>
                            <th className="py-1.5 px-2.5 border-b border-r border-[#7DD3FC]/40 font-extrabold text-right">
                              {isEn ? "Act." : "Real."}
                            </th>
                            <th className="py-1.5 px-2.5 border-b border-[#7DD3FC]/40 font-extrabold">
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
                                  isEmbRow ? "border-t-2 border-t-[#7DD3FC]" : ""
                                } ${
                                  row.isAlertRow
                                    ? "bg-[#7F1D1D]/55 hover:bg-[#7F1D1D]/75"
                                    : isSel
                                    ? "bg-[#018AD2]/75"
                                    : "bg-[#01355A]/80 hover:bg-[#0369A1]"
                                }`}
                              >
                                <td className="py-1.5 px-2.5 border-b border-r border-white/20 font-mono font-black text-white">
                                  {row.short}
                                </td>
                                <td className="py-1.5 px-2.5 border-b border-r border-white/20 font-mono font-bold text-white">
                                  {row.modelo}
                                </td>
                                <td className="py-1.5 px-2.5 border-b border-r border-white/20 font-mono font-black text-white text-right tabular-nums">
                                  {formatInt(row.realizado, isEn)}
                                </td>
                                <td className="py-1.5 px-2.5 border-b border-white/20 font-extrabold">
                                  {row.hasProd ? (
                                    <span
                                      className={
                                        row.isAlertRow ? "text-[#FCA5A5]" : "text-[#4ADE80]"
                                      }
                                    >
                                      {row.statusLabel}
                                    </span>
                                  ) : (
                                    <span className="text-white/55">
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
              );

              const heroKpisSection =
                layoutMode === "executive" ? (
                  /* MODELO 3: 4 VELOCÍMETROS GRANDES EM LINHA + FAIXA DE DIAGNÓSTICO */
                  <div className="flex flex-col gap-2 shrink-0 relative">
                    <HelpBalloon
                      show={showHelpBalloons}
                      title={helpTexts.heroOee.title}
                      text={helpTexts.heroOee.text}
                      positionClass="top-2 left-2"
                    />
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <TvPillarGauge
                        label={isEn ? "Global OEE" : "OEE Global"}
                        value={kpis.oee}
                        detail={
                          isEn
                            ? `Target ≥ ${META_CRITERIO_PCT}% · ${diagnosisText}`
                            : `Meta ≥ ${META_CRITERIO_PCT}% · ${diagnosisText}`
                        }
                        hasData={hasProcessData}
                        isEn={isEn}
                      />
                      {pillarsList.map((p) => (
                        <TvPillarGauge
                          key={p.key}
                          label={p.label}
                          value={p.value}
                          detail={p.detail}
                          hasData={hasProcessData}
                          isEn={isEn}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 shrink-0">
                    {/* OEE GLOBAL + VELOCÍMETRO REFERÊNCIA DA INDÚSTRIA */}
                    <section
                      className={`lg:col-span-5 rounded-lg p-3 border-2 shadow-md flex items-center justify-between gap-3 relative ${
                        !oeeIsOk
                          ? "bg-[#6B1A22]/80 border-[#F87171]"
                          : "bg-[#014A7A] border-[#4ADE80]/80"
                      }`}
                    >
                      <HelpBalloon
                        show={showHelpBalloons}
                        title={helpTexts.heroOee.title}
                        text={helpTexts.heroOee.text}
                        positionClass="top-2 left-2"
                      />
                      <div className="flex flex-col justify-between gap-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#D6EEFF]">
                            {isEn ? "Global OEE" : "OEE Global"}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                              oeeIsOk
                                ? "bg-[#22C55E]/25 text-[#4ADE80] border border-[#4ADE80]/60"
                                : "bg-[#F87171]/25 text-[#FECACA] border border-[#F87171]/70"
                            }`}
                          >
                            {isEn ? `Target ≥ ${META_CRITERIO_PCT}%` : `Meta ≥ ${META_CRITERIO_PCT}%`}
                          </span>
                        </div>
                        <div className="font-mono text-5xl xl:text-6xl font-black tracking-tight tabular-nums leading-none text-white">
                          {formatPct(kpis.oee, isEn)}
                        </div>
                        <div className="flex items-start gap-1.5 text-xs font-semibold text-[#F0F9FF] leading-snug mt-1">
                          {!oeeIsOk ? (
                            <AlertTriangle className="w-4 h-4 text-[#FCA5A5] shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
                          )}
                          <span className="line-clamp-2">{diagnosisText}</span>
                        </div>
                      </div>
                      <div className="w-[185px] sm:w-[215px] shrink-0">
                        <TvBenchmarkGauge value={kpis.oee} isEn={isEn} />
                      </div>
                    </section>

                    {/* 3 PILARES: VELOCÍMETROS (Modelos 1 e 4) OU BARRAS GRANDES (Modelo 2) */}
                    <section className="lg:col-span-7 grid grid-cols-3 gap-2.5 relative">
                      <HelpBalloon
                        show={showHelpBalloons}
                        title={helpTexts.pillars.title}
                        text={helpTexts.pillars.text}
                        positionClass="top-2 right-2"
                      />
                      {layoutMode === "bars"
                        ? pillarsList.map((p) => {
                            const val = Math.max(0, Math.min(100, Number(p.value || 0)));
                            const ok = !hasProcessData || isWithinCriteria(val);
                            return (
                              <div
                                key={p.key}
                                className={`rounded-lg p-3 border-2 shadow-md flex flex-col justify-between gap-2 ${
                                  !ok
                                    ? "bg-[#6B1A22]/75 border-[#F87171]"
                                    : "bg-[#014A7A] border-[#7DD3FC]/65"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#E0F2FE]">
                                    {p.label}
                                  </span>
                                  {ok ? (
                                    <CheckCircle2 className="w-5 h-5 text-[#4ADE80] shrink-0" />
                                  ) : (
                                    <AlertCircle className="w-5 h-5 text-[#FCA5A5] shrink-0" />
                                  )}
                                </div>
                                <div className="font-mono text-4xl xl:text-5xl font-black text-white tabular-nums leading-none">
                                  {formatPct(val, isEn)}
                                </div>
                                <div className="relative w-full h-3 bg-[#01355A] rounded-full overflow-hidden border border-white/20">
                                  <div
                                    className="h-full rounded-full transition-all duration-500"
                                    style={{
                                      width: `${val}%`,
                                      backgroundColor: ok ? COLOR_OK_GREEN_LIGHT : COLOR_SOFT_RED,
                                    }}
                                  />
                                  <div
                                    className="absolute top-0 bottom-0 w-0.5 bg-white"
                                    style={{ left: `${META_CRITERIO_PCT}%` }}
                                    title={`Meta ${META_CRITERIO_PCT}%`}
                                  />
                                </div>
                                <span className="text-xs font-bold text-[#D6EEFF] truncate">
                                  {p.detail}
                                </span>
                              </div>
                            );
                          })
                        : pillarsList.map((p) => (
                            <TvPillarGauge
                              key={p.key}
                              label={p.label}
                              value={p.value}
                              detail={p.detail}
                              hasData={hasProcessData}
                              isEn={isEn}
                            />
                          ))}
                    </section>
                  </div>
                );

              const chartsSection = (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 flex-1 min-h-[200px]">
                  {/* ESQUERDA (5 cols): OEE POR POSTO (%) */}
                  <section className="lg:col-span-5 bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg p-3 flex flex-col gap-1.5 shadow-md min-h-0 relative">
                    <HelpBalloon
                      show={showHelpBalloons}
                      title={helpTexts.benchOee.title}
                      text={helpTexts.benchOee.text}
                      positionClass="top-2 right-2"
                    />
                    <div className="flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#7DD3FC]" />
                        <h2 className="text-sm sm:text-base font-extrabold text-white">
                          {isEn ? "OEE by Station (%)" : "OEE por Posto (%)"}
                        </h2>
                      </div>
                      <span className="text-xs font-mono font-bold text-[#D6EEFF]">
                        {allCentros.filter((c) => c.produzido > 0).length}{" "}
                        {isEn ? "Active" : "Ativos"}
                      </span>
                    </div>

                    <div className="flex-1 min-h-[155px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={centerRechartsData}
                          margin={{ top: 22, right: 12, left: -14, bottom: 2 }}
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
                              fontSize: 14,
                              fontWeight: 800,
                              fontFamily: "monospace",
                            }}
                            axisLine={{ stroke: COLOR_WHITE, strokeOpacity: 0.5 }}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            ticks={[0, 25, 65, 100]}
                            tickFormatter={(v) => `${v}%`}
                            stroke={COLOR_WHITE}
                            tick={{ fill: COLOR_WHITE, fontSize: 12, fontWeight: 700, fontFamily: "monospace" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <RechartsTooltip
                            content={<CenterBarTooltip isEn={isEn} />}
                            cursor={{ fill: "rgba(255,255,255,0.1)" }}
                          />
                          <ReferenceLine
                            y={META_CRITERIO_PCT}
                            stroke={COLOR_WHITE}
                            strokeWidth={2}
                            strokeDasharray="5 4"
                          />
                          <Bar
                            dataKey="oeeNum"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={54}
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
                                ? "#01355A"
                                : isWithinCriteria(entry.oeeNum)
                                ? COLOR_OK_GREEN
                                : COLOR_SOFT_RED;
                              return (
                                <Cell
                                  key={entry.id || entry.nome}
                                  fill={fill}
                                  stroke={isSelected ? COLOR_WHITE : "rgba(255,255,255,0.35)"}
                                  strokeWidth={isSelected ? 2.5 : 1}
                                  fillOpacity={
                                    selectedBancada === "all" || isSelected ? 0.96 : 0.4
                                  }
                                />
                              );
                            })}
                            <LabelList
                              dataKey="oeeLabel"
                              position="top"
                              fill={COLOR_WHITE}
                              fontSize={14}
                              fontWeight={800}
                              fontFamily="monospace"
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>

                  {/* DIREITA (7 cols): PRODUÇÃO POR HORA (un) + TENDÊNCIA OEE (%) INTEGRADOS */}
                  <section className="lg:col-span-7 bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg p-3 flex flex-col gap-1.5 shadow-md min-h-0 relative">
                    <HelpBalloon
                      show={showHelpBalloons}
                      title={helpTexts.hourlyCombo.title}
                      text={helpTexts.hourlyCombo.text}
                      positionClass="top-2 right-2"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <Tv className="w-4 h-4 text-[#7DD3FC]" />
                        <h2 className="text-sm sm:text-base font-extrabold text-white">
                          {isEn
                            ? "Hourly Production (pcs) & OEE Trend (%)"
                            : "Produção por Hora (un) e Tendência OEE (%)"}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-bold">
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm bg-[#22C55E]" />
                          {isEn ? "On Target" : "Na Meta"}
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 rounded-sm bg-[#F87171]" />
                          {isEn ? "Below" : "Abaixo"}
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-4 h-0.5 bg-white" />
                          {isEn ? "Target" : "Meta"} ({formatInt(metaHoraUn, isEn)})
                        </span>
                        <span className="flex items-center gap-1 text-[#38BDF8]">
                          <span className="w-4 h-1 rounded bg-[#38BDF8]" />
                          OEE %
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-h-[155px] w-full">
                      {hourlyRechartsData.length === 0 ? (
                        <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white/80">
                          {isEn
                            ? "Awaiting hourly production for selected date/shift"
                            : "Aguardando produção horária para a data/turno selecionado"}
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={hourlyRechartsData}
                            margin={{ top: 22, right: 8, left: -12, bottom: 2 }}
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
                              tick={{
                                fill: COLOR_WHITE,
                                fontSize: 13,
                                fontWeight: 800,
                                fontFamily: "monospace",
                              }}
                              axisLine={{ stroke: COLOR_WHITE, strokeOpacity: 0.5 }}
                              tickLine={false}
                            />
                            <YAxis
                              yAxisId="left"
                              domain={[0, maxHourlyDomain]}
                              stroke={COLOR_WHITE}
                              tick={{ fill: COLOR_WHITE, fontSize: 12, fontWeight: 700, fontFamily: "monospace" }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              yAxisId="right"
                              orientation="right"
                              domain={[0, 100]}
                              ticks={[0, 50, 100]}
                              tickFormatter={(v) => `${v}%`}
                              stroke={COLOR_CYAN}
                              tick={{ fill: COLOR_CYAN, fontSize: 12, fontWeight: 700, fontFamily: "monospace" }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <RechartsTooltip
                              content={<HourlyComboTooltip meta={metaHoraUn} isEn={isEn} />}
                              cursor={{ fill: "rgba(255,255,255,0.1)" }}
                            />
                            <ReferenceLine
                              yAxisId="left"
                              y={metaHoraUn}
                              stroke={COLOR_WHITE}
                              strokeWidth={2}
                              strokeDasharray="5 4"
                            />
                            <Bar
                              yAxisId="left"
                              dataKey="produzido"
                              radius={[6, 6, 0, 0]}
                              maxBarSize={46}
                              isAnimationActive={false}
                            >
                              {hourlyRechartsData.map((entry, idx) => (
                                <Cell
                                  key={`hr-${idx}`}
                                  fill={entry.produzido >= metaHoraUn ? COLOR_OK_GREEN : COLOR_SOFT_RED}
                                  stroke="rgba(255,255,255,0.35)"
                                  strokeWidth={1}
                                />
                              ))}
                              <LabelList
                                dataKey="produzido"
                                position="top"
                                fill={COLOR_WHITE}
                                fontSize={14}
                                fontWeight={800}
                                fontFamily="monospace"
                              />
                            </Bar>
                            <Line
                              yAxisId="right"
                              type="monotone"
                              dataKey="oee"
                              stroke={COLOR_CYAN}
                              strokeWidth={3}
                              dot={<TrendDot />}
                              activeDot={{ r: 6, fill: COLOR_WHITE, stroke: COLOR_CYAN, strokeWidth: 2 }}
                              isAnimationActive={false}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </section>
                </div>
              );

              if (layoutMode === "shopfloor") {
                // Modelo 4: Foco Chão de Fábrica (OP Ativa + Bancadas/Embalagem logo no topo, seguido pelos Velocímetros e Gráficos)
                return (
                  <>
                    {opAndProdSection}
                    {heroKpisSection}
                    {chartsSection}
                  </>
                );
              }

              return (
                <>
                  {heroKpisSection}
                  {chartsSection}
                  {opAndProdSection}
                </>
              );
            })()}
          </div>

          {/* COLUNA DIREITA: PENDÊNCIAS DA OP (PALETA SÓBRIA E LIMPA PARA TV) */}
          <aside className="w-full xl:w-[410px] 2xl:w-[450px] shrink-0 bg-[#014A7A] border border-[#7DD3FC]/65 rounded-lg p-3 flex flex-col gap-2.5 shadow-md min-h-0 relative">
            <HelpBalloon
              show={showHelpBalloons}
              title={helpTexts.pending.title}
              text={helpTexts.pending.text}
              positionClass="top-12 left-3 right-3"
            />

            {/* Cabeçalho */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardList className="w-5 h-5 text-[#7DD3FC] shrink-0" />
                <h2 className="text-base font-black text-white truncate">
                  {isEn ? "PO Pending Meters" : "Pendências da OP"}
                </h2>
                {pendenciasData?.op?.op_num && (
                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#01355A] border border-[#7DD3FC]/55 text-[#BAE6FD] shrink-0">
                    {isEn ? "PO-" : "OP-"}
                    {pendenciasData.op.op_num}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAutoScrollEnabled((v) => !v)}
                  className="bg-[#01355A] hover:bg-[#0369A1] border border-[#7DD3FC]/45 rounded p-1.5 text-[#BAE6FD] cursor-pointer"
                  title={
                    autoScrollEnabled
                      ? isEn
                        ? "Pause TV auto-scroll"
                        : "Pausar rolagem automática"
                      : isEn
                      ? "Enable TV auto-scroll"
                      : "Ativar rolagem automática"
                  }
                >
                  {autoScrollEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <span
                  className={`font-mono text-sm font-black px-2.5 py-0.5 rounded border ${
                    (pendenciasData?.op?.total_pendentes || 0) > 0
                      ? "bg-[#01355A] border-[#F87171]/80 text-[#FCA5A5]"
                      : "bg-[#01355A] border-[#4ADE80]/70 text-[#4ADE80]"
                  }`}
                >
                  {formatInt(filteredPendencias.length, isEn)}
                </span>
              </div>
            </div>

            {/* Filtros 1–4 com Paleta Sóbria Industrial (Sem poluição visual) */}
            <div className="grid grid-cols-2 gap-1.5 text-xs font-extrabold shrink-0">
              <button
                type="button"
                onClick={() => setPendenciaFilter("all")}
                className={`col-span-2 flex items-center justify-between px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                  pendenciaFilter === "all"
                    ? "bg-[#E0F2FE] text-[#012E4F] border-[#E0F2FE]"
                    : "bg-[#01355A] hover:bg-[#024A7A] text-[#E0F2FE] border-[#7DD3FC]/35"
                }`}
              >
                <span>{isEn ? "All Pending Meters" : "Todos os Pendentes"}</span>
                <span className="font-mono text-sm font-black">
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
                  badgeCls: "bg-[#F87171]/25 text-[#FCA5A5] border border-[#F87171]/60",
                  iconCls: "text-[#FCA5A5]",
                  countCls: "text-[#FCA5A5]",
                },
                {
                  key: "sem_lacre" as const,
                  num: "2",
                  label: isEn ? "No Seal" : "Sem Lacre",
                  count: pendenciasData?.resumo?.sem_lacre || 0,
                  Icon: LockOpen,
                  badgeCls: "bg-[#93C5FD]/20 text-[#BAE6FD] border border-[#93C5FD]/50",
                  iconCls: "text-[#BAE6FD]",
                  countCls: "text-[#E0F2FE]",
                },
                {
                  key: "sem_inmetro" as const,
                  num: "3",
                  label: isEn ? "No INMETRO" : "Sem Inmetro",
                  count: pendenciasData?.resumo?.sem_inmetro || 0,
                  Icon: Award,
                  badgeCls: "bg-[#FDE68A]/20 text-[#FDE68A] border border-[#FDE68A]/50",
                  iconCls: "text-[#FDE68A]",
                  countCls: "text-[#FEF3C7]",
                },
                {
                  key: "sem_emp" as const,
                  num: "4",
                  label: isEn ? "No/Fail EMP" : "Sem / Erro EMP",
                  count: pendenciasData?.resumo?.sem_emp || 0,
                  Icon: Gauge,
                  badgeCls: "bg-[#CBD5E1]/20 text-[#E2E8F0] border border-[#CBD5E1]/50",
                  iconCls: "text-[#E2E8F0]",
                  countCls: "text-[#F1F5F9]",
                },
              ].map((pill) => {
                const isActive = pendenciaFilter === pill.key;
                const PillIcon = pill.Icon;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() =>
                      setPendenciaFilter((prev) => (prev === pill.key ? "all" : pill.key))
                    }
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded border cursor-pointer transition-all ${
                      isActive
                        ? "bg-[#E0F2FE] text-[#012E4F] border-[#E0F2FE]"
                        : "bg-[#01355A] hover:bg-[#024A7A] text-[#E0F2FE] border-[#7DD3FC]/30"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-black shrink-0 ${
                          isActive ? "bg-[#01355A] text-white" : pill.badgeCls
                        }`}
                      >
                        {pill.num}
                      </span>
                      <PillIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? "text-[#01355A]" : pill.iconCls
                        }`}
                      />
                      <span className="truncate">{pill.label}</span>
                    </span>
                    <span
                      className={`font-mono text-sm font-black shrink-0 ${
                        isActive ? "text-[#012E4F]" : pill.count > 0 ? pill.countCls : "text-white/45"
                      }`}
                    >
                      {formatInt(pill.count, isEn)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Matriz Visual Sóbria de Medidores Pendentes */}
            <div
              ref={pendenciasScrollRef}
              onMouseEnter={() => setIsHoveringPendencias(true)}
              onMouseLeave={() => setIsHoveringPendencias(false)}
              className="flex-1 min-h-[220px] overflow-y-auto rounded-md border border-[#7DD3FC]/40 bg-[#01355A] flex flex-col"
            >
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#012845] text-[#E0F2FE] shadow-sm">
                  <tr>
                    <th className="py-2 px-2.5 border-b border-r border-[#7DD3FC]/30 text-xs font-extrabold uppercase tracking-wide">
                      {isEn ? "Meter Serial" : "Medidor"}
                    </th>
                    {[
                      { num: "1", numCls: "bg-[#F87171]/25 text-[#FCA5A5] border border-[#F87171]/55", icon: XCircle, iconCls: "text-[#FCA5A5]" },
                      { num: "2", numCls: "bg-[#93C5FD]/20 text-[#BAE6FD] border border-[#93C5FD]/45", icon: LockOpen, iconCls: "text-[#BAE6FD]" },
                      { num: "3", numCls: "bg-[#FDE68A]/20 text-[#FDE68A] border border-[#FDE68A]/45", icon: Award, iconCls: "text-[#FDE68A]" },
                      { num: "4", numCls: "bg-[#CBD5E1]/20 text-[#E2E8F0] border border-[#CBD5E1]/45", icon: Gauge, iconCls: "text-[#E2E8F0]" },
                    ].map((col, idx) => {
                      const ColIcon = col.icon;
                      return (
                        <th
                          key={col.num}
                          className={`py-1.5 px-1 w-11 border-b ${
                            idx < 3 ? "border-r" : ""
                          } border-[#7DD3FC]/30 text-center`}
                        >
                          <div className="flex flex-col items-center gap-0.5">
                            <span
                              className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-black ${col.numCls}`}
                            >
                              {col.num}
                            </span>
                            <ColIcon className={`w-3.5 h-3.5 ${col.iconCls}`} />
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                {filteredPendencias.length > 0 && (
                  <tbody>
                    {filteredPendencias.map((item) => (
                      <tr
                        key={item.serial}
                        className="border-b border-white/12 hover:bg-[#024A7A]/70 transition-colors"
                      >
                        <td className="py-2 px-2.5 border-r border-white/12">
                          <div className="font-mono text-sm sm:text-[15px] font-black text-white tracking-wide leading-tight">
                            {item.serial}
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-[#93C5FD]">
                            {item.bancada} · {item.hora}
                          </div>
                        </td>
                        <td className="py-1.5 px-1 text-center border-r border-white/12">
                          {item.reprovado ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#F87171]/15 border border-[#F87171]/55 text-[#FCA5A5]">
                              <XCircle className="w-4 h-4" />
                            </span>
                          ) : (
                            <Check className="w-4 h-4 text-[#4ADE80]/40 mx-auto" />
                          )}
                        </td>
                        <td className="py-1.5 px-1 text-center border-r border-white/12">
                          {item.sem_lacre ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#93C5FD]/15 border border-[#93C5FD]/45 text-[#BAE6FD]">
                              <LockOpen className="w-4 h-4" />
                            </span>
                          ) : (
                            <Check className="w-4 h-4 text-[#4ADE80]/40 mx-auto" />
                          )}
                        </td>
                        <td className="py-1.5 px-1 text-center border-r border-white/12">
                          {item.sem_inmetro ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#FDE68A]/12 border border-[#FDE68A]/45 text-[#FDE68A]">
                              <Award className="w-4 h-4" />
                            </span>
                          ) : (
                            <Check className="w-4 h-4 text-[#4ADE80]/40 mx-auto" />
                          )}
                        </td>
                        <td className="py-1.5 px-1 text-center">
                          {item.sem_emp ? (
                            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#CBD5E1]/15 border border-[#CBD5E1]/45 text-[#E2E8F0]">
                              <Gauge className="w-4 h-4" />
                            </span>
                          ) : (
                            <Check className="w-4 h-4 text-[#4ADE80]/40 mx-auto" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>

              {filteredPendencias.length === 0 && (
                <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center text-center p-4 gap-2">
                  <CheckCircle2 className="w-10 h-10 text-[#4ADE80]" />
                  <p className="text-sm font-black text-[#4ADE80]">
                    {isEn ? "No pending meters!" : "Nenhuma pendência encontrada!"}
                  </p>
                  <p className="text-xs text-[#D6EEFF] leading-relaxed">
                    {isEn
                      ? "All tested meters in this PO filter are approved, sealed, with INMETRO and EMP OK."
                      : "Todos os medidores ensaiados desta OP estão aprovados, lacrados, com Inmetro e EMP OK."}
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
