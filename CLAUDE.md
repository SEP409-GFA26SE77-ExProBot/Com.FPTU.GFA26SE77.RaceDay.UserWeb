@AGENTS.md

# RaceDay UserWeb — Claude Code Notes

`AGENTS.md` (imported above) holds the full tech stack, UI/UX rules, accessibility and handoff checklist. This file adds the product context, repo map and commands. Read the Next.js guides in `node_modules/next/dist/docs/` before writing Next.js code — this version has breaking changes.

## What this app is

UserWeb is the public/runner-facing Next.js frontend of **RaceDay**, a Vietnamese running-event platform. It serves two kinds of users with one account system:

1. **Runners (VĐV)** — browse events, **join an event** (register → pay → confirmation), then manage registrations, tickets/QR, payments, wallet, certificates, results, photos and disputes.
2. **Organizers (BTC)** — **register/create a new event** (buy an event package, fill the event profile, submit for approval), open registration, then operate it (staff, supplies, map/course, results, payouts, complaints, dashboard, race simulation).

A runner can become an organizer by buying a package and creating an event; organizer routes are gated by login plus API-side ownership, not by a pre-existing ORGANIZER role (see `src/lib/route-permissions.ts`). The backend is a separate ASP.NET API (not in this repo); Staff/Admin tooling lives in the separate AdminWeb app.

## Key user journeys (and where they live)

| Journey | Routes under `src/app/` |
| --- | --- |
| Discover events | `(main)/page.tsx`, `(main)/events`, `(main)/events/[id]` |
| Join an event (runner) | `events/[id]/register` → `payment` → `pending` → `confirmation`; resume via `payments/[id]/continue`, `my-registrations/[id]/resubmit` |
| My activity | `(main)/(user)/`: `my-registrations`, `registered-events`, `payments`, `wallet`, `certificates`, `profile`, `race-day`, `scan-qr`, `disputes` |
| Results / photos | `(main)/results`, `(main)/photos` |
| Create a new event (organizer) | `events/create`, `events/create/package-return`, then `(organizer)/organizer/events/[id]/profile/{basic,distances,content,documents,bib,supplies,overview,open-registration}` |
| Run an event (organizer) | `(organizer)/organizer`, `.../events/[id]/{staff,setup-map,results,race-simulation,wallet,payout-history}`, `organizer/disputes` |
| Auth | `(auth)/{login,register,verify-email,forgot-password,reset-password}` |
| BFF | `app/api/backend/[...path]/route.ts` (proxy to ASP.NET), `app/api/auth/{logout,hub-token}` |

Registration, payment and approval are separate state machines — keep event, registration, payment, payout, refund and complaint statuses distinct and use the existing helpers (`src/lib/event-lifecycle.ts`, `race-status.ts`, `registration-display.ts`, `ticket-pricing.ts`). Payment success must be confirmed by the backend, never inferred from a return URL.

## Code map

- `src/api/` typed API calls (Axios, `@/config/axios`), `src/dto/` contracts, `src/lib/` business/format helpers, `src/hooks/`, `src/stores/auth-store.ts` (Zustand, no persisted tokens), `src/components/` (`ui/` shadcn primitives + feature folders), `src/proxy.ts` (route gating).
- Auth is cookie-based through the BFF (HttpOnly session cookie, tokens never in JS). See `docs/authentication.md`. Organizer dashboard: `docs/dashboard.md`.
- Real-time features use SignalR (`src/hooks/useSimulationHub.ts`, `usePositionAlerts.ts`); `/api/auth/hub-token` supplies the hub token.

## Suspension, reports, broom wagon (added 2026-11-29)

- Suspended events: `OrganizerShell` shows `SuspensionBanner` (red, top of every organizer page of that event) → `organizer/events/[id]/appeal` (`OrganizerSuspensionAppeal`): reason, appeal form (message + ≤ 5 links), appeal history with the Manager's decision. One pending appeal at a time; a declined appeal can be followed by a new one. Package-expiry locks show the banner without an appeal link. API `src/api/suspension.ts`. Only Manager lifts a suspension (admin-fe).
- Runner reports: `EventReportCard` on the public event page, only for a runner with a confirmed/finished registration; reports go to Manager only (organizers never see them). API `src/api/event-reports.ts`.
- "Thông báo" feed also shows broom wagon arrivals (`type = BroomArrived`, filter "Xe chốt đoàn"): checkpoint label, then "N VĐV chuyển DNF" + BIB list once the server sweep has run (~2 min after arrival).
- Organizer complaints list/detail mark Race-staff timing reports (`source = "race-staff"`, optional BIB).
- Photo dispute modal: "Yêu cầu gỡ ảnh (lý do riêng tư)" sends `kind: "removal"`; the photographer's approval hides the photo.

