# AGENTS.md — `frontend-web-svelte/` (Svelte 5 SPA)

> Entry point for AI agents working in `frontend-web-svelte/`. Status: **closed spike** (read-only evidence). It
> evaluated Svelte 5 + shadcn-svelte as a successor of `../frontend-web`. The decision was to keep
> Angular: see [ADR-0024](../documentation/decisions/0024-retain-angular-over-svelte.md). Do not add features here.
> Cross-repo governance and domain rules: [`../documentation/AGENTS.md`](../documentation/AGENTS.md).

---

## 1. Reading order

1. [`README.md`](./README.md): stack, commands, mock mode, layout
2. [`.ai/rules/frontend-svelte.md`](./.ai/rules/frontend-svelte.md): DAG, role folders, runes,
   components, state, data loading, routing, clean code, security invariants
3. [`.ai/rules/frontend-styling.md`](./.ai/rules/frontend-styling.md): 3-layer styling
   (shadcn-svelte → `.fl-*` → Tailwind/scoped CSS), locked OKLCH themes, state variants, strict CSP
4. [`SPIKE-REPORT.md`](./SPIKE-REPORT.md): measured results and known risks
5. [`tooling/README.md`](./tooling/README.md): why a TypeScript 6 island sits next to TS 7
6. [`../documentation/architecture/api-design.md`](../documentation/architecture/api-design.md) and
   [`../documentation/domain/ubiquitous-language.md`](../documentation/domain/ubiquitous-language.md)

---

## 2. Rules and skills index

### A. Modular rules (always enforced)

- **Common workspace rules** (via [`../documentation/AGENTS.md`](../documentation/AGENTS.md)):
  [`../documentation/.ai/rules/common.md`](../documentation/.ai/rules/common.md)

@[Frontend Svelte Rules](./.ai/rules/frontend-svelte.md)
@[Frontend Styling & CSP Rules](./.ai/rules/frontend-styling.md)

### B. Skills (auto-discovered via `.agents/skills.json`)

| Scope          | Task                                                                                                               | Skill (`SKILL.md`)                                                                                             |
| :------------- | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Frontend**   | Build or refactor slices, pages, dialogs, stores, API modules, routes, styling; add shadcn components              | [`.ai/skills/svelte-patterns/SKILL.md`](./.ai/skills/svelte-patterns/SKILL.md)                                 |
| **Frontend**   | Write Vitest tests: utils, rune stores, API client, components, role matrix, eviction, no-detail-leak, i18n parity | [`.ai/skills/svelte-testing/SKILL.md`](./.ai/skills/svelte-testing/SKILL.md)                                   |
| **Cross-repo** | Align the domain glossary, research, propose an ADR                                                                | [`../documentation/.ai/skills/domain-and-adr/SKILL.md`](../documentation/.ai/skills/domain-and-adr/SKILL.md)   |
| **Cross-repo** | Draft or review specs, slice roadmap epics                                                                         | [`../documentation/.ai/skills/spec-driven-dev/SKILL.md`](../documentation/.ai/skills/spec-driven-dev/SKILL.md) |
| **Cross-repo** | Post-coding self-review, One-Way Door PR check                                                                     | [`../documentation/.ai/skills/code-review/SKILL.md`](../documentation/.ai/skills/code-review/SKILL.md)         |

---

## 3. UI mock approval gate

Before writing markup for any **new** screen, form or dialog, present an interactive mockup built on
the locked OKLCH tokens (`src/app.css`) and wait for human approval. Refactors that keep an approved
layout are exempt.

---

## 4. Mandatory verification gates

Before finishing any code change:

```bash
pnpm check   # tsc 7 (.ts) + svelte-check (TS 6, .svelte, a11y warnings fail)
pnpm lint    # ESLint incl. DAG rules + Prettier
pnpm test
pnpm build
```

- UI or third-party changes: also run `pnpm preview:mock` and confirm no CSP violations in the console.
- Run [`code-review`](../documentation/.ai/skills/code-review/SKILL.md) after every coding change.
- Change files with the editor tools, not shell redirection.
- Scratch notes go in `.ai/local/` (git-ignored).
