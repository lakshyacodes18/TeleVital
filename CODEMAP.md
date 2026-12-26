# TeleVital Code Map

## What TeleVital is
TeleVital is a secure tele-referral web platform prototype connecting rural primary health centres (PHCs) with specialist doctors.
Health workers record patient details, vitals, red flags, and urgency (Critical, Urgent, or Routine) to request specialist advice.
Specialists review an anonymised waiting queue, accept a case to see full identity details, and send advice with optional follow-up.
Administrators manage staff accounts, invitations, and one-time password reset links without seeing any patient or referral data.
Built as a full-stack learning project with Node, Express, MongoDB, Socket.IO, React, TypeScript, and Tailwind CSS.

## 1. Repo root and docs
- `.gitignore`: Lists untracked files and folders (like `node_modules`, `.env`, `dist`) that Git should ignore.
- `AGENTS.md`: Rules for the AI coding assistant on scope, plain code, Tailwind, and testing.
- `README.md`: Short two-line overview pointing to `Backend/` and `Frontend/`.
- `docs/TELEVITAL-CONTEXT.md.md`: Full project context, decisions, deployment notes, and checklist for new chat sessions.

## 2. Backend (`Backend/`)
### Root and config
- `Backend/.env.example`: Template showing required environment variable names without any real secrets.
- `Backend/package.json`: Backend dependencies, Node engine requirement, and `dev`, `start`, and `test` scripts.
- `Backend/package-lock.json`: Exact locked versions of all Backend npm packages.
- `Backend/server.js`: Validates startup env, connects to MongoDB, attaches Socket.IO, and starts the HTTP server.
- `Backend/src/app.js`: Configures Express security, CORS, cookies, API routes, optional static frontend serving, and error handling.
- `Backend/src/config/env.js`: Normalizes `FRONTEND_URL`, parses `TRUST_PROXY`, and checks required env vars and `Frontend/dist` at startup.
- `Backend/src/db/db.js`: Connects Mongoose to `MONGODB_URI` and exits cleanly if the database fails.

### Routes (`Backend/src/routes/`)
- `Backend/src/routes/auth.routes.js`: Maps login, logout, profile, forgot-password, and reset-password endpoints with rate limiters.
- `Backend/src/routes/invite.routes.js`: Maps public invite verification and acceptance endpoints under `inviteLimiter`.
- `Backend/src/routes/patient.routes.js`: Maps hospital-scoped patient create, list, view, and update routes for doctors and paramedics.
- `Backend/src/routes/consultation.routes.js`: Maps referral create, queues, accept, cancel, complete, follow-up, and detail endpoints by role.
- `Backend/src/routes/search.routes.js`: Maps `GET /api/search` for doctors and paramedics with `searchLimiter`.
- `Backend/src/routes/notification.routes.js`: Maps notification list and mark-as-read routes for signed-in users.
- `Backend/src/routes/admin.routes.js`: Maps admin-only user status, reset-link, and invite routes under `adminLimiter`.
- `Backend/src/routes/dashboard.routes.js`: Unmounted doctor and paramedic dashboard summary routes kept until their pages exist.
- `Backend/src/routes/audit.routes.js`: Unmounted audit log viewer route kept until a scoped admin page exists.
- `Backend/src/routes/analytics.routes.js`: Unmounted doctor analytics route kept until its page exists.

### Controllers (`Backend/src/controllers/`)
- `Backend/src/controllers/auth.controller.js`: Handles login, httpOnly cookie issuing, logout, profile fetch, and password reset.
- `Backend/src/controllers/invite.controller.js`: Validates invite tokens and atomically creates user accounts on invite acceptance.
- `Backend/src/controllers/patient.controller.js`: Creates, lists, reads, and updates hospital-scoped patients with validation and audit logging.
- `Backend/src/controllers/consultation.controller.js`: Runs the referral lifecycle: create, queues, accept, cancel, complete, follow-up, and detail access.
- `Backend/src/controllers/search.controller.js`: Runs hospital-scoped search and logs only result counts to the audit trail.
- `Backend/src/controllers/notification.controller.js`: Fetches user notifications and marks a notification as read.
- `Backend/src/controllers/admin.controller.js`: Lists staff, toggles active status, issues reset links, and creates or revokes invites.
- `Backend/src/controllers/dashboard.controller.js`: Computes waiting, active, and completed counts for the unmounted dashboard routes.
- `Backend/src/controllers/audit.controller.js`: Returns paginated audit logs for the unmounted audit route.
- `Backend/src/controllers/analytics.controller.js`: Returns analytics summary data for the unmounted analytics route.

