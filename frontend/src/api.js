const SESSION_KEY = 'kronos.session';
const API_BASE = '/api';

export class ApiError extends Error {
  constructor(status, error = {}) {
    super(error.message || 'Something went wrong.');
    this.name = 'ApiError';
    this.status = status;
    this.code = error.code || 'UNKNOWN_ERROR';
    this.message = error.message || 'Something went wrong.';
    this.details = Array.isArray(error.details) ? error.details : [];
  }
}

function token() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}').token; } catch { return null; }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('kronos.user');
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const authToken = token();
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const isSignInAttempt = path === '/auth/login' || path === '/auth/sso/mock';
  if (response.status === 401 && !isSignInAttempt) {
    clearSession();
    window.location.assign('/login');
    throw new ApiError(401, { code: 'UNAUTHENTICATED', message: 'Your session has expired.' });
  }
  const type = response.headers.get('content-type') || '';
  const body = type.includes('application/json') ? await response.json() : null;
  if (!response.ok) throw new ApiError(response.status, body?.error);
  return body?.data;
}

export function api(path, options = {}) {
  return request(path, options);
}

export function jsonApi(path, method, body) {
  return request(path, { method, body: JSON.stringify(body) });
}

export function multipartApi(path, formData, method = 'POST') {
  return request(path, { method, body: formData });
}

export async function download(path, fallbackName = 'download') {
  const authToken = token();
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
  const response = await fetch(`${API_BASE}${path}`, { headers });
  if (response.status === 401) {
    clearSession();
    window.location.assign('/login');
    throw new ApiError(401, { code: 'UNAUTHENTICATED', message: 'Your session has expired.' });
  }
  if (!response.ok) {
    let error;
    try { error = (await response.json()).error; } catch { error = null; }
    throw new ApiError(response.status, error);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const name = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export { SESSION_KEY };
