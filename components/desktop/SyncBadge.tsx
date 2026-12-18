"use client";

import { AlertTriangle, CloudCheck, CloudUpload, RefreshCw } from "lucide-react";
import { useSync } from "@/context/SyncContext";
import { cn } from "@/lib/utils";

export const SYNCED = "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300";
export const UNSYNCED = "border-red-600/25 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:text-red-300";

/** Punto verde o rojo; el rojo late para que se note de lejos. */
export function SyncDot({ synced, className }: { synced: boolean; className?: string }) {
  return (
    <span className={cn("relative flex h-2.5 w-2.5 shrink-0", className)} aria-hidden>
      {!synced && <span className="absolute inset-0 rounded-full bg-red-500 opacity-60 motion-safe:animate-ping" />}
      <span className={cn("relative h-2.5 w-2.5 rounded-full", synced ? "bg-emerald-500" : "bg-red-500")} />
    </span>
  );
}

/** Verde: la nube ya tiene toda la asamblea. Rojo: falta subir algo. */
export function AssemblySyncBadge({ runId }: { runId: string }) {
  const { desktop, assemblies, syncing } = useSync();
  if (!desktop || !assemblies) return null;

  const row = assemblies.get(runId);
  const synced = !row;
  const uploading = !synced && syncing;
  const Icon = synced ? CloudCheck : row.error ? AlertTriangle : uploading ? RefreshCw : CloudUpload;

  return (
    <span
      key={synced ? "si" : "no"}
      title={
        row?.error ??
        (synced
          ? "La nube ya tiene toda esta asamblea"
          : `${row.pending} ${row.pending === 1 ? "registro" : "registros"} por subir. Se suben solos cuando haya internet.`)
      }
      className={cn(
        "an-pop inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        synced ? SYNCED : UNSYNCED,
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", uploading && !row?.error && "animate-spin")} />
      {synced ? "Sincronizada" : uploading ? "Subiendo" : "Sin sincronizar"}
    </span>
  );
}
