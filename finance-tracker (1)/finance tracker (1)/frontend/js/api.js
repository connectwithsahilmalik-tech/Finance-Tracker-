/* ============================================================
   api.js — All backend API calls
   ============================================================ */

const API_BASE = 'http://localhost:8080/api';

function getToken() { return localStorage.getItem('ft_token'); }
function getUser()  { return JSON.parse(localStorage.getItem('ft_user') || 'null'); }

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getToken()}`
  };
}

async function request(method, path, body = null, extraHeaders = {}) {
  const opts = {
    method,
    headers: { ...authHeaders(), ...extraHeaders }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}`, opts);
  if (res.status === 401) {
    localStorage.clear();
    window.location.href = '/pages/login.html';
    return;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Something went wrong');
  }
  if (res.status === 204) return null;
  return res.json();
}

async function downloadFile(path, filename) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Auth ────────────────────────────────────────────────────
const Auth = {
  login:  (data) => request('POST', '/auth/login',  data),
  signup: (data) => request('POST', '/auth/signup', data),
  logout: () => { localStorage.clear(); window.location.href = '/pages/login.html'; }
};

// ── Transactions ────────────────────────────────────────────
const Transactions = {
  getAll:     (params = {}) => request('GET', '/transactions?' + new URLSearchParams(params)),
  create:     (data)        => request('POST', '/transactions', data),
  update:     (id, data)    => request('PUT', `/transactions/${id}`, data),
  delete:     (id)          => request('DELETE', `/transactions/${id}`),
  getSummary: ()            => request('GET', '/transactions/summary'),
  getBreakdown: (year, month, type = 'EXPENSE') =>
    request('GET', `/transactions/breakdown?year=${year}&month=${month}&type=${type}`),
  getTrends: (year, type = 'EXPENSE') =>
    request('GET', `/transactions/trends?year=${year}&type=${type}`),
  export: () => downloadFile('/transactions/export', 'transactions.csv')
};

// ── Categories ──────────────────────────────────────────────
const Categories = {
  getAll:    ()     => request('GET', '/categories'),
  getByType: (type) => request('GET', `/categories?type=${type}`)
};

// ── Budgets ─────────────────────────────────────────────────
const Budgets = {
  getByMonth:    (month, year) => request('GET', `/budgets?month=${month}&year=${year}`),
  createOrUpdate: (data)       => request('POST', '/budgets', data),
  delete:         (id)         => request('DELETE', `/budgets/${id}`)
};
