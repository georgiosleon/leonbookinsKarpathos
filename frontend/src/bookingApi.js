import { formatDateForApi } from './bookingLogic.js';
import { defaultLanguage, languageStorageKey, resolveLanguage } from './localeConfig.js';

let csrfToken;
let redirectingToLogin = false;

export function isAuthRedirectError(error) {
  return error?.name === 'AuthRedirectError';
}

function authRedirectError() {
  const error = new Error('Authentication required.');
  error.name = 'AuthRedirectError';
  return error;
}

function extractErrorMessage(text, fallback) {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return fallback;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message.trim();
      if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error.trim();
    }
  } catch {
    // not JSON
  }
  return trimmed;
}

export async function request(url, options) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Accept-Language': selectedLanguage(),
      ...options?.headers,
    },
  });
  if (response.status === 401) {
    if (!redirectingToLogin && !window.location.pathname.startsWith('/login')) {
      redirectingToLogin = true;
      window.location.assign('/login');
    }
    throw authRedirectError();
  }
  if (response.status === 403) {
    const message = extractErrorMessage(await response.text(), 'You do not have permission to perform this action.');
    throw new Error(message);
  }
  if (!response.ok) {
    const message = extractErrorMessage(await response.text(), `Request failed (${response.status}).`);
    throw new Error(message);
  }
  return response;
}

function selectedLanguage() {
  try {
    return resolveLanguage(window.localStorage.getItem(languageStorageKey));
  } catch {
    return defaultLanguage;
  }
}

export async function csrfHeaders() {
  if (!csrfToken) {
    const response = await request('/api/v1/csrf');
    csrfToken = await response.json();
  }
  return { [csrfToken.headerName]: csrfToken.token };
}

export async function fetchBookings() {
  return (await request('/api/v1/booking/getAll')).json();
}

export async function fetchOptions() {
  return (await request('/api/v1/options')).json();
}

export async function fetchAssets() {
  return (await request('/api/v1/assets')).json();
}

export async function fetchAssetTypes() {
  return (await request('/api/v1/asset-types')).json();
}

export async function fetchAvailabilitySettings() {
  return (await request('/api/v1/settings/availability')).json();
}

export async function fetchCurrentUser() {
  return (await request('/api/v1/users/me')).json();
}

export async function fetchApplicationInfo() {
  return (await request('/api/v1/app-info')).json();
}

export async function createAsset(asset) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/assets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(asset),
  })).json();
}

export async function updateAsset(id, asset) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/assets/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(asset),
  })).json();
}

export async function updateAssetHousekeeping(id, housekeepingStatus) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/assets/${encodeURIComponent(id)}/housekeeping`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify({ housekeepingStatus }),
  })).json();
}

export async function deleteAsset(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/assets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { ...csrf },
  });
}

export async function saveBooking(booking) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/booking/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(booking),
  })).json();
}

export async function updateBooking(booking) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/booking/update', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(booking),
  })).json();
}

export async function deleteBooking(id) {
  const csrf = await csrfHeaders();
  await request('/api/v1/booking/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify({ id }),
  });
}

export async function logout() {
  const csrf = await csrfHeaders();
  await request('/logout', { method: 'POST', headers: csrf });
  csrfToken = undefined;
  window.location.assign('/login?logout');
}

export function bookingPdfUrl(startDate, endDate, language = 'en', type = 'rooms', filters = {}) {
  const query = new URLSearchParams({
    fromDate: formatDateForApi(startDate),
    toDate: formatDateForApi(endDate),
    lang: language,
    type,
  });
  if (filters.agency) query.set('agency', filters.agency);
  if (filters.customerTypeId) query.set('customerTypeId', filters.customerTypeId);
  if (filters.name) query.set('name', filters.name);
  if (filters.paymentStatus) query.set('paymentStatus', filters.paymentStatus);
  return `/api/v1/booking/export/pdf?${query}`;
}

export async function fetchCategories() { return (await request('/api/v1/categories')).json(); }
export async function createCategory(payload) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/categories', { method: 'POST', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload) })).json();
}
export async function updateCategory(id, payload) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/categories/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload) })).json();
}
export async function deleteCategory(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/categories/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...csrf } });
}

export async function fetchAttributeDefinitions() { return (await request('/api/v1/asset-attribute-definitions')).json(); }
export async function createAttributeDefinition(payload) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/asset-attribute-definitions', { method:'POST', headers:{'Content-Type':'application/json', ...csrf}, body: JSON.stringify(payload) })).json();
}
export async function updateAttributeDefinition(id, payload) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/asset-attribute-definitions/${encodeURIComponent(id)}`, { method:'PUT', headers:{'Content-Type':'application/json', ...csrf}, body: JSON.stringify(payload) })).json();
}
export async function deleteAttributeDefinition(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/asset-attribute-definitions/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...csrf } });
}

