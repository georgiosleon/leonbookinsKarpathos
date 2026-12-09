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
  const response = await request('/api/v1/booking/getAll');
  return response.json();
}

export async function fetchResources() {
  const response = await request('/api/v1/rooms');
  return response.json();
}

export async function fetchCustomerTypes() {
  const response = await request('/api/v1/customer-types');
  return response.json();
}

export async function fetchAvailabilitySettings() {
  const response = await request('/api/v1/settings/availability');
  return response.json();
}

export async function fetchCurrentUser() {
  const response = await request('/api/v1/users/me');
  return response.json();
}

export async function fetchApplicationInfo() {
  const response = await request('/api/v1/app-info');
  return response.json();
}

export async function createResource(resource) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(resource),
  });
  return response.json();
}

export async function updateResource(id, resource) {
  const csrf = await csrfHeaders();
  const response = await request(`/api/v1/rooms/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(resource),
  });
  return response.json();
}

export async function updateRoomHousekeeping(id, housekeepingStatus) {
  const csrf = await csrfHeaders();
  const response = await request(`/api/v1/rooms/${id}/housekeeping`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify({ housekeepingStatus }),
  });
  return response.json();
}

export async function createCustomerType(payload) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/customer-types', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function updateCustomerType(id, payload) {
  const csrf = await csrfHeaders();
  const response = await request(`/api/v1/customer-types/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function deleteResource(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/rooms/${id}`, {
    method: 'DELETE',
    headers: { ...csrf },
  });
}

export async function deleteCustomerType(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/customer-types/${id}`, {
    method: 'DELETE',
    headers: { ...csrf },
  });
}

export async function saveBooking(booking) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/booking/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(booking),
  });
  return response.json();
}

export async function updateBooking(booking) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/booking/update', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(booking),
  });
  return response.json();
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

export async function fetchBookingAgencies() {
  const response = await request('/api/v1/booking-agencies');
  return response.json();
}

export async function createBookingAgency(payload) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/booking-agencies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function updateBookingAgency(id, payload) {
  const csrf = await csrfHeaders();
  const response = await request(`/api/v1/booking-agencies/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function deleteBookingAgency(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/booking-agencies/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: csrf,
  });
}

export async function fetchGuestCountOptions() {
  const response = await request('/api/v1/guest-count-options');
  return response.json();
}

export async function createGuestCountOption(payload) {
  const csrf = await csrfHeaders();
  const response = await request('/api/v1/guest-count-options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function updateGuestCountOption(id, payload) {
  const csrf = await csrfHeaders();
  const response = await request(`/api/v1/guest-count-options/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...csrf },
    body: JSON.stringify(payload),
  });
  return response.json();
}

export async function deleteGuestCountOption(id) {
  const csrf = await csrfHeaders();
  await request(`/api/v1/guest-count-options/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: csrf,
  });
}
