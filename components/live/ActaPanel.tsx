"use client";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { useActa } from "@/app/(app)/assembly/useActa";
import { ActaDocument } from "@/app/(app)/assembly/ActaDocument";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function ActaPanel({ runId, onNavigate }: { runId: string | null; onNavigate: () => void }) {
  if (!runId) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <FileText className="h-8 w-8 text-muted-foreground/60" aria-hidden />
        <div>
          <p className="font-medium">No hay una asamblea en curso</p>
          <p className="mt-1 text-sm text-muted-foreground">Cuando inicies una, el acta se irá llenando aquí.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/assembly/list" onClick={onNavigate}>Ver actas anteriores</Link>
        </Button>
      </div>
    );
  }
  return <RunActa key={runId} runId={runId} />;
}

function RunActa({ runId }: { runId: string }) {
  const acta = useActa(runId);

  if (!acta.assemblyRun) {
    if (acta.failed) {
      return (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">No se pudo cargar el acta.</p>
          <Button variant="outline" size="sm" onClick={() => void acta.refresh()}>Reintentar</Button>
        </div>
      );
    }
    return (
      <div className="space-y-5 p-4 sm:p-5">
        <Skeleton className="mx-auto h-8 w-56" />
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-5 flex justify-end">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={acta.generatePDF}>
          <Download className="h-4 w-4" />
          Descargar PDF
        </Button>
      </div>
      <ActaDocument acta={acta} inProgress={acta.assemblyRun.status === "in_progress" && !acta.isConfirmed} />
    </div>
  );
}
