# أكاديمية عاكفين (Akfeen Academy)

Premium online Quran academy LMS platform — Arabic-first, RTL, dark green + gold + cream design.

## Run & Operate

- `pnpm --filter @workspace/public-website run dev` — public website (port auto-assigned via workflow)
- `pnpm --filter @workspace/api-server run dev` — API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — session secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Public Website: React + Vite + Tailwind v4 + wouter + framer-motion
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/public-website/` — Public marketing website (10 pages, Arabic RTL)
  - `src/pages/` — All page components (Home, About, Programs, Packages, Teachers, Testimonials, FAQ, Contact, Login, Register)
  - `src/components/Navbar.tsx` — Sticky RTL navigation bar
  - `src/components/Footer.tsx` — Footer with links and social icons
  - `src/index.css` — Design system tokens (dark green + gold palette, Cairo + Noto Naskh fonts)
  - `index.html` — Entry point with Arabic fonts and dir="rtl"
- `artifacts/api-server/` — Express API server
- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/db/src/schema/` — Drizzle ORM schema

## Design System

- **Colors**: bg `#0B1F14` (HSL 145 52% 9%), gold `#C9A84C` (HSL 42 52% 55%), cream `#F0E6D3` (HSL 36 53% 88%)
- **Fonts**: Cairo (UI/headings), Noto Naskh Arabic (Quranic/decorative)
- **Direction**: RTL throughout (dir="rtl" on html + body)
- **CSS classes**: `.btn-gold`, `.btn-outline-gold`, `.card-hover`, `.geometric-pattern`, `.naskh`, `.section-divider`

## Architecture decisions

- Public website is fully static frontend — no backend calls needed for marketing pages
- All pages use `IntersectionObserver`-based scroll animations (no external animation library dependency)
- Arabic RTL applied at HTML root level for consistent directionality
- Google Fonts loaded in `index.html` (not CSS) to avoid PostCSS import order issues
- Design tokens defined as raw hex inline (not CSS variables) in component styles for simplicity on static pages

## Product

**Current state: Public Website (Phase 1)**
- 10-page public marketing website in Arabic
- Home, About, Programs, Packages, Teachers, Testimonials, FAQ, Contact, Login, Register
- Premium Islamic aesthetic: dark forest green + gold + aged cream
- Scroll animations, RTL navigation, Islamic geometric patterns
- Multi-step registration flow, role-based login UI

**Planned (Phase 2+)**
- Student/Teacher/Admin/Parent dashboards
- Live classrooms, Hifz tracking, Tajweed evaluation
- Attendance, homework, reports, notifications
- Subscription billing system

## User preferences

- Arabic-first RTL throughout
- Dark green + gold + cream color palette strictly
- Premium Islamic aesthetic — no generic UI patterns
- No emojis in UI
- Realistic Arabic content (not Lorem ipsum)

## Gotchas

- Google Fonts `@import url(...)` MUST be first line in CSS (before `@import "tailwindcss"`)
- `index.html` has `dir="rtl"` and `lang="ar"` — don't remove
- CSS variables use space-separated HSL (no `hsl()` wrapper): `--primary: 42 52% 55%`
- Do NOT run `pnpm dev` at workspace root — use workflows or `--filter`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- Design system mockup: `artifacts/mockup-sandbox/src/components/mockups/design-system/DesignSystem.tsx`
