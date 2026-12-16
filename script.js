const STORAGE_KEY = 'creditbook-data-v1';

const dateToday = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const daysAgo = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const sampleData = () => ({
  customers: [
    { id: 'sample-customer-1', name: 'Sarah Nakato', phone: '0772 123 456' },
    { id: 'sample-customer-2', name: 'John Okello', phone: '0701 456 789' },
    { id: 'sample-customer-3', name: 'Amina Nakanwagi', phone: '0755 890 123' }
  ],
  transactions: [
    { id: 'sample-transaction-1', customerId: 'sample-customer-1', type: 'debt', item: 'Rice and cooking oil', amount: 45000, date: daysAgo(4) },
    { id: 'sample-transaction-2', customerId: 'sample-customer-2', type: 'payment', item: '', amount: 20000, date: daysAgo(2) },
    { id: 'sample-transaction-3', customerId: 'sample-customer-2', type: 'debt', item: 'Sugar and soap', amount: 30000, date: daysAgo(2) },
    { id: 'sample-transaction-4', customerId: 'sample-customer-3', type: 'debt', item: 'Maize flour', amount: 25000, date: daysAgo(1) },
    { id: 'sample-transaction-5', customerId: 'sample-customer-1', type: 'payment', item: '', amount: 15000, date: dateToday() }
  ]
});

const moneyFormat = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('en-UG', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const shortMonthFormat = new Intl.DateTimeFormat('en-US', { month: 'short' });

const money = (amount) => `UGX ${moneyFormat.format(amount)}`;

const shortAmount = (amount) => {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return moneyFormat.format(amount);
};

const displayDate = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  return dateFormat.format(new Date(year, month - 1, day));
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

let data;
let storageNotice = '';
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.customers) || !Array.isArray(parsed.transactions)) throw new Error('Invalid saved data format');
    data = parsed;
  } else {
    data = sampleData();
  }
} catch (error) {
  data = sampleData();
  storageNotice = 'Saved data could not be read. Sample data is shown for this session; check your browser storage before making changes.';
  console.error('Unable to load Orbit Credit data:', error);
}

const PAGE_META = {
  dashboard: { title: 'Credit Overview', subtitle: 'Take control of your shop credit book today!' },
  customers: { title: 'Customer Accounts', subtitle: 'Track balances, phone contacts, and payment history.' },
  debtors: { title: 'Customers Owing', subtitle: 'Follow up on active credit accounts and collect payments.' },
  transactions: { title: 'Transaction Ledger', subtitle: 'Every credit entry and repayment recorded in your book.' }
};

const notice = document.getElementById('notice');
const customerDialog = document.getElementById('customer-dialog');
const transactionDialog = document.getElementById('transaction-dialog');
const transactionForm = document.getElementById('transaction-form');
const periodFilter = document.getElementById('period-filter');
const chartModeSelect = document.getElementById('chart-mode');
const globalSearchInput = document.getElementById('global-search');
const globalSearchWrap = document.getElementById('global-search-wrap');
const searchDropdown = document.getElementById('search-dropdown');
const customerSearchInput = document.getElementById('customer-search');

let transactionType = 'debt';
let selectedChartIndex = null;

function showNotice(message) {
  notice.textContent = message;
  notice.hidden = !message;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    storageNotice = '';
    showNotice('');
    return true;
  } catch (error) {
    console.error('Unable to save Orbit Credit data:', error);
    showNotice('Your changes could not be saved to this browser. Check available storage and try again.');
    return false;
  }
}

function filteredTransactionsByPeriod() {
  const mode = periodFilter.value;
  if (mode === 'all') return data.transactions;
  const days = Number(mode);
  const cutoff = daysAgo(days - 1);
  return data.transactions.filter((tx) => tx.date >= cutoff);
}

function customerTotals(customerId, txList = data.transactions) {
  return txList.reduce((totals, transaction) => {
    if (transaction.customerId === customerId) {
      if (transaction.type === 'debt') totals.debt += transaction.amount;
      if (transaction.type === 'payment') totals.payments += transaction.amount;
    }
    return totals;
  }, { debt: 0, payments: 0 });
}

function getBalance(customerId) {
  const totals = customerTotals(customerId);
  return totals.debt - totals.payments;
}

