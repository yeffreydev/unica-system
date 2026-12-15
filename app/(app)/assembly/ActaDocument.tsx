"use client";

import { formatCurrency } from "@/lib/utils";
import {
  ActaPaper,
  ActaTitle,
  ActaSection,
  ActaTable,
  ActaClosing,
  ActaConfirmation,
  creditStatusLabel,
  fmtDateShort,
  fmtTimeShort,
} from "./acta-theme";
import { attendanceScreenColumns, attendanceScreenTotals } from "./acta-attendance";
import { ActaData, personName } from "./useActa";

/** Hoja del acta. `inProgress` cambia el cierre formal por un aviso de borrador. */
export function ActaDocument({ acta, inProgress = false }: { acta: ActaData; inProgress?: boolean }) {
  const {
    assemblyRun, isConfirmed, participants, attendance, presentCount, quorumPercent,
    finesIncomes, totalFines, sharesWithPurchases, totalSharesQty, totalSharesAmount,
    payments, paymentsData, totalInterest, totalCapital, totalPayments,
    savingsWithDeposits, totalSavingsDeposits, totalSavingsPayouts, totalSavingsWithdrawals,
    operationRows, totalIncomeOps, totalExpenseOps, creditApplications, creditDetail, actaCashBalance,
  } = acta;
  if (!assemblyRun) return null;

  const closeTime = assemblyRun.endAt ? fmtTimeShort(assemblyRun.endAt) : fmtTimeShort(assemblyRun.startAt);

  return (
    <ActaPaper>
      <ActaTitle
        subtitle={assemblyRun.topic || "Asamblea General de Socios"}
        meta={[
          { label: "Fecha", value: fmtDateShort(assemblyRun.startAt) },
          { label: "Hora", value: `${fmtTimeShort(assemblyRun.startAt)}${assemblyRun.endAt ? ` – ${fmtTimeShort(assemblyRun.endAt)}` : ""}` },
          ...(assemblyRun.place ? [{ label: "Lugar", value: String(assemblyRun.place) }] : []),
          { label: "Asistencia", value: `${presentCount}/${participants.length}` },
          { label: "Quórum", value: `${quorumPercent}%` },
        ]}
      />

      <ActaSection numeral="I" title="Control de asistencia" right={`${participants.length} convocados`}>
        <ActaTable
          columns={attendanceScreenColumns()}
          rows={attendance}
          totals={attendance.length ? attendanceScreenTotals(attendance) : undefined}
          empty="Sin participantes registrados."
        />
      </ActaSection>

      <ActaSection numeral="II" title="Multas" right={formatCurrency(totalFines)}>
        <ActaTable
          columns={[
            { key: "socio", header: "Socio", render: (f) => (f.user ? personName(f.user) : "Sin socio") },
            { key: "motivo", header: "Motivo", render: (f) => f.description || "Multa" },
            { key: "monto", header: "Monto", align: "right", render: (f) => formatCurrency(f.amount) },
          ]}
          rows={finesIncomes}
          totals={{ socio: "Total", monto: formatCurrency(totalFines) }}
          empty="Sin multas registradas."
        />
      </ActaSection>

      <ActaSection numeral="III" title="Compra de acciones" right={`${totalSharesQty} acciones`}>
        <ActaTable
          columns={[
            { key: "socio", header: "Socio", render: (p) => `${p.lastname}, ${p.name}` },
            { key: "cant", header: "Cantidad", align: "right", render: (p) => p.shares.reduce((s: number, sh: any) => s + sh.quantity, 0) },
            { key: "monto", header: "Monto", align: "right", render: (p) => formatCurrency(p.shares.reduce((s: number, sh: any) => s + sh.quantity * sh.price, 0)) },
          ]}
          rows={sharesWithPurchases}
          totals={{ socio: "Total", monto: formatCurrency(totalSharesAmount) }}
          empty="Sin movimientos de acciones."
        />
      </ActaSection>

      <ActaSection numeral="IV" title="Pago de capital e intereses">
        <ActaTable
          columns={[
            { key: "socio", header: "Socio", render: (p) => { const u = paymentsData?.partners?.find((x) => x.id === p.userId); return u ? `${u.lastname}, ${u.name}` : "—"; } },
            { key: "interes", header: "Interés", align: "right", render: (p) => formatCurrency(Number(p.interest || 0)) },
            { key: "capital", header: "Capital", align: "right", render: (p) => formatCurrency(p.amount) },
            { key: "total", header: "Total", align: "right", render: (p) => formatCurrency(p.amount + Number(p.interest || 0)) },
          ]}
          rows={payments}
          totals={{ socio: "Totales", interes: formatCurrency(totalInterest), capital: formatCurrency(totalCapital), total: formatCurrency(totalPayments) }}
          empty="Sin pagos de préstamos."
        />
      </ActaSection>

      <ActaSection numeral="V" title="Gestión de ahorristas">
        <ActaTable
          columns={[
            { key: "socio", header: "Socio", render: (p) => `${p.lastname}, ${p.name}` },
            { key: "dep", header: "Depósitos", align: "right", render: (p) => formatCurrency(p.deposits.reduce((s: number, d: any) => s + d.amount, 0)) },
            { key: "int", header: "Intereses", align: "right", render: (p) => formatCurrency(p.payouts.reduce((s: number, d: any) => s + d.amount, 0)) },
            { key: "ret", header: "Retiros", align: "right", render: (p) => formatCurrency((p.withdrawals ?? []).reduce((s: number, d: any) => s + d.amount, 0)) },
          ]}
          rows={savingsWithDeposits}
          totals={{ socio: "Totales", dep: formatCurrency(totalSavingsDeposits), int: formatCurrency(totalSavingsPayouts), ret: formatCurrency(totalSavingsWithdrawals) }}
          empty="Sin movimientos de ahorristas."
        />
      </ActaSection>

      <ActaSection numeral="VI" title="Operaciones realizadas">
        <ActaTable
          columns={[
            { key: "tipo", header: "Tipo", render: (o) => o.label },
            { key: "detalle", header: "Detalle", render: (o) => (
              <span>
                {o.description}
                <span className="block text-[10px] text-muted-foreground">
                  {o.user ? `${o.user} · ` : ""}{o.date.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" })}
                </span>
              </span>
            ) },
            { key: "monto", header: "Monto", align: "right", render: (o) => `${o.category === "ingreso" ? "+" : "-"}${formatCurrency(o.amount)}` },
          ]}
          rows={operationRows}
          totals={{ tipo: "Ingresos / Egresos", monto: `${formatCurrency(totalIncomeOps)} / ${formatCurrency(totalExpenseOps)}` }}
          empty="Sin operaciones registradas."
        />
      </ActaSection>

      <ActaSection numeral="VII" title="Aplicación y aprobación de créditos" right={creditApplications.length > 0 ? `${creditApplications.length} solicitudes` : undefined}>
        <ActaTable
          columns={[
            { key: "socio", header: "Socio", render: (c) => `${c.user.lastname}, ${c.user.name}` },
            { key: "detalle", header: "Detalle", render: (c) => creditDetail(c) },
            { key: "estado", header: "Estado", align: "right", render: (c) => creditStatusLabel(c.status) },
          ]}
          rows={creditApplications}
          empty="Sin solicitudes de crédito."
        />
      </ActaSection>

      <ActaSection numeral="VIII" title="Arqueo de caja">
        <ActaTable
          columns={[
            { key: "concepto", header: "Concepto", render: (r) => r.concepto },
            { key: "monto", header: "Monto", align: "right", render: (r) => formatCurrency(r.monto) },
          ]}
          rows={[
            { concepto: "Total de ingresos", monto: actaCashBalance.currentBalance },
            { concepto: "Total de egresos", monto: actaCashBalance.totalExpenses },
          ]}
          totals={{ concepto: "Saldo neto", monto: formatCurrency(actaCashBalance.availableBalance) }}
        />
      </ActaSection>

      {inProgress ? (
        <p className="mt-7 border-t border-foreground/20 pt-3 text-center text-[12px] italic text-muted-foreground">
          Acta en elaboración: se completa sola a medida que se registra la asamblea.
        </p>
      ) : (
        <>
          <ActaClosing timeLabel={closeTime} />
          <ActaConfirmation confirmed={isConfirmed} />
        </>
      )}
    </ActaPaper>
  );
}
