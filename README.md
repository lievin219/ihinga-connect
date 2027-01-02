# ihinga-connect

Web app for Ihinga, for farmers, buyers, drivers, input sellers, agronomists, government staff and administrators. It talks to the [Ihinga backend](https://github.com/lievin219/Ihinga-connect-Backend) API.

Built with React, TypeScript and Vite. It is designed for low-cost Android phones first:

- large touch targets
- a bottom navigation bar
- Kinyarwanda by default, with English available
- the app shell and recently viewed data stay available offline

## Requirements

- Node.js 20.19 or newer, and npm
- The [Ihinga backend](https://github.com/lievin219/Ihinga-connect-Backend) with its PostgreSQL database

## Run it locally

The app and the API run in two terminals.

**Terminal 1: the API** (first time: `npm install`, set up `.env`, then `npm run db:migrate`)

```sh
cd ../backend
npm run dev        # API on http://localhost:3000, restarts when you change code
```

**Terminal 2: the app**

```sh
npm install        # first time only
npm start          # same as npm run dev
```

Open the address Vite prints, normally **http://localhost:5173**. If that port is taken by another project, Vite picks the next free one (5174, ...) and prints it.

When the app starts it checks the API and prints either `✓ Ihinga API reachable` or how to start it. While the API is down, requests get a clear "The Ihinga API is not running" message instead of a bare error.

**Test on your phone:** run `npm run dev:phone`, connect the phone to the same Wi-Fi and open the `Network:` address Vite prints.

**Registering locally without email:** set `EMAIL_TRANSPORT=log` in the backend's `.env`. Verification links are then printed in the API terminal instead of being emailed.

### Troubleshooting

- **"Found another Vite dev process for this project"**: a dev server is already running for this folder, in another terminal or in the background. Use that one, or stop it (Ctrl+C in its terminal) and start again.
- **Requests fail with 503**: the API is not running, or runs on another address. Start the backend, or set `VITE_DEV_API_TARGET` in `.env`.
- **Signed out right away**: the API restarted with a different `JWT_SECRET`, or the browser has a session from another database. Sign in again.

### Configuration

Copy `.env.example` to `.env` only to change the defaults:

- `VITE_DEV_API_TARGET`: where the dev server sends `/api` and `/uploads` (default `http://localhost:3000`).
- `VITE_API_URL`: the API's base URL for a deployed build. Leave empty to call `/api` on the same origin.

During development the Vite server proxies `/api` and `/uploads` to the backend, so no CORS setup is needed. For a deployed build, either serve the app from the same origin as the API, or set `VITE_API_URL` to the API's base URL and add the app's origin to the backend's `CORS_ORIGINS`.

The backend's `APP_BASE_URL` must point to this app. Email links for verification, password reset and invitations open `/verify-email`, `/reset-password` and `/accept-invitation` here.

## Scripts

| Command | What it does |
|---|---|
| `npm start` / `npm run dev` | Development server with live reload |
| `npm run dev:phone` | Development server reachable from other devices on your Wi-Fi |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the built app on http://localhost:4173 (uses the same API proxy) |
| `npm test` | Run the tests once (Vitest and Testing Library; the API is mocked) |
| `npm run test:watch` | Re-run tests as you change code |
| `npm run typecheck` | Type-check only |
| `npm run check` | Type-check, test and build: run before opening a pull request |

## Structure

- `src/api/client.ts`: API calls, session storage and error types.
- `src/auth`: sign-in state and route guards.
- `src/i18n`: translations. Each feature registers its own texts with `registerMessages`.
- `src/hooks/useApi.ts`: data loading. Successful GET responses are saved per account for offline use.
- `src/components`: layout and shared UI.
- `src/features/<feature>`: pages for each feature.
- `src/nav.ts`: menu entries per role.
- `public/sw.js`: service worker that keeps the app shell available offline (production builds only).

## Pages by role

- **Everyone:** harvest market (`/market`), market prices and SMS price alerts (`/market/alerts`, signed in), input prices (`/inputs`), product code check (`/verify`), farming advice (`/advice`).
- **Farmers:** listings, buyers' questions (`/inbox`), pest and disease warnings and reports (`/advice/pests`), group orders and payouts, input group orders, fields and SMS tips, questions to agronomists, cooperatives, farm record by season (`/farm`).
- **Buyers:** group orders with mobile money payment, questions to farmers about a listing (`/inbox`), produce requests, ratings and disputes. The farmer's phone number appears only after the buyer has paid for an order with that farmer.
- **Drivers:** driver profile and checks, transport jobs with pickup and delivery codes.
- **Input sellers:** shop profile, offers, group orders to prepare and hand over.
- **Agronomists:** question queue, pest and disease reports to confirm (`/advice/pests/queue`), advice articles and SMS tips.
- **Government staff:** fake product reports, subsidized prices, statistics (`/stats`).
- **Admins:** dashboard (`/admin`) with work queues and escrow, driver and seller checks, disputes and refunds, users and staff invitations, payments and payout retries, delivery hubs, a log of admin actions, and hiding listings from the listing page.

## Notes

- **Staying signed in:** access tokens last 15 minutes. The app renews them with the 30-day refresh token before they expire or after a `401`, one renewal at a time, and open tabs share the result. Signing out ends the refresh token on the server. The session is saved in `localStorage`, so it is lost if the browser data is cleared.
- **Kinyarwanda:** the texts are first drafts and need review by a Kinyarwanda content specialist.
- **Basic phones:** farmers without a smartphone use the backend's USSD and SMS channels; this app does not replace them.
- **Photos:** listings, pest reports, fake product reports and pickup or delivery confirmations can include a photo. The phone resizes it to at most 1600 pixels as JPEG before it is sent, to save data, and the API stores it. Photos from `/uploads/` are loaded from the API's address (`VITE_API_URL`).
