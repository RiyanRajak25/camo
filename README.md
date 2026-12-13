<p align="center">
  <img src="./assets/readme/hero.png" width="100%" alt="CaMo (CampusMobility) — Real-time ride-sharing PWA and native Android dispatch platform banner with official crest">
</p>

<p align="center">
  <img src="./assets/readme/typing-tagline.gif" width="840" alt="Dispatch · Carpool Share · WebRTC Audio · Native Android Wake">
</p>

<p align="center">
  <img src="./assets/readme/wave-header.gif" width="100%" alt="Emerald animated mobility pulse wave divider">
</p>

<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=000000" alt="React 19.0 badge"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.8 badge"></a>
  <a href="https://capacitorjs.com/"><img src="https://img.shields.io/badge/Capacitor-8.2_Android-53B9FF?style=for-the-badge&logo=capacitor&logoColor=000000" alt="Capacitor 8.2 Android badge"></a>
  <a href="https://expressjs.com/"><img src="https://img.shields.io/badge/Express-4.21-09090B?style=for-the-badge&logo=express&logoColor=white" alt="Express 4.21 API gateway badge"></a>
  <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Firestore_%2B_RTDB-FFCA28?style=for-the-badge&logo=firebase&logoColor=000000" alt="Firebase Firestore and RTDB badge"></a>
  <a href="https://upstash.com/"><img src="https://img.shields.io/badge/Upstash-Redis_Cache-FF4438?style=for-the-badge&logo=redis&logoColor=white" alt="Upstash Redis badge"></a>
</p>

<p align="center">
  <a href="#01--product-proof-live-screens--fleet"><b>Product Surfaces</b></a> ·
  <a href="#02--system-architecture--ride-lifecycle"><b>Architecture</b></a> ·
  <a href="#03--native-android-bridge--verification"><b>Native Bridge &amp; Checks</b></a> ·
  <a href="#04--quickstart-environments--deployment"><b>Quickstart &amp; APIs</b></a>
</p>

---

**CaMo (`CampusMobility`)** is a full-stack real-time ride-sharing platform created for campus and regional transit around Rashtriya Raksha University (`com.campusmobility.app`). It pairs a **React 19 + Vite PWA** and an **Android Capacitor 8 native wrapper** with an **Express API gateway (`server.ts`)**, **Firebase** (Auth, Firestore, Realtime Database, Cloud Messaging), and **Upstash Redis** caching.

Riders can book on-demand or scheduled trips (`Auto`, `Economy Cab`, `Premium Cab`), split fares on shared rides, share live public tracking tokens (`/track-trip/:shareToken`), place zero-Firestore P2P audio calls over WebRTC/RTDB, and trigger Twilio emergency alerts — while backgrounded Android drivers receive full wake-screen ride request and incoming call overlays via 11 custom native Java classes.

---

<a id="01--product-proof-live-screens--fleet"></a>
<p align="center">
  <img src="./assets/readme/section-01.svg" width="100%" alt="01 · Surfaces and Fleet — Product Proof, Live Screens and Fleet">
</p>

<p align="center">
  <img src="./assets/readme/showcase-wall.png" width="100%" alt="Live CaMo mobile PWA sign-in screen, /admin honeypot intrusion trap captures, and 3D vehicle fleet categories">
</p>

<p align="center">
  <img src="./assets/readme/bento-capabilities.svg" width="100%" alt="CaMo four-surface capabilities Bento card grid">
</p>

### Application Routes & Access Boundaries (`src/App.tsx`)

