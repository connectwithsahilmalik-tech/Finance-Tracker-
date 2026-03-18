/* ============================================================
   dashboard.js — All dashboard logic
   ============================================================ */

// ── State ───────────────────────────────────────────────────
let allTransactions = [];
let categories      = [];
let pieChartInst, barChartInst, incomePieInst, expensePieInst, trendChartInst;
let searchTimer;

// ── Init ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  if (!requireAuth()) return;

  const user = getUser();
  if (user) {
    document.getElementById('userName').textContent  = user.name;
    document.getElementById('userEmail').textContent = user.email;
    document.getElementById('userAvatar').textContent = user.name[0].toUpperCase();
  }

  // Set defaults for date pickers
  const now = new Date();
  document.getElementById('txYear').value          = now.getFullYear();
  document.getElementById('txMonth').value         = now.getMonth() + 1;
  document.getElementById('budgetYear').value      = now.getFullYear();
  document.getElementById('budgetMonth').value     = now.getMonth() + 1;
  document.getElementById('budgetModalYear').value = now.getFullYear();
  document.getElementById('budgetModalMonth').value= now.getMonth() + 1;
  document.getElementById('analyticsYear').value   = now.getFullYear();
  document.getElementById('analyticsMonth').value  = now.getMonth() + 1;
  document.getElementById('txDate').value          = now.toISOString().split('T')[0];

  categories = await Categories.getAll().catch(() => []);
  loadCategoryOptions();
  loadBudgetCategoryOptions();

  await loadDashboard();
});

// ── Page Navigation ─────────────────────────────────────────
function showPage(name) {
  document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
  document.getElementById(`page-${name}`).classList.remove('hidden');

  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  event.currentTarget.classList.add('active');

  const titles = { dashboard: 'Dashboard', transactions: 'Transactions', budgets: 'Budgets', analytics: 'Analytics' };
  document.getElementById('pageTitle').textContent = titles[name] || 'Dashboard';

  if (name === 'transactions') loadTransactions();
  if (name === 'budgets')      loadBudgets();
  if (name === 'analytics')    loadAnalytics();
}

// ── Dashboard ───────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [summary, txList] = await Promise.all([
      Transactions.getSummary(),
      Transactions.getAll()
    ]);

    allTransactions = txList;

    document.getElementById('totalBalance').textContent = formatCurrency(summary.totalBalance);
    document.getElementById('totalIncome').textContent  = formatCurrency(summary.totalIncome);
    document.getElementById('totalExpense').textContent = formatCurrency(summary.totalExpense);
    document.getElementById('monthBalance').textContent = formatCurrency(summary.monthlyBalance);

    renderRecentTransactions(txList.slice(0, 8));
    await loadCharts();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function loadCharts() {
  const now   = new Date();
  const year  = now.getFullYear();
  const month = now.getMonth() + 1;

  const [breakdown, incomeTrend, expenseTrend] = await Promise.all([
    Transactions.getBreakdown(year, month, 'EXPENSE'),
    Transactions.getTrends(year, 'INCOME'),
    Transactions.getTrends(year, 'EXPENSE')
  ]);

  renderPieChart(breakdown);
  renderBarChart(incomeTrend, expenseTrend);
}

function renderPieChart(data) {
  const ctx = document.getElementById('pieChart').getContext('2d');
  if (pieChartInst) pieChartInst.destroy();

  const COLORS = ['#5b6af0','#10b981','#ef4444','#f59e0b','#8b5cf6','#06b6d4','#f97316','#ec4899','#14b8a6','#84cc16'];
  const labels = data.map(d => d[0]);
  const values = data.map(d => parseFloat(d[1]));

  pieChartInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: COLORS, borderWidth: 2, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--bg2') }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 12, font: { size: 12 }, color: chartDefaults().color } },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${formatCurrency(c.parsed)}` } }
      }
    }
  });
}

