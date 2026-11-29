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
  ink: [17, 24, 39] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  zebra: [247, 250, 249] as [number, number, number],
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

  /* ---------------- Header ---------------- */
  doc.setFillColor(...C.brand);
  doc.rect(0, 0, W, 17, "F");
  doc.setFillColor(...C.brandDark);
  doc.rect(0, 17, W, 0.8, "F");
  const logo = await loadImage("/icon-192.png");
  if (logo) {
    doc.setFillColor(...C.white);
    doc.roundedRect(M, 3, 11, 11, 2, 2, "F");
    doc.addImage(logo, "PNG", M + 0.8, 3.8, 9.4, 9.4);
  }
  const tx = logo ? M + 14 : M;
  doc.setTextColor(...C.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Distribución de utilidades", tx, 8.6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`${bankName}  ·  ${period}`, tx, 13.4);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("aquí nace", W - M, 8.6, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(`Generado el ${new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" })}`, W - M, 13.4, { align: "right" });

  /* ---------------- Paso 1 + Paso 3: formula strip ---------------- */
  let y = 21;
  const stepTag = (n: string, label: string, x: number, yy: number) => {
    doc.setFillColor(...C.brand);
    doc.roundedRect(x, yy - 3, 13, 4, 1, 1, "F");
    doc.setTextColor(...C.white);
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
  const bh = 17;
  const opW = 4.2;
  const weights = [1.25, 1.25, 0.9, 1.25, 1.05, 0.85, 1.05];
  const totalW = inner - opW * (boxes.length - 1);
  const wsum = weights.reduce((a, b) => a + b, 0);
  let bx = M;
  boxes.forEach((b, i) => {
    const bw = (totalW * weights[i]) / wsum;
    if (b.strong) {
      doc.setFillColor(...C.brand);
      doc.roundedRect(bx, by, bw, bh, 2, 2, "F");
    } else {
      doc.setFillColor(...C.brandSoft);
      doc.setDrawColor(...C.brandLine);
      doc.setLineWidth(0.25);
      doc.roundedRect(bx, by, bw, bh, 2, 2, "FD");
    }
    const fg = b.strong ? C.white : C.ink;
    const sub = b.strong ? C.white : C.muted;
    doc.setTextColor(...sub);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.8);
    doc.text(b.title.toUpperCase(), bx + 2.2, by + 3.6);
    let ly = by + 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2);
    b.lines.forEach(([k, v]) => {
      doc.setTextColor(...sub);
      doc.text(k, bx + 2.2, ly);
      doc.setTextColor(...fg);
      doc.text(v, bx + bw - 2.2, ly, { align: "right" });
      ly += 2.8;
    });
    doc.setTextColor(...fg);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(b.lines.length ? 8.4 : 10.5);
    doc.text(b.value, b.lines.length ? bx + bw - 2.2 : bx + bw / 2, by + bh - 2.6, { align: b.lines.length ? "right" : "center" });
    if (b.lines.length) {
      doc.setDrawColor(...(b.strong ? C.white : C.brandLine));
      doc.line(bx + 2.2, by + bh - 5.6, bx + bw - 2.2, by + bh - 5.6);
    }
    bx += bw;
    if (b.op) {
      doc.setTextColor(...C.brandDark);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(b.op, bx + opW / 2, by + bh / 2 + 1.5, { align: "center" });
      bx += opW;
    }
  });
  y = by + bh + 5;

  /* ---------------- Paso 2 + Paso 4: per-month table ---------------- */
  stepTag("2", "Acciones de cada mes × meses que \"trabajó\" cada acción = acciones-mes", M, y);
  stepTag("4", "Utilidad de una acción según los meses trabajados", M + inner * 0.55, y);
  y += 2;

  const nameW = 44;
  const tailW = 40;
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
    styles: { font: "helvetica", fontSize: 6.2, cellPadding: { top: 0.9, bottom: 0.9, left: 1.2, right: 1.2 }, textColor: C.ink, lineColor: C.brandLine, lineWidth: 0 },
    headStyles: { fillColor: C.brandDark, textColor: C.white, fontStyle: "bold", halign: "right" },
    columnStyles,
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index === 0) h.cell.styles.halign = "left";
      if (h.section === "body" && h.row.index === 3) {
        h.cell.styles.fillColor = C.brandSoft;
        h.cell.styles.textColor = C.brandDark;
        h.cell.styles.fontStyle = "bold";
      } else if (h.section === "body" && h.row.index % 2 === 1) {
        h.cell.styles.fillColor = C.zebra;
      }
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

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
  const footerH = 9;
  const avail = H - y - footerH - 7; // 7 ≈ header row
  const rowH = Math.min(7.2, avail / (rows.length + 1));
  const fs = Math.max(4.2, Math.min(6.4, (rowH - 0.8) / 0.82));

  const tW = tailW / 3;
  const mCols: Record<number, object> = {
    0: { cellWidth: 5, halign: "center", textColor: C.muted },
    1: { cellWidth: nameW - 5, halign: "left", fontStyle: "bold" },
  };
  months.forEach((_, i) => (mCols[i + 2] = { cellWidth: monthW, halign: "right" }));
  mCols[months.length + 2] = { cellWidth: tW, halign: "right" };
  mCols[months.length + 3] = { cellWidth: tW, halign: "right" };
  mCols[months.length + 4] = { cellWidth: tW, halign: "right", fontStyle: "bold" };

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
      cellPadding: { top: 0.4, bottom: 0.4, left: 1, right: 1 },
      textColor: C.ink,
      valign: "middle",
      minCellHeight: rowH,
      overflow: "ellipsize",
    },
    headStyles: { fillColor: C.brandDark, textColor: C.white, fontStyle: "bold", halign: "right", minCellHeight: 5 },
    footStyles: { fillColor: C.brand, textColor: C.white, fontStyle: "bold", halign: "right" },
    columnStyles: mCols,
    didParseCell: (h) => {
      if (h.section === "head" && h.column.index <= 1) h.cell.styles.halign = h.column.index === 0 ? "center" : "left";
      if (h.section === "foot" && h.column.index === 1) h.cell.styles.halign = "left";
      if (h.section === "body" && h.row.index % 2 === 1) h.cell.styles.fillColor = C.zebra;
      if (h.section === "body" && h.column.index === months.length + 4) {
        h.cell.styles.fillColor = C.brandSoft;
        h.cell.styles.textColor = C.brandDark;
      }
    },
  });

  /* ---------------- Footer: Paso 7 ---------------- */
  const fy = H - 5.5;
  doc.setDrawColor(...C.brandLine);
  doc.setLineWidth(0.3);
  doc.line(M, fy - 3.5, W - M, fy - 3.5);
  doc.setFillColor(...C.brand);
  doc.roundedRect(M, fy - 2.6, 13, 4, 1, 1, "F");
  doc.setTextColor(...C.white);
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

  const safe = bankName.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
  if (opts.download === false) return doc;
  doc.save(`Utilidades_${safe}_${MONTHS[sm]}${sy}-${MONTHS[em]}${ey}.pdf`);
  return doc;
}
