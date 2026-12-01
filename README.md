# Invoice Manager — Frontend v2

React + Vite + Tailwind CSS frontend for the Laravel **Invoice & Client
Management REST API**, rebuilt from scratch against the fixed backend
(`Laravel-Invoice-Manager-Backend-main`).

## Features

- **Auth** — register, 6-digit email OTP verification (with resend +
  60-second cooldown matching the backend's 1/min limiter), login with
  unverified-email redirect to the verification page, POST logout.
- **Dashboard** — client/invoice counts, total billed, collected and
  outstanding amounts, recent invoices.
- **Clients** — list with server-side search, create / edit / delete
  (with confirmation modal).
- **Invoices** — list with status filter pills + server-side search,
  detail view with status transitions and per-item deletion, and a
  create/edit form with dynamic line items and live totals.

Design: light warm-gray background, white cards, one primary color
(deep indigo), muted semantic status colors, Inter typography, sidebar
layout. Motion is plain CSS (page fade/slide, hover transitions, animated
toasts, modals, spinners, skeletons) and respects `prefers-reduced-motion`.
No gradients, no glassmorphism, no dark theme.

## Setup

```bash
npm install
cp .env.example .env   # adjust VITE_API_URL if the API is not on localhost:8000
npm run dev            # http://localhost:5173
```

The backend must be running, e.g.:

```bash
php artisan serve      # http://localhost:8000
```

## Build & deploy

```bash
npm run build          # outputs dist/
npm run preview        # local preview of the production build
```

Deploy `dist/` to any static host (Vercel, Netlify, …). Set the
`VITE_API_URL` environment variable to the deployed API base URL
(e.g. `https://api.example.com/api`) **before** building, and make sure
the backend's CORS config allows your frontend origin. Because routing
is client-side, configure the host to fall back to `index.html` for
unknown paths (SPA fallback).

## Backend contract notes (verified against the fixed backend code)

- **Auth**: `POST /register` → 201 `{ msg, data: user }`, OTP is a
  6-digit code valid 10 minutes. `POST /login` → `{ msg, token }`;
  wrong credentials → 401, unverified email → 403. Register/login are
  throttled to 5/min, verify-email 5/min, resend-code 1/min.
  **Logout is `POST /logout`** (it was GET in the previous version).
- **Pagination**: list endpoints use `simplePaginate(10)` and return
  `{ data, links: { first, last, prev, next }, meta }` — there is **no
  total count and no last page**. The UI uses Prev/Next buttons, and the
  dashboard walks all pages via `links.next` to compute aggregates.
- **Invoices**:
  - `InvoiceResource` has **no `client_id` field**; it embeds `client`
    and `items` only when loaded. Index/show/store load both; the
    **update response loads items but not client**, so the UI refetches
    the detail endpoint after an edit.
  - Item `price` / `total` are **strings with a currency suffix**
    (`"120.50 $"`) and must be parsed before display or editing.
  - The invoice total field is spelled **`total_ammount`** (backend
    typo, kept as-is). Totals are always computed server-side — the
    frontend never sends `total` or `total_ammount`.
  - Status values are clean enum strings: `draft`, `sent`, `paid`,
    `overdue` (the old `'paid '` trailing-space quirk is fixed).
  - Updating an invoice does **not** delete items omitted from the
    payload. Removed items are deleted through
    `DELETE /invoices/{invoiceId}/{itemId}`, which refuses (422) to
    remove the last remaining item and recalculates the total.
  - `client_id` is validated server-side to belong to the current user.
- **Clients**: `phone` / `address` are optional but must be strings when
  present — the UI omits them when blank. Deleting a client that still
  has invoices returns 422. The clients and invoices lists support
  server-side `?search=`; invoices also support `?status=`, `?from=`,
  `?to=` filters.
- **Errors**: validation failures return 422 with
  `{ message, errors: { field: [messages] } }`; business errors return
  `{ msg }` with the relevant status code. Both shapes are handled.