## Prizes and prize payouts (added 2026-12-05, branch `feature/event-prizes`)

- Prizes come from `event.prizes` (`GET /event/{id}`), not `rules`/`rewards` (removed). Types in `src/dto/prize.dto.ts`, API in `src/api/prizes.ts`, helpers (drafts, validation, grouping, status labels) in `src/lib/prizes.ts`, tests in `tests/prizes.test.mjs`.
- Organizer "Quản lý nội dung" (`profile/content`): `components/organizer/PrizeEditor.tsx` — dropdowns for cự ly and giới tính (Nam/Nữ only), "Tạo Top 1–3", "Thêm Top N", fields Tên hạng (default "Top N"), Tiền thưởng (VNĐ), Phần thưởng khác. Saved with the page's "Lưu nội dung" (`PUT /organizer/{id}/prizes` after the profile save); editable only when the event is draft/rejected.
- Public event page and the organizer preview use `components/events/EventPrizeBoard.tsx` (distance chips → Nam / Nữ cards).
- Runner ticket card: `components/runner/PrizeAwardPanel.tsx` inside `RegistrationProgress` replaces the old "Chưa nhận thưởng?" button. notified → "Nhập TK nhận tiền" / "Sửa STK"; paid → "Đã nhận được tiền" or "Chưa nhận được tiền" (server creates the Manager report + organizer complaint); not_received → sửa STK; not_eligible → nothing shown.
- Organizer "Trao giải" (`organizer/events/[id]/prize-awards`, nav item under Vận hành): `components/organizer/OrganizerPrizeAwards.tsx` — filters (cự ly, giới tính, trạng thái, search), bank account with copy, "Xác nhận đã chuyển" dialog.
- Not checked in a browser yet (no backend with the new endpoints was running); `tsc` and ESLint on the new files pass.

## Commands

```bash
npm run dev          # dev server on http://localhost:3000
npm run build        # production build (run for routing / server-client / CSS changes)
npm run lint         # ESLint
npx tsc --noEmit     # type check
npm run test:auth    # auth store + HTTP tests
node --test tests/<name>.test.mjs   # complaints, course-undo, dashboard, event-lifecycle, race-status, certificates, ...
npx playwright test  # tests/*.spec.ts (needs dev server; chromium/firefox/webkit)
```

## Environment

`BACKEND_API_URL` (server-side upstream for the BFF), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL` (also feed `next.config.ts` image hosts), `AUTH_APP_ORIGIN`, and mock toggles `NEXT_PUBLIC_FINANCE_USE_MOCK` / `NEXT_PUBLIC_RACE_MAP_USE_MOCK`. A Dockerfile (Node 22, multi-stage) exists for deployment. Do not commit `.env*` files.

## Working conventions

- User-facing text is Vietnamese with full diacritics; code, identifiers and API fields stay as-is.
- Keep changes scoped; reuse existing components (`EventCard`, `FilterChip`, `RunnerPageHeader`, `Pagination`, `OrganizerShell`) rather than adding new ones. Use `*.mock.ts` files only as a reference, not as production paths.
- Keep sessions/tokens out of localStorage and readable cookies; navigation visibility is not authorization.
- Report only checks you actually ran; no browser/backend may be available, so say so when visual or live checks were skipped.

## Open work (as of 2026-11-29)

The full gap list (vs the registration document) and pending proposals are in the WebAPI `CLAUDE.md`, section "Open work & gaps". Items that need UI here:

- Late payment (paid after the hold expired): no message for the runner yet; waits for the backend decision (reinstate if a slot is free, else refund).
- Registration form asks for liability and payment terms only; photo-use consent is missing.
- Photos: a runner cannot report a photo where their BIB is missing (disputes need a matched photo); runner_mobile lacks the removal request and event report.
- Complaints (`/disputes`, `event_complaints`) carry a `category` (BTC categories only: result-time, ranking, missing-checkpoint, disqualification, certificate, registration-info, checkin-kit, organization, other). Safety/fraud/misinformation go to the Manager event report; system-error payment issues go to the refund request on `/payments`. The old `event_disputes` table and `/event/disputes` API were removed (2026-12-07).
- `SuspensionBanner` relies on the event status from `getEventById` (cached); after a Manager approves an appeal the banner disappears on the next fetch.
- `npx tsc --noEmit` reports `LayoutProps` missing until Next type generation has run (`next build` / `next typegen`); not caused by app code.
- Pre-existing lint errors (`react-hooks/set-state-in-effect`) in `OrganizerShell.tsx`, `(main)/events/[id]/page.tsx`, `(main)/photos/page.tsx`, `PhotoDisputeModal.tsx`; new 2026-11-29 files lint clean.
- 2026-11-29 screens (banner, appeal page, broom feed, report card, photo removal) were checked with a mock backend only.