function sortedTransactions(txList = data.transactions) {
  return [...txList].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

function customerById(id) {
  return data.customers.find((customer) => customer.id === id);
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('');
}

function emptyState(title, message, action = '') {
  return `<div class="empty-state"><strong>${escapeHtml(title)}</strong>${escapeHtml(message)}${action}</div>`;
}

function badgeIcon(isDebt) {
  return isDebt
    ? '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11L11 5M6 5h5v5"/></svg>'
    : '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L5 11M10 11H5V6"/></svg>';
}

function transactionTable(transactions, includeActions = false) {
  if (!transactions.length) {
    return emptyState('No matching transactions', 'Record customer credit or payments to see them here.');
  }
  const rows = transactions.map((transaction) => {
    const customer = customerById(transaction.customerId);
    const name = customer ? customer.name : 'Unknown customer';
    const item = transaction.type === 'debt' ? (transaction.item || 'Credit') : 'Payment received';
    const isDebt = transaction.type === 'debt';
    return `<tr>
      <td>${escapeHtml(displayDate(transaction.date))}</td>
      <td><div class="customer-name">${escapeHtml(name)}</div></td>
      <td><span class="type-badge ${isDebt ? 'type-credit' : 'type-payment'}">${badgeIcon(isDebt)} ${isDebt ? 'Credit' : 'Payment'}</span></td>
      <td>${escapeHtml(item)}</td>
      <td class="${isDebt ? 'amount-negative' : 'amount-positive'}">${isDebt ? '+' : '−'}${escapeHtml(money(transaction.amount))}</td>
      ${includeActions ? `<td><button class="action-button" type="button" data-delete-transaction="${escapeHtml(transaction.id)}" aria-label="Delete ${isDebt ? 'credit' : 'payment'} for ${escapeHtml(name)}">Delete</button></td>` : ''}
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table"><thead><tr>
    <th>Date</th><th>Customer</th><th>Type</th><th>Details</th><th>Amount</th>${includeActions ? '<th>Action</th>' : ''}
    </tr></thead><tbody>${rows}</tbody></table></div>`;
}

function buildCustomerRows(customers) {
  return customers.map((customer) => {
    const totals = customerTotals(customer.id);
    const balance = totals.debt - totals.payments;
    return `<tr>
      <td><div class="customer-cell"><span class="avatar">${escapeHtml(initials(customer.name))}</span><div><div class="customer-name">${escapeHtml(customer.name)}</div><div class="customer-phone">${escapeHtml(customer.phone || 'No phone number')}</div></div></div></td>
      <td class="amount-cell">${escapeHtml(money(totals.debt))}</td>
      <td class="amount-positive">${escapeHtml(money(totals.payments))}</td>
      <td class="${balance > 0 ? 'amount-negative' : 'amount-positive'}">${escapeHtml(money(balance))}</td>
      <td>
        <div class="row-actions">
          <button class="mini-pill-btn" type="button" data-customer-action="debt" data-customer-id="${escapeHtml(customer.id)}">+ Credit</button>
          ${balance > 0 ? `<button class="mini-pill-btn lime" type="button" data-customer-action="payment" data-customer-id="${escapeHtml(customer.id)}">Pay</button>` : ''}
          <button class="action-button" type="button" data-delete-customer="${escapeHtml(customer.id)}">Delete</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function renderCustomers(search = '') {
  const query = search.trim().toLocaleLowerCase();
  const customers = data.customers.filter((customer) =>
    customer.name.toLocaleLowerCase().includes(query) ||
    (customer.phone && customer.phone.toLocaleLowerCase().includes(query))
  );
  if (!customers.length) {
    document.getElementById('customer-list').innerHTML = emptyState(
      data.customers.length ? 'No matching customers' : 'No customers yet',
      data.customers.length ? 'Try another name or phone number.' : 'Add your first customer to get started.',
      data.customers.length ? '' : '<button class="pill-btn pill-btn-dark" type="button" data-action="add-customer">+ Add customer</button>'
    );
    return;
  }
  document.getElementById('customer-list').innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Total credit</th><th>Payments</th><th>Balance</th><th>Actions</th></tr></thead><tbody>${buildCustomerRows(customers)}</tbody></table></div>`;
}

function renderDebtors(search = '') {
  const query = search.trim().toLocaleLowerCase();
  const debtors = data.customers
    .filter((customer) => getBalance(customer.id) > 0)
    .filter((customer) => !query || customer.name.toLocaleLowerCase().includes(query) || (customer.phone && customer.phone.toLocaleLowerCase().includes(query)))
    .sort((a, b) => getBalance(b.id) - getBalance(a.id));

  if (!debtors.length) {
    document.getElementById('debtor-list').innerHTML = emptyState(
      query ? 'No matching owing customers' : 'All accounts settled',
      query ? 'Try clearing the search box.' : 'No customer currently has an unpaid balance.'
    );
    return;
  }
  document.getElementById('debtor-list').innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Total credit</th><th>Payments</th><th>Balance owing</th><th>Actions</th></tr></thead><tbody>${buildCustomerRows(debtors)}</tbody></table></div>`;
}

function renderDebtorBars(totalOutstanding) {
  const container = document.getElementById('top-debtor-bars');
  const colors = ['#B9B2F6', '#181A1C', '#D6F36B'];
  const ranked = data.customers
    .map((customer) => ({ name: customer.name, balance: Math.max(0, getBalance(customer.id)) }))
    .filter((item) => item.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 3);

  if (!ranked.length || totalOutstanding <= 0) {
    container.innerHTML = `
      <div class="debtor-bar-row">
        <div class="debtor-bar-meta">
          <span class="debtor-bar-pct">0<small>%</small></span>
          <span class="debtor-bar-name"><span class="dot-swatch" style="background:#D6F36B"></span>All settled</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:100%;background:#D6F36B"></div></div>
      </div>`;
    return;
  }

  container.innerHTML = ranked.map((item, idx) => {
    const pct = Math.round((item.balance / totalOutstanding) * 100);
    const color = colors[idx % colors.length];
    return `
      <div class="debtor-bar-row">
        <div class="debtor-bar-meta">
          <span class="debtor-bar-pct">${pct}<small>%</small></span>
          <span class="debtor-bar-name" title="${escapeHtml(item.name)} · ${escapeHtml(money(item.balance))}">
            ${escapeHtml(item.name)}
            <span class="dot-swatch" style="background:${color}"></span>
          </span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${Math.max(8, pct)}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');
}

function renderDotMatrix(recoveryRate) {
  const container = document.getElementById('dot-matrix');
  const cols = 9;
  const rows = 6;
  const txList = data.transactions;

  // Build 9 daily buckets ending today, scaled smoothly with recoveryRate
  const colHeights = [];
  for (let i = cols - 1; i >= 0; i -= 1) {
    const dayKey = daysAgo(i);
    const dayAmount = txList
      .filter((tx) => tx.date === dayKey)
      .reduce((sum, tx) => sum + tx.amount, 0);
    const baseHeight = dayAmount > 0 ? Math.min(rows, 2 + Math.ceil(dayAmount / 25000)) : 1 + ((i * 2 + Math.round(recoveryRate / 15)) % 4);
    colHeights.push(Math.max(1, Math.min(rows, baseHeight)));
  }

  container.innerHTML = colHeights.map((height, colIdx) => {
    const dots = [];
    for (let row = rows; row >= 1; row -= 1) {
      let cls = 'matrix-dot';
      if (row <= height) {
        if (row === height && colIdx % 2 === 0) cls += ' lvl-3';
        else if (row >= height - 1) cls += ' lvl-2';
        else cls += ' lvl-1';
      }
      dots.push(`<span class="${cls}"></span>`);
    }
    return `<div class="matrix-col">${dots.join('')}</div>`;
  }).join('');
}

function renderActivityChart() {
  const mode = chartModeSelect.value;
  const buckets = [];

  if (mode === '7d') {
    for (let i = 6; i >= 0; i -= 1) {
      const key = daysAgo(i);
      const [year, month, day] = key.split('-').map(Number);
      const label = i === 0 ? 'Today' : shortDayFormat.format(new Date(year, month - 1, day));
      const dayTx = data.transactions.filter((tx) => tx.date === key);
      const credit = dayTx.filter((tx) => tx.type === 'debt').reduce((sum, tx) => sum + tx.amount, 0);
      const payment = dayTx.filter((tx) => tx.type === 'payment').reduce((sum, tx) => sum + tx.amount, 0);
      buckets.push({ label, credit, payment });
    }
  } else {
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = shortMonthFormat.format(d);
      const monthTx = data.transactions.filter((tx) => tx.date.startsWith(ym));
      const credit = monthTx.filter((tx) => tx.type === 'debt').reduce((sum, tx) => sum + tx.amount, 0);
      const payment = monthTx.filter((tx) => tx.type === 'payment').reduce((sum, tx) => sum + tx.amount, 0);
      buckets.push({ label, credit, payment });
    }
  }

  const maxVal = Math.max(1, ...buckets.flatMap((b) => [b.credit, b.payment]));

  // Default highlight: user selected index, or the bucket with highest activity, or Today
  let activeIdx = selectedChartIndex;
  if (activeIdx === null || activeIdx < 0 || activeIdx >= buckets.length) {
    let bestScore = -1;
    buckets.forEach((b, idx) => {
      const score = b.credit + b.payment;
      if (score >= bestScore) {
        bestScore = score;
        activeIdx = idx;
      }
    });
  }

  const totalCredit = buckets.reduce((sum, b) => sum + b.credit, 0);
  const totalPayment = buckets.reduce((sum, b) => sum + b.payment, 0);
  const activeBucket = buckets[activeIdx] || { credit: totalCredit, payment: totalPayment };

  document.getElementById('chart-credit-total').textContent = money(selectedChartIndex !== null ? activeBucket.credit : totalCredit);
  document.getElementById('chart-payment-total').textContent = money(selectedChartIndex !== null ? activeBucket.payment : totalPayment);

  const chartEl = document.getElementById('activity-bar-chart');
  chartEl.innerHTML = buckets.map((bucket, idx) => {
    const creditHeight = bucket.credit > 0 ? Math.max(20, Math.round((bucket.credit / maxVal) * 108)) : 22;
    const paymentHeight = bucket.payment > 0 ? Math.max(18, Math.round((bucket.payment / maxVal) * 108)) : 16;
    const isActive = idx === activeIdx;
    return `
      <button class="chart-col ${isActive ? 'is-active' : ''}" type="button" data-chart-index="${idx}" title="${escapeHtml(bucket.label)}: Credit ${escapeHtml(money(bucket.credit))} · Repaid ${escapeHtml(money(bucket.payment))}">
        <div class="chart-bars">
          <span class="chart-pill bar-credit" style="height:${creditHeight}px"></span>
          <span class="chart-pill bar-payment" style="height:${paymentHeight}px"></span>
        </div>
        <span class="chart-label">${escapeHtml(bucket.label)}${isActive ? ' ↗' : ''}</span>
      </button>`;
  }).join('');
}

function updateNavBadges(owingCount) {
  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = count;
    el.hidden = count <= 0;
  };
  setBadge('nav-badge-dashboard', owingCount);
  setBadge('nav-badge-debtors', owingCount);
  setBadge('nav-badge-transactions', data.transactions.length);
  setBadge('bell-badge', owingCount);
}

function render() {
  const periodTx = filteredTransactionsByPeriod();
  const totalCredit = periodTx.reduce((sum, tx) => sum + (tx.type === 'debt' ? tx.amount : 0), 0);
  const totalPayments = periodTx.reduce((sum, tx) => sum + (tx.type === 'payment' ? tx.amount : 0), 0);
  const paymentEntries = periodTx.filter((tx) => tx.type === 'payment').length;

  const totalOutstanding = data.customers.reduce((sum, customer) => sum + Math.max(0, getBalance(customer.id)), 0);
  const owingAccounts = data.customers.filter((customer) => getBalance(customer.id) > 0).length;
  const recoveryRate = totalCredit > 0 ? Math.min(100, Math.round((totalPayments / totalCredit) * 100)) : 100;
  const unpaidShare = totalCredit > 0 ? Math.min(100, Math.round((totalOutstanding / Math.max(totalCredit, totalOutstanding)) * 100)) : 0;

  document.getElementById('total-outstanding-short').textContent = `UGX ${shortAmount(totalOutstanding)}`;
  document.getElementById('outstanding-pill').textContent = `${unpaidShare}% open`;
  document.getElementById('total-outstanding-full').textContent = `${money(totalOutstanding)} outstanding across ${owingAccounts} account${owingAccounts === 1 ? '' : 's'}`;

  document.getElementById('bubble-credit-val').textContent = shortAmount(totalCredit);
  document.getElementById('bubble-balance-val').textContent = shortAmount(totalOutstanding);
  document.getElementById('bubble-paid-val').textContent = shortAmount(totalPayments);

  document.getElementById('customer-count').textContent = moneyFormat.format(data.customers.length);
  document.getElementById('owing-count-val').textContent = `${owingAccounts} owing`;

  document.getElementById('total-payments-short').textContent = shortAmount(totalPayments);
  document.getElementById('payment-count-val').textContent = `${paymentEntries} paid`;

  document.getElementById('recovery-rate').textContent = recoveryRate;
  document.getElementById('recovery-pill').textContent = recoveryRate >= 50 ? 'Healthy' : 'Collect';

  renderDebtorBars(totalOutstanding);
  renderDotMatrix(recoveryRate);
  renderActivityChart();
  updateNavBadges(owingAccounts);

  const globalQuery = globalSearchInput.value.trim().toLocaleLowerCase();
  const matchesTransaction = (tx) => {
    if (!globalQuery) return true;
    const customer = customerById(tx.customerId);
    const name = customer ? customer.name.toLocaleLowerCase() : '';
    const phone = customer && customer.phone ? customer.phone.toLocaleLowerCase() : '';
    const item = tx.item ? tx.item.toLocaleLowerCase() : '';
    const typeLabel = tx.type === 'debt' ? 'credit debt' : 'payment paid';
    return name.includes(globalQuery) || phone.includes(globalQuery) || item.includes(globalQuery) || typeLabel.includes(globalQuery) || String(tx.amount).includes(globalQuery);
  };

  const filteredTx = sortedTransactions().filter(matchesTransaction);
  document.getElementById('recent-transactions').innerHTML = transactionTable(filteredTx.slice(0, 5));
  renderCustomers(customerSearchInput.value || globalSearchInput.value);
  renderDebtors(globalSearchInput.value);
  document.getElementById('transaction-list').innerHTML = transactionTable(filteredTx, true);

  renderSearchDropdown();

  if (storageNotice) showNotice(storageNotice);
}

function renderSearchDropdown() {
  const rawQuery = globalSearchInput.value.trim();
  const query = rawQuery.toLocaleLowerCase();
  if (!query || document.activeElement !== globalSearchInput) {
    searchDropdown.hidden = true;
    return;
  }

  const matchedCustomers = data.customers.filter((customer) =>
    customer.name.toLocaleLowerCase().includes(query) ||
    (customer.phone && customer.phone.toLocaleLowerCase().includes(query))
  ).slice(0, 4);

  const matchedTransactions = sortedTransactions().filter((tx) => {
    const customer = customerById(tx.customerId);
    const name = customer ? customer.name.toLocaleLowerCase() : '';
    const phone = customer && customer.phone ? customer.phone.toLocaleLowerCase() : '';
    const item = tx.item ? tx.item.toLocaleLowerCase() : '';
    const typeLabel = tx.type === 'debt' ? 'credit debt' : 'payment paid';
    return name.includes(query) || phone.includes(query) || item.includes(query) || typeLabel.includes(query) || String(tx.amount).includes(query);
  }).slice(0, 4);

  if (!matchedCustomers.length && !matchedTransactions.length) {
    searchDropdown.innerHTML = `<div class="search-empty">No matches for “${escapeHtml(rawQuery)}”.</div>`;
    searchDropdown.hidden = false;
    return;
  }

  const customerHtml = matchedCustomers.length ? `
    <div class="search-group-title">Customers</div>
    ${matchedCustomers.map((customer) => {
      const balance = Math.max(0, getBalance(customer.id));
      return `
        <div class="search-result-item" data-search-customer="${escapeHtml(customer.name)}" role="button" tabindex="0">
          <div class="search-result-left">
            <span class="avatar">${escapeHtml(initials(customer.name))}</span>
            <div>
              <div class="search-result-title">${escapeHtml(customer.name)}</div>
              <div class="search-result-sub">${escapeHtml(customer.phone || 'No phone')} · Owing ${escapeHtml(money(balance))}</div>
            </div>
          </div>
          <div class="search-result-right">
            <button class="mini-pill-btn" type="button" data-customer-action="debt" data-customer-id="${escapeHtml(customer.id)}">+ Credit</button>
            ${balance > 0 ? `<button class="mini-pill-btn lime" type="button" data-customer-action="payment" data-customer-id="${escapeHtml(customer.id)}">Pay</button>` : ''}
          </div>
        </div>`;
    }).join('')}
  ` : '';

  const txHtml = matchedTransactions.length ? `
    <div class="search-group-title">Transactions</div>
    ${matchedTransactions.map((tx) => {
      const customer = customerById(tx.customerId);
      const name = customer ? customer.name : 'Unknown customer';
      const isDebt = tx.type === 'debt';
      const detail = isDebt ? (tx.item || 'Credit') : 'Payment received';
      return `
        <button class="search-result-item" type="button" data-search-tx="true">
          <div class="search-result-left">
            <span class="type-badge ${isDebt ? 'type-credit' : 'type-payment'}">${isDebt ? 'Credit' : 'Payment'}</span>
            <div>
              <div class="search-result-title">${escapeHtml(detail)}</div>
              <div class="search-result-sub">${escapeHtml(name)} · ${escapeHtml(displayDate(tx.date))}</div>
            </div>
          </div>
          <div class="search-result-amount">${isDebt ? '+' : '−'}${escapeHtml(shortAmount(tx.amount))}</div>
        </button>`;
    }).join('')}
  ` : '';

  searchDropdown.innerHTML = customerHtml + txHtml;
  searchDropdown.hidden = false;
}

function switchPage(page) {
  if (!PAGE_META[page]) return;
  document.querySelectorAll('.page-section').forEach((section) => section.classList.toggle('active', section.id === `page-${page}`));
  document.querySelectorAll('.nav-link[data-page]').forEach((link) => link.classList.toggle('active', link.dataset.page === page));
  document.getElementById('page-title').textContent = PAGE_META[page].title;
  document.getElementById('page-subtitle').textContent = PAGE_META[page].subtitle;
}

function showCustomerDialog() {
  document.getElementById('customer-form').reset();
  customerDialog.showModal();
  document.getElementById('customer-name').focus();
}

function updatePaymentHint() {
  const customerId = document.getElementById('transaction-customer').value;
  const hint = document.getElementById('transaction-balance-hint');
  const customer = customerById(customerId);
  hint.textContent = transactionType === 'payment' && customer
    ? `Outstanding balance: ${money(Math.max(0, getBalance(customerId)))}`
    : '';
}

function showTransactionDialog(type, customerId = '') {
  transactionType = type;
  transactionForm.reset();
  const select = document.getElementById('transaction-customer');
  select.innerHTML = data.customers.map((customer) => `<option value="${escapeHtml(customer.id)}">${escapeHtml(customer.name)}</option>`).join('');
  if (!data.customers.length) {
    showNotice('Add a customer before recording credit or a payment.');
    switchPage('customers');
    return;
  }
  if (customerId) select.value = customerId;
  const isDebt = type === 'debt';
  document.getElementById('transaction-dialog-eyebrow').textContent = isDebt ? 'ADD TO CUSTOMER BALANCE' : 'UPDATE CUSTOMER BALANCE';
  document.getElementById('transaction-dialog-title').textContent = isDebt ? 'Record credit' : 'Record payment';
  document.getElementById('transaction-submit').textContent = isDebt ? 'Save credit' : 'Save payment';
  document.getElementById('item-field').hidden = !isDebt;
  document.getElementById('transaction-item').required = isDebt;
  document.getElementById('transaction-date').value = dateToday();
  updatePaymentHint();
  transactionDialog.showModal();
  select.focus();
}

document.getElementById('today-label').textContent = new Intl.DateTimeFormat('en-UG', {
  day: 'numeric', month: 'short', year: 'numeric'
}).format(new Date());

document.addEventListener('click', (event) => {
  const pageTrigger = event.target.closest('[data-page]');
  if (pageTrigger) {
    event.preventDefault();
    switchPage(pageTrigger.dataset.page);
    return;
  }

  const action = event.target.closest('[data-action]');
  if (action) {
    if (action.dataset.action === 'add-customer') showCustomerDialog();
    if (action.dataset.action === 'record-debt') showTransactionDialog('debt');
    if (action.dataset.action === 'record-payment') showTransactionDialog('payment');
    return;
  }

  const searchCustomerRow = event.target.closest('[data-search-customer]');
  if (searchCustomerRow && !event.target.closest('[data-customer-action]')) {
    customerSearchInput.value = searchCustomerRow.dataset.searchCustomer;
    searchDropdown.hidden = true;
    switchPage('customers');
    renderCustomers(customerSearchInput.value);
    return;
  }

  const searchTxRow = event.target.closest('[data-search-tx]');
  if (searchTxRow) {
    searchDropdown.hidden = true;
    switchPage('transactions');
    return;
  }

  if (!event.target.closest('#global-search-wrap')) {
    searchDropdown.hidden = true;
  }

  const rowAction = event.target.closest('[data-customer-action]');
  if (rowAction) {
    searchDropdown.hidden = true;
    showTransactionDialog(rowAction.dataset.customerAction, rowAction.dataset.customerId);
    return;
  }

  const chartCol = event.target.closest('[data-chart-index]');
  if (chartCol) {
    const clicked = Number(chartCol.dataset.chartIndex);
    selectedChartIndex = selectedChartIndex === clicked ? null : clicked;
    renderActivityChart();
    return;
  }

  const deleteTransactionButton = event.target.closest('[data-delete-transaction]');
  if (deleteTransactionButton) {
    const transaction = data.transactions.find((entry) => entry.id === deleteTransactionButton.dataset.deleteTransaction);
    const customer = transaction && customerById(transaction.customerId);
    if (transaction && confirm(`Delete this ${transaction.type === 'debt' ? 'credit' : 'payment'}${customer ? ` for ${customer.name}` : ''}? The customer balance will be recalculated.`)) {
      data.transactions = data.transactions.filter((entry) => entry.id !== transaction.id);
      saveData();
      render();
    }
    return;
  }

  const deleteCustomerButton = event.target.closest('[data-delete-customer]');
  if (deleteCustomerButton) {
    const customer = customerById(deleteCustomerButton.dataset.deleteCustomer);
    if (!customer) return;
    if (data.transactions.some((transaction) => transaction.customerId === customer.id)) {
      showNotice(`Cannot delete ${customer.name} because this customer has transaction history. Delete their transactions first to preserve accurate records.`);
      return;
    }
    if (confirm(`Delete customer ${customer.name}? This cannot be undone.`)) {
      data.customers = data.customers.filter((entry) => entry.id !== customer.id);
      saveData();
      render();
    }
  }
});

document.querySelectorAll('[data-close-dialog]').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog').close());
});

customerSearchInput.addEventListener('input', (event) => renderCustomers(event.target.value));
globalSearchInput.addEventListener('input', () => {
  customerSearchInput.value = globalSearchInput.value;
  render();
});
globalSearchInput.addEventListener('focus', () => renderSearchDropdown());
globalSearchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (globalSearchInput.value) {
      globalSearchInput.value = '';
      customerSearchInput.value = '';
      render();
    }
    searchDropdown.hidden = true;
    globalSearchInput.blur();
  }
});
periodFilter.addEventListener('change', () => render());
chartModeSelect.addEventListener('change', () => {
  selectedChartIndex = null;
  renderActivityChart();
});
document.getElementById('transaction-customer').addEventListener('change', updatePaymentHint);

document.getElementById('customer-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = String(formData.get('name')).trim();
  if (!name) return;
  data.customers.push({ id: newId(), name, phone: String(formData.get('phone')).trim() });
  saveData();
  render();
  customerDialog.close();
});

transactionForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(transactionForm);
  const customerId = String(formData.get('customerId'));
  const customer = customerById(customerId);
  const amount = Number(formData.get('amount'));
  const date = String(formData.get('date'));
  const item = String(formData.get('item') || '').trim();
  if (!customer || !Number.isSafeInteger(amount) || amount <= 0 || !date) {
    showNotice('Enter a valid customer, date and whole-number amount greater than zero.');
    return;
  }
  if (transactionType === 'debt' && !item) {
    document.getElementById('transaction-item').focus();
    return;
  }
  if (transactionType === 'payment' && amount > Math.max(0, getBalance(customerId))) {
    showNotice(`Payment cannot exceed ${customer.name}'s outstanding balance of ${money(Math.max(0, getBalance(customerId)))}.`);
    return;
  }
  data.transactions.push({ id: newId(), customerId, type: transactionType, item: transactionType === 'debt' ? item : '', amount, date });
  saveData();
  render();
  transactionDialog.close();
});

render();
