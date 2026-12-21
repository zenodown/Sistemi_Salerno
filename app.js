const STORAGE_KEY = "calcolo_fattura_acqua_params_v4";

const DEFAULTS = {
  prevDate: "2026-11-29",
  prevReading: 563,
  currDate: "2026-12-31",
  currReading: 578,
  roundToEuro: false,
  includePrevRounding: true,
  includeAdminFee: true
};

const REFERENCE_BILL = {
  prevDate: "2026-08-31",
  prevReading: 522,
  currDate: "2026-11-29",
  currReading: 563,
  roundToEuro: true,
  includePrevRounding: true,
  includeAdminFee: true
};

const TARIFFS = {
  quotaFissaGiorno: 0.065463,
  quotaFissaAnno: 23.894134,
  scaglione1Base90: 5,
  scaglione2Base90: 13,
  acqTariffa1: 1.144691,
  acqTariffa2: 1.975516,
  acqTariffa3: 2.529398,
  fognatura: 0.121462,
  depurazione: 0.869455,
  ui1: 0.006000,
  ui2: 0.009000,
  ui3: 0.017900,
  uiServizi: 3,
  adminFee: 0.41,
  adminIva: 0.22,
  iva10: 0.10,
  prevRoundingDefault: 0.20,
  prevRoundingRefBill: 0.13
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtEur = (n) => n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const fmtEurAscii = (n) => n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " EUR";
const fmtRate = (n) => n.toLocaleString("it-IT", { minimumFractionDigits: 6, maximumFractionDigits: 6 });

function formatDateIT(isoStr) {
  if (!isoStr || !isoStr.includes("-")) return isoStr || "";
  const [y, m, d] = isoStr.split("-");
  return `${d}/${m}/${y}`;
}

function formatDateDash(isoStr) {
  if (!isoStr || !isoStr.includes("-")) return isoStr || "";
  const [y, m, d] = isoStr.split("-");
  return `${d}-${m}-${y}`;
}

function daysBetween(startStr, endStr) {
  if (!startStr || !endStr) return NaN;
  const s = new Date(startStr + "T00:00:00");
  const e = new Date(endStr + "T00:00:00");
  return Math.round((e - s) / (1000 * 60 * 60 * 24));
}

let lastCalc = null;
let feedbackTimer = null;

function showFeedback(msg) {
  const box = document.getElementById("statusFeedback");
  if (!box) return;
  box.textContent = msg;
  box.hidden = false;
  if (feedbackTimer) clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { box.hidden = true; }, 4000);
}

function getFormState() {
  return {
    prevDate: document.getElementById("prevDate").value,
    prevReading: Number(document.getElementById("prevReading").value),
    currDate: document.getElementById("currDate").value,
    currReading: Number(document.getElementById("currReading").value),
    roundToEuro: document.getElementById("roundToEuro").checked,
    includePrevRounding: document.getElementById("includePrevRounding").checked,
    includeAdminFee: document.getElementById("includeAdminFee").checked
  };
}

function applyFormState(state) {
  const s = { ...DEFAULTS, ...(state || {}) };
  document.getElementById("prevDate").value = s.prevDate;
  document.getElementById("prevReading").value = s.prevReading;
  document.getElementById("currDate").value = s.currDate;
  document.getElementById("currReading").value = s.currReading;
  document.getElementById("roundToEuro").checked = Boolean(s.roundToEuro);
  document.getElementById("includePrevRounding").checked = Boolean(s.includePrevRounding);
  document.getElementById("includeAdminFee").checked = Boolean(s.includeAdminFee);
}

function loadSavedParams() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      applyFormState(JSON.parse(raw));
    }
  } catch (e) {
    // fallback
  }
}

function saveParams() {
  const state = getFormState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  showFeedback("Parametri salvati in locale. Verranno ricaricati al prossimo avvio.");
}

function resetParams() {
  localStorage.removeItem(STORAGE_KEY);
  applyFormState(DEFAULTS);
  calculate();
  showFeedback("Ripristinati i parametri predefiniti al 31-12-2026.");
}

function loadReferenceBill() {
  applyFormState(REFERENCE_BILL);
  calculate();
  showFeedback("Caricata l'ultima fattura di riferimento (90 giorni, 41 mc): Totale 155,00 €.");
}

function updateChips(mc) {
  const chips = document.querySelectorAll(".chip-btn");
  chips.forEach((c) => c.classList.toggle("active", Number(c.dataset.mc) === mc));
}

