# MediMart — Medicines & Doctor Appointments

A React single-page application for a healthcare + e-commerce platform: browse and order
medicines, discover and book licensed doctors, manage appointments, and run an admin
back office — all backed by a Node/Express API and Firebase Authentication.

---

## Stack

| Concern | Technology |
|---------|------------|
| Framework | React 19 (Create React App) |
| Routing | React Router 7 |
| UI | MUI v7 (+ Emotion) — Bootstrap removed |
| Motion | Framer Motion 14 (`framer-motion`) |
| Forms | React Hook Form 7 + Zod 4 + `@hookform/resolvers` |
| HTTP | Axios 1 (centralised client with interceptors) |
| Auth | Firebase Authentication |
| Charts / Dates | `@mui/x-charts`, `@mui/x-date-pickers` (Day.js) |
| Documents | jsPDF + jspdf-autotable (invoices) |

---

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the environment

The app reads configuration from environment variables prefixed with `REACT_APP_`.

```bash
cp .env.example .env.local
```

`.env.local` is git-ignored. Fill in your values:

```dotenv
REACT_APP_API_BASE_URL=http://localhost:3001
REACT_APP_FIREBASE_API_KEY=...
REACT_APP_FIREBASE_AUTH_DOMAIN=...
REACT_APP_FIREBASE_PROJECT_ID=...
REACT_APP_FIREBASE_STORAGE_BUCKET=...
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=...
REACT_APP_FIREBASE_APP_ID=...
REACT_APP_FIREBASE_MEASUREMENT_ID=...
```

> `.env` is **not** tracked by git. If a secret was ever committed, rotate it —
> removing the file does not purge it from git history.

### 3. Run the app

```bash
npm start      # development server on http://localhost:3000
npm test       # Jest + React Testing Library
npm run build  # optimised production bundle in /build
```

The Express API is expected on `http://localhost:3001` by default.

---

## Project structure

```
src/
  components/
    ErrorBoundary.js        # catches render errors, shows a recoverable UI
    layout/
      Hero.js               # home hero + trust badges
      DashboardLayout.js    # collapsible SaaS-style sidebar (md+), drawer (xs/sm)
      MobileBottomNav.js    # fixed bottom navigation for phones
    motion/PageTransition.js# route-level animation wrapper
    ui/                     # TrustBadge, AvailabilityPill
  Context/
    AuthProvider.js         # Firebase auth state
    CartProvider.js         # single source of truth for cart state
  hooks/
    useAuth.js
    useReducedMotion.js     # honours prefers-reduced-motion
  services/
    api.js                  # Axios instance: token injection + 401/403/5xx handling
    endpoints.js            # every backend route in one place
    firebaseAuth.js         # shared Firebase app/auth singleton
    cart.js, payments.js    # domain helpers (unit tested)
  theme/
    index.js                # MUI v7 createTheme entry point
    palette.js typography.js breakpoints.js shadows.js components.js motion.js
  validation/schemas.js     # Zod schemas shared by forms
  Pages/                    # feature pages
```

---

## Architecture notes

### API layer

All network calls go through `src/services/api.js`:

- **Base URL** comes from `REACT_APP_API_BASE_URL` — no hardcoded hosts anywhere.
- **Request interceptor** attaches a bearer token. It prefers the backend session
  token, and falls back to a freshly fetched Firebase ID token
  (`auth.currentUser.getIdToken()`), so no static token is ever read from
  `localStorage`.
- **Response interceptor** clears the session on `401`, surfaces a permission
  message on `403`, and a friendly message on `5xx`.
- `getApiErrorMessage(error)` normalises any failure into user-safe copy.

Set `REACT_APP_AUTH_MODE` to control token selection:

| Value | Behaviour |
|-------|-----------|
| `auto` (default) | Backend session token when present, otherwise a fresh Firebase ID token |
| `session` | Always the backend session token issued by `POST /login` |
| `firebase` | Always a freshly fetched Firebase ID token (use once the backend validates Firebase tokens directly) |

### Design system

`src/theme/` defines the single visual source of truth: a clinical teal palette,
Plus Jakarta Sans (headings) + Inter (body), a radius/elevation scale and MUI v7
component overrides. Pages no longer define ad-hoc colours or gradients.

### Motion

All animations live in `src/theme/motion.js` and respect the user's
`prefers-reduced-motion` setting — transforms, staggering and shimmer are dropped
and only a simple opacity fade remains.

### Responsive strategy

| Breakpoint | Range | Layout |
|------------|-------|--------|
| `xs` | 0–599 | Single column, bottom navigation, 44px+ tap targets |
| `sm` | 600–959 | Single column, drawer navigation |
| `md` | 960–1279 | 3-column grids, permanent collapsible sidebar, sticky summaries |
| `lg` | 1280–1919 | 4-column grids, wider content |
| `xl` | 1920+ | Max-width containers, extra breathing room |

---

## Deployment

The build output in `build/` is a static SPA. Rewrite rules are pre-configured for
three providers — pick whichever you use:

| Provider | Config file |
|----------|-------------|
| Vercel | `vercel.json` |
| Netlify | `netlify.toml` |
| Firebase Hosting | `firebase.json` |

Each includes an SPA fallback (all routes → `index.html`) and baseline security
headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
`Permissions-Policy`).

Set `REACT_APP_API_BASE_URL` to your production API origin in the host's build
environment — no code change required.

---

## Scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Development server with hot reload |
| `npm test` | Unit tests (watch mode) |
| `npm run test:ci` | Unit tests, single run (for CI) |
| `npm run lint` | ESLint over `src/` |
| `npm run check:imports` | Verifies every relative import resolves with **exact path casing** — catches `hooks/` vs `Hooks/` bugs that pass on Windows but break Linux CI |
| `npm run build` | Production bundle |
| `npm run eject` | Escape CRA (one-way — avoid) |

> **Why `check:imports` matters:** macOS and Windows are case-insensitive by
> default, so `import './hooks/x'` resolves even when the directory on disk is
> `Hooks/`. Linux CI is case-sensitive and will fail the build. This script
> walks `src/`, resolves every relative import segment-by-segment with exact
> casing, and exits non-zero on a mismatch.
