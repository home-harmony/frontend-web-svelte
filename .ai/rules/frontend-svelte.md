# Frontend (Svelte) Rules

> Applies to all `.svelte`, `.svelte.ts` and `.ts` files in `frontend-web-svelte/src/`.
> Domain and API invariants are shared with `frontend-web` (ADR-0005, ADR-0011, ADR-0018, ADR-0021, ADR-0022).

---

## 1. Architecture: bounded-context slices and the import DAG (ADR-0022)

- **One-way imports**, enforced by `tooling/eslint.base.js`:
  `features/<context>` → `shared` → `core` → `lib`.
  - `src/lib/`: shadcn-svelte CLI output (`components/ui`, `hooks`, `utils.ts`). It never imports `@app/*`.
  - `src/app/core/`: app-wide infrastructure only: `auth`, `config`, `context`, `data`, `errors`, `http`, `i18n`, `routing`, `storage`, `testing`, `theme`, `ui`. No feature DTOs or feature API modules. Wire envelopes used by `core` itself (`ProblemDetails`, `CursorPageResponse`) live in `core/http/models/`; `core` cannot import `shared`, so never re-declare them elsewhere.
  - `src/app/shared/`: domain-agnostic UI and helpers used by 2+ contexts (`AppShell`, `MoneyDisplay`, `CurrencyCombobox`, …). Never imports `features/`.
  - `src/app/features/<context>/`: one folder per DDD bounded context (`family`, `accounts`, `ledger`, `debt-planner`, `recurring`, `budget`, `goals`). Sibling features never import each other. Promote shared contracts to `shared/` or `core/context/models/`.
  - `src/app/routes.ts`: the only route table. `src/mock/`: dev-only fake backend, outside the DAG and never imported by `src/app`.
- **Path aliases:** use `@app/...` across layers, `$lib/...` for UI primitives, and relative imports only inside the same slice.

## 2. Files, naming and role folders

