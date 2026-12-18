"use client";

import { useAssembly } from "@/app/(app)/assembly/AssemblyContext";
import { assemblySteps } from "./steps";
import { useEffect, useMemo, useState } from "react";
// import { AssemblyStartBanner } from "./components/AssemblyStartBanner";
import { AssemblyProgressBanner } from "./components/AssemblyProgressBanner";
import { NextAssemblyCard } from "./components/NextAssemblyCard";
import { HistoricalSummary } from "./components/HistoricalSummary";
import { EmptyAssemblyState } from "./components/EmptyAssemblyState";
import { ScheduleRunStatusesTypes } from "./types";
import { Button } from "@/components/ui/button";
import { Settings, ListChecks } from "lucide-react";
import Link from "next/link";
import { FinishedAssemblies } from "@/components/desktop/FinishedAssemblies";


export default function Assembly() {
   const {
     assemblyState,
     assembly,
     isAssemblyNotFound,
     startAssembly,
     refetchAssembly,
   } = useAssembly();

   const [elapsed, setElapsed] = useState("00:00:00");
  //  const [waitingElapsed, setWaitingElapsed] = useState("00:00:00");
   const totalSteps = assemblySteps.length;
   const currentStepMeta = useMemo(() => assemblySteps.find(s => s.id === assemblyState.currentStep), [assemblyState.currentStep]);

   // Próxima asamblea (puedes conectar esto a tu backend luego)
   const upcomingDate = useMemo(() => new Date("2025-09-15T19:00:00"), []);

   const upcomingData = useMemo(() => {
     if (!assembly) return null;
     const now = new Date();
     const msUntil = Math.max(new Date(assembly.nextRun).getTime() - now.getTime(), 0);
     const daysUntil = Math.floor(msUntil / (1000 * 60 * 60 * 24));
     const hoursUntil = Math.floor(msUntil / (1000 * 60 * 60)) % 24;
     const upcomingDateLabel = new Date(assembly.nextRun).toLocaleDateString("es-PE", {
       weekday: "long",
       day: "2-digit",
       month: "long",
       year: "numeric",
     });
     const upcomingTimeLabel = new Date(assembly.nextRun).toLocaleTimeString("es-PE", {
       hour: "2-digit",
       minute: "2-digit",
     });
     return { msUntil, daysUntil, hoursUntil, upcomingDateLabel, upcomingTimeLabel };
   }, [assembly]);

   useEffect(() => {
     if (!assemblyState.isActive || !assemblyState.stepStartTime) return;
     const tick = () => {
       const ms = Date.now() - (assemblyState.stepStartTime || Date.now());
       const h = Math.floor(ms / 3600000).toString().padStart(2, "0");
       const m = Math.floor((ms % 3600000) / 60000).toString().padStart(2, "0");
       const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, "0");
       setElapsed(`${h}:${m}:${s}`);
     };
     tick();
     const id = setInterval(tick, 1000);
     return () => clearInterval(id);
   }, [assemblyState.isActive, assemblyState.stepStartTime]);

   // Tiempo transcurrido SIN iniciar cuando ya es hora
   useEffect(() => {
     if (assemblyState.isActive) return;
     const tick = () => {
       const diff = Date.now() - upcomingDate.getTime();
       if (diff >= 0) {
        //  const h = Math.floor(diff / 3600000).toString().padStart(2, "0");
        //  const m = Math.floor((diff % 3600000) / 60000).toString().padStart(2, "0");
        //  const s = Math.floor((diff % 60000) / 1000).toString().padStart(2, "0");
        //  setWaitingElapsed(`${h}:${m}:${s}`);
       }
     };
     tick();
     const id = setInterval(tick, 1000);
     return () => clearInterval(id);
   }, [assemblyState.isActive, upcomingDate]);

   // Show empty state if assembly is not found (404)
   if (isAssemblyNotFound) {
     return <EmptyAssemblyState />;
   }

   if (!assembly) {
    return null;
   }
   
   if (!upcomingData) {
     return null;
   }

   const {  daysUntil, hoursUntil, upcomingDateLabel, upcomingTimeLabel } = upcomingData;

  // Simple historical data mock for the summary section
  type PastAssembly = {
    date: string;
    attendees: number;
    durationMin: number;
    approvedItems: number;
    savings: number; // total savings collected
    purchases: number; // total shares purchases
  };

  const pastAssemblies: PastAssembly[] = [
    { date: "2024-06-10", attendees: 38, durationMin: 90, approvedItems: 11, savings: 13250, purchases: 2800 },
    { date: "2024-07-15", attendees: 42, durationMin: 105, approvedItems: 14, savings: 15800, purchases: 3600 },
    { date: "2024-08-20", attendees: 40, durationMin: 98, approvedItems: 12, savings: 14950, purchases: 3250 }
  ];


  // const progress = Math.round((assemblyState.currentStep / 8) * 100);

  const handleStartAssembly = () => {
    startAssembly();
  };

    return (
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight">Asamblea General</h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Gestiona y administra las sesiones de asamblea de la cooperativa
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
                <span>Paso guardado:</span>
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold">
                  {assemblyState.currentStep}
                </span>
                <span className="font-medium truncate max-w-[140px] sm:max-w-none">{currentStepMeta?.title}</span>
              </div>
              {assemblyState.isActive && (
                <div className="text-xs sm:text-sm text-muted-foreground">
                  • {elapsed}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
            <Button asChild variant="outline" className="gap-2">
              <Link href="/assembly/list">
                <ListChecks className="w-4 h-4" />
                Asambleas
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link href="/settings/assembly">
                <Settings className="w-4 h-4" />
                Configuración
              </Link>
            </Button>
          </div>
        </div>
        {/* {
          // if (!assemblyState.isActive && msUntil === 0
          Date.now() > new Date(assembly.nextRun).getTime() && (
            <AssemblyStartBanner
              waitingElapsed={waitingElapsed}
              upcomingDateLabel={upcomingDateLabel}
              upcomingTimeLabel={upcomingTimeLabel}
              handleStartAssembly={handleStartAssembly}
            />
          )
        } */}


        {
          // if (!assemblyState.isActive)
          assembly.lastRun?.status === ScheduleRunStatusesTypes.IN_PROGRESS && (
            <AssemblyProgressBanner
              assemblyState={assemblyState}
              elapsed={elapsed}
              totalSteps={totalSteps}
              currentStepMeta={currentStepMeta}
              place={assembly.lastRun?.place ?? assembly.place}
              date={assembly.lastRun?.startAt}
            />
          )
        }

{/* @todo validar bien  */}
      {!assembly.lastRun && <NextAssemblyCard
        upcomingDateLabel={upcomingDateLabel}
        upcomingTimeLabel={upcomingTimeLabel}
        daysUntil={daysUntil}
        hoursUntil={hoursUntil}
        handleStartAssembly={handleStartAssembly}
        upcomingISO={typeof assembly.nextRun === 'string' ? assembly.nextRun : new Date(assembly.nextRun).toISOString()}
        onRescheduled={() => { refetchAssembly(); }}
        place={assembly.place}
      />}
      

      <FinishedAssemblies />

  {/* Últimas Asambleas 
       <HistoricalSummary
        pastAssemblies={pastAssemblies}
       />*/}
      </div>
    );
  

}
