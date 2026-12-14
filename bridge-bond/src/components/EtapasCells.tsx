import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Step {
  name: string;
  start: string | null;
  finish: string | null;
}

interface ParsedStep {
  name: string;
  durationSec: number;
  startMs: number;
  finishMs: number;
}

const STEP_COLORS: Record<string, string> = {
  "Leakage": "bg-blue-500",
  "Pres Loss(Qmax)": "bg-indigo-500",
  "qmax": "bg-teal-500",
  "0.2qmax": "bg-emerald-500",
  "qmin": "bg-yellow-500",
  "Evaluation": "bg-purple-500"
};
const DEFAULT_COLOR = "bg-gray-400";

const parseDate = (d: string | null) => {
  if (!d) return 0;
  try {
    // Attempt standard JS Date parse. Note: Access format might need adaptation if it fails.
    // Assuming format is YYYY-MM-DD HH:mm:ss or similar.
    const time = new Date(d.replace(" ", "T")).getTime();
    if (!isNaN(time)) return time;
    
    // Fallback if Date(d) fails
    const time2 = new Date(d).getTime();
    return isNaN(time2) ? 0 : time2;
  } catch {
    return 0;
  }
};

export const useEtapasData = (row: any) => {
  const { data: meterSettings } = useQuery({
    queryKey: ["meter_settings"],
    queryFn: async () => {
      const res = await fetch("/api/config/meter_settings");
      return res.json();
    },
    staleTime: Infinity
  });

  return useMemo(() => {
    let standardMinutes = 0;
    
    // Find standard time
    const testProc = String(row["Test procedure"] || "").toUpperCase();
    const tipo = String(row["G Size"] || row["TIPO"] || row["Meter Size"] || "").toUpperCase().trim();
    
    if (meterSettings && Array.isArray(meterSettings)) {
      // Ordena por tamanho decrescente para não confundir G16 com G1
      const sortedSettings = [...meterSettings].sort((a, b) => b.modelo.length - a.modelo.length);
      
      // 1. Tenta encontrar o modelo dentro da coluna TIPO ou Meter Size
      let modelMatch = sortedSettings.find(m => {
        const mod = m.modelo.toUpperCase();
        if (!tipo) return false;
        
        if (tipo === mod || tipo.includes(mod)) return true;
        
        // Compara apenas os números. Isso resolve o caso onde Meter Size = "6" e o modelo é "G6"
        const tipoNum = tipo.replace(/[^0-9.]/g, "");
        const modNum = mod.replace(/[^0-9.]/g, "");
        if (tipoNum && modNum && tipoNum === modNum) return true;
        
        return false;
      });
      
      // 2. Fallback: procurar o modelo dentro do nome do Test procedure (usando regex de word boundary para evitar match parcial ruim, se possível)
      if (!modelMatch) {
        modelMatch = sortedSettings.find(m => {
          const mod = m.modelo.toUpperCase();
          // Regex para garantir que encontra a palavra exata (ex: G6) e não no meio de outra palavra
          // Mas como G0.6 tem ponto, usamos um match mais seguro com replace.
          const escapedMod = mod.replace(/\./g, '\\.');
          const regex = new RegExp(`(?:^|[^A-Z0-9])${escapedMod}(?:[^A-Z0-9]|$)`);
          return regex.test(testProc);
        });
      }
      
      // 3. Fallback extremo: includes normal
      if (!modelMatch) {
        modelMatch = sortedSettings.find(m => testProc.includes(m.modelo.toUpperCase()));
      }

      if (modelMatch) {
        const ensaio = parseInt(modelMatch.tempoEnsaio) || 0;
        standardMinutes = ensaio;
      }
    }

    // Parse steps
    let parsedSteps: ParsedStep[] = [];
    let actualSeconds = 0;
    
    if (row.steps_json) {
      try {
        const steps: Step[] = JSON.parse(row.steps_json);
        parsedSteps = steps.map(s => {
          const startMs = parseDate(s.start);
          const finishMs = parseDate(s.finish);
          let durationSec = 0;
          if (startMs > 0 && finishMs > 0 && finishMs >= startMs) {
            durationSec = Math.floor((finishMs - startMs) / 1000);
          }
          return { name: s.name, durationSec, startMs, finishMs };
        }).filter(s => s.durationSec > 0);

        // Sort by start time to present a proper chronological timeline
        parsedSteps.sort((a, b) => a.startMs - b.startMs);

        // Calculate total actual duration based on min start and max finish to account for gaps/overlaps
        if (parsedSteps.length > 0) {
           const minStart = Math.min(...parsedSteps.map(s => s.startMs));
           const maxFinish = Math.max(...parsedSteps.map(s => s.finishMs));
           actualSeconds = Math.floor((maxFinish - minStart) / 1000);
        }
      } catch (e) {
        console.error("Error parsing steps", e);
      }
    }

    const actualMinutes = actualSeconds > 0 ? (actualSeconds / 60) : 0;
    
    let statusColor = "text-muted-foreground";
    let bgStatus = "bg-muted";
    if (standardMinutes > 0 && actualMinutes > 0) {
       if (actualMinutes <= standardMinutes) {
         statusColor = "text-emerald-500";
         bgStatus = "bg-emerald-500";
       } else {
         statusColor = "text-red-500";
         bgStatus = "bg-red-500";
       }
    }

    return {
      standardMinutes,
      actualMinutes,
      actualSeconds,
      parsedSteps,
      statusColor,
      bgStatus
    };
  }, [row, meterSettings]);
};