- **Components:** `PascalCase.svelte`, one component per file (`AccountFormDialog.svelte`).
- **TypeScript modules:** `kebab-case.ts`. Name a module `*.svelte.ts` only if it uses runes.
- **Role folders are mandatory** under `core/<domain>/`, `shared/` and `features/<context>/`:
  - `pages/`: routed components **plus their page models** (`<page>-model.svelte.ts`, see §4a). The page view creates the model and renders it.
  - `components/`: non-routed UI (dialogs, cards, forms). Props in, callbacks out; no API calls unless the component owns a mutation (a dialog's submit). Non-trivial form logic lives in a sibling `<form>-state.svelte.ts` class.
  - `services/`: API modules (`<context>-api.ts`) and stateless services.
  - `stores/`: shared reactive state (rune classes).
  - `primitives/`: reusable rune building blocks that components instantiate (`core/data/primitives/` `Resource`, `CursorList`, `Submission`; `core/context/primitives/` `FamilyScope`; `core/ui/primitives/` `DialogSlot`). Generic, no feature knowledge.
  - `guards/`: sv-router `beforeLoad` guards.
  - `models/`: types, DTOs, constants. No functions, no side effects.
  - `utils/`: pure functions (parsers, validators, formatters, policies).
- Create only folders that hold files. Shared components get their own folder (`shared/components/money-display/MoneyDisplay.svelte`).
- **Tests sit next to the code:** `<Name>.spec.ts`, `<module>.spec.ts`, or `<module>.svelte.spec.ts` when the test itself uses runes.

## 3. Svelte 5: runes only

- **Allowed:** `$state`, `$state.raw`, `$derived`, `$derived.by`, `$effect`, `$props`, `$bindable`, `$props.id`. `compilerOptions.runes` is forced on.
- **Forbidden legacy syntax:** `export let`, `$:`, `svelte/store` writables for app state, `createEventDispatcher`, `on:event`, `<slot>`, `$$props`/`$$restProps`. Use `onclick={...}`, callback props and snippets instead.
- **`$derived`, not `$effect`, for computed values.** Never write state inside an effect only to mirror other state.
- **`$effect` is only for side effects:** I/O, DOM APIs, timers, subscriptions.
  - Read the reactive inputs at the top.
  - Wrap the work in `untrack(...)` so writes don't re-trigger the effect.
  - Return a cleanup function when you subscribe or start a timer.
- **`$state.raw`** for API data that is replaced, not mutated (lists, DTOs). It's cheaper and makes "replace, don't mutate" explicit.
- **Every `{#each}` is keyed:** `{#each items as item (item.id)}`.
- **`{@html}` is forbidden** (XSS). There is no exception for backend strings.

## 4. Components

- **Typed props:** declare `interface Props { … }`, then `let { … }: Props = $props();`. Defaults go in the destructuring.
- **Callback props, not events:** `onSaved(account)`, `onClose()`. Name them `on<PastTenseOrVerb>`.
- **`$bindable` only for value-like controls** (`CurrencyCombobox` `value`). Never use it to leak parent state.
- **Mount dialogs conditionally** (`{#if open}<Dialog … />{/if}`) so each opening starts from fresh initial state. Close through `onOpenChange`, and block closing while submitting.
- **Size limits:** script under ~150 lines, template under ~200 lines, nesting depth ≤ 3. Split into child components or `utils/` before going over.
- **Accessibility:** svelte-check runs with `--threshold warning`, so a11y warnings fail the build.
  - Real `<button>` and `<a>` elements, never clickable `<div>`s.
  - Every input has a `<Label for>` or an `aria-label`.
  - Errors use `role="alert"`; toggles use `aria-pressed`.
  - Prefer bits-ui/shadcn primitives for focus traps, menus and popovers.
- **Test hooks:** use `data-testid` / `data-<entity>-id` only when no accessible role or text identifies an element.

## 4a. Page = model + view

Every routed page with data, filters, dialogs or mutations is split in two:

- **Model** `pages/<page>-model.svelte.ts`: a class that owns everything except markup:
  - primitives (`FamilyScope`, `Resource`, `CursorList`, `DialogSlot`) and filter `$state`;
  - derived view state as `$derived.by(() => …)` fields or getters (`visibleAccounts`, `isEmpty`, `canManage(x)`);
  - mutation outcomes (`onSaved`, `onDeleted`), dialog open/close.
  - **Dependencies are constructor parameters with production defaults** (`workspace`, API functions, `leave` navigation), so tests build it with fakes, no module mocking.
  - Policies stay pure functions in `utils/`; the model only calls them.
- **View** `pages/<Page>.svelte`: `const m = new PageModel();` then markup only. No logic beyond `{#if}`/`{#each}` over model fields; event props call model methods.
- **Presentational children** in `components/` take plain data props and callbacks, never the model (`AccountCard`, `SnapshotHistory`). They stay reusable and render-testable in isolation.
- Use `$derived.by(() => …)` (not `$derived(expr)`) in class fields that read other fields: the arrow keeps TS from flagging use-before-init.
- Same idea for big forms: `components/<form>-state.svelte.ts` holds fields, `$derived` validation and `toCreateRequest()`/`toUpdateRequest()`; the dialog binds to it (`bind:value={form.name}`) and owns only the `Submission`.
- Reference: `features/accounts/pages/accounts-portfolio-model.svelte.ts` + `AccountsPortfolio.svelte`, `account-detail-model.svelte.ts` + `AccountDetail.svelte`, `components/account-form-state.svelte.ts`.

## 5. State management

- **Shared state is a class** with rune fields in `stores/*.svelte.ts` or `services/*.svelte.ts`, exported as a singleton (`export const workspace = new WorkspaceStore({...})`).
  - Pass dependencies (API functions, other stores, `fetch`, storage) to the constructor, so tests can build an isolated instance.
  - Expose methods for mutations. Components never reassign store fields directly.
  - Never export a bare reassignable `$state` primitive from a module.
- **Page state** lives in the page model (§4a); small component-only state stays local `$state`. Lift into a store only when 2+ unrelated pages need it.
- **Subtree-scoped state** uses `setContext`/`getContext` with a typed key helper, not a global singleton.
- **No state-management or query library.** Server state uses the in-house primitives (§6). Add `@tanstack/svelte-query` only with an ADR, once cross-page caching, background refetch or optimistic updates are a real need; the primitives' shape (`key` + `load`) keeps that migration mechanical.

## 6. Data loading, HTTP and async correctness

- **All HTTP goes through `@app/core/http/services/api-client`.** It uses native `fetch` and owns Bearer IdToken, 401 refresh, `X-Family-Id` and RFC 9457 mapping.
  - Components and stores never call `fetch` or a third-party HTTP client directly.
  - Each feature exposes one `features/<context>/services/<context>-api.ts` object whose methods mirror backend routes 1:1.
- **Wire types live in `models/<context>-dto.ts`** and match the Rust payloads exactly (snake_case fields, decimal strings).
  - A `*-dto.ts` file holds wire types only (backend or Cognito payloads); app-side types stay in other model files.
  - Name them after the Rust type (`AccountResponse`, `FamilySummaryDto`, `CursorPageResponse`). A frontend-only subset of a wire type says so in its doc comment.
  - **Casing:** DTO fields and wire enum values are snake_case; everything the frontend defines (app types, component props, store/model fields, getters) is camelCase. DTOs flow to components unchanged; there is no generic key-renaming layer. Convert explicitly only where the UI shape differs (e.g. `CursorList` exposes `items`/`hasMore`, form state builds the request).
- **Loading = primitives, not hand-written effects.** Pages never write their own load `$effect`, request counter or `AbortController`:
  - `Resource({ key, load, initial, onError })`: `key()` is reactive; a new key (JSON-compared) aborts the previous request and loads; `null` disables and resets. Exposes `data`, `loading`, `error`, `reload()`, `update(fn)`.
  - `CursorList({ key, loadPage })`: same, plus `items`, `hasMore`, `loadingMore`, `loadMore()` (discarded if the key changes meanwhile).
  - `Submission`: one mutation at a time: `pending`, `error`, `run(task)` → `{ ok, value }`; ignores double submits.
  - `FamilyScope`: `scope.key(() => params | null)` prefixes the active family (a workspace switch reloads automatically); `onError: scope.onError` turns `410 FAMILY_DELETED` / `403 USER_NOT_IN_FAMILY` into one eviction, pauses every resource of the scope and exposes `scope.evicted` for `FamilyDeletedCard`; `scope.recover()` resumes.
  - Create primitives during component init (they register effects). Hoist `scope.key(...)` into a `const` before passing it (TS inference).
  - API methods used by a `load` accept an optional `signal: AbortSignal` and pass it to the API client.
  - Dialog state is a `DialogSlot<T>` (`open(item)`, `close()`, `item`, `isOpen`); close slots when the workspace switches (a small `$effect` reading `workspace.activeFamilyId` → `untrack(closeDialogs)`).
  - Detail pages of family data call `scope.leaveOnSwitch(() => navigate(…))`: a workspace switch leaves, an eviction shows the card instead.
  - Need something the primitives don't cover? Extend a primitive (with tests) rather than hand-rolling it in a page.
- **Error handling:**
  - Errors are `UiError { status, code, messageKey }` (`toUiError`), rendered with `<ErrorAlert error={…} />`, so they follow locale switches. Raw `detail` never reaches the UI.
  - Never swallow errors silently, except for optional lookups (`onError: () => true`), and then with a comment.

## 7. Routing

- **Routes are declared only in `src/app/routes.ts`.**
  - Lazy-load pages: `() => import('./features/…/pages/X.svelte')`.
  - Wrap authenticated areas in layout routes.
- **Links use the typed `p()` helper** (`href={p('/workspace/accounts/:accountId', { params })}`). Programmatic navigation uses `navigate(...)`. Never build URLs by string concatenation.
- **Guards return `boolean`** or `throw navigate(...)`. They live in `core/<domain>/guards/`.

## 8. Clean code and TypeScript

- **Strict TS:** `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`.
  - Zero `any`.
  - No unchecked `as` casts outside tests and well-commented DTO boundaries.
  - No non-null `!` in app code.
- **Functions stay focused:** 10–30 lines, ceiling 40; early returns; nesting ≤ 2.
  - Exhaustive `switch` over unions.
  - Name booleans `is/has/can…`.
- **Business rules go in pure functions** in `utils/` (`canManageAccount`, `computeCreditUtilizationPercent`). Components only wire them up. If you find yourself writing an `if` about roles inside a template, move it to a policy function.
- **No magic strings for copy.** All user-visible text uses `i18n.t('<TranslationKey>')`, and every key exists in both `messages-en.ts` and `messages-ru.ts`.
- **Comments explain _why_,** not what. Delete dead code; don't comment it out.

## 9. Security, multi-family and financial integrity (unchanged from Angular)

- **Money:** never do arithmetic on monetary values as JS `number`s. Format decimal strings with `formatMoneyString`. For charts and percentages, use `BigInt`-scaled integers (`chart-scale.ts`).
- **Tokens:** IdToken only (`token_use === 'id'`, `email_verified === true`), kept in `sessionStorage`.
- **`X-Family-Id`** only on family-scoped routes. Never on `GET /profile/families`, `POST /families` or `POST /families/{id}/members`.
- **Errors:** localized via `error.code` only. Never render the raw backend `detail`.
- **CSP** `script-src 'self'`: no inline scripts, no `eval` or `new Function`, no CDN scripts or fonts, no SvelteKit. `pnpm preview:mock` serves the real header.
- **No secrets:** real API IDs, Cognito domains and client IDs live only in git-ignored `.env.local`. `.env.example` holds placeholders.

## 10. Dependencies

- **Every new runtime dependency needs a stated reason** and a bundle check (`pnpm build`, then compare gzip sizes in `SPIKE-REPORT.md` §4). Prefer platform APIs and existing primitives.
- **Add shadcn components only through the CLI** (see the `svelte-patterns` skill). Local patches to `src/lib/components/ui/**` must be minimal and carry a `local:` comment.
- **TS 6-only tools** live in `tooling/`. Don't add `typescript` peers at the root.