function renderBarChart(incomeData, expenseData) {
  const ctx = document.getElementById('barChart').getContext('2d');
  if (barChartInst) barChartInst.destroy();

  const months = Array.from({length: 12}, (_, i) => monthName(i + 1));
  const incomeArr  = Array(12).fill(0);
  const expenseArr = Array(12).fill(0);
  incomeData.forEach(([m, v]) => { incomeArr[m - 1] = parseFloat(v); });
  expenseData.forEach(([m, v]) => { expenseArr[m - 1] = parseFloat(v); });

  barChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        { label: 'Income',  data: incomeArr,  backgroundColor: 'rgba(16,185,129,0.7)', borderRadius: 6 },
        { label: 'Expense', data: expenseArr, backgroundColor: 'rgba(239,68,68,0.7)',  borderRadius: 6 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: chartDefaults().color } } },
      scales: {
        x: { grid: { color: chartDefaults().borderColor }, ticks: { color: chartDefaults().color } },
        y: { grid: { color: chartDefaults().borderColor }, ticks: { color: chartDefaults().color, callback: v => '₹' + v } }
      }
    }
  });
}

// ── Transactions ─────────────────────────────────────────────
async function loadTransactions() {
  const params  = {};
  const month   = document.getElementById('txMonth').value;
  const year    = document.getElementById('txYear').value;
  const search  = document.getElementById('searchInput').value;
  if (month && year) { params.month = month; params.year = year; }
  if (search) params.search = search;

  try {
    let txs = await Transactions.getAll(params);
    const typeFilter = document.getElementById('typeFilter').value;
    if (typeFilter) txs = txs.filter(t => t.type === typeFilter);
    allTransactions = txs;
    renderTxTable(txs);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function handleSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadTransactions, 400);
}

function renderRecentTransactions(txs) {
  const el = document.getElementById('recentTxList');
  if (!txs.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">💸</div><p>No transactions yet. Add your first one!</p></div>`;
    return;
  }
  el.innerHTML = `
    <div class="transactions-table">
      <div class="table-header"><div>Category</div><div>Date</div><div>Type</div><div>Amount</div><div></div></div>
      <div>${txs.map(txRowHTML).join('')}</div>
    </div>`;
}

