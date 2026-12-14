# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: runners (VĐV) in Vietnam joining community and amateur running events. They discover a race, register, pay, then come back for their ticket and QR, race day, results, certificate and photos. When runner and organizer needs conflict in a design choice, runners come first.

Secondary: organizers (BTC) who create an event, submit it for approval and operate it (registrations, staff, supplies, course map, results, prizes, payouts, complaints). One account system serves both; a runner becomes an organizer by buying a package and creating an event.

Staff, Manager, Admin and Photographer work happens in other RaceDay apps, not in this one.

## Product Purpose

RaceDay is a web platform for running community running events from setup to finish. This app is its runner and organizer front end. Success means a runner can get from finding a race to a confirmed place with a BIB and QR, and later to their result and photos, and an organizer can set up and operate that race without separate tooling.

## Positioning

One connected race flow: registration, PayOS payment, BIB and QR, RFID checkpoint timing, published results and BIB photo search belong to the same system and the same record of the runner.

## Operating Context

- Runner journey: discover events, register for one distance, pay, wait for confirmation, receive BIB and QR, collect the race kit, race, check results, download the certificate, find photos, raise a dispute or report.
- Organizer journey: buy an event package, fill the event profile, submit for approval, open registration, operate race day, publish results, award prizes, receive payouts, answer complaints.
- Money and approval are checked by the server: a payment is confirmed by the backend, never by the browser returning from checkout.
- The product is a capstone project (FPT University, FA26SE081, 09/2026 to 03/2027).

## Capabilities and Constraints

- Existing Next.js web app that talks to a separate ASP.NET API through its own same-origin proxy.
- User-facing text is Vietnamese with full diacritics. Domain terms: VĐV, BTC, cự ly, BIB, đăng ký, thanh toán, khiếu nại.
- Event, registration, payment, payout, refund and complaint statuses are separate concepts and stay distinct on screen.
- Refunds are given only for a wrong charge caused by a system error, or when the organizer cancels the event.
- Real-time features (live race simulation, position alerts) and course maps are part of the product.

## Brand Commitments

- Name: RaceDay. Voice: Vietnamese, as above.
- The current visual identity (colors, type, layout, logo mark) is not binding for redesign work; only the name and product behavior are fixed. Narrow refinements still match the surrounding screens.

## Evidence on Hand

- Runner terms of use, a graduation-project draft: `public/RaceDay_Dieu_khoan_su_dung_Runner.md`.
- Product and race-kit images: `public/images/`, `public/photos/`, `public/race-auth-bg.jpg`. Their usage rights are not recorded.
- No confirmed testimonials, user numbers, partner logos, press or performance results. Do not invent them.

## Product Principles

1. The runner's next step is always clear: what is done, what is pending and what to do now.
2. Never show success before the server confirms it, especially for payment, check-in and results.
3. Keep one race record connected across registration, race day, results and photos.
4. Organizer screens serve operating a real event: dense information is fine when it stays scannable.
5. Say what happened and how to recover, in plain Vietnamese.

## Accessibility & Inclusion

WCAG 2.1 AA: sufficient contrast, full keyboard use with visible focus, touch targets of at least 44px on primary mobile controls, zoom support, status conveyed by text as well as color, and respect for reduced-motion preferences. Layouts must hold long Vietnamese names and text.
