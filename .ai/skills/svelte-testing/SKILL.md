---
name: svelte-testing
description: >-
  Use when writing, updating or debugging Vitest tests in frontend-web-svelte/: pure utils, rune
  stores, the API client, guards, and Svelte component tests with @testing-library/svelte. Covers
  where to fake HTTP (injected fetch, vi.mock, MSW), user-centric queries, async waiting, singleton
  reset, and the mandatory role, workspace-switch, 410 and no-detail-leak assertions.
---

# Testing Svelte 5 at the seams

`pnpm test` runs Vitest 5 + jsdom. Config: `vite.config.ts` → `test`; global setup: `src/test-setup.ts`.

---

## 1. Test layers (most tests at the bottom)

| Seam                   | What                                                                                         | Tools                                   | Example                                                                                                                               |
| :--------------------- | :------------------------------------------------------------------------------------------- | :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Pure                | `utils/`, `models/` constants, parsers, policies, formatters                                 | plain `describe/it/expect`              | `chart-scale.spec.ts`, `account-policy.spec.ts`                                                                                       |
| 2. Services and stores | rune classes, primitives, **page models, form states**, API client, guards                   | construct with **fake deps**            | `workspace.svelte.spec.ts`, `resource.svelte.spec.ts`, `accounts-portfolio-model.svelte.spec.ts`, `account-form-state.svelte.spec.ts` |
| 3. Components          | wiring only: pages and dialogs rendered with real stores, i18n and policies; only HTTP faked | `@testing-library/svelte`, `user-event` | `AccountsPortfolio.spec.ts`                                                                                                           |
| 4. E2E (later)         | critical paths in a real browser against `dev:mock`                                          | Playwright                              | not yet                                                                                                                               |

Rule of thumb: if logic can be tested at seam 1, extract it into `utils/` and test it there. Page
behaviour (filters, dialog slots, save/delete outcomes, RBAC wiring, eviction, leave-on-switch) is
tested on the **page model** at seam 2 with injected fakes. Component tests then only check the wiring
(a few per page: renders, role matrix visible controls, one error path).

## 2. Faking HTTP: pick by seam

1. **Seam 2, API client and stores: inject the dependency.** `createApiClient({ fetch: fakeFetch, … })`
   and `new WorkspaceStore({ listUserFamilies: vi.fn(…), … })`. No module mocking, fully explicit,
   like constructor injection on the backend.
2. **Seam 3, components (current): `vi.mock` the API client module** and route by path:

   ```ts
   vi.mock('@app/core/http/services/api-client', () => ({
     api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
   }));
   vi.mocked(api.get).mockImplementation(async (path) => {
     if (path === '/accounts') return { items: [...] };
     throw new Error(`unexpected GET ${path}`); // makes unexpected calls loud
   });
   ```

3. **Seam 3, target: MSW (Mock Service Worker)** with network-level handlers (`http.get('*/accounts', …)`).
   The real API client then runs inside component tests (headers, 401 retry, problem+json mapping),
   tests don't depend on how the API layer is built, and the same handlers can replace
   `src/mock/install.ts` for `dev:mock`. Adopt it before the next feature slice. The worker script
   must ship only in mock builds.

Never mock below the HTTP boundary for component tests: run real stores, i18n and policies.

Requests now carry an `AbortSignal`, so assert API calls with
`expect(get).toHaveBeenCalledWith('/accounts', expect.objectContaining({ query: {…} }))`.

### Testing effect-based classes without a component (`*.svelte.spec.ts`)

Primitives and page models register `$effect`s, so build them inside `withEffectRoot` from
`@app/core/testing/effect-root.svelte`:

```ts
import { settle, withEffectRoot } from '@app/core/testing/effect-root.svelte';

// Page model: real WorkspaceStore with fake deps, fake API functions, no vi.mock.
const workspace = new WorkspaceStore({
  activeFamily: new ActiveFamilyStore(),
  listUserFamilies: async () => ({ items: [fam] }),
  translateError: () => 'err',
});
await workspace.loadFamilies();
const listAccounts = vi.fn(async () => ({ items: [account('1')] }));
const { value: m, dispose } = withEffectRoot(
  () => new AccountsPortfolioModel({ workspace, listAccounts, listMembers }),
);
await settle(); // mocked loaders resolve

m.includeDeleted = true;
flushSync(); // key change → effect runs
await settle();
expect(listAccounts).toHaveBeenLastCalledWith(true, expect.any(AbortSignal));
dispose();
```

