// API client for the Laravel Invoice Manager backend (v2 contract).
//
// Contract notes (verified against the fixed backend code):
// - Success bodies use "msg" everywhere now (invoice update included).
// - Login returns { msg, token }; unverified email -> 403; bad creds -> 401.
// - Logout is a POST endpoint (changed from GET in the previous version).
// - List endpoints use simplePaginate(10):
//   { data: [...], links: { first, last, prev, next }, meta: {...} }
//   There is NO total / last_page, so the UI paginates with Prev/Next and
//   computes dashboard aggregates by walking every page via links.next.
// - InvoiceResource has NO client_id field; it embeds `client` (when loaded)
//   and `items` (when loaded). The invoice UPDATE response loads items but
//   NOT client, so after editing we refetch the detail endpoint.
// - InvoiceItemsResource returns price/total as strings with a currency
//   suffix, e.g. "120.50 $" — parseMoney() strips that before display.
// - Invoice `total_ammount` (sic, backend spelling) is a plain number.
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null } = {}) {
    super(message);
    this.status = status;
    this.errors = errors; // Laravel 422 validation errors: { field: [messages] }
  }
}

export function getToken() {
  return localStorage.getItem('token');
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running?', { status: 0 });
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty / non-JSON body */
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/login')) localStorage.removeItem('token');
    const message =
      data?.msg || data?.message ||
      (res.status === 429 ? 'Too many requests. Please wait a moment and try again.' : `Request failed (${res.status})`);
    throw new ApiError(message, { status: res.status, errors: data?.errors || null });
  }
  return data;
}

// Fetch every page of a simplePaginate collection by following links.next,
// and return the full item array. Used for dashboard aggregates and the
// client dropdown (the backend exposes no "all" endpoint and no totals).
export async function fetchAll(path) {
  const items = [];
  let url = path;
  for (let page = 0; page < 200 && url; page++) {
    const res = await api(url);
    if (Array.isArray(res?.data)) items.push(...res.data);
    const next = res?.links?.next;
    url = next ? next.replace(API_URL, '') : null;
  }
  return items;
}
