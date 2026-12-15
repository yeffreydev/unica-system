"use client";

import { money as formatMoney } from "@/lib/currency";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsPDF from "jspdf";
import { formatCurrency } from "@/lib/utils";
import { loanTypesData, LoanTypesEnum, socialFundsData } from "@/constants";
import { useLiveUpdate } from "@/context/LiveContext";
import {
  apiGetAssemblyRun,
  apiGetPartnersWithShares,
  apiGetPaymentsData,
  apiGetCreditApplicationsWithLoans,
  apiGetSavingsData,
  apiGetAssemblyActaSummary,
  apiGetActaByRun,
  apiGetFinesConfig,
  IFinesConfig,
} from "./api";
import apiClient from "@/config/apiClient";
import {
  IAssemblyScheduleRun,
  IPartnerShares,
  IPaymentData,
  ICreditApplication,
  ISavingsPartner,
  ParticipantStatusTypes,
} from "./types";
import { ISocialFundsTransaction } from "@/types/ISocialFunds";
import { IOtherIncome } from "@/components/finance/incomes/others/types";
import { IAdministrativeExpense } from "@/components/finance/expenses/administrative/types";
import { ISocialFundsExpenseTransaction } from "@/components/finance/expenses/social/types";
import { IOtherExpense } from "@/components/finance/expenses/others/types";
import { IDividendsWithdraw } from "@/components/finance/expenses/dividends/types";
import { ACTA_PDF, creditStatusLabel, fmtDateShort, fmtTimeShort } from "./acta-theme";
import { DEFAULT_FINES_CONFIG, attendancePdfColumns, attendancePdfTotals, buildAttendanceRows } from "./acta-attendance";

type ActaOperation = {
  id: string;
  category: "ingreso" | "egreso";
  label: string;
  description: string;
  amount: number;
  date: Date;
  user?: string;
};

const getUserName = (user?: { name?: string | null; lastname?: string | null } | null) => {
  if (!user) return undefined;
  const fullName = [user.lastname, user.name].filter(Boolean).join(", ");
  return fullName || undefined;
};

export const personName = (user?: { name?: string | null; lastname?: string | null } | null) =>
  getUserName(user) ?? "—";
/**
 * Datos del acta de una asamblea, siempre al día: se vuelven a pedir cada vez
 * que alguien registra algo. Los usan el paso Resumen y el panel en vivo, para
 * que ambos muestren exactamente el mismo documento.
 */