| Surface | Route(s) | Auth & Role Gate | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Sign-In & Onboarding** | `/login`, `/driver-onboarding` | Public -> Google OAuth / Capacitor Native Auth | Randomized typewriter headers, server-verified driver access code (`/api/verify-driver-code`), KYC uploads |
| **Rider Workspace** | `/`, `/active-trip`, `/ride-sharing`, `/map`, `/subscription` | Authenticated (`rider`) | Live fare estimates, SmartSlider booking, carpool seat joining, SuperUser Pro pass, Cashfree top-ups |
| **Driver Console** | `/`, `/scheduled-rides`, `/active-ride` | Authenticated (`driver`) | Online status toggle, incoming ride radar, OTP verification modal, scheduled queue, payout settlement |
| **Safety & Public Track** | `/track-trip/:shareToken`, `/support`, `/assistant`, `/privacy` | `/track-trip` Public · Rest Authenticated | Real-time GPS viewer (`driver_locations`), trusted contacts, Twilio SOS voice call trigger, Campus Assistant |
| **Operations Console** | `/management-console-v1-secure` | Authenticated (`admin`: `super_admin`, `operations`, `finance`, `support`) | 15 management sections including live fleet map, global SOS siren alarm, KYC approvals, refunds, and pricing |
| **Security Decoy Gate** | `/admin` | Public Honeypot | Simulates IP/browser fingerprinting terminal trap (`SECURITY PROTOCOL ALPHA-7`) for unauthorized `/admin` probes |

---

<a id="02--system-architecture--ride-lifecycle"></a>
<p align="center">
  <img src="./assets/readme/section-02.svg" width="100%" alt="02 · Architecture — Cloud Proxy, Data Mesh and Ride Lifecycle">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/arch-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/arch-light.svg">
    <img src="./assets/readme/arch-light.svg" width="100%" alt="CaMo distributed system architecture diagram linking web PWA, Android APK, Express proxy, Firestore, RTDB, Upstash Redis, and external cloud APIs">
  </picture>
</p>

### Ride Dispatch, Verification & Escalation State Flow

Every ride traverses explicit Firestore status transitions (`searching`, `scheduled`, `accepted`, `arrived`, `started`, `in_progress`, `completed`, `cancelled`, `expired`), backed by background cron sweeps in `server.ts` (30-minute scheduled reminders, 60-minute expiration, and 6-hour stale-driver cleanup):

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/ride-flow-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/ride-flow-light.svg">
    <img src="./assets/readme/ride-flow-light.svg" width="100%" alt="CaMo ride lifecycle state flow diagram">
  </picture>
</p>

<p align="center">
  <img src="./assets/readme/tech-stack.svg" width="100%" alt="CaMo 16-module engineering stack with offline vector brand icons">
</p>

<details>
<summary><b>Firestore Blueprint Schemas &amp; Zero-Firestore RTDB Call Signaling Paths</b></summary>

- **Cloud Firestore (`firebase-blueprint.json` + GPS isolation):**
  - `/users/{userId}` — Rider/driver/admin profiles, RBAC (`super_admin`, `operations`, `finance`, `support`), wallet balance, FCM tokens (`fcmToken`, `fcmTokenNative`, `fcmTokenPlatform`), and trusted emergency contacts
  - `/drivers/{driverId}` — Vehicle metadata, online state (`online` / `offline` / `busy`), license/Aadhar/RC verification status, UPI ID, rating, and earnings
  - `/rides/{rideId}` — Full trip record (`pickup`, `dropoff`, `fare`, `nightSurcharge`, `isShared`, `availableSeats`, `rideOTP`, `shareToken`, `paymentMethod`, `payoutStatus`, `sosTriggered`)
  - `/driver_locations/{driverId}` — Isolated GPS coordinate stream queried by `/track-trip/:shareToken` to avoid triggering full driver profile reads
  - `/vehicle_categories/{categoryId}`, `/system_config/{configId}`, `/support_tickets/{ticketId}`, `/audit_logs/{logId}`, `/notifications/{notificationId}`, `/rideFeedbacks/{feedbackId}`
- **Firebase Realtime Database (`src/services/rtdbService.ts`) — WebRTC Audio Path:**
  - `/calls/{callId}`, `/calls/{callId}/offer`, `/calls/{callId}/answer`
  - `/calls/{callId}/offerCandidates/{pushId}`, `/calls/{callId}/answerCandidates/{pushId}`
  - `/userCallInbox/{receiverId}/{callId}` (instant incoming call ringing detection without Firestore snapshot overhead)

