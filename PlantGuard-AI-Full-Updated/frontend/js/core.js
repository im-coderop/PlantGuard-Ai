// Shared configuration, utilities and the backend API client.
// Plain globals (no modules) so index.html works when opened directly.
window.PG = window.PG || {};
const PG = window.PG;

// Same server serves the API and this page. When opened straight from disk, use the local backend.
PG.API_BASE = window.location.protocol === 'file:' ? 'http://localhost:5000' : '';
PG.DEMO_KEY = 'plantguard.pendingDemo';
PG.CONTEXT_KEY = 'plantguard.context';

PG.esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

PG.absoluteUrl = (path) => (path ? PG.API_BASE + path : null);

// The plant the user is discussing, kept for this browser tab.
PG.session = {
  get() {
    try { return JSON.parse(sessionStorage.getItem(PG.CONTEXT_KEY)) || null; } catch { return null; }
  },
  set(ctx) {
    sessionStorage.setItem(PG.CONTEXT_KEY, JSON.stringify({
      plant: ctx.plant, disease: ctx.disease, isHealthy: ctx.isHealthy, mode: ctx.mode, scanId: ctx.scanId,
    }));
  },
  clear() { sessionStorage.removeItem(PG.CONTEXT_KEY); },
};

async function request(method, path, { body, form, params } = {}) {
  let url = PG.API_BASE + '/api' + path;
  if (params) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
    if (qs.toString()) url += '?' + qs.toString();
  }
  const init = { method, headers: {} };
  if (form) {
    init.body = form;
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, init);
  } catch {
    const err = new Error('Network error');
    err.network = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.apiMessage = data.error;
    throw err;
  }
  return data;
}

PG.errorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err && err.network) return 'Cannot reach the server. Is it running?';
  return (err && err.apiMessage) || fallback;
};

PG.api = {
  analyze(file) {
    const form = new FormData();
    form.append('image', file);
    return request('POST', '/analyze', { form });
  },
  chat: (messages, context) => request('POST', '/chat', { body: { messages, context } }),
  report: (t) => request('POST', '/reports', { body: { plant: t.plant, disease: t.disease, isHealthy: !!t.isHealthy } }),
  listScans: (params) => request('GET', '/scans', { params }),
  getScan: (id) => request('GET', `/scans/${encodeURIComponent(id)}`),
  deleteScan: (id) => request('DELETE', `/scans/${encodeURIComponent(id)}`),
  clearScans: () => request('DELETE', '/scans'),
  dashboard: () => request('GET', '/dashboard'),
  library: () => request('GET', '/library'),
  libraryItem: (id) => request('GET', `/library/${encodeURIComponent(id)}`),
};
