import { CalendarDays, MapPin, CalendarClock, Loader2, ArrowRight, ArrowLeft, Info } from "lucide-react";
import { Card, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { assemblySteps } from "../steps";
import { useMemo, useState } from "react";
import { apiRescheduleNextAssembly } from "../api";
import { sileo } from "sileo";

import { AssemblyDateNotice } from "./AssemblyDateNotice";

interface NextAssemblyCardProps {
  upcomingDateLabel: string;
  upcomingTimeLabel: string;
  daysUntil: number;
  hoursUntil: number;
  handleStartAssembly: () => void;
  upcomingISO?: string;
  onRescheduled?: () => void;
  place?: string | null;
}

export function NextAssemblyCard({
  upcomingDateLabel,
  upcomingTimeLabel,
  daysUntil,
  hoursUntil,
  handleStartAssembly,
  upcomingISO,
  onRescheduled,
  place,
}: NextAssemblyCardProps) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [date, setDate] = useState(upcomingISO ? upcomingISO.slice(0, 10) : "");
  const [time, setTime] = useState(upcomingISO ? upcomingISO.slice(11, 16) : "19:00");

  // Calcular el desfase en días entre la fecha actual de la próxima asamblea
  // y la fecha seleccionada en el diálogo. Permite mostrar al usuario cuántos
  // días está adelantando o posponiendo la sesión.
  const shiftInfo = useMemo(() => {
    if (!upcomingISO || !date) return null;
    const original = new Date(upcomingISO);
    const target = new Date(`${date}T${time || "19:00"}:00`);
    if (Number.isNaN(target.getTime())) return null;

    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startOfDay(target) - startOfDay(original)) / 86400000);

    return {
      diffDays,
      direction: diffDays === 0 ? "same" : diffDays > 0 ? "forward" : "backward",
      originalLabel: original.toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" }),
      targetLabel: target.toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" }),
    } as const;
  }, [upcomingISO, date, time]);

  const handleSubmit = async () => {
    if (!date) return;
    setSubmitting(true);
    try {
      const dt = new Date(`${date}T${time || "19:00"}:00`);
      await apiRescheduleNextAssembly(dt);
      const msg = shiftInfo && shiftInfo.diffDays !== 0
        ? `Asamblea ${shiftInfo.direction === "forward" ? "pospuesta" : "adelantada"} ${Math.abs(shiftInfo.diffDays)} día${Math.abs(shiftInfo.diffDays) === 1 ? "" : "s"}`
        : "Asamblea reprogramada";
      sileo.success({ title: msg });
      setOpen(false);
      onRescheduled?.();
    } catch (err) {
      console.error(err);
      sileo.error({ title: "No se pudo reprogramar" });
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="w-full">
      <Card className="overflow-hidden">
        <div className="brand-panel relative isolate overflow-hidden p-6 sm:p-8">
          <div className="an-aurora pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#3fd8bf]/30 blur-[80px]" aria-hidden />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-medium text-[#9ff3e2]">
                <CalendarDays className="h-4 w-4" />
                Próxima asamblea
              </p>
              <CardTitle className="mt-2 text-3xl font-semibold leading-tight first-letter:uppercase sm:text-4xl">{upcomingDateLabel}</CardTitle>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
                <span>{upcomingTimeLabel}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">{place?.trim() || "Lugar por definir, configúralo en ajustes"}</span>
                </span>
              </p>
            </div>
            <div className="flex shrink-0 gap-2" aria-label={`Faltan ${daysUntil} días y ${hoursUntil} horas`}>
              {[
                { v: daysUntil, l: daysUntil === 1 ? "día" : "días" },
                { v: hoursUntil, l: hoursUntil === 1 ? "hora" : "horas" },
              ].map((x, i) => (
                <div key={i} className="glass an-pop min-w-[84px] rounded-2xl px-4 py-3 text-center" style={{ ["--i" as string]: i + 3 }}>
                  <div className="text-3xl font-semibold tabular-nums">{x.v}</div>
                  <div className="text-xs text-white/80">{x.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <CardContent className="space-y-6 pt-6">
          <AssemblyDateNotice date={upcomingISO} noteOnly />
          <div>
            <h4 className="font-semibold text-foreground mb-3">Agenda preliminar</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {assemblySteps.slice(0, 4).map((step) => (
                <div key={step.id} className="flex items-center gap-3 rounded-xl border border-border/70 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-soft">
                  <div className="p-2 rounded-full bg-primary/10 text-primary">
                    {step.icon && <step.icon className="w-5 h-5" />}
                  </div>
                  <div className="text-sm text-foreground">{step.title}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}>
              <CalendarClock className="w-4 h-4" /> Reprogramar
            </Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={handleStartAssembly}>
              Iniciar ahora
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(o) => !submitting && setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CalendarClock className="w-5 h-5" /> Reprogramar próxima asamblea</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Fecha</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hora</Label>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          {shiftInfo && (
            <div
              className={
                "flex items-start gap-2 rounded-md border p-3 text-sm " +
                (shiftInfo.direction === "forward"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300"
                  : shiftInfo.direction === "backward"
                  ? "bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-300"
                  : "bg-muted/40 border-muted text-muted-foreground")
              }
            >
              {shiftInfo.direction === "forward" ? (
                <ArrowRight className="w-4 h-4 mt-0.5" />
              ) : shiftInfo.direction === "backward" ? (
                <ArrowLeft className="w-4 h-4 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 mt-0.5" />
              )}
              <div className="flex-1">
                {shiftInfo.diffDays === 0 ? (
                  <div className="font-medium">Sin cambio en días (mismo día).</div>
                ) : (
                  <div className="font-medium">
                    {shiftInfo.direction === "forward" ? "Posponiendo" : "Adelantando"}{" "}
                    {Math.abs(shiftInfo.diffDays)} día{Math.abs(shiftInfo.diffDays) === 1 ? "" : "s"}
                  </div>
                )}
                <div className="text-xs mt-0.5">
                  {shiftInfo.originalLabel} → {shiftInfo.targetLabel}
                </div>
                <div className="text-[11px] mt-1 opacity-80">
                  Solo afecta la próxima asamblea. Las siguientes seguirán la configuración asignada.
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={submitting}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={submitting || !date}>
              {submitting ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Guardando…</> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