</details>

---

<a id="03--native-android-bridge--verification"></a>
<p align="center">
  <img src="./assets/readme/section-03.svg" width="100%" alt="03 · Verification and Code — Native Bridge, Footprint and API Surface">
</p>

### Verified Codebase Footprint & Native Android Bridge

Below is the exact distribution of implemented modules and endpoints across `src/`, `server.ts`, `android/`, and `firebase-blueprint.json`:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/footprint-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/footprint-light.svg">
    <img src="./assets/readme/footprint-light.svg" width="100%" alt="CaMo verified module and Express REST endpoint count chart">
  </picture>
</p>

On Android, backgrounded or locked driver devices receive **high-priority data-only FCM payloads** (`ttl: 120s`, localized via Gemini/translation before dispatch). The native layer intercepts those payloads via `RideRequestMessagingService.java` and launches custom system overlays through `RideOverlayPlugin`:

<p align="center">
  <img src="./assets/readme/native-bridge.png" width="100%" alt="Syntax-highlighted TypeScript RideOverlayPlugin Capacitor bridge interface from src/services/overlayService.ts lines 8 to 33">
</p>

<details>
<summary><b>Native Android Java Components (11 Custom Classes)</b></summary>

Implemented under `android/app/src/main/java/com/campusmobility/app/`:

| Component | Purpose |
| :--- | :--- |
| `MainActivity.java` | Capacitor host activity registering custom native plugins |
| `RideOverlayPlugin.java` | JS <-> Android bridge for `SYSTEM_ALERT_WINDOW`, battery exemptions, and background location checks |
| `OverlayService.java` / `OverlayWakeActivity.java` | Lock-screen/heads-up incoming ride card (`overlay_ride_request.xml`) with Accept/Reject actions |
| `CallOverlayPlugin.java` / `IncomingCallService.java` / `IncomingCallActivity.java` | Full-screen native incoming call alert (`overlay_incoming_call.xml`) triggered by high-priority data FCM |
| `KeepOnlineService.java` / `BootReceiver.java` | Persistent foreground driver availability service with boot-time recovery |
| `RideRequestMessagingService.java` | Custom FCM `FirebaseMessagingService` routing data messages directly to overlays |
| `AudioRoutingPlugin.java` | Native earpiece/speakerphone audio switching for WebRTC voice calls |

</details>

### Live TypeScript & Production Bundle Verification (`npm run lint` + `npx vite build`)

Recorded live in PowerShell (`tsc --noEmit` exits `0`, followed by full Vite production chunk compilation):

<p align="center">
  <img src="./assets/readme/lint-demo.gif" width="100%" alt="Live VHS terminal recording verifying npm run lint zero errors and Vite production bundle build">
</p>

<details>
<summary><b>Express Backend API Surface (26 Authenticated &amp; Utility Routes in <code>server.ts</code>)</b></summary>