### Middlewares (`Backend/src/middlewares/`)
- `Backend/src/middlewares/auth.middleware.js`: Verifies the JWT cookie, checks `isActive` and `passwordChangedAt`, and sets `req.user`.
- `Backend/src/middlewares/role.middleware.js`: Checks `req.user.role` against allowed roles and returns 403 on mismatch.
- `Backend/src/middlewares/rateLimit.middleware.js`: Defines in-memory rate limiters for login, password reset, invites, search, and admin routes.

### Models (`Backend/src/models/`)
- `Backend/src/models/user.model.js`: Mongoose schema for staff accounts (name, email, hashed password, role, hospital, active/reset fields).
- `Backend/src/models/invite.model.js`: Mongoose schema for hashed single-use staff invites with 7-day expiry and revocation tracking.
- `Backend/src/models/patient.model.js`: Mongoose schema for patient demographics, medical history, consent fields, and hospital boundary.
- `Backend/src/models/consultation.model.js`: Mongoose schema for referrals, vitals, priority, status, specialist advice, and follow-up outcomes.
- `Backend/src/models/notification.model.js`: Mongoose schema for user alerts linked to consultations and read state.
- `Backend/src/models/audit.model.js`: Mongoose schema recording security and clinical actions without patient names or note text.

### Services (`Backend/src/services/`)
- `Backend/src/services/audit.service.js`: Safely writes audit log entries without crashing requests if logging fails.
- `Backend/src/services/notification.service.js`: Saves notifications and emits live `newNotification` socket events to the recipient's room.
- `Backend/src/services/search.service.js`: Searches patients and consultations scoped to the caller's hospital without leaking medical history.
- `Backend/src/services/email.service.js`: Nodemailer helper for sending emails when SMTP environment variables are configured.
- `Backend/src/services/analytics.service.js`: Aggregates consultation counts for the unmounted analytics endpoint.

### Socket (`Backend/src/socket/`)
- `Backend/src/socket/socket.js`: Sets up Socket.IO, joins `user:<id>` and `doctors` rooms, and provides `disconnectUser`.
- `Backend/src/socket/socketAuth.js`: Authenticates Socket.IO handshakes from the JWT cookie, checking `isActive` and `passwordChangedAt`.

### Utils (`Backend/src/utils/`)
- `Backend/src/utils/passwordPolicy.js`: Enforces non-blank passwords of at least 8 characters and at most 72 UTF-8 bytes.
- `Backend/src/utils/patientValidation.js`: Validates patient fields, phone digits, blood group, ABHA, and consent inputs.
- `Backend/src/utils/referralValidation.js`: Validates referral symptoms, vitals bounds, red flags, priority, advice, and follow-up dates.

### Scripts (`Backend/scripts/`)
- `Backend/scripts/createInvite.js`: CLI script to generate a 7-day invite link for paramedic, doctor, or admin.
- `Backend/scripts/lowercaseEmails.js`: One-off script to normalize existing user emails to lowercase after checking for collisions.
- `Backend/scripts/migratePriority.js`: One-off script migrating legacy Low/Medium/High priorities to Routine/Urgent.

### Tests (`Backend/tests/` and `Backend/tests/helpers/`)
- `Backend/tests/README.md`: Explains local MongoDB `televital_test` requirements and how to run `npm test`.
- `Backend/tests/helpers/testEnv.js`: Sets test env vars and refuses to run unless using a local `*_test` database.
- `Backend/tests/helpers/server.js`: Starts an isolated test HTTP server and provides `TestClient` with cookie handling.
- `Backend/tests/helpers/seed.js`: Seeds fictional nurses, doctors, admins, patients, and referrals for automated test suites.
- `Backend/tests/access.test.js`: Tests authentication, hospital isolation, role boundaries, consent rules, and atomic referral transitions.
- `Backend/tests/admin.test.js`: Tests admin routes, non-admin blocking, deactivation rules, reset links, invites, and audit logs.
- `Backend/tests/adminlimit.test.js`: Verifies `adminLimiter` returns 429 after 60 admin requests in a minute.
- `Backend/tests/foundation.test.js`: Tests password policy, `passwordChangedAt` session invalidation, `socketAuth`, and `disconnectUser`.
- `Backend/tests/inactive.test.js`: Verifies deactivated accounts are blocked from login, protected HTTP routes, and Socket.IO.
- `Backend/tests/ratelimit.test.js`: Verifies `loginLimiter` blocks after 10 failed attempts while ignoring successful logins.