function crud(base) {
  return {
    list: async () => (await request(base)).json(),
    create: async (payload) => { const csrf = await csrfHeaders(); return (await request(base, { method:'POST', headers:{'Content-Type':'application/json', ...csrf}, body: JSON.stringify(payload) })).json(); },
    update: async (id, payload) => { const csrf = await csrfHeaders(); return (await request(`${base}/${encodeURIComponent(id)}`, { method:'PUT', headers:{'Content-Type':'application/json', ...csrf}, body: JSON.stringify(payload) })).json(); },
    remove: async (id) => { const csrf = await csrfHeaders(); await request(`${base}/${encodeURIComponent(id)}`, { method:'DELETE', headers:{...csrf} }); },
  };
}
const _agencies = crud('/api/v1/booking-agencies');
const _customerTypes = crud('/api/v1/customer-types');
const _guestCounts = crud('/api/v1/guest-count-options');
const _countries = crud('/api/v1/countries');
export const fetchBookingAgencies = () => _agencies.list();
export const createBookingAgency = (p) => _agencies.create(p);
export const updateBookingAgency = (id,p) => _agencies.update(id,p);
export const deleteBookingAgency = (id) => _agencies.remove(id);
export const fetchCustomerTypes = () => _customerTypes.list();
export const createCustomerType = (p) => _customerTypes.create(p);
export const updateCustomerType = (id,p) => _customerTypes.update(id,p);
export const deleteCustomerType = (id) => _customerTypes.remove(id);
export const fetchGuestCountOptions = () => _guestCounts.list();
export const createGuestCountOption = (p) => _guestCounts.create(p);
export const updateGuestCountOption = (id,p) => _guestCounts.update(id,p);
export const deleteGuestCountOption = (id) => _guestCounts.remove(id);
export const fetchCountries = () => _countries.list();
export const createCountry = (p) => _countries.create(p);
export const updateCountry = (id,p) => _countries.update(id,p);
export const deleteCountry = (id) => _countries.remove(id);

const _reportDefs = crud('/api/v1/report-definitions');
export const fetchReportDefinitions = () => _reportDefs.list();
export const createReportDefinition = (p) => _reportDefs.create(p);
export const updateReportDefinition = (id,p) => _reportDefs.update(id,p);
export const deleteReportDefinition = (id) => _reportDefs.remove(id);
export async function fetchEnabledReportDefinitions() { return (await request('/api/v1/report-definitions/enabled')).json(); }

export async function runReportDefinition(id, params = {}) {
  const qs = new URLSearchParams();
  for (const [k,v] of Object.entries(params)) { if (v != null && v !== '') qs.set(k, v); }
  return (await request(`/api/v1/reports/run/${encodeURIComponent(id)}?${qs.toString()}`)).json();
}
export function reportDefinitionPdfUrl(id, params = {}) {
  const qs = new URLSearchParams();
  for (const [k,v] of Object.entries(params)) { if (v != null && v !== '') qs.set(k, v); }
  return `/api/v1/reports/run/${encodeURIComponent(id)}/pdf?${qs.toString()}`;
}



export async function fetchFeeRules() {
  return (await request('/api/v1/fee-rules')).json();
}

export async function createFeeRule(payload) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/fee-rules', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload),
  })).json();
}

export async function updateFeeRule(id, payload) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/fee-rules/${encodeURIComponent(id)}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload),
  })).json();
}

export async function deleteFeeRule(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/fee-rules/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...csrf } });
}

export async function suggestFees(assetId, startDate, endDate, grossTotal, guests, netTotal) {
  const params = new URLSearchParams({ assetId, startDate, endDate });
  if (grossTotal !== undefined && grossTotal !== null && grossTotal !== '') params.set('grossTotal', String(grossTotal));
  if (guests !== undefined && guests !== null && guests !== '') params.set('guests', String(guests));
  if (netTotal !== undefined && netTotal !== null && netTotal !== '') params.set('netTotal', String(netTotal));
  return (await request(`/api/v1/fee-rules/suggest?${params.toString()}`)).json();
}

export async function fetchExpenses() { return (await request('/api/v1/expenses')).json(); }
export async function createExpense(payload) {
  const csrf = await csrfHeaders();
  return (await request('/api/v1/expenses', { method: 'POST', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload) })).json();
}
export async function updateExpense(id, payload) {
  const csrf = await csrfHeaders();
  return (await request(`/api/v1/expenses/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...csrf }, body: JSON.stringify(payload) })).json();
}
export async function deleteExpense(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/expenses/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { ...csrf } });
}

export async function fetchProfitReport(fromOrParams, to, assetId = '', assetType = '', groupBy = '') {
  const paramsObj = (fromOrParams && typeof fromOrParams === 'object' && !Array.isArray(fromOrParams))
    ? fromOrParams
    : { from: fromOrParams, to, assetId, assetType, groupBy };
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  return (await request(`/api/v1/financial-reports/profit?${q.toString()}`)).json();
}

export async function fetchStatutoryReport(link, month, assetId = '') {
  const q = new URLSearchParams({ month });
  if (assetId) q.set('assetId', assetId);
  return (await request(`${link.jsonPath}?${q}`)).json();
}

export async function statutoryPdfUrl(link, month, assetId = '') {
  const q = new URLSearchParams({ month });
  if (assetId) q.set('assetId', assetId);
  return `${link.pdfPath}?${q}`;
}

// Authenticated PDF download. Uses request() so 401/403 are handled consistently
// instead of showing a raw browser error in a new tab, and avoids popup blockers.
export async function downloadReportPdf(url, filename) {
  const response = await request(url);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