| Category | Method &amp; Path | Auth / Protection | Responsibility |
| :--- | :--- | :--- | :--- |
| **Dispatch** | `POST /api/ride/request` | Firebase ID Token + `apiLimiter` | Matches online drivers by category (`candidateDrivers`), creates ride doc, supports scheduling |
| | `POST /api/ride/accept` · `/api/ride/cancel` | Firebase ID Token + `apiLimiter` | Atomic acceptance guard, rider/driver cancellation state transitions |
| | `GET /api/drivers/online` | Firebase ID Token + `pollLimiter` | Lists active drivers for radar & fleet map views |
| | `POST /api/verify-driver-code` | `driverCodeLimiter` | Server-side verification of `DRIVER_ACCESS_CODE` before role upgrade |
| | `POST /api/upgrade-to-driver` · `/api/onboard-driver` | Firebase ID Token + `apiLimiter` | Upgrades user role and writes driver onboarding record |
| | `POST /api/get-participant-phone` | Firebase ID Token + `phoneLookupLimiter` | Verified participant-only phone lookup for direct calls |
| **Payments** | `POST /api/payment/create-order` · `/api/payment/verify` | Firebase ID Token + `apiLimiter` | Cashfree PG v2 wallet/ride order creation and verification |
| | `POST /api/payment/pay-dues` · `/api/payment/confirm-dues` | Firebase ID Token + `apiLimiter` | Outstanding platform dues settlement |
| | `POST /api/payout/driver` · `GET /api/payout/status/:transferId` | Firebase ID Token + `apiLimiter` | Cashfree Payouts v2 beneficiary & transfer lifecycle |
| | `POST /api/create-payment-intent` | Firebase ID Token | Payment intent helper |
| **Maps &amp; Cache** | `GET /api/map/autosuggest` | Firebase ID Token + `mapLimiter` | Ola Maps Places autocomplete biased to Gujarat -> Nominatim OSM fallback (`120s` cache) |
| | `GET /api/map/route` | Firebase ID Token + `mapLimiter` | Ola Maps directions -> OSRM dual server fallback, cached in Upstash Redis (`86400s` TTL) |
| | `GET /api/map/distance_matrix` | Firebase ID Token + `mapLimiter` | Route distance/duration lookup with fallback calculation |
| | `GET /api/vehicle-categories` · `POST .../invalidate` | Public Read · Auth Invalidate | Active vehicle category definitions with Redis invalidation |
| **Alerts &amp; Media** | `POST /api/send-ride-request-overlay` · `/api/send-call-overlay` · `/api/send-notification` | Firebase ID Token + `notificationLimiter` | High-priority data FCM delivery + server translation into driver's preferred language |
| | `POST /api/sos-call` | Firebase ID Token + `sosLimiter` | Triggers automated Twilio TwiML voice alert with live coordinates and ride ID |
| | `GET /api/turn-credentials` | Firebase ID Token | Metered TURN ICE servers cached for `43200s` with Google STUN fallback |
| | `GET /api/config/cloudinary` · `POST /api/upload/cloudinary` | Firebase ID Token | Authenticated KYC document upload proxy |
| | `GET /api/health` | Public | Server readiness & health verification |

</details>

---

<a id="04--quickstart-environments--deployment"></a>
<p align="center">
  <img src="./assets/readme/section-04.svg" width="100%" alt="04 · Getting Started — Local Stack, Environment and Mobile Builds">
</p>

### 1. Prerequisites

- **Node.js `18+`** & **npm**
- **Firebase Project** (Auth, Firestore, Realtime Database, FCM) + Admin service account
- **Android Studio / Gradle SDK** (only required for native Android APK builds via Capacitor)

### 2. Install & Run Locally

```bash
git clone https://github.com/RiyanRajak25/camo.git
cd camo
npm install
npm --prefix functions install   # optional: Cloud Functions dependencies
```

Create a local `.env` (never commit `.env` or service account files) and configure the required runtime variables, then start the unified Express + Vite middleware server on **`http://localhost:3000`** (`PORT` defaults to `3000`):

```bash
npm run lint     # tsc --noEmit verification
npm run dev      # Express server.ts + Vite HMR on :3000
```

<details>
<summary><b>Environment Variables Checklist (Names Verified in Source — Keep Secrets Out of Git)</b></summary>

