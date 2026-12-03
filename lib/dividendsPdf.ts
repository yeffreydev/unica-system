import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { money } from "@/lib/currency";
import type { TransformPartnersProfitsResult } from "@/app/(app)/reports/dividends/utils";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];
const MONTHS_LONG = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

// Aquí Nace palette
const C = {
  brand: [10, 143, 128] as [number, number, number],
  brandDark: [6, 101, 90] as [number, number, number],
  brandSoft: [230, 246, 243] as [number, number, number],
  brandLine: [178, 226, 218] as [number, number, number],
  ink: [0, 0, 0] as [number, number, number],
  muted: [0, 0, 0] as [number, number, number],
  zebra: [250, 251, 251] as [number, number, number],
  // Impresión: todo claro, sin bloques de color.
  head: [243, 246, 245] as [number, number, number],
  grid: [214, 222, 220] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  amber: [180, 83, 9] as [number, number, number],
};

const m = (n: number) => money(n, { pdf: true });
const num = (n: number, d = 0) =>
  n.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });
const round10 = (n: number) => Math.round(n * 10) / 10;

async function loadImage(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** "YYYY-M" (0-based month) -> ordered list of "MM-YYYY" keys, start..end inclusive. */
function monthKeys(startMonth: string, endMonth: string) {
  const [sy, sm] = startMonth.split("-").map(Number);
  const [ey, em] = endMonth.split("-").map(Number);
  const out: { key: string; label: string }[] = [];
  for (let t = sy * 12 + sm; t <= ey * 12 + em; t++) {
    const y = Math.floor(t / 12);
    const mo = t % 12;
    out.push({ key: `${String(mo + 1).padStart(2, "0")}-${y}`, label: `${MONTHS[mo]}-${String(y).slice(-2)}` });
  }
  return out;
}

export async function exportDividendsPdf(opts: {
  bankName: string;
  startMonth: string;
  endMonth: string;
  result: TransformPartnersProfitsResult;
  /** false: return the document instead of downloading it. */
  download?: boolean;
}): Promise<jsPDF> {
  const { bankName, startMonth, endMonth, result } = opts;
  const { dividends: d, monthlyProfits, shareWorks, data } = result;
  const months = monthKeys(startMonth, endMonth);
  const [sy, sm] = startMonth.split("-").map(Number);
  const [ey, em] = endMonth.split("-").map(Number);
  const period = `${MONTHS_LONG[sm]} ${sy} – ${MONTHS_LONG[em]} ${ey}`;

  const totalShareWorks = months.reduce((s, mo) => s + (shareWorks[mo.key]?.shareWorks ?? 0), 0);
  const totalShares = months.reduce((s, mo) => s + (shareWorks[mo.key]?.totalShares ?? 0), 0);
  const perShareMonth = totalShareWorks ? d.profits / totalShareWorks : 0;

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 8;
  const inner = W - M * 2;

  /* ---------------- Header (claro, compacto, logo real) ---------------- */
  doc.setTextColor(...C.ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Distribución de utilidades", M, 7.4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.text(`${bankName}  ·  ${period}`, M, 11.2);
  // Wordmark "aquí nace" (712×168 px).
  const logo = await loadImage("/aquinace-print.png");
  const lw = 27;
  const lh = (lw * 168) / 712;
  if (logo) doc.addImage(logo, "PNG", W - M - lw, 2, lw, lh);
  doc.setFontSize(6.3);
  doc.text(`Generado el ${new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" })}`, W - M, 11.6, { align: "right" });
  doc.setDrawColor(...C.brand);
  doc.setLineWidth(0.4);
  doc.line(M, 13, W - M, 13);

  /* ---------------- Paso 1 + Paso 3: formula strip ---------------- */
  let y = 16;
  const stepTag = (n: string, label: string, x: number, yy: number) => {
    doc.setDrawColor(...C.brand);
    doc.setLineWidth(0.3);
    doc.rect(x, yy - 3, 13, 4, "D");
    doc.setTextColor(...C.ink);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.text(`PASO ${n}`, x + 6.5, yy - 0.3, { align: "center" });
    doc.setTextColor(...C.ink);
    doc.setFontSize(7.4);
    doc.text(label, x + 15, yy - 0.2);
  };
  stepTag("1", "Se calcula la utilidad a distribuir", M, y + 1);
  stepTag("3", "Utilidad de una acción en un mes", M + inner * 0.735, y + 1);

  const boxes: { title: string; lines: [string, string][]; value: string; strong?: boolean; op?: string }[] = [
    { title: "Utilidad bruta", lines: [["Intereses", m(d.interests)], ["Otros ingresos", m(d.othersIncomes)]], value: m(d.totalIncomes), op: "-" },
    { title: "Gastos", lines: [["Int. pagados", m(d.totalPayouts)], ["Otros egresos", m(d.otherExpenses)]], value: m(d.totalExpenses), op: "=" },
    { title: "Utilidad neta", lines: [], value: m(d.netProfit), op: "-" },
    { title: "Reservas (10% + 10%)", lines: [["Reserva legal", m(d.legalFunds)], ["Fondo social", m(d.socialFunds)]], value: m(d.legalFunds + d.socialFunds), op: "=" },
    { title: "Utilidad distribuible", lines: [], value: m(d.profits), strong: true, op: "÷" },
    { title: "Acciones-mes", lines: [], value: num(totalShareWorks), op: "=" },
    { title: "Utilidad 1 acción / mes", lines: [], value: perShareMonth.toFixed(6), strong: true },
  ];
  const by = y + 3;
  const bh = 14;
  const opW = 4.2;
  const weights = [1.25, 1.25, 0.9, 1.25, 1.05, 0.85, 1.05];
  const totalW = inner - opW * (boxes.length - 1);
  const wsum = weights.reduce((a, b) => a + b, 0);
  let bx = M;
  boxes.forEach((b, i) => {
    const bw = (totalW * weights[i]) / wsum;
    doc.setDrawColor(...(b.strong ? C.brand : C.grid));
    doc.setLineWidth(b.strong ? 0.5 : 0.25);
    doc.rect(bx, by, bw, bh, "D");
    const fg = C.ink;
    const sub = C.muted;
    doc.setTextColor(...sub);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.8);
    doc.text(b.title.toUpperCase(), bx + 2.2, by + 3.6);
    let ly = by + 6.4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2);
    b.lines.forEach(([k, v]) => {
      doc.setTextColor(...sub);
      doc.text(k, bx + 2.2, ly);
      doc.setTextColor(...fg);
      doc.text(v, bx + bw - 2.2, ly, { align: "right" });
      ly += 2.5;
    });
    doc.setTextColor(...fg);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(b.lines.length ? 8.4 : 10.5);
    doc.text(b.value, b.lines.length ? bx + bw - 2.2 : bx + bw / 2, by + bh - 2.1, { align: b.lines.length ? "right" : "center" });
    if (b.lines.length) {
      doc.setDrawColor(...C.grid);
      doc.line(bx + 2.2, by + bh - 4.9, bx + bw - 2.2, by + bh - 4.9);
    }
    bx += bw;
    if (b.op) {
      doc.setTextColor(...C.ink);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(b.op, bx + opW / 2, by + bh / 2 + 1.5, { align: "center" });
      bx += opW;
    }
  });
  y = by + bh + 4.2;

  /* ---------------- Paso 2 + Paso 4: per-month table ---------------- */
  stepTag("2", "Acciones de cada mes × meses que \"trabajó\" cada acción = acciones-mes", M, y);
  stepTag("4", "Utilidad de una acción según los meses trabajados", M + inner * 0.55, y);
  y += 2;

  const nameW = 54;
  const tailW = 46;
  const monthW = (inner - nameW - tailW) / months.length;
  const columnStyles: Record<number, object> = { 0: { cellWidth: nameW, halign: "left", fontStyle: "bold" } };
  months.forEach((_, i) => (columnStyles[i + 1] = { cellWidth: monthW, halign: "right" }));
  columnStyles[months.length + 1] = { cellWidth: tailW, halign: "right", fontStyle: "bold" };

  const stepRows = [
    ["Total de acciones del mes", ...months.map((mo) => num(shareWorks[mo.key]?.totalShares ?? 0)), num(totalShares)],
    ["Meses \"trabajados\"", ...months.map((mo) => num(shareWorks[mo.key]?.works ?? 0)), ""],
    ["Acciones-mes", ...months.map((mo) => num(shareWorks[mo.key]?.shareWorks ?? 0)), num(totalShareWorks)],
    ["Utilidad de 1 acción (S/)", ...months.map((mo) => (monthlyProfits[mo.key]?.profit ?? 0).toFixed(4)), perShareMonth.toFixed(6) + " / mes"],
  ];
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["Mes", ...months.map((mo) => mo.label), "Total"]],
    body: stepRows,
    theme: "plain",
    styles: { font: "helvetica", fontSize: 6, cellPadding: { top: 0.6, bottom: 0.6, left: 1.1, right: 1.1 }, textColor: C.ink, lineColor: C.grid, lineWidth: 0.1 },
    headStyles: { fillColor: C.head, textColor: C.ink, fontStyle: "bold", halign: "right" },
    columnStyles,
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index === 0) h.cell.styles.halign = "left";
      if (h.section === "body" && h.row.index === 3) {
        h.cell.styles.textColor = C.ink;
        h.cell.styles.fontStyle = "bold";
      }
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4.2;

  /* ---------------- Paso 5 + 6: members matrix ---------------- */
  stepTag("5", "Acciones del socio en cada mes × utilidad de una acción de ese mes", M, y);
  stepTag("6", "Se suman: utilidad total del socio en el período", M + inner * 0.55, y);
  y += 2;

  const rows = data.map((p, i) => {
    let qtyTotal = 0;
    let profitTotal = 0;
    const cells = months.map((mo) => {
      const qty = p.shares?.[mo.key]?.[0] ?? 0;
      const profit = qty * (monthlyProfits[mo.key]?.profit ?? 0);
      qtyTotal += qty;
      profitTotal += profit;
      return { qty, profit };
    });
    return { i: i + 1, name: `${p.lastname}, ${p.name}`, cells, qtyTotal, profitTotal };
  });
  const grand = {
    cells: months.map((_, k) => ({
      qty: rows.reduce((s, r) => s + r.cells[k].qty, 0),
      profit: rows.reduce((s, r) => s + r.cells[k].profit, 0),
    })),
    qty: rows.reduce((s, r) => s + r.qtyTotal, 0),
    profit: rows.reduce((s, r) => s + r.profitTotal, 0),
    rounded: rows.reduce((s, r) => s + round10(r.profitTotal), 0),
  };

  // Fit the whole matrix in what is left of the page.
  const footerH = 7;
  const avail = H - y - footerH - 5; // 5 ≈ header row
  const rowH = Math.min(8, avail / (rows.length + 1));
  const fs = Math.max(4.4, Math.min(7, (rowH - 0.6) / 0.8));

  const tW = tailW / 3;
  const payW = tW + 4;
  const mCols: Record<number, object> = {
    0: { cellWidth: 5, halign: "center", textColor: C.muted },
    1: { cellWidth: nameW - 5, halign: "left", fontStyle: "bold" },
  };
  months.forEach((_, i) => (mCols[i + 2] = { cellWidth: monthW, halign: "right" }));
  mCols[months.length + 2] = { cellWidth: tW - 2, halign: "right" };
  mCols[months.length + 3] = { cellWidth: tW - 2, halign: "right" };
  mCols[months.length + 4] = { cellWidth: payW, halign: "right", fontStyle: "bold" };

  const two = (a: string, b: string) => `${a}\n${b}`;
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, bottom: footerH },
    head: [["N°", "Socio", ...months.map((mo) => mo.label), "Acciones", "Utilidad", "A pagar"]],
    body: rows.map((r) => [
      String(r.i),
      r.name,
      ...r.cells.map((c) => two(num(c.qty), c.profit.toFixed(2))),
      two(num(r.qtyTotal), ""),
      two("", r.profitTotal.toFixed(2)),
      m(round10(r.profitTotal)),
    ]),
    foot: [[
      "",
      "TOTAL",
      ...grand.cells.map((c) => two(num(c.qty), c.profit.toFixed(2))),
      two(num(grand.qty), ""),
      two("", grand.profit.toFixed(2)),
      m(grand.rounded),
    ]],
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: fs,
      cellPadding: { top: 0.3, bottom: 0.3, left: 1, right: 1 },
      textColor: C.ink,
      valign: "middle",
      minCellHeight: rowH,
      overflow: "ellipsize",
      lineColor: C.grid,
      lineWidth: 0.1,
    },
    headStyles: { fillColor: C.head, textColor: C.ink, fontStyle: "bold", halign: "right", minCellHeight: 4.5 },
    footStyles: { fillColor: C.head, textColor: C.ink, fontStyle: "bold", halign: "right" },
    columnStyles: mCols,
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index <= 1) h.cell.styles.halign = h.column.index === 0 ? "center" : "left";
      if (h.section === "foot" && h.column.index === 1) h.cell.styles.halign = "left";
      if (h.section === "body" && h.row.index % 2 === 1) h.cell.styles.fillColor = C.zebra;
      if (h.section === "body" && h.column.index === months.length + 4) {
        h.cell.styles.textColor = C.ink;
      }
    },
  });

  /* ---------------- Footer: Paso 7 ---------------- */
  const fy = H - 4;
  doc.setDrawColor(...C.brand);
  doc.setLineWidth(0.3);
  doc.rect(M, fy - 2.6, 13, 4, "D");
  doc.setTextColor(...C.ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.2);
  doc.text("PASO 7", M + 6.5, fy + 0.1, { align: "center" });
  doc.setTextColor(...C.ink);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.text(
    "Se efectúa la distribución y se decide qué parte se capitaliza y qué parte se entrega. Se consigna todo en los libros de Actas y de Caja.  ¡Felicitaciones!",
    M + 15,
    fy + 0.2,
  );
  doc.setTextColor(...C.muted);
  doc.setFontSize(6);
  doc.text("En cada celda: acciones del mes / utilidad (S/).  \"A pagar\" redondeado a 0.10.", W - M, fy + 0.2, { align: "right" });

  /* ---------------- Página 2: detalle del Paso 1 por fecha ---------------- */
  const det = result.detail;
  if (det) {
    doc.addPage("a4", "landscape");
    doc.setTextColor(...C.ink);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Paso 1 · Detalle de ganancias por fecha", M, 7.4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.text(`${bankName}  ·  ${period}`, M, 11.2);
    if (logo) doc.addImage(logo, "PNG", W - M - lw, 2, lw, lh);
    doc.setDrawColor(...C.brand);
    doc.setLineWidth(0.4);
    doc.line(M, 13, W - M, 13);

    const fd = (s: string) => {
      const [yy, mm, dd] = s.split("-").map(Number);
      return `${String(dd).padStart(2, "0")}-${MONTHS[mm - 1]}-${yy}`;
    };
    const colW = (inner - 6) / 2;
    const block = (
      title: string,
      rows: { date: string; amount: number; count?: number; description?: string }[],
      x: number,
      startY: number,
      mode: "count" | "desc",
    ) => {
      doc.setTextColor(...C.ink);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(title, x, startY);
      const total = rows.reduce((s2, r) => s2 + r.amount, 0);
      autoTable(doc, {
        startY: startY + 1.5,
        margin: { left: x, right: W - x - colW },
        tableWidth: colW,
        head: [["Fecha", mode === "count" ? "Pagos" : "Detalle", "Monto"]],
        body: rows.length
          ? rows.map((r) => [fd(r.date), mode === "count" ? String(r.count ?? "") : r.description || "—", m(r.amount)])
          : [["Sin movimientos", "", ""]],
        foot: [["Total", "", m(total)]],
        theme: "plain",
        styles: { font: "helvetica", fontSize: 7, cellPadding: { top: 0.8, bottom: 0.8, left: 1.5, right: 1.5 }, textColor: C.ink, lineColor: C.grid, lineWidth: 0.1 },
        headStyles: { fillColor: C.head, fontStyle: "bold" },
        footStyles: { fillColor: C.head, fontStyle: "bold" },
        columnStyles: { 0: { cellWidth: 26 }, 1: { halign: mode === "count" ? "right" : "left" }, 2: { cellWidth: 30, halign: "right" } },
        didParseCell: (h) => {
          if (h.section !== "body" && h.column.index === 2) h.cell.styles.halign = "right";
          if (h.section === "head" && h.column.index === 1 && mode === "count") h.cell.styles.halign = "right";
        },
      });
      return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    };

    const top = 19;
    const leftEnd = block("Intereses cobrados (utilidad bruta)", det.interests, M, top, "count");
    let rightEnd = block("Otros ingresos", det.otherIncomes, M + colW + 6, top, "desc");
    if (det.payouts.length) rightEnd = block("Intereses pagados (gastos)", det.payouts, M + colW + 6, rightEnd + 6, "desc");
    if (det.otherExpenses.length) rightEnd = block("Otros egresos (gastos)", det.otherExpenses, M + colW + 6, rightEnd + 6, "desc");

    let sy2 = Math.max(leftEnd, rightEnd) + 7;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("Resumen", M, sy2);
    autoTable(doc, {
      startY: sy2 + 1.5,
      margin: { left: M, right: W - M - colW },
      tableWidth: colW,
      body: [
        ["Intereses cobrados", m(d.interests)],
        ["+ Otros ingresos", m(d.othersIncomes)],
        ["= Utilidad bruta", m(d.totalIncomes)],
        ["- Gastos (int. pagados + otros egresos)", m(d.totalExpenses)],
        ["= Utilidad neta", m(d.netProfit)],
        ["- Reservas (10% legal + 10% fondo social)", m(d.legalFunds + d.socialFunds)],
        ["= Utilidad distribuible", m(d.profits)],
      ],
      theme: "plain",
      styles: { font: "helvetica", fontSize: 7.4, cellPadding: { top: 0.8, bottom: 0.8, left: 1.5, right: 1.5 }, textColor: C.ink, lineColor: C.grid, lineWidth: 0.1 },
      columnStyles: { 1: { halign: "right", cellWidth: 34 } },
      didParseCell: (h) => {
        if (String(h.row.raw && (h.row.raw as string[])[0]).startsWith("=")) h.cell.styles.fontStyle = "bold";
      },
    });
  }

  const safe = bankName.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
  if (opts.download === false) return doc;
  doc.save(`Utilidades_${safe}_${MONTHS[sm]}${sy}-${MONTHS[em]}${ey}.pdf`);
  return doc;
}
