// Real Estate Deal Analyzer logic
// Handles live calculations, validation, saving to localStorage, simple chart, and PDF export.

const inputs = {
  purchase: document.getElementById('purchase'),
  repairs: document.getElementById('repairs'),
  arv: document.getElementById('arv'),
  wholesale: document.getElementById('wholesale'),
  holding: document.getElementById('holding'),
  closing: document.getElementById('closing'),
};

const hints = {
  purchase: document.getElementById('purchaseHint'),
  repairs: document.getElementById('repairsHint'),
  arv: document.getElementById('arvHint'),
  wholesale: document.getElementById('wholesaleHint'),
  holding: document.getElementById('holdingHint'),
  closing: document.getElementById('closingHint'),
};

const outputs = {
  mao: document.getElementById('mao'),
  investorPrice: document.getElementById('investorPrice'),
  total: document.getElementById('total'),
  profit: document.getElementById('profit'),
  roi: document.getElementById('roi'),
  roiBadge: document.getElementById('roiBadge'),
};

const chartSegments = {
  purchase: document.getElementById('segmentPurchase'),
  repairs: document.getElementById('segmentRepairs'),
  holding: document.getElementById('segmentHolding'),
  closing: document.getElementById('segmentClosing'),
  profit: document.getElementById('segmentProfit'),
};

const savedBody = document.getElementById('savedBody');
const exportBtn = document.getElementById('exportBtn');
const saveBtn = document.getElementById('saveBtn');

// Utility: parse and validate numeric input. Returns 0 when invalid and shows a hint.
function parseValue(inputEl, hintEl) {
  const value = Number.parseFloat(inputEl.value);
  const wrap = inputEl.closest('.input-wrap');
  if (Number.isNaN(value) || value < 0) {
    hintEl.textContent = 'Enter a number ≥ 0';
    inputEl.classList.add('invalid');
    wrap?.classList.add('invalid');
    return 0;
  }
  hintEl.textContent = '';
  inputEl.classList.remove('invalid');
  wrap?.classList.remove('invalid');
  return value;
}

const formatCurrency = (num) =>
  num.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const formatPercent = (num) => `${num.toFixed(1)}%`;

function calculate() {
  const purchase = parseValue(inputs.purchase, hints.purchase);
  const repairs = parseValue(inputs.repairs, hints.repairs);
  const arv = parseValue(inputs.arv, hints.arv);
  const wholesale = parseValue(inputs.wholesale, hints.wholesale);
  const holding = parseValue(inputs.holding, hints.holding);
  const closing = parseValue(inputs.closing, hints.closing);

  // 70% rule: what an investor can pay and still hit target returns
  const investorPrice = Math.max(0, arv * 0.7 - repairs - holding - closing);
  // MAO for the seller accounts for the wholesaler's fee
  const mao = Math.max(0, investorPrice - wholesale);
  const totalInvestment = purchase + repairs + holding + closing + wholesale;
  const profit = arv - totalInvestment;
  const roi = totalInvestment > 0 ? (profit / totalInvestment) * 100 : 0;

  outputs.mao.textContent = formatCurrency(mao);
  outputs.investorPrice.textContent = formatCurrency(investorPrice);
  outputs.total.textContent = formatCurrency(totalInvestment);
  outputs.profit.textContent = formatCurrency(profit);
  outputs.roi.textContent = formatPercent(roi);
  outputs.roiBadge.textContent = formatPercent(roi);

  // Color feedback on ROI badge
  if (roi >= 20) {
    outputs.roiBadge.style.color = '#22c55e';
  } else if (roi >= 10) {
    outputs.roiBadge.style.color = '#fbbf24';
  } else {
    outputs.roiBadge.style.color = '#f87171';
  }

  updateChart({ purchase, repairs, holding, closing, profit, arv });
  return { purchase, repairs, arv, wholesale, holding, closing, investorPrice, mao, totalInvestment, profit, roi };
}

function updateChart({ purchase, repairs, holding, closing, profit, arv }) {
  const base = arv > 0 ? arv : purchase + repairs + holding + closing + Math.max(0, profit);
  const safeBase = base <= 0 ? 1 : base;
  const segments = [
    { el: chartSegments.purchase, raw: purchase, label: 'Purchase' },
    { el: chartSegments.repairs, raw: repairs, label: 'Repairs' },
    { el: chartSegments.holding, raw: holding, label: 'Holding' },
    { el: chartSegments.closing, raw: closing, label: 'Closing' },
    // Profit can be negative; clamp to 0 for width but show actual value in label.
    { el: chartSegments.profit, raw: profit, label: 'Profit' },
  ];

  segments.forEach((seg) => {
    const valueForWidth = Math.max(0, seg.raw);
    const percent = Math.max(5, Math.min(100, (valueForWidth / safeBase) * 100));
    const isNegative = seg.raw < 0;

    seg.el.style.setProperty('--pct', `${percent}%`);
    seg.el.classList.toggle('negative', isNegative);
    seg.el.innerHTML = `<span>${seg.label}</span><span class="amount">${formatCurrency(seg.raw)} (${percent.toFixed(1)}%)</span>`;
  });
}

// Save and load logic using localStorage for persistence
const STORAGE_KEY = 'dea_saved_deals_v1';

function loadSaved() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveDeals(deals) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deals));
}

function renderSaved() {
  const deals = loadSaved();
  savedBody.innerHTML = '';
  deals.forEach((deal, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${deal.label}</td>
      <td>${formatCurrency(deal.mao)}</td>
      <td>${formatCurrency(deal.profit)}</td>
      <td>${formatPercent(deal.roi)}</td>
      <td><button class="btn-link" data-index="${index}">Load</button></td>
    `;
    savedBody.appendChild(row);
  });
}

function saveCurrent() {
  const snapshot = calculate();
  const label = `Deal ${new Date().toLocaleDateString()} @ ${snapshot.investorPrice ? formatCurrency(snapshot.investorPrice) : 'draft'}`;
  const deals = loadSaved();
  deals.unshift({ label, ...snapshot });
  saveDeals(deals.slice(0, 20)); // keep last 20
  renderSaved();
}

function handleLoadClick(e) {
  if (e.target.matches('.btn-link')) {
    const deals = loadSaved();
    const deal = deals[Number(e.target.dataset.index)];
    if (!deal) return;
    inputs.purchase.value = deal.purchase;
    inputs.repairs.value = deal.repairs;
    inputs.arv.value = deal.arv;
    inputs.wholesale.value = deal.wholesale;
    inputs.holding.value = deal.holding;
    inputs.closing.value = deal.closing;
    calculate();
  }
}

// Wire up events
Object.values(inputs).forEach((input) => {
  input.addEventListener('input', calculate);
});

saveBtn.addEventListener('click', saveCurrent);
savedBody.addEventListener('click', handleLoadClick);
exportBtn.addEventListener('click', () => window.print());

// Seed with placeholder defaults for a quick start
inputs.purchase.value = 150000;
inputs.repairs.value = 35000;
inputs.arv.value = 250000;
inputs.wholesale.value = 10000;
inputs.holding.value = 8000;
inputs.closing.value = 6000;

renderSaved();
calculate();
