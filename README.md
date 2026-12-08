# frontend-web-svelte — FamilyLedger web spike (Svelte 5 + shadcn-svelte)

**Status: spike.** A vertical slice of [`../frontend-web`](../frontend-web) (Angular 21 + spartan/ui)
re-implemented with Svelte 5, to evaluate a migration. Findings: [`SPIKE-REPORT.md`](./SPIKE-REPORT.md).

## Stack

| Concern      | Choice                                                                                                              |
| :----------- | :------------------------------------------------------------------------------------------------------------------ |
| UI framework | Svelte 5.60 (runes) — **no SvelteKit** (its SPA bootstrap is an inline script, blocked by our CSP)                  |
| Build        | Vite 8 (rolldown) + `@sveltejs/vite-plugin-svelte` 7                                                                |
| Router       | `sv-router` 0.20 (typed paths, lazy routes, layout routes, `beforeLoad` guards)                                     |
| UI kit       | shadcn-svelte 1.8 (`lyra` style = square corners, same as spartan) on bits-ui 2                                     |
| Styling      | Tailwind CSS 4 + the 4 locked OKLCH themes copied from `frontend-web`                                               |
| Charts       | LayerChart 2 via the shadcn `chart` component                                                                       |
| Language     | TypeScript 7 (native) for `.ts`; TS 6 island for `.svelte` tooling — see [`tooling/README.md`](./tooling/README.md) |
| Tests        | Vitest 5 + jsdom + `@testing-library/svelte`                                                                        |

## Commands

```bash
pnpm install
pnpm dev:mock        # http://localhost:4200 — in-browser fake API + Cognito, no AWS needed
pnpm dev             # real stack: needs .env.local (copy .env.example)
pnpm check           # tsc 7 (native, .ts) + svelte-check (TS 6, .svelte)
pnpm lint            # ESLint (+ DAG import rules) + Prettier
pnpm test            # Vitest
pnpm build           # dist/ — index.html has exactly one external module script, no inline JS
pnpm preview:mock    # mock build served with the exact CloudFront CSP header
```

`.env.local` / `.env.*` are git-ignored. Never commit real API IDs, Cognito domains or client IDs.

## Mock mode

`--mode mock` installs `src/mock/install.ts` before mounting: it wraps `fetch` for the API base URL
and the Cognito token endpoint, and turns Hosted UI redirects into in-app navigations. State lives
in `sessionStorage` (`fl_mock_db`), so it survives the fake login redirect. Seeded workspaces:

- **Demo Household** (MDL, Owner): six accounts incl. credit utilization, a deleted account and
  30 months of snapshots (exercises cursor pagination).
- **Summer Cottage (child view)** (EUR, Child): scoped notice, own-account-only actions.
- **Archived Family (410 demo)**: every family-scoped call returns `410 FAMILY_DELETED`, which shows
  the eviction flow.

The mock also enforces the `X-Family-Id` rules: it is required on family routes and rejected on
identity-only routes. Real builds tree-shake the whole `src/mock` tree out; this is verified by grepping `dist/`.

## Layout

```
src/
  app/
    core/       auth (PKCE), context (workspace/RBAC stores), http (api client), i18n, theme, errors
    shared/     app-shell, workspace-switcher, top-controls, money-display, … (PascalCase .svelte)
    features/   accounts (portfolio, detail, dialogs), family (onboarding placeholder)
    routes.ts   sv-router table + guards
  lib/          shadcn-svelte generated code (components/ui, hooks, utils) — keep upstream-identical
  mock/         dev-only fake backend
  styles/       Layer-2 `.fl-*` semantic classes
  app.css       Tailwind, locked themes, shadcn token mapping, state variants
```

Same DAG as Angular (ADR-0022), enforced by ESLint: `features → shared → core → lib`, no
cross-feature imports, `lib` never imports the app.
