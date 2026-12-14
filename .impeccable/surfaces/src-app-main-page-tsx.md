---
version: 1
slug: "src-app-main-page-tsx"
primary_target: "src/app/(main)/page.tsx"
related_targets: ["src/app/(auth)/layout.tsx"]
---

Scope: home page, shared header/footer, login, register (auth shell also styles forgot/reset/verify), event card.
Mode: Persuade (home); Operate (auth).
Audience and job: Vietnamese amateur runners, mostly phones, find an open race and sign in or up quickly.
Constraints: PRODUCT.md; WCAG 2.1 AA; behavior and routes unchanged; no invented claims.
Quality bar: Ticketbox (event discovery), UTMB and major race sites (race photography, distances and dates up front).

## Direction contract
- THESIS: The usual sports-ticketing site, played straight and well; refuses gradients, glow, icon tiles, eyebrow labels and fake buttons inside cards.
- OWN-WORLD: White and cool light grey, ink #111827, one vermilion action colour #c8401a, flat 8px-radius controls, hairline borders, real race photography, Be Vietnam Pro.
- STORY: See open races, search by name or distance, register; understand the three steps from sign-up to race day.
- FIRST VIEWPORT: white header; inset rounded photo hero with headline bottom-left; search form straddling its lower edge; event cards starting below.
- FORM: category standard chosen by the user (canon card), seed:490f953885b1c03b.
- FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
