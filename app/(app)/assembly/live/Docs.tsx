"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileText, CheckCircle, Loader2, Download } from "lucide-react";
import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import { useAssembly } from "../AssemblyContext";
import { apiSetActaConfirmation } from "../api";
import { toast } from "@/hooks/use-toast";
import { useActa } from "../useActa";
import { ActaDocument } from "../ActaDocument";

export default function Docs() {
  const { assembly } = useAssembly();
  const acta = useActa(assembly?.lastRun?.id);
  const {
    assemblyRun, loading, isConfirmed, setIsConfirmed, generatePDF, participants, presentCount,
    totalSharesQty, approvedCredits, totalActaIncome, actaCashBalance,
  } = acta;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const formatDate = (date: Date) => new Date(date).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
  const handleConfirmActa = async () => {
    if (!assemblyRun?.id) return;
    setIsConfirming(true);
    try {
      const saved = await apiSetActaConfirmation(assemblyRun.id, { confirmed: true });
      setIsConfirmed(Boolean(saved?.confirmed ?? true));
      setConfirmOpen(false);
      toast({ title: "Acta confirmada", description: "El acta quedó registrada oficialmente en el servidor." });
    } catch (error) {
      console.error("Error confirming acta:", error);
      toast({ title: "Error", description: "No se pudo confirmar el acta. Intenta de nuevo.", variant: "destructive" });
    } finally {
      setIsConfirming(false);
    }
  };
  if (!assemblyRun || loading) {
    return (
      <Card className="w-full overflow-hidden">
        <CardContent className="p-8 space-y-4">
          <Skeleton className="h-8 w-64 mx-auto mb-6" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto w-full">
      {/* Barra de herramientas */}
      <div className="flex items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <FileText className="w-4 h-4" />
          Acta de Asamblea
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={generatePDF} className="gap-1.5 h-7 text-xs">
            <Download className="w-3 h-3" />
            PDF
          </Button>
          {isConfirmed ? (
            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800 gap-1">
              <CheckCircle className="w-3 h-3" />
              Confirmada
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs font-medium">Borrador</Badge>
          )}
        </div>
      </div>

      {/* Documento */}
      <Card className="w-full overflow-hidden border-foreground/15">
        <CardContent className="px-5 sm:px-10 py-8 sm:py-10">
          <ActaDocument acta={acta} />
        </CardContent>
      </Card>

      {/* Confirmación */}
      <Card className={`w-full overflow-hidden transition-colors print:hidden ${isConfirmed ? 'border-emerald-200 dark:border-emerald-800' : ''}`}>
        <CardContent className="p-5">
          {isConfirmed ? (
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center shrink-0">
                <CheckCircle className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm text-emerald-700 dark:text-emerald-400">Acta Confirmada</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  El acta ha sido leída y aprobada por el administrador. Todos los acuerdos y decisiones han sido registrados correctamente.
                </p>
              </div>
              <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                <CheckCircle className="w-3 h-3 mr-1" />
                Confirmada
              </Badge>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center shrink-0">
                <FileText className="w-6 h-6 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm">Confirmación del Acta</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Revise todos los puntos del acta antes de confirmar. Una vez confirmada, el acta quedará registrada oficialmente.
                </p>
              </div>
              <Button onClick={() => setConfirmOpen(true)} className="bg-primary hover:bg-primary/90 gap-1.5 shrink-0" size="sm">
                <CheckCircle className="w-4 h-4" />
                Confirmar Acta
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Diálogo de confirmación */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader className="space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-primary/20 to-primary/30 flex items-center justify-center ring-4 ring-primary/10">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <DialogTitle className="text-center text-xl font-bold">Confirmar Acta de Asamblea</DialogTitle>
            <DialogDescription className="text-center">
              Al confirmar, el acta quedará registrada como documento oficial de la asamblea del{' '}
              <span className="font-medium text-foreground">{formatDate(assemblyRun.startAt)}</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="rounded-lg bg-muted/50 p-3 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Asistentes</span><span className="font-medium">{presentCount} de {participants.length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Acciones vendidas</span><span className="font-medium">{totalSharesQty}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Créditos aprobados</span><span className="font-medium">{approvedCredits.length}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Ingresos validados</span><span className="font-bold text-primary">{formatCurrency(totalActaIncome)}</span></div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Saldo neto</span>
                <span className={`font-bold ${actaCashBalance.availableBalance >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {formatCurrency(actaCashBalance.availableBalance)}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={isConfirming} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button onClick={handleConfirmActa} disabled={isConfirming} className="w-full sm:w-auto">
              {isConfirming ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Confirmando...</>) : (<><CheckCircle className="mr-2 h-4 w-4" />Confirmar Acta</>)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