## 3. Frontend (`Frontend/`)
### Root, config, and public assets
- `Frontend/.gitignore`: Ignores `node_modules`, `dist`, and local editor/env files in `Frontend/`.
- `Frontend/.oxlintrc.json`: Linter configuration for checking TypeScript and React code quality.
- `Frontend/package.json`: Frontend dependencies (React, Router, Tailwind, Socket.IO client) and `dev`, `lint`, `build` scripts.
- `Frontend/package-lock.json`: Exact locked versions of all Frontend npm packages.
- `Frontend/README.md`: Default Vite + React + TypeScript template README.
- `Frontend/tsconfig.json`: Root TypeScript project references file pointing to app and node configs.
- `Frontend/tsconfig.app.json`: TypeScript compiler options for browser source files in `Frontend/src/`.
- `Frontend/tsconfig.node.json`: TypeScript compiler options for Vite configuration files.
- `Frontend/vite.config.ts`: Configures React, Tailwind, and `/api` + `/socket.io` dev proxies to `localhost:3000`.
- `Frontend/index.html`: HTML shell loading Google Fonts (`Inter`, `Fraunces`, `Hanken Grotesk`, `Newsreader`) and `#root`.
- `Frontend/public/favicon.svg`: Browser tab icon for TeleVital.
- `Frontend/public/icons.svg`: SVG icon sprite sheet in `public/`.
- `Frontend/public/images/*`: Five illustrative JPEG photos (`hero`, `anm`, `medical-officer`, `specialist`, `district-officer`) for `WelcomePage`.

### Source root (`Frontend/src/`)
- `Frontend/src/main.tsx`: Mounts the React app inside `StrictMode` and `BrowserRouter`.
- `Frontend/src/App.tsx`: Defines public and role-guarded routes (`HealthWorkerRoute`, `DoctorRoute`, `AdminRoute`), `AuthProvider`, and `AlertsProvider`.
- `Frontend/src/index.css`: Loads Tailwind v4 and defines the `@theme` colour palette and typography tokens.

### Pages (`Frontend/src/pages/`)
- `Frontend/src/pages/WelcomePage.tsx`: Public landing page with hero, how-it-works, people, and FAQ sections.
- `Frontend/src/pages/LoginPage.tsx`: Public login page that redirects already signed-in users to their workspace.
- `Frontend/src/pages/JoinPage.tsx`: Public invitation onboarding page hosting `JoinForm`.
- `Frontend/src/pages/ResetPasswordPage.tsx`: Public password reset page validating a one-time reset token from the URL.
- `Frontend/src/pages/AppHomePage.tsx`: Signed-in entry route rendering `HealthWorkerHome` or redirecting doctors and admins.
- `Frontend/src/pages/HealthWorkerHome.tsx`: Health worker home screen with quick links and workspace overview tiles.
- `Frontend/src/pages/PatientsPage.tsx`: Hospital-scoped patient list with live search for health workers.
- `Frontend/src/pages/RegisterPatientPage.tsx`: Page wrapping `PatientForm` to register a new patient.
- `Frontend/src/pages/PatientProfilePage.tsx`: Shows a patient's profile, consent details, and inline edit mode.
- `Frontend/src/pages/NewReferralPage.tsx`: Page hosting the 5-step `ReferralForm`, optionally preselecting `?patient=id`.
- `Frontend/src/pages/CasesPage.tsx`: Health worker referral list filtered by Active, Completed, or Cancelled.
- `Frontend/src/pages/CaseDetailPage.tsx`: Full referral view for health workers with Waiting-only cancel action and advice display.
- `Frontend/src/pages/FollowUpsPage.tsx`: Lists Open and Done follow-ups with Overdue badges and `FollowUpOutcomeForm`.
- `Frontend/src/pages/AlertsPage.tsx`: Live notification feed for health workers with mark-as-read and case navigation.
- `Frontend/src/pages/QueuePage.tsx`: Specialist queue (Waiting, My active, Completed) updated live via `useNewReferralEvents`.
- `Frontend/src/pages/SpecialistCasePage.tsx`: Specialist case view showing minimised details before accept and full details + `AdviceForm` after.
- `Frontend/src/pages/AdminStaffPage.tsx`: Admin staff directory with active/inactive toggles and one-time password reset link generation.
- `Frontend/src/pages/AdminInvitesPage.tsx`: Admin invite manager to create, copy, filter, and revoke staff invitations.
- `Frontend/src/pages/NotFoundPage.tsx`: Public 404 page with navigation back to the welcome page.