function calculate() {
  const state = getFormState();
  const prevR = state.prevReading;
  const currR = state.currReading;
  const days = daysBetween(state.prevDate, state.currDate);
  const mc = currR - prevR;

  const subtitleEl = document.getElementById("subtitleText");
  if (subtitleEl) {
    subtitleEl.textContent = `Sistemi Salerno • fino al ${formatDateDash(state.currDate)}`;
  }

  const showPrevEl = document.getElementById("showPrev");
  const showCurrEl = document.getElementById("showCurr");
  const showPeriodEl = document.getElementById("showPeriod");

  if (showPrevEl) showPrevEl.textContent = `${formatDateIT(state.prevDate)} • ${Number.isFinite(prevR) ? prevR : "—"} mc`;
  if (showCurrEl) showCurrEl.textContent = `${formatDateIT(state.currDate)} • ${Number.isFinite(currR) ? currR : "—"} mc`;

  const errorBox = document.getElementById("errorBox");
  const resultSection = document.getElementById("resultSection");

  const invalidDates = !Number.isFinite(days) || days <= 0;
  const invalidReadings = !Number.isFinite(prevR) || !Number.isFinite(currR) || prevR < 0 || currR < 0 || mc < 0;

  if (invalidDates) {
    if (showPeriodEl) showPeriodEl.textContent = "Intervallo date non valido";
    if (errorBox) {
      errorBox.textContent = "La data lettura attuale deve essere successiva alla data lettura precedente (almeno 1 giorno di fornitura).";
      errorBox.hidden = false;
    }
    if (resultSection) resultSection.style.opacity = "0.5";
    return;
  }

  if (invalidReadings) {
    if (showPeriodEl) showPeriodEl.textContent = `${days} giorni • consumo non valido`;
    if (errorBox) {
      errorBox.textContent = `La lettura attuale deve essere maggiore o uguale alla lettura precedente (${prevR} mc).`;
      errorBox.hidden = false;
    }
    if (resultSection) resultSection.style.opacity = "0.5";
    return;
  }

  if (errorBox) errorBox.hidden = true;
  if (resultSection) resultSection.style.opacity = "1";

  const mcPerDay = mc / days;
  if (showPeriodEl) {
    showPeriodEl.textContent = `${days} giorni • ${mc} mc (${mcPerDay.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mc/g)`;
  }

  updateChips(mc);

  // Proportional tiers (pro-rata days over 90-day reference structure)
  const limit1 = Math.round((TARIFFS.scaglione1Base90 * days) / 90);
  const limit2 = Math.round((TARIFFS.scaglione2Base90 * days) / 90);
  const q1 = Math.min(mc, limit1);
  const q2 = Math.min(Math.max(0, mc - q1), limit2);
  const q3 = Math.max(0, mc - q1 - q2);

  const qfNet = round2(TARIFFS.quotaFissaGiorno * days);
  const acq1 = round2(q1 * TARIFFS.acqTariffa1);
  const acq2 = round2(q2 * TARIFFS.acqTariffa2);
  const acq3 = round2(q3 * TARIFFS.acqTariffa3);
  const acqTot = round2(acq1 + acq2 + acq3);

  const fog = round2(mc * TARIFFS.fognatura);
  const dep = round2(mc * TARIFFS.depurazione);

  const ui1 = round2(mc * TARIFFS.ui1);
  const ui2 = round2(mc * TARIFFS.ui2);
  const ui3 = round2(mc * TARIFFS.ui3);
  const uiSub = round2(ui1 + ui2 + ui3);
  const uiTot = round2(uiSub * TARIFFS.uiServizi);

  const imponibile10 = round2(qfNet + acqTot + fog + dep + uiTot);
  const iva10 = round2(imponibile10 * TARIFFS.iva10);

  const adminNet = state.includeAdminFee ? TARIFFS.adminFee : 0;
  const adminIva = state.includeAdminFee ? round2(adminNet * TARIFFS.adminIva) : 0;

  const isRefMatch = state.prevDate === REFERENCE_BILL.prevDate &&
    state.currDate === REFERENCE_BILL.currDate &&
    prevR === REFERENCE_BILL.prevReading &&
    currR === REFERENCE_BILL.currReading;

  const prevRoundVal = isRefMatch ? TARIFFS.prevRoundingRefBill : TARIFFS.prevRoundingDefault;
  const prevRound = state.includePrevRounding ? prevRoundVal : 0;

  const imponibileTot = round2(imponibile10 + adminNet);
  const ivaTot = round2(iva10 + adminIva);

  let total = round2(imponibileTot + ivaTot + prevRound);
  let currRound = 0;
  if (state.roundToEuro) {
    const roundedTotal = Math.round(total);
    currRound = round2(roundedTotal - total);
    total = roundedTotal;
  }

  const fixedGross = round2(qfNet * (1 + TARIFFS.iva10));
  const varGross = round2((acqTot + fog + dep + uiTot) * (1 + TARIFFS.iva10));

  document.getElementById("totalAmount").textContent = fmtEur(total);
  document.getElementById("badgeDays").textContent = `${days} giorni`;
  document.getElementById("badgeMc").textContent = `${mc} mc`;
  document.getElementById("fixedGross").textContent = fmtEur(fixedGross);
  document.getElementById("varGross").textContent = fmtEur(varGross);
  document.getElementById("imponibileVal").textContent = fmtEur(imponibileTot);
  document.getElementById("ivaSub").textContent = `IVA 10%: ${fmtEur(iva10)}${adminIva > 0 ? ` • IVA 22%: ${fmtEur(adminIva)}` : ""}`;

  const barSum = Math.max(0.01, acqTot + dep + fog + qfNet + uiTot + adminNet + ivaTot);
  const setWidth = (id, val) => {
    const seg = document.getElementById(id);
    if (seg) seg.style.width = `${Math.max(0, (val / barSum) * 100).toFixed(1)}%`;
  };
  setWidth("segAcq", acqTot);
  setWidth("segDep", dep);
  setWidth("segFog", fog);
  setWidth("segFix", qfNet + uiTot);
  setWidth("segTax", adminNet + ivaTot);

  const tierSummaryEl = document.getElementById("tierSummary");
  if (tierSummaryEl) {
    tierSummaryEl.innerHTML =
      `<span class="pill-badge neutral">Agevolata (${limit1} mc max): ${q1} mc</span>` +
      `<span class="pill-badge neutral">Base (${limit2} mc max): ${q2} mc</span>` +
      `<span class="pill-badge neutral">1ª eccedenza: ${q3} mc</span>`;
  }

  const rows = [
    { label: "Quota fissa Acquedotto", qty: `${days} gg`, rate: fmtRate(TARIFFS.quotaFissaGiorno), amt: qfNet, iva: "10%", cls: "" },
    { label: "Acquedotto – Tariffa agevolata", qty: `${q1} mc`, rate: fmtRate(TARIFFS.acqTariffa1), amt: acq1, iva: "10%", cls: "" },
    { label: "Acquedotto – Tariffa base", qty: `${q2} mc`, rate: fmtRate(TARIFFS.acqTariffa2), amt: acq2, iva: "10%", cls: "" },
    { label: "Acquedotto – Prima eccedenza", qty: `${q3} mc`, rate: fmtRate(TARIFFS.acqTariffa3), amt: acq3, iva: "10%", cls: "" },
    { label: "Fognatura", qty: `${mc} mc`, rate: fmtRate(TARIFFS.fognatura), amt: fog, iva: "10%", cls: "" },
    { label: "Depurazione", qty: `${mc} mc`, rate: fmtRate(TARIFFS.depurazione), amt: dep, iva: "10%", cls: "" },
    { label: "Oneri di perequazione (UI1+UI2+UI3 × 3)", qty: `${mc} mc`, rate: fmtRate((TARIFFS.ui1 + TARIFFS.ui2 + TARIFFS.ui3) * TARIFFS.uiServizi), amt: uiTot, iva: "10%", cls: "" }
  ];

  if (state.includeAdminFee) {
    rows.push({ label: "Addebiti diversi – Spese amm. (Art. 55)", qty: "1", rate: fmtRate(adminNet), amt: adminNet, iva: "22%", cls: "" });
  }
  if (state.includePrevRounding) {
    rows.push({ label: "Arrotondamento fattura precedente", qty: "—", rate: "—", amt: prevRound, iva: "0% F.C.", cls: "" });
  }
  if (state.roundToEuro && currRound !== 0) {
    rows.push({ label: "Arrotondamento attuale", qty: "—", rate: "—", amt: currRound, iva: "0% F.C.", cls: "" });
  }

  rows.push({ label: "Imponibile totale", qty: "—", rate: "—", amt: imponibileTot, iva: "—", cls: "row-subtotal" });
  rows.push({ label: "Aliquota IVA 10%", qty: "—", rate: "10%", amt: iva10, iva: "10%", cls: "row-subtotal" });
  if (adminIva > 0) {
    rows.push({ label: "Aliquota IVA 22%", qty: "—", rate: "22%", amt: adminIva, iva: "22%", cls: "row-subtotal" });
  }
  rows.push({ label: "Totale calcolato", qty: "—", rate: "—", amt: total, iva: "—", cls: "row-total" });

  const bodyEl = document.getElementById("breakdownBody");
  if (bodyEl) {
    bodyEl.innerHTML = rows.map((r) =>
      `<tr class="${r.cls}"><td>${r.label}</td><td class="num">${r.qty}</td><td class="num">${r.rate}</td><td class="num">${fmtEur(r.amt)}</td><td class="num">${r.iva}</td></tr>`
    ).join("");
  }

  lastCalc = {
    prevDate: state.prevDate,
    currDate: state.currDate,
    prevR: prevR,
    currR: currR,
    days: days,
    mc: mc,
    rows: rows,
    total: total
  };
}

