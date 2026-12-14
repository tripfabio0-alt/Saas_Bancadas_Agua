import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function GlobalSync() {
  const queryClient = useQueryClient();
  const lastDataVersionRef = useRef<number | null>(null);

  const autoSyncMutation = useMutation({
    mutationKey: ["sync-network"],
    mutationFn: async () => {
      window.dispatchEvent(new CustomEvent("sync_started"));
      const response = await fetch("/api/sync-network", { method: "POST" });
      if (!response.ok) throw new Error("Erro de conexão");
      return await response.json();
    },
    onSuccess: (data) => {
      window.dispatchEvent(new CustomEvent("sync_completed", {
        detail: {
          bancadas: data.results,
          csvStatus: data.results?.find((r: any) => r.nome === "Relatório CSV")?.status || "pending",
          version: data.version
        }
      }));
      localStorage.setItem("last_sync_time", new Date().toISOString());
      window.dispatchEvent(new Event("sync_updated"));
      queryClient.invalidateQueries();
      toast.success("Sincronismo global finalizado!");
    },
    onError: (err) => {
      window.dispatchEvent(new CustomEvent("sync_completed", { detail: { error: true } }));
      toast.error(`Falha no auto-sync: ${err.message}`);
    }
  });

  // Handle manual trigger requests
  useEffect(() => {
    const handleTriggerSync = () => {
      if (!autoSyncMutation.isPending) {
        autoSyncMutation.mutate();
      }
    };
    window.addEventListener("trigger_sync", handleTriggerSync);
    return () => window.removeEventListener("trigger_sync", handleTriggerSync);
  }, []);

  // Escuta automática de atualizações em segundo plano (bancadas, CSV, embalagem e paletização)
  // Assim que o servidor detectar mudança de data/hora nas bancadas ou novo bip,
  // todas as telas abertas (incluindo o Monitor TV) são atualizadas automaticamente.
  useEffect(() => {
    let active = true;

    const pollServerVersion = async () => {
      try {
        const res = await fetch("/api/sync-status");
        if (!res.ok || !active) return;
        const status = await res.json();
        const serverVersion = Number(status?.dataVersion || 0);
        if (!serverVersion) return;

        if (lastDataVersionRef.current === null) {
          lastDataVersionRef.current = serverVersion;
          if (status.lastAutoSyncAt) {
            localStorage.setItem("last_sync_time", status.lastAutoSyncAt);
            window.dispatchEvent(new Event("sync_updated"));
          }
          return;
        }

        if (serverVersion !== lastDataVersionRef.current) {
          lastDataVersionRef.current = serverVersion;
          localStorage.setItem("last_sync_time", status.lastAutoSyncAt || new Date().toISOString());
          window.dispatchEvent(new Event("sync_updated"));
          window.dispatchEvent(new CustomEvent("saas_data_updated", {
            detail: {
              dataVersion: serverVersion,
              reason: status.lastTriggerReason || "Atualização automática"
            }
          }));

          // Invalida todas as queries ativas -> atualiza Monitor, Dashboard, Ensaios, OP, Embalagem e Paradas em tempo real!
          queryClient.invalidateQueries();

          const isTvCleanMode =
            window.location.pathname === "/monitor" &&
            new URLSearchParams(window.location.search).get("tv") === "1";

          if (!isTvCleanMode && status.lastTriggerReason) {
            toast.info(`Dados atualizados: ${status.lastTriggerReason}`, { duration: 3500 });
          }
        }
      } catch {
        // Ignora falhas temporárias de rede
      }
    };

    pollServerVersion();
    const interval = setInterval(pollServerVersion, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [queryClient]);

  return null;
}