### Public & shared components (`Frontend/src/components/`)
- `Frontend/src/components/Container.tsx`: Centres page content with consistent `max-w-7xl` horizontal padding.
- `Frontend/src/components/ErrorBoundary.tsx`: React error boundary showing a safe fallback message without stack traces.
- `Frontend/src/components/FaqItem.tsx`: Accessible accordion item for expanding and collapsing FAQ answers.
- `Frontend/src/components/Footer.tsx`: Public site footer with brand logo and section links.
- `Frontend/src/components/HowItWorksSection.tsx`: Public section pairing numbered referral steps with `ReferralWheel`.
- `Frontend/src/components/JoinForm.tsx`: Verifies an invite token and submits name, phone, and password to join.
- `Frontend/src/components/LoginForm.tsx`: Email/password login form with client validation and double-submit protection.
- `Frontend/src/components/Logo.tsx`: Renders the `TeleVital` wordmark in Fraunces + sans-serif.
- `Frontend/src/components/NavDropdown.tsx`: Accessible dropdown menu for the public top navigation bar.
- `Frontend/src/components/ReferralWheel.tsx`: Circular visual diagram of the referral loop on the welcome page.
- `Frontend/src/components/TopBar.tsx`: Public sticky header with dropdowns and mobile navigation drawer.

### Workspace components (`Frontend/src/components/app/`)
- `Frontend/src/components/app/AppShell.tsx`: Signed-in layout with sidebar, mobile bottom nav, user badge, `AlertBell`, and `OfflineBanner`.
- `Frontend/src/components/app/AlertBell.tsx`: Header bell link showing unread notification count for health workers.
- `Frontend/src/components/app/OfflineBanner.tsx`: Listens to browser online/offline events and warns when connectivity drops.
- `Frontend/src/components/app/UrgencyBadge.tsx`: Displays Critical, Urgent, or Routine with matching icon, word, and theme colour.
- `Frontend/src/components/app/PatientForm.tsx`: Create/edit patient form with validation and consent recording.
- `Frontend/src/components/app/ReferralForm.tsx`: Manages 5-step referral state, validation, and submission.
- `Frontend/src/components/app/ReferralSteps.tsx`: Individual step UIs (Patient, Symptoms, Vitals, Urgency, Review) for `ReferralForm`.
- `Frontend/src/components/app/AdviceForm.tsx`: Specialist form to submit diagnosis, prescription, notes, and optional follow-up request.
- `Frontend/src/components/app/FollowUpOutcomeForm.tsx`: Health worker form to record a one-time follow-up outcome and note.

### Auth, alerts, hooks, data, and lib (`Frontend/src/`)
- `Frontend/src/auth/AuthContext.tsx`: Restores cookie session on load, tracks auth status, and handles sign-in/sign-out.
- `Frontend/src/auth/ProtectedRoute.tsx`: Blocks unauthenticated access to private routes and redirects to `/login`.
- `Frontend/src/alerts/AlertsContext.tsx`: Loads health worker notifications and listens to `newNotification` over Socket.IO.
- `Frontend/src/hooks/useNewReferralEvents.ts`: Connects Socket.IO for doctors and listens to live `newReferral` events.
- `Frontend/src/hooks/usePageTitle.ts`: Updates `document.title` with generic page titles (never patient names).
- `Frontend/src/lib/dates.ts`: Local `YYYY-MM-DD` date formatting, validation, and overdue comparison helpers.
- `Frontend/src/data/auth.ts`: Auth API calls (`login`, `logout`, `profile`, `resetPassword`) and role home-path helper.
- `Frontend/src/data/admin.ts`: Admin API calls for listing/toggling users, reset links, and managing invites.
- `Frontend/src/data/invites.ts`: Public API calls to check an invite token and accept an invitation.
- `Frontend/src/data/patients.ts`: Patient API calls for create, list, search, get, and update.
- `Frontend/src/data/referrals.ts`: Health worker referral API calls for create, list, detail, cancel, and follow-ups.
- `Frontend/src/data/specialist.ts`: Specialist API calls for waiting/active/completed queues, case detail, accept, and complete.
- `Frontend/src/data/notifications.ts`: Notification API calls and payload normalizer for HTTP and Socket.IO data.
- `Frontend/src/data/appNavigation.ts`: Role-specific sidebar and mobile navigation item definitions.
- `Frontend/src/data/navigation.ts`: Public top bar links and dropdown groups.
- `Frontend/src/data/howItWorks.ts`: Copy for the public "How it works" steps and wheel items.
- `Frontend/src/data/caseStatus.ts`: Maps backend case statuses to plain labels and filter groups.
- `Frontend/src/data/followUpOptions.ts`: Placeholder follow-up outcome choices (`Better`, `Same`, `Worse`, `NeedsReferral`).
- `Frontend/src/data/referralOptions.ts`: Placeholder red flags, urgency options, and vital sign bounds matching the backend.

