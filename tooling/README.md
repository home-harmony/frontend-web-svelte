# `tooling/` — TypeScript 6 island

The app compiles and type-checks with **TypeScript 7** (`typescript@^7`, the native Go compiler),
pinned in the root `package.json`. TypeScript 7.0 does not ship the classic JavaScript compiler API
(`require('typescript')` only exposes `version` and `unstable/*` entry points), and two tools still
depend on that API:

| Tool                | Needs it for                    | Declared peer             |
| :------------------ | :------------------------------ | :------------------------ |
| `svelte-check`      | type-checking `.svelte` files   | `typescript ^5 \|\| ^6`   |
| `typescript-eslint` | parsing TS/Svelte-TS for ESLint | `typescript >=4.8.4 <6.1` |

pnpm resolves a peer dependency from the nearest package that depends on the tool, and neither
`overrides` nor `packageExtensions` can redirect a peer. So these tools live in this separate
workspace package, which depends on `typescript@6.0.3`; their `typescript` peer resolves here, not
to the root's TS 7.

Root scripts call the binaries directly (`tooling/node_modules/.bin/svelte-check`,
`tooling/node_modules/.bin/eslint`), so they run from the project root but load TS 6 from here.
The ESLint config itself lives in `tooling/eslint.base.js` (so its imports resolve against
`tooling/node_modules`); the root `eslint.config.js` only re-exports it.

The native `tsc` 7 pass (`tsconfig.native.json`) covers plain `.ts` files only: TS 7 has no plugin
API, so it cannot see inside `.svelte` files. svelte-check (TS 6) covers everything.

**Exit criteria:** when `svelte-check` and `typescript-eslint` accept `typescript ^7` (`svelte2tsx`
already accepts `^7.1.0-0`), move them back to the root `devDependencies` and delete this package.
