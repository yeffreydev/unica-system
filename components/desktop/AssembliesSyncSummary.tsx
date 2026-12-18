"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSync } from "@/context/SyncContext";
import { cn } from "@/lib/utils";
import { SYNCED, SyncDot, UNSYNCED } from "./SyncBadge";

/** Cuántas asambleas terminadas ya están en la nube y cuántas faltan. */
export function AssembliesSyncSummary({ runIds }: { runIds: string[] }) {
  const { desktop, assemblies, status, syncing, sync } = useSync();
  if (!desktop || !assemblies || !runIds.length) return null;

  const missing = runIds.filter((id) => assemblies.has(id)).length;
  const synced = missing === 0;
  const done = runIds.length - missing;

  return (
    <section className={cn("an-rise flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border px-5 py-4", synced ? SYNCED : UNSYNCED)}>
      <SyncDot synced={synced} className="scale-125" />
      <div className="min-w-[220px] flex-1">
        <p className="text-base font-semibold">
          {synced
            ? "Todas las asambleas terminadas están en la nube"
            : missing === 1
              ? "Falta sincronizar una asamblea"
              : `Falta sincronizar ${missing} asambleas`}
        </p>
        <p className="text-sm opacity-80">
          {synced
            ? `${done} ${done === 1 ? "sincronizada" : "sincronizadas"}`
            : status?.online
              ? `${done} de ${runIds.length} sincronizadas`
              : missing === 1
                ? "Está guardada en esta computadora y se subirá cuando vuelva el internet."
                : "Están guardadas en esta computadora y se subirán cuando vuelva el internet."}
        </p>
      </div>
      {!synced && (
        <Button size="sm" variant="outline" className="bg-card text-foreground" disabled={syncing} onClick={() => void sync()}>
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", syncing && "animate-spin")} />
          {syncing ? "Sincronizando" : "Sincronizar ahora"}
        </Button>
      )}
    </section>
  );
}