## 4. Follow one request

### (a) Logging in from the login form
1. `Frontend/src/pages/LoginPage.tsx` renders `LoginForm` (or redirects if already signed in).
2. `Frontend/src/components/LoginForm.tsx` validates email/password and disables the submit button while sending.
3. `Frontend/src/data/auth.ts` sends `POST /api/auth/login` with `credentials: "include"`.
4. `Frontend/vite.config.ts` (in dev) proxies `/api` to `http://localhost:3000`.
5. `Backend/src/app.js` parses JSON and routes `/api/auth` to `auth.routes.js`.
6. `Backend/src/routes/auth.routes.js` runs `loginLimiter` (`rateLimit.middleware.js`) before `loginUser`.
7. `Backend/src/controllers/auth.controller.js` looks up `user.model.js`, checks bcrypt password and `isActive`, signs a JWT, and sets the `httpOnly` `token` cookie.
8. `Frontend/src/auth/AuthContext.tsx` stores the returned user via `signIn()`, and `LoginForm.tsx` navigates to `getHomePathForRole(user.role)` (`/home`, `/queue`, or `/admin`).

### (b) A nurse sending a referral that a doctor then sees live
1. `Frontend/src/pages/NewReferralPage.tsx` renders `ReferralForm.tsx` (which collects 5 steps via `ReferralSteps.tsx`).
2. `Frontend/src/data/referrals.ts` sends `POST /api/consultation` with `credentials: "include"`.
3. `Backend/src/app.js` routes `/api/consultation` to `consultation.routes.js`.
4. `Backend/src/routes/consultation.routes.js` runs `protect` (`auth.middleware.js`) and `authorizeRoles("paramedic")` (`role.middleware.js`).
5. `Backend/src/controllers/consultation.controller.js` (`createConsultation`) validates input via `referralValidation.js`, verifies same-hospital patient consent (`patient.model.js`), and saves the referral (`consultation.model.js`).
6. `Backend/src/services/audit.service.js` records `CONSULTATION_CREATED` in `audit.model.js`.
7. `Backend/src/controllers/consultation.controller.js` calls `getIO().to("doctors").emit("newReferral", { id, priority, createdAt })` via `Backend/src/socket/socket.js` (to sockets authenticated by `socketAuth.js`).
8. `Frontend/src/hooks/useNewReferralEvents.ts` receives `newReferral` and notifies `Frontend/src/pages/QueuePage.tsx`, which refreshes `GET /api/consultation/waiting` via `Frontend/src/data/specialist.ts`.

