---
name: svelte-patterns
description: >-
  Use when designing, implementing or refactoring a bounded-context slice, page, component, dialog,
  store, API module, route or styling in frontend-web-svelte/. Gives the step-by-step workflow and
  copy-ready Svelte 5 templates (page loader, rune store, dialog, API module) that satisfy
  frontend-svelte.md and frontend-styling.md.
---

# Svelte 5 slice and component patterns

Procedural guide for `frontend-web-svelte/`. It applies [`frontend-svelte.md`](../../rules/frontend-svelte.md)
and [`frontend-styling.md`](../../rules/frontend-styling.md); read those for the _what_. This file is the _how_.

---

## 1. Before writing code

1. **UI mock approval gate.** For any **new** screen, form or dialog, present an interactive mockup
   using the locked OKLCH tokens and get human approval first. Refactors that keep an approved layout
   are exempt.
2. **Find the owner.** Pick the bounded context (`features/<context>/`). Use `shared/` only if 2+
   contexts need it and it is domain-agnostic.
3. **Check existing primitives** in `src/lib/components/ui/` and existing `shared/components/` before
   building UI. Need a new shadcn primitive? Add it through the CLI (§5).
4. **Read the backend contract** (`../documentation/architecture/api-design.md`) and copy request and
   response shapes exactly.

## 2. Building a new feature slice, in order

| Step | File                                          | Notes                                                                                                  |
| :--- | :-------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| 1    | `features/<ctx>/models/<ctx>-dto.ts`          | Wire types, `readonly`, snake_case, money as `SignedMoneyDto` (decimal string).                        |
| 2    | `features/<ctx>/utils/<ctx>-policy.ts`        | Pure rules (permissions, validation) plus a `.spec.ts`. Write these first; they're the cheapest tests. |
| 3    | `features/<ctx>/services/<ctx>-api.ts`        | One object, methods mirror routes, all through `api`.                                                  |
| 4    | `features/<ctx>/components/*.svelte`          | Presentational pieces (data props + callbacks) and dialogs; big forms get a `<form>-state.svelte.ts`.  |
| 5a   | `features/<ctx>/pages/<page>-model.svelte.ts` | Page model: primitives, filters, dialog slots, mutation outcomes, injected deps (§3.2).                |
| 5b   | `features/<ctx>/pages/<Page>.svelte`          | View: `const m = new PageModel()` + markup composing the components.                                   |
| 6    | `src/app/routes.ts`                           | Lazy route under the `/workspace` layout; add a nav item in `AppShell` gated by an RBAC selector.      |
| 7    | `core/i18n/models/messages-{en,ru}.ts`        | Add every key in both; the parity test fails otherwise.                                                |
| 8    | `src/mock/`                                   | Seed data and handlers so `pnpm dev:mock` exercises the flow (owner, child, error cases).              |
| 9    | specs                                         | Follow the [`svelte-testing`](../svelte-testing/SKILL.md) skill.                                       |

## 3. Templates

### 3.1 API module

```ts
import { api } from '@app/core/http/services/api-client';
import type { LedgerEntryResponse, ListLedgerResponse } from '../models/ledger-dto';

export const ledgerApi = {
  list: (cursor?: string | null) =>
    api.get<ListLedgerResponse>('/transactions', { query: { cursor: cursor ?? null } }),
  get: (id: string) => api.get<LedgerEntryResponse>(`/transactions/${encodeURIComponent(id)}`),
};
```

### 3.2 Page = model + view

**Model** (`pages/things-model.svelte.ts`): all state and behaviour, dependencies injected with defaults.

```ts
export interface ThingsDeps {
  readonly workspace: WorkspaceStore;
  readonly listThings: (archived: boolean, signal: AbortSignal) => Promise<ListThingsResponse>;
}
const defaultDeps = (): ThingsDeps => ({ workspace, listThings: thingApi.list });

export class ThingsModel {
  showArchived = $state(false);
  readonly editing = new DialogSlot<Thing | null>(); // null = create
  readonly scope: FamilyScope;
  readonly things: Resource<FamilyKey<{ archived: boolean }>, readonly Thing[]>;
  readonly #ws: WorkspaceStore;

  readonly isEmpty = $derived.by(() => this.things.data.length === 0 && !this.things.error);

  constructor(deps: ThingsDeps = defaultDeps()) {
    const ws = (this.#ws = deps.workspace);
    this.scope = new FamilyScope(ws);
    // Reactive key: family switch, permission or filter change → abort + reload. `null` → disabled.
    const key = this.scope.key(() => (ws.canAccessThings ? { archived: this.showArchived } : null));
    this.things = new Resource({
      key,
      load: async ({ params }, signal) => (await deps.listThings(params.archived, signal)).items,
      initial: [] as readonly Thing[],
      onError: this.scope.onError, // 410/403 → evict once, pause, expose scope.evicted
    });
    $effect(() => {
      void ws.activeFamilyId;
      untrack(() => this.editing.close());
    });
  }

  canEdit(thing: Thing): boolean {
    return canEditThing(thing, this.#ws.activeRole); // pure policy from utils/
  }

  onSaved(saved: Thing): void {
    this.editing.close();
    this.things.update((list) => [saved, ...list.filter((t) => t.id !== saved.id)]);
  }
}
```