| Scope | Variable Names | Purpose |
| :--- | :--- | :--- |
| **Firebase &amp; Cache** | `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, `FIREBASE_RTDB_URL`, `FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_VAPID_KEY` | Firebase Admin init (falls back from local `firebase-service-account.json` / `firebase-applet-config.json`), RTDB URL, web push |
| **Redis** | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared caching for `/api/map/route`, `/api/map/autosuggest`, `/api/turn-credentials`, and vehicle categories |
| **Maps &amp; AI** | `OLA_MAPS_API_KEY`, `GEMINI_API_KEY`, `VITE_API_URL`, `DRIVER_ACCESS_CODE` | Ola Maps proxy auth, server translation, Capacitor production API target (`https://campusmobility.live`), driver access gate |
| **Cashfree PG &amp; Payouts** | `CASHFREE_ENV`, `VITE_CASHFREE_ENV`, `CASHFREE_APP_ID`, `VITE_CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_PAYOUT_APP_ID`, `CASHFREE_PAYOUT_SECRET_KEY`, `CASHFREE_MOCK` | Order creation, refund/dues confirmation, driver beneficiary transfers (`SANDBOX` / `PRODUCTION` / mock switch) |
| **Voice, SOS &amp; Media** | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_PHONE`, `TWILIO_TO_PHONE`, `METERED_DOMAIN`, `METERED_SECRET_KEY`, `CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `VITE_CLOUDINARY_UPLOAD_PRESET` | Automated Twilio SOS dispatch calls, Metered TURN WebRTC relay credentials, Cloudinary KYC media proxy |

</details>

### 3. Build, Android Capacitor & Deploy Scripts (`package.json`)

| Script | Command | Target |
| :--- | :--- | :--- |
| **Development** | `npm run dev` | Starts `tsx server.ts` with Vite HMR on `PORT` (`3000`) |
| **Typecheck** | `npm run lint` | Runs strict `tsc --noEmit` across the frontend and config |
| **Production Build** | `npm run build` | Compiles React 19 + Workbox PWA (`dist/`) with `terser` non-error console stripping |
| **Production Server** | `npm start` | Serves built `dist/` and Express APIs (`NODE_ENV=production tsx server.ts`) |
| **Android Sync / Build** | `npm run android:sync` · `npm run android:build` | Builds web bundle, syncs Capacitor assets, and runs `gradlew assembleDebug` |
| **Cloudflare Pages** | `npm run pages:deploy` | Builds `dist/` and deploys to Cloudflare Pages project `campusmobility` |

### 4. Repository Structure

```text
camo/
├── server.ts                  # Express gateway (26 /api/* routes, crons, Cashfree, Twilio SOS, map proxy)
├── capacitor.config.ts        # Android/iOS Capacitor config (com.campusmobility.app)
├── firebase-blueprint.json    # Formal schema definitions for 9 core Firestore collections
├── vite.config.ts             # Vite 6 + Tailwind v4 + Workbox PWA build pipeline
├── firestore.rules            # Firestore RBAC and participant security rules
├── database.rules.json        # Firebase RTDB signaling access rules
├── functions/                 # Firebase Cloud Functions (Node 18 TypeScript workspace)
├── android/                   # Capacitor Android shell + 11 native Java services & overlay layouts
├── public/                    # Vehicle renders, CaMo SVG crest, notification sound, service worker
└── src/
    ├── App.tsx                # Router, role-based guards, theme context & 6 state providers
    ├── components/
    │   ├── auth/              # Login conic-glass UI, typewriter headers, phone prompt
    │   ├── rider/             # RiderHome, ActiveTrip, RideSharing, TrackTripView, SuperUserPass
    │   ├── driver/            # DriverDashboard, IncomingRequests, OTP modal, scheduled queue
    │   ├── admin/             # AdminAuthGate (/admin trap) + 15-section SecureManagementConsole
    │   └── shared/            # Leaflet Map, CallOverlay, CampusAssistant, Wallet, SplashScreen
    ├── plugins/               # Capacitor AudioRouting plugin bridge
    └── services/              # mapService, overlayService, webrtcService, rtdbService, api, notifications
```

> **Security Hygiene Note:** Before committing or pushing changes, confirm `.env*`, `firebase-service-account.json`, `google-services.json`, `firebase-applet-config.json`, `audit.json`, and scratch archives remain ignored or untracked so private keys and credentials stay off public git history.

---

<p align="center">
  <sub><b>CaMo · CampusMobility</b> — Engineered with React 19, TypeScript, Express, Firebase, Upstash Redis &amp; Capacitor Android.</sub>
</p>
