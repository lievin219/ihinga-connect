# ihinga-connect

Web app for Ihinga, for farmers, buyers, drivers, input sellers, agronomists, government staff and administrators. It talks to the [Ihinga backend](https://github.com/lievin219/Ihinga-connect-Backend) API.

Built with React, TypeScript and Vite. It is designed for low-cost Android phones first:

- large touch targets
- a bottom navigation bar
- Kinyarwanda by default, with English available
- the app shell and recently viewed data stay available offline

## Requirements

- Node.js 20 or newer and npm
- The Ihinga backend running locally (by default on `http://localhost:3000`)

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` if you need to change the defaults.
3. Start the backend, then run `npm run dev` and open `http://localhost:5173`.

During development the Vite server proxies `/api` and `/uploads` to the backend, so no CORS setup is needed. For a deployed build, either serve the app from the same origin as the API, or set `VITE_API_URL` to the API's base URL and add the app's origin to the backend's `CORS_ORIGINS`.

The backend's `APP_BASE_URL` must point to this app. Email links for verification, password reset and invitations open `/verify-email`, `/reset-password` and `/accept-invitation` here.

## Scripts

- `npm run dev`: development server.
- `npm run build`: type-check and build into `dist/`.
- `npm run preview`: serve the built app.
- `npm test`: run the tests (Vitest and Testing Library; the API is mocked).
- `npm run typecheck`: type-check only.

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