function renderTxTable(txs) {
  const body = document.getElementById('txTableBody');
  if (!txs.length) {
    body.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>No transactions found.</p></div>`;
    return;
  }
  body.innerHTML = txs.map(txRowHTML).join('');
}

function txRowHTML(t) {
  const typeClass = t.type === 'INCOME' ? 'income' : 'expense';
  const sign      = t.type === 'INCOME' ? '+' : '-';
  return `
    <div class="table-row">
      <div class="tx-category">
        <div class="tx-cat-icon" style="background:${t.categoryColor}20">${t.categoryIcon}</div>
        <div>
          <div class="tx-cat-name">${t.categoryName}</div>
          <div class="tx-desc">${t.description || '—'}</div>
        </div>
      </div>
      <div class="tx-date">${formatDate(t.transactionDate)}</div>
      <div><span class="tx-type-badge ${typeClass}">${t.type}</span></div>
      <div class="tx-amount ${typeClass}">${sign}${formatCurrency(t.amount)}</div>
      <div class="tx-actions">
        <button class="btn-icon btn-sm" onclick="editTransaction(${JSON.stringify(t).replace(/"/g, '&quot;')})" title="Edit">✏️</button>
        <button class="btn-icon btn-sm btn-danger" onclick="deleteTransaction(${t.id})" title="Delete">🗑️</button>
      </div>
    </div>`;
}

// ── Transaction CRUD ─────────────────────────────────────────
function loadCategoryOptions() {
  const type = document.getElementById('txType').value;
  const sel  = document.getElementById('txCategory');
  const filtered = categories.filter(c => c.type === type);
  sel.innerHTML = filtered.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

async function submitTransaction() {
  const btn    = document.getElementById('txSubmitBtn');
  const editId = document.getElementById('txEditId').value;
  const payload = {
    type:            document.getElementById('txType').value,
    categoryId:      parseInt(document.getElementById('txCategory').value),
    amount:          parseFloat(document.getElementById('txAmount').value),
    transactionDate: document.getElementById('txDate').value,
    description:     document.getElementById('txDesc').value
  };

  if (!payload.amount || payload.amount <= 0) { showToast('Enter a valid amount', 'error'); return; }

  setLoading(btn, true);
  try {
    if (editId) {
      await Transactions.update(editId, payload);
      showToast('Transaction updated!', 'success');
    } else {
      await Transactions.create(payload);
      showToast('Transaction added!', 'success');
    }
    closeModal('txModal');
    clearTxForm();
    await loadDashboard();
    if (!document.getElementById('page-transactions').classList.contains('hidden')) loadTransactions();
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    setLoading(btn, false);
  }
}

function editTransaction(t) {
  document.getElementById('txEditId').value  = t.id;
  document.getElementById('txModalTitle').textContent = 'Edit Transaction';
  document.getElementById('txType').value    = t.type;
  loadCategoryOptions();
  // Find category id by name — set after options populated
  const catOpts = document.getElementById('txCategory').options;
  for (let i = 0; i < catOpts.length; i++) {
    if (catOpts[i].text.includes(t.categoryName)) { catOpts[i].selected = true; break; }
  }
  document.getElementById('txAmount').value = t.amount;
  document.getElementById('txDate').value   = t.transactionDate;
  document.getElementById('txDesc').value   = t.description || '';
  openModal('txModal');
}

async function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  try {
    await Transactions.delete(id);
    showToast('Transaction deleted', 'info');
    await loadDashboard();
    if (!document.getElementById('page-transactions').classList.contains('hidden')) loadTransactions();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function clearTxForm() {
  document.getElementById('txEditId').value  = '';
  document.getElementById('txModalTitle').textContent = 'Add Transaction';
  document.getElementById('txAmount').value  = '';
  document.getElementById('txDesc').value    = '';
  document.getElementById('txType').value    = 'EXPENSE';
  document.getElementById('txDate').value    = new Date().toISOString().split('T')[0];
  loadCategoryOptions();
}

// close modal resets form
document.querySelectorAll('[onclick="closeModal(\'txModal\')"]').forEach(btn => {
  btn.addEventListener('click', clearTxForm);
});

// ── Budgets ──────────────────────────────────────────────────
function loadBudgetCategoryOptions() {
  const sel = document.getElementById('budgetCategory');
  const expCats = categories.filter(c => c.type === 'EXPENSE');
  sel.innerHTML = expCats.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

async function loadBudgets() {
  const month = document.getElementById('budgetMonth').value;
  const year  = document.getElementById('budgetYear').value;
  try {
    const budgets = await Budgets.getByMonth(month, year);
    renderBudgets(budgets);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function renderBudgets(budgets) {
  const grid = document.getElementById('budgetsGrid');
  if (!budgets.length) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><p>No budgets set for this period.</p></div>`;
    return;
  }
  grid.innerHTML = budgets.map(b => {
    const pct   = Math.min(b.percentUsed, 100);
    const cls   = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'safe';
    const alert = pct >= 100
      ? `<span class="budget-alert over">⚠️ Over budget by ${formatCurrency(Math.abs(b.remaining))}</span>`
      : pct >= 80
      ? `<span class="budget-alert warn">⚡ ${(100 - pct).toFixed(0)}% remaining</span>`
      : '';
    return `
      <div class="budget-card">
        <div class="budget-header">
          <div class="budget-cat">
            <div class="budget-cat-icon" style="background:${b.categoryColor}20">${b.categoryIcon}</div>
            <div class="budget-cat-name">${b.categoryName}</div>
          </div>
          <button class="btn-icon btn-sm btn-danger" onclick="deleteBudget(${b.id})">🗑️</button>
        </div>
        <div class="budget-amounts">
          <span>Spent: <span class="spent">${formatCurrency(b.spentAmount)}</span></span>
          <span>Limit: ${formatCurrency(b.budgetAmount)}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill ${cls}" style="width:${pct}%"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:12px;color:var(--text2)">${pct.toFixed(1)}% used</span>
          ${alert}
        </div>
      </div>`;
  }).join('');
}

