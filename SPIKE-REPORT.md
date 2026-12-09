# Spike report — Svelte 5 + shadcn-svelte for `frontend-web`

_Date: 2026-12-08 · Scope: one vertical slice · Stack: plain Vite + Svelte + sv-router + TS 7_

> **Outcome (2026-12-09):** Angular retained. See
> [ADR-0024](../documentation/decisions/0024-retain-angular-over-svelte.md). The follow-up
> refactoring is in [`frontend-web/REFACTORING-PLAN.md`](../frontend-web/REFACTORING-PLAN.md).

## 1. Verdict

**Technically feasible, with no blockers.** The slice ships under the unchanged CloudFront CSP. It
keeps every ADR-0021/0022 invariant, and it needs about half the hand-written code of Angular for
the same screens. It is **not** smaller over the wire as built: LayerChart and bits-ui make it
heavier than the Angular bundle (§4). A migration decision should weigh developer ergonomics
against those bundle costs, and against the pre-1.0 router and the TS 7 tooling gap (§5).

## 2. What was ported

| Area                                                                                               | Status                                                        |
| :------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| Cognito PKCE login, callback, logout, single-flight refresh                                        | ✅ logic copied verbatim; service is a rune class             |
| API client (Bearer IdToken, 401 refresh+retry, `X-Family-Id` scoping, RFC 9457 → localized error)  | ✅ one `fetch` wrapper replaces 3 Angular interceptors        |
| Workspace store + RBAC selectors, active family persistence, eviction                              | ✅                                                            |
| Route guards (`requireAuth`, `requireWorkspace`, `requireNoWorkspace`)                             | ✅ sv-router `beforeLoad`                                     |
| App shell: sidebar, workspace switcher, theme/mode/locale/sign-out                                 | ✅ shadcn `Sidebar` (mobile = Sheet for free)                 |
| Accounts portfolio: kind filter, show deleted, scoped notice, restricted card, family-deleted card | ✅                                                            |
| Create/edit dialog (currency combobox, kind, limits, last four, owner, colours, budget flag)       | ✅ shadcn `Dialog`, `Popover`+`Command`, `Select`, `Checkbox` |
| Soft-delete dialog                                                                                 | ✅ shadcn `AlertDialog`                                       |
| Account detail: snapshot chart + table + cursor pagination                                         | ✅ LayerChart `AreaChart` + shadcn `Table`                    |
| EN/RU i18n (spike subset, ~220 keys), 4 locked OKLCH themes × System/Light/Dark                    | ✅                                                            |
| Onboarding (create/join)                                                                           | ⏸ placeholder only                                            |
| Ledger, members, settings, debt planner, budget                                                    | ❌ not in scope (greyed out in the nav)                       |

## 3. Verification (all run 2026-12-08)