- Drive keys with `$state` in the test (`let id = $state('a')`) for primitives.
- Use deferred promises to control response order (out-of-order and stale-response cases).
- `settle()` is a macrotask flush, not a timed sleep.
- Call `dispose()` at the end of each test.
- Form-state classes have no effects: just `new AccountFormState(...)`, set fields, assert `$derived`
  flags and payloads.

## 3. Writing component tests

- **Render** with `render(Component, { props })`. Testing-library cleans up automatically via the
  `svelteTesting()` Vite plugin.
- **Query the way a user perceives the page**, in this order:
  `getByRole(…, { name })` → `getByLabelText` → `getByText` → `getByTestId` (last resort).
- **Interact** with `await userEvent.click/type/keyboard(...)`, not `fireEvent`.
- **Async:**
  - `await screen.findBy…` for something that should appear.
  - `await vi.waitFor(() => expect(...))` for side effects such as an API call.
  - `expect(screen.queryBy…).toBeNull()` for absence.
  - Never use fixed `sleep`s.
- **Assert on visible outcomes:** text, roles, `data-*` attributes, and the calls the API mock received.
  Don't read component internals.
- **No large DOM snapshots.** They break on harmless markup changes and get rubber-stamped.
- **Localized copy:** call `i18n.setLocale('en')` in `beforeEach`, and assert on `i18n.t('<key>')` or on
  literal EN text.

## 4. Isolation (singletons persist between tests in a file)

- In `beforeEach`: `localStorage.clear()`, `sessionStorage.clear()`, `vi.mocked(api.get).mockReset()`,
  and `workspace.reset()` before seeding with `await workspace.loadFamilies(true)`.
- For store unit tests, prefer **new instances** with fake deps over the exported singleton.
- **Gaps in jsdom** are stubbed in `src/test-setup.ts` (`matchMedia`, `IntersectionObserver`). Add new
  stubs there, not per test.

## 5. Mandatory assertions per feature

Every feature page or dialog suite covers:

- **Role matrix:** Owner, Member, Child, Guest (with empty and custom permissions). Mutation controls
  are absent from the DOM for roles that can't use them; restricted and scoped notices appear correctly.
- **Workspace switch:** after `workspace.selectFamily(other)` the page reloads scoped data and shows no
  rows from the previous family.
- **Eviction:** `410 FAMILY_DELETED` / `403 USER_NOT_IN_FAMILY` removes the family (`workspace.families`)
  and renders `family-deleted-card`.
- **No raw `detail` leak:** reject with a problem whose `detail` holds a sentinel (`RAW_SQL_SECRET_TRACE`),
  then assert `expect(document.body.textContent).not.toContain('RAW_SQL_SECRET_TRACE')` alongside the
  localized message.
- **Money:** amounts render from decimal strings exactly (20-digit and 4-decimal cases at seam 1).
- **i18n parity:** EN and RU keys are identical and non-empty (`messages-parity.spec.ts`). Keep it
  green whenever you add keys.

## 6. API client and security invariants (seam 2, already covered; extend when routes are added)

- Bearer IdToken attached; single refresh and retry on 401; failing refresh clears the session and
  restarts login with the current URL.
- `X-Family-Id` present on every family-scoped route and absent on the three identity-only routes.
  Add each new route to the table in `api-client.spec.ts`.
- Network failure becomes `status 0 / NETWORK_ERROR`; 204 returns `undefined`.

## 7. Before finishing

```bash
pnpm test && pnpm check && pnpm lint
```

A test that fails for the wrong reason (missing stub, leaked singleton state) is a bug in the test
setup. Fix it in `test-setup.ts` or `beforeEach`, not with retries or longer timeouts.