export function useActa(runId: string | undefined) {
  const [assemblyRun, setAssemblyRun] = useState<IAssemblyScheduleRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);
  // Data states
  const [partnerShares, setPartnerShares] = useState<IPartnerShares[]>([]);
  const [paymentsData, setPaymentsData] = useState<IPaymentData | null>(null);
  const [creditApplications, setCreditApplications] = useState<ICreditApplication[]>([]);
  const [savingsPartners, setSavingsPartners] = useState<ISavingsPartner[]>([]);
  const [finesIncomes, setFinesIncomes] = useState<IOtherIncome[]>([]);
  const [finesConfig, setFinesConfig] = useState<IFinesConfig>(DEFAULT_FINES_CONFIG);
  const [otherIncomes, setOtherIncomes] = useState<IOtherIncome[]>([]);

  // Operations data
  const [funds, setFunds] = useState<ISocialFundsTransaction[]>([]);
  const [administrativeExpenses, setAdministrativeExpenses] = useState<IAdministrativeExpense[]>([]);
  const [socialFundsExpenses, setSocialFundsExpenses] = useState<ISocialFundsExpenseTransaction[]>([]);
  const [otherExpenses, setOtherExpenses] = useState<IOtherExpense[]>([]);
  const [dividends, setDividends] = useState<IDividendsWithdraw[]>([]);

  // Solo vale la respuesta del último pedido: una lenta no pisa a una nueva.
  const request = useRef(0);

  const refresh = useCallback(async () => {
    if (!runId) return;
    const current = ++request.current;
    try {
      const [
        run, sharesRes, paymentsRes, creditsRes, savingsRes, actaSummaryRes,
        fundsRes, adminRes, socialExpRes, otherExpRes, dividendsRes, actaRes, finesCfg,
      ] = await Promise.all([
        apiGetAssemblyRun(runId),
        apiGetPartnersWithShares(runId),
        apiGetPaymentsData(runId),
        apiGetCreditApplicationsWithLoans(runId),
        apiGetSavingsData(runId),
        apiGetAssemblyActaSummary(runId),
        apiClient.get(`/incomes/social-funds/schedule-run/${runId}`),
        apiClient.get(`/expenses/administrative/schedule-run/${runId}`),
        apiClient.get(`/expenses/social-funds/schedule-run/${runId}`),
        apiClient.get(`/expenses/others/schedule-run/${runId}`),
        apiClient.get(`/expenses/dividends/schedule-run/${runId}`),
        apiGetActaByRun(runId),
        apiGetFinesConfig().catch(() => null),
      ]);
      if (current !== request.current) return;

      if (finesCfg) setFinesConfig(finesCfg);
      setAssemblyRun(run);
      setPartnerShares(sharesRes);
      setPaymentsData(paymentsRes);
      setCreditApplications(creditsRes);
      setSavingsPartners(savingsRes);
      setFinesIncomes(actaSummaryRes?.fines || []);
      setOtherIncomes(actaSummaryRes?.otherIncomes || []);
      setIsConfirmed(Boolean(actaRes?.confirmed));
      setFunds(fundsRes.data || []);
      setAdministrativeExpenses(adminRes.data || []);
      setSocialFundsExpenses(socialExpRes.data || []);
      setOtherExpenses(otherExpRes.data || []);
      setDividends(dividendsRes.data || []);
      setUpdatedAt(new Date());
      setFailed(false);
    } catch (error) {
      if (current !== request.current) return;
      console.error("Error fetching acta data:", error);
      setFailed(true);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    setAssemblyRun(null);
    setLoading(true);
    void refresh();
    return () => {
      request.current += 1;
    };
  }, [refresh]);

  useLiveUpdate(refresh);

  // Computed values
  const participants = assemblyRun?.participants || [];
  const attended = participants.filter(p => p.status === ParticipantStatusTypes.ATTENDED);
  const late = participants.filter(p => p.status === ParticipantStatusTypes.LATE);
  const absent = participants.filter(p => p.status === ParticipantStatusTypes.ABSENT);
  const presentCount = attended.length + late.length;
  const quorumPercent = participants.length > 0 ? Math.round((presentCount / participants.length) * 100) : 0;

  // En el acta entran las compras nuevas y las capitalizadas del reparto.
  const actaShares = partnerShares.map(p => ({ ...p, shares: [...p.shares, ...((p as any).capitalized ?? [])] }));
  const sharesWithPurchases = actaShares.filter(p => p.shares.reduce((s, sh) => s + sh.quantity, 0) !== 0);
  const totalSharesAmount = actaShares.reduce((sum, u) => sum + u.shares.reduce((s, sh) => s + sh.quantity * sh.price, 0), 0);
  const totalSharesQty = actaShares.reduce((sum, u) => sum + u.shares.reduce((s, sh) => s + sh.quantity, 0), 0);

  const payments = paymentsData?.payments || [];
  const totalCapital = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalInterest = payments.reduce((sum, p) => sum + Number(p.interest || 0), 0);
  const totalPayments = totalCapital + totalInterest;

  const totalFines = finesIncomes.reduce((sum: number, inc: IOtherIncome) => sum + inc.amount, 0);
  const attendance = buildAttendanceRows(participants, finesIncomes, finesConfig);

  const approvedCredits = creditApplications.filter(c => c.status === 'approved');
  const totalApprovedCreditAmount = approvedCredits.reduce((sum, c) => sum + Number(c.loan?.amount ?? c.amount ?? 0), 0);

  const savingsWithDeposits = savingsPartners.filter(p => p.deposits.length > 0 || p.payouts.length > 0 || (p.withdrawals ?? []).length > 0);
  const totalSavingsDeposits = savingsPartners.reduce((sum, p) => sum + p.deposits.reduce((s, d) => s + d.amount, 0), 0);
  const totalSavingsPayouts = savingsPartners.reduce((sum, p) => sum + p.payouts.reduce((s, d) => s + d.amount, 0), 0);
  const totalSavingsWithdrawals = savingsPartners.reduce((sum, p) => sum + (p.withdrawals ?? []).reduce((s, d) => s + d.amount, 0), 0);

  // Operations totals
  const totalFundsAmount = funds.reduce((sum, f) => sum + f.amount, 0);
  const totalOtherIncomesAmount = otherIncomes.reduce((sum: number, o: IOtherIncome) => sum + o.amount, 0);
  const totalIncomeOps = totalFundsAmount + totalOtherIncomesAmount;

  const totalAdminAmount = administrativeExpenses.reduce((sum, a) => sum + a.amount, 0);
  const totalSocialExpAmount = socialFundsExpenses.reduce((sum, s) => sum + s.amount, 0);
  const totalOtherExpAmount = otherExpenses.reduce((sum, o) => sum + o.amount, 0);
  const totalDividendsAmount = dividends.reduce((sum, d) => sum + d.amount, 0);
  const totalExpenseOps = totalAdminAmount + totalSocialExpAmount + totalOtherExpAmount + totalDividendsAmount + totalApprovedCreditAmount;
  const totalActaIncome = totalFines + totalSharesAmount + totalPayments + totalSavingsDeposits + totalIncomeOps;
  const totalActaExpenses = totalSavingsWithdrawals + totalSavingsPayouts + totalExpenseOps;
  const actaCashBalance = {
    currentBalance: totalActaIncome,
    totalExpenses: totalActaExpenses,
    availableBalance: totalActaIncome - totalActaExpenses,
  };

  const operationRows = useMemo<ActaOperation[]>(() => {
    const rows: ActaOperation[] = [];

    funds.forEach((fund) => rows.push({
      id: `fund-${fund.id}`,
      category: "ingreso",
      label: "Fondo social",
      description: fund.socialFunds?.name ? (socialFundsData[fund.socialFunds.name as keyof typeof socialFundsData] || fund.socialFunds.name) : (fund.description || "Fondo social"),
      amount: fund.amount,
      date: new Date(fund.date),
      user: getUserName(fund.user),
    }));

    otherIncomes.forEach((income) => rows.push({
      id: `other-income-${income.id}`,
      category: "ingreso",
      label: "Otro ingreso",
      description: income.description || "Otro ingreso",
      amount: income.amount,
      date: new Date(income.date),
      user: getUserName(income.user),
    }));

    administrativeExpenses.forEach((expense) => rows.push({
      id: `admin-${expense.id}`,
      category: "egreso",
      label: "Gasto administrativo",
      description: expense.description || "Gasto administrativo",
      amount: expense.amount,
      date: new Date(expense.date),
      user: getUserName(expense.user),
    }));

    socialFundsExpenses.forEach((expense) => rows.push({
      id: `social-expense-${expense.id}`,
      category: "egreso",
      label: "Gasto fondo social",
      description: expense.description || "Gasto fondo social",
      amount: expense.amount,
      date: new Date(expense.date),
      user: getUserName(expense.user),
    }));

    otherExpenses.forEach((expense) => rows.push({
      id: `other-expense-${expense.id}`,
      category: "egreso",
      label: "Otro egreso",
      description: expense.description || "Otro egreso",
      amount: expense.amount,
      date: new Date(expense.date),
      user: getUserName(expense.user),
    }));

    dividends.forEach((dividend) => rows.push({
      id: `dividend-${dividend.id}`,
      category: "egreso",
      label: "Dividendos",
      description: dividend.description || "Pago de dividendos",
      amount: dividend.amount,
      date: new Date(dividend.date),
      user: getUserName(dividend.user),
    }));

    approvedCredits.forEach((credit) => rows.push({
      id: `credit-${credit.id}`,
      category: "egreso",
      label: "Crédito aprobado",
      description: credit.purpose || "Desembolso de crédito",
      amount: Number(credit.loan?.amount ?? credit.amount ?? 0),
      date: new Date(credit.loan?.date ?? credit.createdAt),
      user: getUserName(credit.user),
    }));

    return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [funds, otherIncomes, administrativeExpenses, socialFundsExpenses, otherExpenses, dividends, approvedCredits]);
  const getLoanTypeDisplay = (loanType: string | { name?: string } | null | undefined): string => {
    if (!loanType) return '-';
    if (typeof loanType === 'string') return loanTypesData[loanType as LoanTypesEnum] || loanType;
    if (loanType.name && typeof loanType.name === 'string') return loanTypesData[loanType.name as LoanTypesEnum] || loanType.name;
    return String(loanType);
  };

  const creditDetail = (credit: ICreditApplication) => {
    const parts = [`Solicitado: ${formatCurrency(credit.amount)}`];
    if (credit.loan?.amount) parts.push(`Aprobado: ${formatCurrency(credit.loan.amount)}`);
    if (credit.loan?.initalInstallments) parts.push(`${credit.loan.initalInstallments} meses`);
    if (credit.loan?.loanType) parts.push(getLoanTypeDisplay(credit.loan.loanType));
    return parts.join(" · ");
  };
  // ── PDF (documento formal estilo LaTeX) ────────────────────────────────────
  const generatePDF = useCallback(() => {
    if (!assemblyRun) return;

    const C = ACTA_PDF;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const money = (n: number) => formatMoney(n, { pdf: true });
    const name = (u?: { name?: string | null; lastname?: string | null } | null) => getUserName(u) ?? "—";

    const checkPage = (need: number) => { if (y + need > pageHeight - margin) { doc.addPage(); y = margin; } };
    const ruleAt = (yy: number, w = 0.5, color: [number, number, number] = C.rule) => {
      doc.setDrawColor(...color); doc.setLineWidth(w); doc.line(margin, yy, pageWidth - margin, yy);
    };

    type Col = {
      key: string;
      title: string;
      w: number;
      align?: "right";
      get: (r: any) => string | number;
      color?: (r: any) => [number, number, number] | undefined;
    };

    const section = (num: string, title: string) => {
      checkPage(14);
      doc.setFont(C.serif, "bold"); doc.setFontSize(11); doc.setTextColor(...C.ink);
      doc.text(`${num}.  ${title.toUpperCase()}`, margin, y + 3, { charSpace: 0.4 });
      y += 5; ruleAt(y, 0.4, C.hair); y += 4;
    };

    const table = (cols: Col[], rows: any[], footer?: Record<string, string | number>, emptyMsg?: string) => {
      if (!rows.length) {
        doc.setFont(C.serif, "italic"); doc.setFontSize(9); doc.setTextColor(...C.muted);
        doc.text(`— ${emptyMsg || "Sin movimientos registrados."}`, margin, y + 2); y += 8; return;
      }
      let x = margin;
      const cs = cols.map((c) => { const o = { ...c, x }; x += c.w; return o; });
      const xt = (c: typeof cs[number]) => (c.align === "right" ? c.x + c.w : c.x);
      const opt = (c: typeof cs[number]) => (c.align === "right" ? { align: "right" as const } : undefined);

      checkPage(16);
      ruleAt(y, 0.6); y += 2.4;
      doc.setFont(C.serif, "bold"); doc.setFontSize(7.5); doc.setTextColor(...C.muted);
      cs.forEach((c) => doc.text(c.title.toUpperCase(), xt(c), y + 1, { ...opt(c), charSpace: 0.3 }));
      y += 3.4; ruleAt(y, 0.3, C.rule); y += 3;

      doc.setFont(C.serif, "normal"); doc.setFontSize(9); doc.setTextColor(...C.ink);
      rows.forEach((r) => {
        checkPage(8);
        cs.forEach((c) => {
          let txt = String(c.get(r) ?? "");
          if (c.align !== "right") txt = doc.splitTextToSize(txt, c.w - 3)[0] || "";
          const tone = c.color?.(r);
          if (tone) doc.setTextColor(...tone);
          doc.text(txt, xt(c), y + 2, opt(c));
          if (tone) doc.setTextColor(...C.ink);
        });
        y += 5;
        doc.setDrawColor(...C.hair); doc.setLineWidth(0.15); doc.line(margin, y - 1.4, pageWidth - margin, y - 1.4);
      });

      if (footer) {
        checkPage(8);
        doc.setFont(C.serif, "bold"); doc.setFontSize(9); doc.setTextColor(...C.ink);
        cs.forEach((c) => { const v = footer[c.key]; if (v != null) doc.text(String(v), xt(c), y + 2.5, opt(c)); });
        y += 5;
      }
      ruleAt(y, 0.6); y += 6;
    };

    // ── Encabezado (\maketitle) ──
    doc.setFont(C.serif, "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted);
    doc.text("ASAMBLEA GENERAL DE SOCIOS", pageWidth / 2, y + 2, { align: "center", charSpace: 1.4 });
    y += 8;
    doc.setFont(C.serif, "bold"); doc.setFontSize(22); doc.setTextColor(...C.ink);
    doc.text("ACTA DE ASAMBLEA", pageWidth / 2, y + 4, { align: "center", charSpace: 0.8 });
    y += 9;
    doc.setFont(C.serif, "italic"); doc.setFontSize(11); doc.setTextColor(...C.muted);
    doc.text(assemblyRun.topic || "Asamblea General de Socios", pageWidth / 2, y + 2, { align: "center" });
    y += 7;
    const timeStr = `${fmtTimeShort(assemblyRun.startAt)}${assemblyRun.endAt ? " – " + fmtTimeShort(assemblyRun.endAt) : ""}`;
    const lugarStr = assemblyRun.place ? `     ·     ${assemblyRun.place}` : "";
    const metaStr = `${fmtDateShort(assemblyRun.startAt)}     ·     ${timeStr}${lugarStr}     ·     Asistencia ${presentCount}/${participants.length}     ·     Quórum ${quorumPercent}%`;
    doc.setFont(C.serif, "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted);
    doc.text(metaStr, pageWidth / 2, y + 2, { align: "center" });
    y += 5;
    ruleAt(y, 0.6); ruleAt(y + 1.3, 0.6); y += 8;

    // I. Asistencia
    section("I", "Control de asistencia");
    table(
      attendancePdfColumns(),
      attendance,
      attendance.length ? attendancePdfTotals(attendance) : undefined,
      "Sin participantes registrados."
    );

    // II. Multas
    section("II", "Multas");
    table(
      [
        { key: "socio", title: "Socio", w: 80, get: (f) => (f.user ? name(f.user) : "Sin socio") },
        { key: "motivo", title: "Motivo", w: 60, get: (f) => f.description || "Multa" },
        { key: "monto", title: "Monto", w: 30, align: "right", get: (f) => money(f.amount) },
      ],
      finesIncomes, { socio: "Total", monto: money(totalFines) }, "Sin multas registradas."
    );

    // III. Acciones
    section("III", "Compra de acciones");
    table(
      [
        { key: "socio", title: "Socio", w: 110, get: (p) => `${p.lastname}, ${p.name}` },
        { key: "cant", title: "Cantidad", w: 30, align: "right", get: (p) => p.shares.reduce((s: number, sh: any) => s + sh.quantity, 0) },
        { key: "monto", title: "Monto", w: 30, align: "right", get: (p) => money(p.shares.reduce((s: number, sh: any) => s + sh.quantity * sh.price, 0)) },
      ],
      sharesWithPurchases, { socio: "Total", monto: money(totalSharesAmount) }, "Sin movimientos de acciones."
    );

    // IV. Recuperación de préstamos
    section("IV", "Recuperación de préstamos");
    table(
      [
        { key: "socio", title: "Socio", w: 70, get: (p) => { const u = paymentsData?.partners?.find((x) => x.id === p.userId); return u ? `${u.lastname}, ${u.name}` : "—"; } },
        { key: "interes", title: "Interés", w: 33, align: "right", get: (p) => money(Number(p.interest || 0)) },
        { key: "capital", title: "Capital", w: 33, align: "right", get: (p) => money(p.amount) },
        { key: "total", title: "Total", w: 34, align: "right", get: (p) => money(p.amount + Number(p.interest || 0)) },
      ],
      payments,
      { socio: "Totales", interes: money(totalInterest), capital: money(totalCapital), total: money(totalPayments) },
      "Sin pagos de préstamos."
    );

    // V. Ahorristas
    section("V", "Gestión de ahorristas");
    table(
      [
        { key: "socio", title: "Socio", w: 70, get: (p) => `${p.lastname}, ${p.name}` },
        { key: "dep", title: "Depósitos", w: 33, align: "right", get: (p) => money(p.deposits.reduce((s: number, d: any) => s + d.amount, 0)) },
        { key: "int", title: "Intereses", w: 33, align: "right", get: (p) => money(p.payouts.reduce((s: number, d: any) => s + d.amount, 0)) },
        { key: "ret", title: "Retiros", w: 34, align: "right", get: (p) => money((p.withdrawals ?? []).reduce((s: number, d: any) => s + d.amount, 0)) },
      ],
      savingsWithDeposits,
      { socio: "Totales", dep: money(totalSavingsDeposits), int: money(totalSavingsPayouts), ret: money(totalSavingsWithdrawals) },
      "Sin movimientos de ahorristas."
    );

    // VI. Operaciones
    section("VI", "Operaciones realizadas");
    table(
      [
        { key: "tipo", title: "Tipo", w: 40, get: (o) => o.label },
        { key: "detalle", title: "Detalle", w: 95, get: (o) => o.description },
        { key: "monto", title: "Monto", w: 35, align: "right", get: (o) => `${o.category === "ingreso" ? "+" : "-"}${money(o.amount)}` },
      ],
      operationRows,
      { tipo: "Ingresos / Egresos", monto: `${money(totalIncomeOps)} / ${money(totalExpenseOps)}` },
      "Sin operaciones registradas."
    );

    // VII. Créditos
    section("VII", "Aplicación y aprobación de créditos");
    table(
      [
        { key: "socio", title: "Socio", w: 70, get: (c) => `${c.user.lastname}, ${c.user.name}` },
        { key: "detalle", title: "Detalle", w: 70, get: (c) => creditDetail(c) },
        { key: "estado", title: "Estado", w: 30, align: "right", get: (c) => creditStatusLabel(c.status) },
      ],
      creditApplications, undefined, "Sin solicitudes de crédito."
    );

    // VIII. Arqueo de caja
    section("VIII", "Arqueo de caja");
    table(
      [
        { key: "concepto", title: "Concepto", w: 120, get: (r) => r.concepto },
        { key: "monto", title: "Monto", w: 50, align: "right", get: (r) => money(r.monto) },
      ],
      [
        { concepto: "Total de ingresos", monto: actaCashBalance.currentBalance },
        { concepto: "Total de egresos", monto: actaCashBalance.totalExpenses },
        { concepto: "Saldo neto", monto: actaCashBalance.availableBalance },
      ]
    );

    // Cierre
    checkPage(28); y += 2;
    doc.setFont(C.serif, "italic"); doc.setFontSize(9.5); doc.setTextColor(...C.ink);
    const closeTime = assemblyRun.endAt ? fmtTimeShort(assemblyRun.endAt) : fmtTimeShort(assemblyRun.startAt);
    doc.text(
      `En constancia de lo actuado y siendo las ${closeTime} horas, se levanta la sesión y se firma la presente acta en señal de plena conformidad con los acuerdos adoptados por la asamblea.`,
      margin, y + 2, { maxWidth: contentWidth, align: "justify" }
    );
    y += 18;

    // Estado de confirmación
    checkPage(24); y += 12;
    {
      const label = isConfirmed ? "ACTA CONFIRMADA POR EL ADMINISTRADOR" : "ACTA NO CONFIRMADA POR EL ADMINISTRADOR";
      const color: [number, number, number] = isConfirmed ? C.green : [138, 90, 0];
      doc.setFont(C.serif, "bold"); doc.setFontSize(9.5);
      const tw = doc.getTextWidth(label) + 12;
      const cx = pageWidth / 2;
      doc.setDrawColor(...color); doc.setLineWidth(0.4);
      doc.roundedRect(cx - tw / 2, y - 2, tw, 9, 1, 1, "S");
      doc.setTextColor(...color);
      doc.text(label, cx, y + 4, { align: "center", charSpace: 0.3 });
    }

    // Pie
    const footerY = pageHeight - 10;
    doc.setFont(C.serif, "normal"); doc.setFontSize(7); doc.setTextColor(...C.faint);
    doc.text(
      `Documento generado el ${new Date().toLocaleDateString("es-PE")} a las ${new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}${isConfirmed ? " · Acta confirmada" : ""}`,
      pageWidth / 2, footerY, { align: "center" }
    );

    doc.save(`Acta_${fmtDateShort(assemblyRun.startAt).replace(/\s/g, "_").replace(/,/g, "")}.pdf`);
  }, [assemblyRun, participants, attendance, presentCount, quorumPercent,
    sharesWithPurchases, totalSharesAmount, payments, paymentsData, totalCapital, totalInterest, totalPayments,
    finesIncomes, totalFines, savingsWithDeposits, totalSavingsDeposits, totalSavingsPayouts, totalSavingsWithdrawals,
    operationRows, totalIncomeOps, totalExpenseOps, actaCashBalance, creditApplications, isConfirmed, creditDetail]);

  return {
    assemblyRun, loading, failed, updatedAt, refresh, isConfirmed, setIsConfirmed, generatePDF,
    participants, attendance, presentCount, quorumPercent,
    finesIncomes, totalFines,
    sharesWithPurchases, totalSharesQty, totalSharesAmount,
    payments, paymentsData, totalInterest, totalCapital, totalPayments,
    savingsWithDeposits, totalSavingsDeposits, totalSavingsPayouts, totalSavingsWithdrawals,
    operationRows, totalIncomeOps, totalExpenseOps,
    creditApplications, approvedCredits, creditDetail,
    totalActaIncome, actaCashBalance,
  };
}

export type ActaData = ReturnType<typeof useActa>;