export const TempoPadraoCell = ({ row }: { row: any }) => {
  const { standardMinutes } = useEtapasData(row);
  if (!standardMinutes) return <span className="text-muted-foreground">-</span>;
  return <span>{standardMinutes} min</span>;
};

export const TempoRealCell = ({ row }: { row: any }) => {
  const { actualMinutes, statusColor } = useEtapasData(row);
  if (!actualMinutes) return <span className="text-muted-foreground">-</span>;
  return <span className={`font-semibold ${statusColor}`}>{actualMinutes.toFixed(1)} min</span>;
};

export const EtapasBarGraphCell = ({ row }: { row: any }) => {
  const { actualMinutes, standardMinutes, parsedSteps, bgStatus } = useEtapasData(row);

  if (parsedSteps.length === 0) return <span className="text-muted-foreground">-</span>;

  // Fazer o tempo padrão sempre representar 70% da largura visual da barra.
  // Assim, se o tempo real passar do padrão (ex: 150%), a barra vai fisicamente ultrapassar a linha!
  const scale = standardMinutes > 0 ? (70 / standardMinutes) : (actualMinutes > 0 ? (100 / actualMinutes) : 1);

  // We want to show a stacked bar of the individual steps, 
  // AND a background indicator of where the "standard" limit is.
  return (
    <div className="w-[200px] h-6 bg-muted/30 rounded relative overflow-hidden flex items-center border border-border">
      
      {/* Standard limit marker line */}
      {standardMinutes > 0 && (
        <div 
          className="absolute top-0 bottom-0 w-[2px] border-l-2 border-dashed border-red-500 z-10 opacity-70 pointer-events-none"
          style={{ left: `${Math.min(100, standardMinutes * scale)}%` }}
        />
      )}

      {/* The actual stacked steps */}
      <TooltipProvider>
        <div className={`absolute top-0 bottom-0 left-0 flex flex-row h-full ${bgStatus}/40`} style={{ width: `${Math.min(100, actualMinutes * scale)}%` }}>
          {parsedSteps.map((step, idx) => {
            // Width relative to the total actual time
            const stepPct = (step.durationSec / 60) / actualMinutes * 100;
            
            // Tenta encontrar a cor por match flexível do nome da etapa
            const sName = step.name.toLowerCase();
            let color = DEFAULT_COLOR;
            if (sName.includes("leak") || sName.includes("vazamento")) color = "bg-blue-500";
            else if (sName.includes("pres loss") || sName.includes("perda")) color = "bg-indigo-500";
            else if (sName.includes("0.2qmax") || sName.includes("0,2 qmax") || sName.includes("0.2 qmax")) color = "bg-emerald-500";
            else if (sName.includes("qmax")) color = "bg-teal-500"; // Note: qmax matches after 0.2qmax to not override it
            else if (sName.includes("qmin") || sName.includes("q min")) color = "bg-yellow-500";
            else if (sName.includes("eval") || sName.includes("avali")) color = "bg-purple-500";
            
            return (
              <Tooltip key={idx} delayDuration={100}>
                <TooltipTrigger asChild>
                  <div 
                    className={`h-full ${color} transition-all hover:brightness-110 hover:shadow-lg border-r border-white/20`}
                    style={{ width: `${stepPct}%` }}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  <p className="font-bold">{step.name}</p>
                  <p>{(step.durationSec / 60).toFixed(1)} min ({step.durationSec}s)</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      {/* Overlaid percentage text */}
      {standardMinutes > 0 && (
         <div className="absolute inset-0 flex items-center justify-end px-2 pointer-events-none z-20">
           <span className="text-[10px] font-bold text-foreground drop-shadow-md bg-background/50 px-1 rounded">
             {((actualMinutes / standardMinutes) * 100).toFixed(0)}%
           </span>
         </div>
      )}
    </div>
  );
};
