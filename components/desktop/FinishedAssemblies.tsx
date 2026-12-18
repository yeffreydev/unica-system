"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { apiListAssemblyRuns } from "@/app/(app)/assembly/api";
import { useLiveUpdate } from "@/context/LiveContext";
import { useSync } from "@/context/SyncContext";
import { cn } from "@/lib/utils";
import { AssembliesSyncSummary } from "./AssembliesSyncSummary";
import { AssemblySyncBadge } from "./SyncBadge";

type Run = Awaited<ReturnType<typeof apiListAssemblyRuns>>[number];
const SHOWN = 6;

/** Asambleas terminadas con su situación frente a la nube. Solo en escritorio. */
export function FinishedAssemblies() {
  const { desktop, assemblies } = useSync();
  const [runs, setRuns] = useState<Run[]>([]);

  const load = useCallback(() => {
    if (!desktop) return;
    apiListAssemblyRuns()
      .then((all) => setRuns(all.filter((r) => r.status === "completed")))
      .catch(() => undefined);
  }, [desktop]);
  useEffect(load, [load]);
  useLiveUpdate(load);

  if (!desktop || !runs.length) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Asambleas terminadas</h2>
        <Link href="/assembly/list" className="group inline-flex items-center gap-1 text-sm font-medium text-primary">
          Ver todas
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
      <AssembliesSyncSummary runIds={runs.map((r) => r.id)} />
      <ul className="overflow-hidden rounded-2xl border bg-card">
        {runs.slice(0, SHOWN).map((r) => {
          const date = new Date(r.startAt);
          return (
            <li key={r.id} className="border-b last:border-b-0">
              <Link href={`/assembly/view?id=${r.id}`} className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent">
                <span
                  aria-hidden
                  className={cn("h-9 w-1 shrink-0 rounded-full", assemblies?.has(r.id) ? "bg-red-500" : "bg-emerald-500")}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {date.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" })}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">{r.topic || "Asamblea"}</span>
                </span>
                <AssemblySyncBadge runId={r.id} />
                <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
