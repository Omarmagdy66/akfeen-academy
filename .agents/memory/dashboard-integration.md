---
name: Full-stack dashboard integration
description: Patterns used when wiring dashboard pages to real API hooks (React Query + Orval-generated hooks)
---

## Session status mapping
DB stores English: `"scheduled"`, `"completed"`, `"cancelled"`, `"live"`. UI maps to Arabic via `sessionStatusAr` in `artifacts/public-website/src/lib/apiHelpers.ts`.

## Homework/priority in Arabic
DB stores Arabic directly: status `"معلق"` / `"قيد التنفيذ"` / `"مكتمل"` / `"متأخر"`, priority `"عالية"` / `"متوسطة"` / `"منخفضة"`.

## custom-fetch credentials
`lib/api-client-react/src/custom-fetch.ts` must pass `credentials: "include"` to fetch so session cookies are sent. Pattern: `fetch(input, { credentials: "include", ...init, method, headers })`.

## Passing `enabled` to generated hooks
TanStack Query v5 requires `queryKey` in `UseQueryOptions`. To pass only `enabled`, cast: `{ query: { enabled: !!id } as any }`.

## Generated API paths
All paths in the generated client already include `/api/` prefix (e.g. `/api/students/me/profile`). No `_baseUrl` setup needed.

## audioRequired type
Drizzle ORM infers `boolean | null | undefined` for nullable boolean columns. Local API types must use `audioRequired?: boolean | null` not `audioRequired: boolean`.

## Shared helpers location
`artifacts/public-website/src/lib/apiHelpers.ts` — `sessionStatusAr`, `formatArabicDate`, `formatArabicTime`, `formatDueDate`, `buildFullJuzGrid`, `JuzStatus`.

**Why:** These patterns caused multiple typecheck failures that took iteration to resolve; record to avoid repeating.
