"use client";
import { money } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import apiClient from "@/config/apiClient";


import { useContext, useEffect, useState } from "react";
import { AppContext } from "@/context/AppContext";
import { exportDividendsPdf } from "@/lib/dividendsPdf";
import { CalendarRange, FileDown, Loader2 } from "lucide-react";
import { transformPartnersProfits } from "./utils";
import { DividendsTable } from "./Table";
import { IDateAmount, IProfitsResponse } from "./types";

const fmtDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** Tabla del Paso 1: cada fecha (asamblea) con su monto. */
function DetailByDate({ title, rows, showCount, showDescription }: { title: string; rows: IDateAmount[]; showCount?: boolean; showDescription?: boolean }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <div className="flex-1 min-w-[260px]">
      <p className="text-sm font-semibold mb-1">{title}</p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-muted">
            <th className="border p-1.5 text-left">Fecha</th>
            {showDescription && <th className="border p-1.5 text-left">Detalle</th>}
            {showCount && <th className="border p-1.5 text-right">Pagos</th>}
            <th className="border p-1.5 text-right">Monto</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={4} className="border p-1.5 text-center text-muted-foreground">Sin movimientos</td></tr>
          ) : rows.map((r, i) => (
            <tr key={`${r.date}-${i}`} className="hover:bg-muted/50">
              <td className="border p-1.5 whitespace-nowrap">{fmtDate(r.date)}</td>
              {showDescription && <td className="border p-1.5">{r.description || '—'}</td>}
              {showCount && <td className="border p-1.5 text-right">{r.count ?? ''}</td>}
              <td className="border p-1.5 text-right">{money(r.amount)}</td>
            </tr>
          ))}
          <tr className="font-semibold bg-muted">
            <td className="border p-1.5" colSpan={1 + (showDescription ? 1 : 0) + (showCount ? 1 : 0)}>Total</td>
            <td className="border p-1.5 text-right">{money(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const months = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

interface Period { start: string; end: string; current: boolean }

/** "YYYY-M" (M 0-11) -> "Diciembre 2025" */
const label = (v: string) => {
  const [y, m] = v.split('-').map(Number);
  return `${months[m]} ${y}`;
};
const shortLabel = (v: string) => {
  const [y, m] = v.split('-').map(Number);
  return `${months[m].slice(0, 3)} ${y}`;
};

export default function DividendsPage() {
  // El período sale de Configuración → "Mes de cierre de utilidades": va de
  // ese mes (acciones acumuladas) al mismo mes del año siguiente. Se carga
  // solo el período en curso; los anteriores, con "Ver otros años".
  const [periods, setPeriods] = useState<Period[]>([]);
  const [selected, setSelected] = useState<Period | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const startMonth = selected?.start ?? '';
  const endMonth = selected?.end ?? '';

  const [dividendsData, setDividendsData] = useState<IProfitsResponse>({
    partners: [],
    incomes: { interests: {}, others: {}, },
    expenses: { payouts: {}, others: {} },
    shares: {}
  });

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<{ closeMonth: number; periods: Period[] }>('/profits/periods')
      .then((res) => {
        setPeriods(res.data.periods ?? []);
        setSelected(res.data.periods?.[0] ?? null);
      })
      .catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setIsLoading(true);
    const [startYear, startMon] = selected.start.split('-').map(Number);
    const [endYear, endMon] = selected.end.split('-').map(Number);
    const startOfDate = new Date(startYear, startMon, 1, 0, 0, 0, 0).toISOString();
    const endOfDate = new Date(endYear, endMon + 1, 0, 23, 59, 59, 999).toISOString();
    apiClient
      .get(`/profits?startOfDate=${startOfDate}&endOfDate=${endOfDate}`)
      .then((res) => { if (!cancelled && res.data) setDividendsData(res.data); })
      .catch((error) => console.error('Error fetching profits:', error))
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [selected]);

  const [isStepsModalOpen, setIsStepsModalOpen] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)


  const transformedData = transformPartnersProfits(dividendsData,startMonth,endMonth);
  const { bank } = useContext(AppContext);
  const [exporting, setExporting] = useState(false);
  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportDividendsPdf({
        bankName: bank?.bank?.name ?? "Asociación",
        startMonth,
        endMonth,
        result: transformedData,
      });
    } finally {
      setExporting(false);
    }
  };
 

  return (
    <div className="relative flex flex-col p-4 max-w-full">
      <Card className="mb-4">
         <CardHeader className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle className="text-2xl font-bold tracking-tight">
                Distribución de utilidades
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Visualiza y gestiona la distribución de dividendos entre socios según el período seleccionado
              </p>
            </div>
            <Button 
              variant="outline"
              onClick={() => setIsStepsModalOpen(true)}
              className="shrink-0"
            >
              <svg 
                xmlns="http://www.w3.org/2000/svg" 
                className="h-4 w-4 mr-2" 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" 
                />
              </svg>
              Ver Pasos
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 flex-1 min-w-0">
              <CalendarRange className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm font-semibold">
                {selected ? `${label(selected.start)} – ${label(selected.end)}` : 'Cargando período…'}
              </span>
              {selected?.current && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">En curso · al día de hoy</span>
              )}
              {selected && (
                <span className="text-xs text-muted-foreground">
                  Acciones acumuladas a {shortLabel(selected.start)} · ganancias hasta {shortLabel(selected.end)}
                </span>
              )}
            </div>
            {periods.length > 1 && (
              <Button variant="outline" onClick={() => setShowOthers((v) => !v)}>
                {showOthers ? 'Ocultar otros años' : 'Ver otros años'}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={handleExportPdf}
              disabled={exporting || isLoading || dividendsData.partners.length === 0}
              title={dividendsData.partners.length === 0 ? "Primero aplica los filtros" : "Descargar en una hoja"}
            >
              {exporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileDown className="h-4 w-4 mr-2" />}
              Descargar PDF
            </Button>
          </div>
          {showOthers && (
            <div className="flex flex-wrap gap-2 mt-3">
              {periods.map((p) => (
                <Button
                  key={p.start}
                  size="sm"
                  variant={selected?.start === p.start ? 'default' : 'outline'}
                  onClick={() => setSelected(p)}
                >
                  {shortLabel(p.start)} – {shortLabel(p.end)}{p.current ? ' (en curso)' : ''}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardContent>
          
          <div className="overflow-x-auto">
            <DividendsTable startMonth={startMonth} endMonth={endMonth} data={transformedData.data} isLoading={isLoading} />
          </div>
        </CardContent>
      </Card>

      {/* Modal de Pasos */}
      {isStepsModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background rounded-lg shadow-lg w-full max-w-4xl max-h-[90vh] overflow-hidden">
            {/* Header del Modal */}
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-xl font-bold">Pasos del Proceso de Dividendos</h2>
              <button
                onClick={() => {
                  setIsStepsModalOpen(false)
                  setCurrentStep(1)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            {/* Navegación de Pasos */}
            <div className="flex border-b">
              {[1, 2, 3].map((step) => (
                <button
                  key={step}
                  onClick={() => setCurrentStep(step)}
                  className={`flex-1 py-3 px-4 text-sm font-medium transition-colors ${
                    currentStep === step
                      ? "border-b-2 border-primary text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Paso {step}
                </button>
              ))}
            </div>

            {/* Contenido de los Pasos */}
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-180px)]">
              {currentStep === 1 && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Paso 1: Se calcula las utilidades</h3>
                  {isLoading ? (
                    <div className="flex flex-col gap-4">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-8 w-32" />
                    </div>
                  ) : (
                    <div className="overflow-x-auto flex flex-col gap-4">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-muted">
                            <th className="border p-2 text-left">U. bruta (intereses)</th>
                            <th className="border p-2 text-right">Otros Ingresos</th>
                            <th className="border p-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>

                            <tr  className="hover:bg-muted/50">
                            <td className="border p-2 text-right">
                                {money(transformedData.dividends.interests)}
                              </td>
                              <td className="border p-2 text-right">
                                {money(transformedData.dividends.othersIncomes)}
                              </td>
                           <td className="border p-2 text-right">
                                {money(transformedData.dividends.totalIncomes)}
                              </td>

                            </tr>
                        </tbody>
                      </table>
                      <div className="flex flex-wrap gap-4">
                        <DetailByDate title="Intereses cobrados por fecha" rows={transformedData.detail.interests} showCount />
                        <DetailByDate title="Otros ingresos por fecha" rows={transformedData.detail.otherIncomes} showDescription />
                      </div>
                      <div>
                        <span>Menos</span>
                      </div>
                       <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-muted">
                            <th className="border p-2 text-left">Gastos e intereses pagados.</th>
                            <th className="border p-2 text-right">Otros gastos</th>
                            <th className="border p-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>

                            <tr  className="hover:bg-muted/50">
                            <td className="border p-2 text-right">
                                {money(transformedData.dividends.totalPayouts)}
                              </td>
                              <td className="border p-2 text-right">
                                {money(transformedData.dividends.otherExpenses)}
                              </td>
                           <td className="border p-2 text-right">
                                {money(transformedData.dividends.totalExpenses)}
                              </td>

                            </tr>
                        </tbody>
                      </table>
                      {(transformedData.detail.payouts.length > 0 || transformedData.detail.otherExpenses.length > 0) && (
                        <div className="flex flex-wrap gap-4">
                          <DetailByDate title="Intereses pagados por fecha" rows={transformedData.detail.payouts} showDescription />
                          <DetailByDate title="Otros egresos por fecha" rows={transformedData.detail.otherExpenses} showDescription />
                        </div>
                      )}

                       <div>
                        <span>Utilidad Neta.</span>
                        <span className="border font-semibold"> {money(transformedData.dividends.netProfit)}</span>
                       </div>
                      <div>
                        <span>Menos</span>
                      </div>
                      <div>
                         <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-muted">
                            <th className="border p-2 text-left">Reserva Legal.</th>
                            <th className="border p-2 text-right">Reserva Social</th>
                            <th className="border p-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>

                            <tr  className="hover:bg-muted/50">
                            <td className="border p-2 text-right">
                                {money(transformedData.dividends.legalFunds)}
                              </td>
                              <td className="border p-2 text-right">
                                {money(transformedData.dividends.socialFunds)}
                              </td>
                           <td className="border p-2 text-right">
                                {money((transformedData.dividends.legalFunds + transformedData.dividends.socialFunds))}
                              </td>

                            </tr>


                        </tbody>
                      </table>
                      </div>

                       <div>
                        <span>Utilidad Distribuida.</span>
                        <span className="border font-semibold"> {money(transformedData.dividends.profits)}</span>
                       </div>
                    </div>
                  )}
                </div>
              )}

              {currentStep === 2 && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Paso 2: Distribución por Socio</h3>
                  {isLoading ? (
                    <div className="flex flex-col gap-4">
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-muted">
                            <th className="border p-2 text-left">Meses</th>
                            <th className="border p-2 text-right">Total Mensual de Acciones</th>
                            <th className="border p-2 text-right">Meses Trabajados</th>
                            <th className="border p-2 text-left">Accion-mes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {transformedData.shareWorks && typeof transformedData.shareWorks === "object"
                            ? Object.entries(transformedData.shareWorks).map(([month, row]) => (
                              <tr key={month} className="hover:bg-muted/50">
                              <td className="border p-2">{month}</td>
                              <td className="border p-2 text-right">{row.totalShares}</td>
                              <td className="border p-2 text-right">{row.works}</td>
                              <td className="border p-2 text-right">{row.shareWorks}</td>
                              </tr>
                            ))
                            : null}
                          <tr className="font-bold bg-muted">
                            <td className="border p-2">Total</td>
                            <td className="border p-2 text-right">
                            {Object.values(transformedData.shareWorks || {}).reduce((sum, row) => sum + (row.totalShares || 0), 0)}
                            </td>
                            <td className="border p-2 text-right"></td>
                            <td className="border p-2 text-right">
                            {Object.values(transformedData.shareWorks || {}).reduce((sum, row) => sum + (row.shareWorks || 0), 0)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  {/* <h3 className="text-lg font-semibold mb-4">PASO 3:   Se divide la Utilidad Distribuible .</h3> */}
                  {isLoading ? (
                    <div className="py-4 flex flex-col gap-4">
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-1/2" />
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-6 w-full" />
                    </div>
                  ) : (
                    <div className="py-4 flex flex-col gap-4">
                     <div>
                      <span>PASO 3:   Se divide la Utilidad Distribuible .</span> <span className="border p-1 font-semibold">{money(transformedData.dividends.profits)}</span> <span>entre el total de acciones mensuales</span><span className="border p-1 font-semibold">
                        {Object.values(transformedData.shareWorks || {}).reduce((sum, row) => sum + (row.shareWorks || 0), 0)}
                      </span>
                       <span>=</span> <span>
                        { (transformedData.dividends.profits / (Object.values(transformedData.shareWorks || {}).reduce((sum, row) => sum + (row.shareWorks || 0), 0) || 1)).toLocaleString("es-PE", { minimumFractionDigits: 2 }) }
                       </span>
                     </div>
                     <div>
                      PASO 4:   Se multiplica esta utilidad  por el Nº de meses que ha &quot;trabajado&quot; cada acción.  Los resultados son las diferentes utilidades de una acción en un año
                     </div>
                     <div>
                      utilidad de una accion en un Mes = <span className="border font-semibold p-1">
                        { (transformedData.dividends.profits / (Object.values(transformedData.shareWorks || {}).reduce((sum, row) => sum + (row.shareWorks || 0), 0) || 1)).toLocaleString("es-PE", { minimumFractionDigits: 2 }) }
                      </span>
                     </div>
                     <div>
                      <span>Utilidad de una acción en un año</span>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                          <thead>
                          <tr className="text-sm bg-muted">
                            {Object.keys(transformedData.monthlyProfits || {}).map(month => {
                            const [mm, yyyy] = month.split("-");
                            const monthIdx = parseInt(mm, 10) - 1;
                            const monthLabel = months[monthIdx] ? months[monthIdx].slice(0, 3) : mm;
                            return (
                              <th key={month} className="border p-2 text-left">
                              {monthLabel}-{yyyy}
                              </th>
                            );
                            })}
                          </tr>
                          </thead>
                          <tbody>
                          <tr>
                            {Object.values(transformedData.monthlyProfits || {}).map((data, idx) => (
                            <td key={idx} className="border p-2 text-right">
                              {data.profit.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                            </td>
                            ))}
                          </tr>
                          </tbody>
                        </table>
                      </div>
                     </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer del Modal */}
            <div className="flex items-center justify-between p-4 border-t">
              {currentStep === 3 ? (
                <>
                  <button
                    onClick={() => setCurrentStep(2)}
                    className="px-4 py-2 border rounded-md hover:bg-muted"
                  >
                    Anterior
                  </button>
                  <button
                    onClick={() => {
                      setIsStepsModalOpen(false)
                      setCurrentStep(1)
                    }}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90"
                  >
                    Cerrar
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                    disabled={currentStep === 1}
                    className="px-4 py-2 border rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-muted-foreground">
                    Paso {currentStep} de 3
                  </span>
                  <button
                    onClick={() => setCurrentStep(Math.min(3, currentStep + 1))}
                    disabled={currentStep === 3}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90"
                  >
                    Siguiente
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