## 5. Where to look when...
- **A nurse sees another hospital's patient**: `Backend/src/controllers/patient.controller.js`, `Backend/src/services/search.service.js`, and `Backend/tests/access.test.js`.
- **Login is blocked after wrong passwords**: `Backend/src/middlewares/rateLimit.middleware.js` (`loginLimiter`), `Backend/src/routes/auth.routes.js`, and `Backend/tests/ratelimit.test.js`.
- **The doctor does not get the live alert**: `Backend/src/controllers/consultation.controller.js`, `Backend/src/socket/socket.js`, `Backend/src/socket/socketAuth.js`, `Frontend/src/hooks/useNewReferralEvents.ts`, and `Frontend/src/pages/QueuePage.tsx`.
- **A health worker misses a live notification**: `Backend/src/services/notification.service.js`, `Backend/src/socket/socket.js`, `Frontend/src/alerts/AlertsContext.tsx`, and `Frontend/src/components/app/AlertBell.tsx`.
- **A button can be pressed twice (or two doctors accept one case)**: Frontend form `isSubmitting` states (`LoginForm.tsx`, `PatientForm.tsx`, `ReferralForm.tsx`, `AdviceForm.tsx`, `FollowUpOutcomeForm.tsx`) plus atomic `findOneAndUpdate` in `Backend/src/controllers/consultation.controller.js` and `Backend/tests/access.test.js`.
- **A deactivated user still accesses the API or sockets**: `Backend/src/middlewares/auth.middleware.js`, `Backend/src/socket/socketAuth.js`, `Backend/src/controllers/admin.controller.js` (`disconnectUser`), and `Backend/tests/inactive.test.js`.
- **A password reset does not log out old sessions**: `Backend/src/controllers/auth.controller.js` (`passwordChangedAt`), `Backend/src/middlewares/auth.middleware.js`, `Backend/src/socket/socketAuth.js`, and `Backend/tests/foundation.test.js`.
- **A doctor sees patient identity before accepting**: `Backend/src/controllers/consultation.controller.js` (`getWaitingConsultations`, `getConsultationById`), `Frontend/src/pages/SpecialistCasePage.tsx`, and `Backend/tests/access.test.js`.
- **A follow-up outcome is overwritten**: `Backend/src/controllers/consultation.controller.js` (`recordFollowUp`), `Frontend/src/components/app/FollowUpOutcomeForm.tsx`, and `Backend/tests/access.test.js`.
- **An admin sees clinical data or invites an admin**: `Backend/src/routes/admin.routes.js`, `Backend/src/controllers/admin.controller.js`, `Frontend/src/App.tsx` (`AdminRoute`), and `Backend/tests/admin.test.js`.
- **Rate limiting blocks everyone behind a proxy**: `Backend/src/app.js` (`trust proxy`), `Backend/src/config/env.js` (`parseTrustProxy`), and `Backend/src/middlewares/rateLimit.middleware.js`.
- **Dev frontend requests fail or cookies are missing**: `Frontend/vite.config.ts` (`proxy`), `Backend/src/app.js` (`cors`), and `Frontend/src/data/auth.ts` (`credentials: "include"`).

## 6. Words I should be able to explain
- **JWT (JSON Web Token)**: Signed token proving who a user is without storing session state on the server (`Backend/src/controllers/auth.controller.js`).
- **httpOnly cookie**: Browser cookie JavaScript cannot read, protecting the JWT from XSS scripts (`Backend/src/controllers/auth.controller.js`).
- **Middleware**: Express function that runs before a route handler to check auth, roles, or limits (`Backend/src/middlewares/auth.middleware.js`).
- **Route guard**: Frontend wrapper component that redirects signed-out or wrong-role users away from a page (`Frontend/src/auth/ProtectedRoute.tsx`, `Frontend/src/App.tsx`).
- **Rate limiter**: Guard that blocks too many requests from one IP or user within a time window (`Backend/src/middlewares/rateLimit.middleware.js`).
- **Atomic update**: Single database `findOneAndUpdate` operation that checks status and updates together to prevent races (`Backend/src/controllers/consultation.controller.js`).
- **Hash**: One-way scramble of a password (bcrypt) or token (SHA-256) so raw secrets are never stored (`Backend/src/controllers/invite.controller.js`).
- **Proxy**: Dev server or hosting layer forwarding `/api` and `/socket.io` requests to Express (`Frontend/vite.config.ts`, `Backend/src/app.js`).
- **Socket room**: Named Socket.IO channel (`user:<id>`, `doctors`) for sending live events to specific users (`Backend/src/socket/socket.js`).
- **Test database**: Isolated local `*_test` MongoDB wiped before suites so tests never touch real data (`Backend/tests/helpers/testEnv.js`).
- **CORS**: Browser rule controlling which frontend origin can send authenticated requests to the backend (`Backend/src/app.js`).
- **Helmet**: Express middleware adding standard HTTP security headers to responses (`Backend/src/app.js`).
- **Audit log**: Append-only record of who did what and when, without storing patient names (`Backend/src/services/audit.service.js`).
- **Hospital boundary**: Rule scoping patient records and health worker referrals to matching `hospital` values (`Backend/src/controllers/patient.controller.js`).
- **Discriminated union**: TypeScript return shape (`{ ok: true, ... } | { ok: false, message }`) forcing explicit error handling (`Frontend/src/data/auth.ts`).