| Gate                                                                                              | Result                                                                                                                                                                                         |
| :------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`: `tsc` 7 on `.ts`, then svelte-check (TS 6) on 1 378 files                           | 0 errors, 0 warnings                                                                                                                                                                           |
| `pnpm lint`: ESLint (svelte + typescript-eslint + DAG import rules) + Prettier                    | clean                                                                                                                                                                                          |
| `pnpm test`: 6 files, **28 tests** (pure utils, API client, workspace store, portfolio component) | all pass                                                                                                                                                                                       |
| `pnpm build`                                                                                      | `dist/index.html` has exactly 1 external `<script type="module">` and no inline JS. Mock code absent.                                                                                          |
| Browser, `preview:mock` with the exact CloudFront CSP header                                      | No `script-src`/`style-src` violations. Login → portfolio → detail (chart tooltip, load more 24→30) → RU + dark → workspace switch → child scope → 410 eviction → create → soft-delete, all OK |

## 4. Measurements

Bundle (gzip −9, per file, same method for both apps):

|                                      | Angular `frontend-web` (whole app, all features) | Svelte spike (one slice) |
| :----------------------------------- | -----------------------------------------------: | -----------------------: |
| Initial JS (entry)                   |                                           104 KB |                    95 KB |
| JS to render `/workspace/accounts`   |                                              n/a |                   169 KB |
| JS to render the account detail page |                                              n/a |                   289 KB |
| Total JS emitted                     |                                           203 KB |                   348 KB |
| CSS                                  |                                              n/a |                    24 KB |

Where the weight comes from:

- **LayerChart is about 120 KB of the detail route** (layerchart, d3-geo/shape/scale, `@layerstack/utils`).
  Angular draws the same chart with about 100 lines of hand-written SVG. Hand-rolled SVG would drop
  the detail route to roughly 170 KB.
- **The entry chunk (95 KB)** is mostly the Svelte runtime, bits-ui (Tooltip provider, Toaster
  portal), floating-ui, tabbable, svelte-sonner, sv-router, `cn` and tailwind-variants. Lazy-loading
  the Toaster/Tooltip providers and dropping `cn` (it ships tailwind-merge) would trim it.
- So the hoped-for "Svelte is much smaller" only holds for the framework runtime. The component
  kit and chart library dominate.

Hand-written code, counting non-blank lines and excluding specs:

| Slice                                                | Angular |                                  Svelte |
| :--------------------------------------------------- | ------: | --------------------------------------: |
| `features/accounts`                                  |   2 207 |                           1 272 (−42 %) |
| The 8 shared components used here                    |   1 142 |                             472 (−59 %) |
| `core/` (auth, context, http, errors, theme, config) |  ≈1 230 | 1 154 (logic copied; DI/RxJS glue gone) |

The savings come from single-file components, the removal of DI, RxJS and `firstValueFrom`
plumbing, and shadcn primitives replacing hand-rolled dialog, radio and combobox CSS.

## 5. Findings and risks

1. **CSP: SvelteKit is out, plain Vite is fine.** SvelteKit's SPA output always contains an inline
   bootstrap `<script>`, which `script-src 'self'` blocks. Plain Vite emits one external module script.
2. **Pre-existing production bug in the CloudFront CSP (both apps).** Chrome reports
   `connect-src … contains an invalid source: 'https://*.execute-api.*.amazonaws.com'` and the
   same for `https://cognito-idp.*.amazonaws.com`. A wildcard is only valid as the **leftmost**
   host label, so both sources are dropped. `frontend-web/src/environments/environment.prod.ts`
   calls `https://<id>.execute-api.<region>.amazonaws.com/prod` directly, so in production the
   browser should block every API call (`template.yaml:231`). Fix in
   `backend/infrastructure/sam/template.yaml`: list concrete hosts (for example
   `https://<api-id>.execute-api.<region>.amazonaws.com`) or a valid `https://*.amazonaws.com`. This
   was not changed in the spike.
3. **TypeScript 7 tooling gap.** TS 7 has no classic compiler API, and svelte-check and
   typescript-eslint need it. Workaround: a `tooling/` workspace package pinned to TS 6.0.3. Native
   `tsc` 7 checks only plain `.ts` files and cannot see named exports from `<script module>`.
   Removal criteria are in `tooling/README.md`.
4. **shadcn-svelte CLI behind the corporate proxy.** On Node 26 it fails with
   `invalid onError method` (node-fetch-native proxy agent). It works under Node 22 via
   `pnpm dlx --package=node@22 --package=shadcn-svelte@1.8.2 …`. `init` loops when fed piped input,
   and its pnpm install step fails at the workspace root, so deps were added manually.
5. **Skipping the CLI's CSS step silently breaks state styles.** The lyra components use
   `data-open:`, `data-checked:` and `data-active:` variants, but bits-ui emits
   `data-state="…"`, and Svelte renders `data-active="false"`. Without the `@custom-variant` block
   (now in `app.css`), switches are invisible, every nav item looks active, and open/close
   animations do nothing. The CLI init must be part of the setup docs.
6. **sv-router is pre-1.0 (0.20)** and has a single maintainer. It worked well here: typed `p()`
   paths, lazy and layout routes, `throw navigate()` in guards, global link interception. Treat it
   as replaceable; routing touches only `routes.ts` and a few `navigate`/`p` calls.
7. **jsdom gaps** need stubs in `test-setup.ts` (`IntersectionObserver` for sv-router preloading,
   `matchMedia`).
8. **Small shadcn patches**: `sonner.svelte` (mode-watcher dropped; the theme is passed in) and
   `chart-tooltip.svelte` (a guard for `noUncheckedIndexedAccess`), both marked `spike:`.

## 6. Suggested next steps (if pursuing)

- Replace LayerChart with a small hand-written SVG chart (port of the Angular geometry), then re-measure.
- Fix the CloudFront `connect-src` wildcards. This is independent of the migration and affects production today.
- Port one write-heavy flow (ledger entry, with idempotency keys) to test forms at scale.
- Record the decision in an ADR, covering framework, router choice and the TS 7 / tooling stance.