**View** (`pages/Things.svelte`): create the model, render it, compose presentational components.

```svelte
<script lang="ts">
  const m = new ThingsModel();
</script>

{#if m.scope.evicted}
  <FamilyDeletedCard
    errorCode={m.scope.evicted.code}
    hasRemaining={m.scope.evicted.hasRemaining}
    onRecover={() => m.scope.recover()}
    onGoToOnboarding={() => navigate('/onboarding')}
  />
{:else}
  <ThingsToolbar bind:showArchived={m.showArchived} onAdd={() => m.editing.open(null)} />
  <ErrorAlert error={m.things.error} />
  {#each m.things.data as thing (thing.id)}
    <ThingCard {thing} canEdit={m.canEdit(thing)} onEdit={(t) => m.editing.open(t)} />
  {/each}
  {#if m.editing.isOpen}
    <ThingDialog
      thing={m.editing.item ?? null}
      onSaved={(t) => m.onSaved(t)}
      onClose={() => m.editing.close()}
    />
  {/if}
{/if}
```

- Children get plain data and callbacks (`ThingCard {thing} onEdit`), never the model.
- After a mutation: `resource.update((list) => …)` for a local patch, or `resource.reload()`.
- Paginated history: `new CursorList({ key, loadPage: (key, cursor, signal) => api.page(…) })`.
- Several resources sharing one `FamilyScope` evict once; detail pages add
  `this.scope.leaveOnSwitch(deps.leave)` (see `account-detail-model.svelte.ts`).
- Optional lookups: `onError: (err, key) => { this.scope.onError(err, key); return true; }` plus a comment.
- Hoist `scope.key(...)` into a `const`; use `$derived.by(() => …)` for class fields.

Full versions: `features/accounts/pages/accounts-portfolio-model.svelte.ts` + `AccountsPortfolio.svelte`,
`account-detail-model.svelte.ts` + `AccountDetail.svelte`.

### 3.3 Rune store (testable singleton)

```ts
export interface ThingStoreDeps {
  readonly listThings: () => Promise<ListThingsResponse>;
}

export class ThingStore {
  readonly #deps: ThingStoreDeps;
  things = $state.raw<readonly Thing[]>([]);
  count = $derived(this.things.length);

  constructor(deps: ThingStoreDeps) {
    this.#deps = deps;
  }

  async refresh(): Promise<void> {
    this.things = (await this.#deps.listThings()).items;
  }
}

export const thingStore = new ThingStore({ listThings: () => thingApi.list() });
```

### 3.4 Dialog (mounted per open, submit-safe)

- The parent mounts it conditionally from a `DialogSlot`: `{#if m.editing.isOpen}<ThingDialog … />{/if}`.
- **Form state class** (`components/thing-form-state.svelte.ts`): fields as `$state`, validation as
  `$derived.by` backed by pure `utils/` validators, `submitted`, `toCreateRequest()` / `toUpdateRequest()`.
  Never parse money with `Number()`.
- In the dialog: `const form = new ThingFormState(thing, …)` (with `// svelte-ignore state_referenced_locally`,
  props are read once per mount) and `const submission = new Submission();`.
- Bind inputs to the class: `<Input bind:value={form.name} />`. Repeated widgets (pickers, selects) are
  child components with `$bindable` value or `onSelect` callbacks.
- `<Dialog.Root open onOpenChange={(o) => { if (!o && !submission.pending) onClose(); }}>`.
- `submit`: `event.preventDefault()`, `form.submitted = true`, return if `form.hasValidationErrors`, then
  `const r = await submission.run(() => api.save(form.toCreateRequest())); if (r.ok) onSaved(r.value);`.
- Server errors: `<ErrorAlert error={submission.error} />`.

Reference: `features/accounts/components/AccountFormDialog.svelte` + `account-form-state.svelte.ts`.

## 4. Clean-code checklist (before finishing)

- [ ] No business `if` in templates; it lives in a named policy or util function.
- [ ] Components stay within the size limits; long `{#if}` chains became child components or snippets.
- [ ] Routed pages are model + view; the view's script is just `new PageModel()` (plus route params).
- [ ] No `$effect` that only copies state (use `$derived`); every subscribing effect returns a cleanup.
- [ ] All copy goes through `i18n.t`, EN and RU both present; all `{#each}` blocks are keyed.
- [ ] No `any`, no `!`, no raw colours, no `:global`, no `{@html}`.
- [ ] Every new dependency is justified and its bundle impact checked.

## 5. Adding shadcn-svelte components

Behind the corporate proxy the CLI must run on Node 22 (Node 26 breaks its proxy agent):

```bash
pnpm dlx --package=node@22 --package=shadcn-svelte@latest sh -c 'shadcn-svelte add -y <name> < /dev/null'
```

Then install any new dependencies the CLI lists with `pnpm add -w <pkg>` (its own install step fails
at the workspace root). Re-check that the `@custom-variant` block in `app.css` is intact, and run
`pnpm check`.

## 6. Verification

```bash
pnpm check && pnpm lint && pnpm test && pnpm build
pnpm preview:mock   # manual pass under the real CSP: no console violations
```

Then run the cross-repo `code-review` skill (`../documentation/.ai/skills/code-review/SKILL.md`).