async function submitBudget() {
  const btn = document.getElementById('budgetSubmitBtn');
  const payload = {
    categoryId: parseInt(document.getElementById('budgetCategory').value),
    amount:     parseFloat(document.getElementById('budgetAmount').value),
    month:      parseInt(document.getElementById('budgetModalMonth').value),
    year:       parseInt(document.getElementById('budgetModalYear').value)
  };
  if (!payload.amount || payload.amount <= 0) { showToast('Enter a valid amount', 'error'); return; }

  setLoading(btn, true);
  try {
    await Budgets.createOrUpdate(payload);
    showToast('Budget saved!', 'success');
    closeModal('budgetModal');
    loadBudgets();
  } catch (e) {
    showToast(e.message, 'error');
  } finally {
    setLoading(btn, false);
  }
}

async function deleteBudget(id) {
  if (!confirm('Remove this budget?')) return;
  try {
    await Budgets.delete(id);
    showToast('Budget removed', 'info');
    loadBudgets();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ── Analytics ────────────────────────────────────────────────
async function loadAnalytics() {
  const year  = parseInt(document.getElementById('analyticsYear').value);
  const month = parseInt(document.getElementById('analyticsMonth').value);

  try {
    const [incBreakdown, expBreakdown, incomeTrend, expenseTrend] = await Promise.all([
      Transactions.getBreakdown(year, month, 'INCOME'),
      Transactions.getBreakdown(year, month, 'EXPENSE'),
      Transactions.getTrends(year, 'INCOME'),
      Transactions.getTrends(year, 'EXPENSE')
    ]);

    renderAnalyticsPie('incomePieChart', incBreakdown, incomePieInst, (inst) => { incomePieInst = inst; });
    renderAnalyticsPie('expensePieChart', expBreakdown, expensePieInst, (inst) => { expensePieInst = inst; });
    renderTrendChart(incomeTrend, expenseTrend);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function renderAnalyticsPie(canvasId, data, existing, setter) {
  const ctx = document.getElementById(canvasId).getContext('2d');
  if (existing) existing.destroy();
  const COLORS = ['#5b6af0','#10b981','#ef4444','#f59e0b','#8b5cf6','#06b6d4','#f97316','#ec4899','#14b8a6','#84cc16'];
  const inst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: data.map(d => d[0]),
      datasets: [{ data: data.map(d => parseFloat(d[1])), backgroundColor: COLORS, borderWidth: 2, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--bg2') }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 12, font: { size: 12 }, color: chartDefaults().color } },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${formatCurrency(c.parsed)}` } }
      }
    }
  });
  setter(inst);
}

function renderTrendChart(incomeData, expenseData) {
  const ctx = document.getElementById('trendChart').getContext('2d');
  if (trendChartInst) trendChartInst.destroy();

  const incomeArr  = Array(12).fill(0);
  const expenseArr = Array(12).fill(0);
  incomeData.forEach(([m, v]) => { incomeArr[m - 1] = parseFloat(v); });
  expenseData.forEach(([m, v]) => { expenseArr[m - 1] = parseFloat(v); });

  trendChartInst = new Chart(ctx, {
    type: 'line',
    data: {
      labels: Array.from({length: 12}, (_, i) => monthName(i + 1)),
      datasets: [
        { label: 'Income',  data: incomeArr,  borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.4, pointRadius: 4 },
        { label: 'Expense', data: expenseArr, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)',  fill: true, tension: 0.4, pointRadius: 4 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: chartDefaults().color } } },
      scales: {
        x: { grid: { color: chartDefaults().borderColor }, ticks: { color: chartDefaults().color } },
        y: { grid: { color: chartDefaults().borderColor }, ticks: { color: chartDefaults().color, callback: v => '₹' + v } }
      }
    }
  });
}
