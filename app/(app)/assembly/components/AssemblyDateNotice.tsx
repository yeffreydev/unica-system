import { CalendarCheck2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AssemblyDateNoticeProps {
  date?: string | Date | null;
  /** Sin la hoja de calendario, para donde la fecha ya está en grande. */
  noteOnly?: boolean;
  className?: string;
}

const part = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString("es-PE", options).replace(".", "");

/**
 * Fecha de la asamblea y aviso de que todo lo que se registre queda con esa
 * fecha, no con la de hoy.
 */
export function AssemblyDateNotice({ date, noteOnly = false, className }: AssemblyDateNoticeProps) {
  if (!date) return null;
  const day = new Date(date);
  const full = part(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const note = (
    <p className="flex items-start gap-1.5 text-xs font-medium leading-snug text-red-700 dark:text-red-300 sm:text-sm">
      <CalendarCheck2 className="mt-px h-4 w-4 shrink-0" aria-hidden />
      <span>
        Todo lo que registres se guardará con fecha{" "}
        <strong className="font-semibold">
          {part(day, { day: "numeric", month: "long", year: "numeric" })}
        </strong>
        .
      </span>
    </p>
  );

  return (
    <div
      role="note"
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-red-500/25 bg-red-500/[0.07] p-3 dark:bg-red-500/10",
        className
      )}
    >
      {!noteOnly && (
        <div
          className="w-14 shrink-0 overflow-hidden rounded-xl border border-red-500/25 bg-card text-center shadow-sm"
          aria-hidden
        >
          <div className="bg-red-600 py-0.5 text-[11px] font-semibold uppercase text-white">
            {part(day, { month: "short" })}
          </div>
          <div className="py-1 text-2xl font-semibold leading-none tabular-nums text-foreground">{day.getDate()}</div>
        </div>
      )}
      <div className="min-w-0 space-y-0.5">
        {!noteOnly && (
          <p className="text-base font-semibold leading-tight text-foreground first-letter:uppercase sm:text-lg">{full}</p>
        )}
        {note}
      </div>
    </div>
  );
}