function toAsciiPdfText(str) {
  return String(str)
    .replace(/€/g, "EUR")
    .replace(/ª/g, "a")
    .replace(/–|—/g, "-")
    .replace(/•/g, "*");
}

function escapePdfString(s) {
  return toAsciiPdfText(s)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function padRight(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len) : s + " ".repeat(len - s.length);
}

function padLeft(str, len) {
  const s = String(str);
  return s.length >= len ? s.slice(0, len) : " ".repeat(len - s.length) + s;
}

function generateSummaryPdf() {
  if (!lastCalc) return;
  const lines = [
    "CALCOLO FATTURA ACQUA - RIEPILOGO",
    "Sistemi Salerno - fino al " + formatDateDash(lastCalc.currDate),
    "------------------------------------------------------------------------",
    "Data e lettura precedente : " + formatDateIT(lastCalc.prevDate) + " - " + lastCalc.prevR + " mc",
    "Data e lettura attuale    : " + formatDateIT(lastCalc.currDate) + " - " + lastCalc.currR + " mc",
    "Giorni e consumo totale   : " + lastCalc.days + " giorni - " + lastCalc.mc + " mc",
    "------------------------------------------------------------------------",
    padRight("Voce di spesa", 40) + padLeft("Q.ta", 8) + padLeft("Importo", 14) + padLeft("IVA", 8),
    "------------------------------------------------------------------------"
  ];

  lastCalc.rows.forEach((r) => {
    const label = toAsciiPdfText(r.label);
    const qty = toAsciiPdfText(r.qty);
    const amt = fmtEurAscii(r.amt);
    const iva = toAsciiPdfText(r.iva);
    lines.push(padRight(label, 40) + padLeft(qty, 8) + padLeft(amt, 14) + padLeft(iva, 8));
  });

  lines.push("------------------------------------------------------------------------");
  lines.push("Calcolo fattura acqua - Sistemi Salerno");

  let stream = "BT\n/F1 10 Tf\n42 785 Td\n15 TL\n";
  lines.forEach((line, idx) => {
    if (idx === 0) {
      stream += `/F1 13 Tf (${escapePdfString(line)}) Tj T* /F1 9 Tf\n`;
    } else {
      stream += `(${escapePdfString(line)}) Tj T*\n`;
    }
  });
  stream += "ET";

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj",
    `5 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj + "\n";
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const filename = `riepilogo-fattura-acqua-${lastCalc.currDate}.pdf`;
  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  showFeedback(`PDF riassuntivo generato (${filename}).`);
}

function initApp() {
  loadSavedParams();

  const inputIds = ["prevDate", "prevReading", "currDate", "currReading", "roundToEuro", "includePrevRounding", "includeAdminFee"];
  inputIds.forEach((id) => {
    const node = document.getElementById(id);
    if (node) {
      node.addEventListener("input", calculate);
      node.addEventListener("change", calculate);
    }
  });

  const chips = document.querySelectorAll(".chip-btn");
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const prevEl = document.getElementById("prevReading");
      const currEl = document.getElementById("currReading");
      if (prevEl && currEl) {
        const prevVal = Number(prevEl.value) || 0;
        currEl.value = prevVal + Number(chip.dataset.mc);
        calculate();
      }
    });
  });

  document.getElementById("saveParamsBtn").addEventListener("click", saveParams);
  document.getElementById("pdfBtn").addEventListener("click", generateSummaryPdf);
  document.getElementById("verifyBillBtn").addEventListener("click", loadReferenceBill);
  document.getElementById("resetParamsBtn").addEventListener("click", resetParams);

  calculate();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

let deferredPrompt;
const installBtn = document.getElementById("installBtn");
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (installBtn) installBtn.hidden = false;
});
if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.hidden = true;
  });
}

initApp();
