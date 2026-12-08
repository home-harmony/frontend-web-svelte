# Frontend Styling, shadcn-svelte & CSP Rules

> Applies to `src/app.css`, `src/styles/*.css`, `<style>` blocks in `.svelte` files and `src/lib/components/ui/**`.

---

## 1. Three-layer styling

1. **Layer 1: primitives (`src/lib/components/ui/*`, shadcn-svelte `lyra` on bits-ui).**
   - Variants live in the component via `tailwind-variants` (`tv(...)`).
   - Whenever reuse involves variants, DOM structure or ARIA behaviour, build a component (in `lib/ui` or `shared/components`), never copy-pasted class strings.
2. **Layer 2: shared semantic surfaces (`src/styles/components.css`, inside `@layer components`).**
   - Cross-cutting layout and financial idioms use `.fl-*` classes (`.fl-page`, `.fl-page-header`, `.fl-alert-error`, `.fl-banner-notice`, `.fl-field*`, `.fl-subtle-box`, `.fl-tabular`, …).
   - Keep the set small, around 15–30 classes, built on `var(--*)` tokens.
3. **Layer 3: in the component.**
   - **Tailwind utilities in markup are the default** (the shadcn idiom): layout, spacing, typography, and state via `data-*:` and `aria-*:` variants.
   - **Use a scoped `<style>` block** when a component has non-trivial state styling, or when the class list would exceed about 8 utilities on one element (see `MoneyDisplay.svelte`). Use native CSS nesting and `var(--*)` tokens there.
   - **Combine and override classes with `cn()`** from `$lib/utils`, never string concatenation, so tailwind-merge resolves conflicts.

## 2. Tokens and themes

- **Use semantic tokens only:** `bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`, `var(--chart-1)`, …
  - No raw colours (`#…`, `oklch(…)`, `text-green-600`) in components.
  - The only exception is user-chosen account colours.
- **The four OKLCH palettes in `src/app.css` are locked:** `heritage-forest`, `private-navy`, `slate`, `zinc`, each with light and dark. Changing them needs explicit human approval.
- **Theme switching:** `:root[data-theme=…]` for palettes and `:root.dark` for dark mode. Components must work in all 8 combinations without per-theme CSS.
- **`--radius: 0rem`:** the design is square. Don't add rounded corners locally.
- **Money and figures** use `.fl-tabular` (`font-variant-numeric: tabular-nums`). Signed amounts render through `MoneyDisplay` (`tone="signed"`), never ad-hoc green or red classes.

## 3. State variants (bits-ui ↔ Tailwind)

- **`src/app.css` maps** `data-open/closed/checked/unchecked/active/selected/highlighted/disabled/inset/placeholder/horizontal/vertical` to both bits-ui's `data-state=…` / `data-orientation` and boolean `data-x` attributes.
- **Keep that block whenever you re-run the shadcn CLI.** Without it, switches disappear, every nav item looks active and animations break.
- **In app components, style state through these variants** or `aria-*:` variants, not JS-computed class names.

## 4. Prohibitions

- **No `:global(...)` in components.** Global rules belong in `src/app.css` (`@layer base`) or `components.css`.
- **No `@apply` in component `<style>`.** Write native CSS with tokens. `@apply` is acceptable only in `app.css` `@layer base`.
- **No inline `style="…"` strings** for static styling. Use `style:prop={value}` only for genuinely dynamic values (width percentages, user colours).
- **No unlayered global resets.** Keep resets in `@layer base`.
- **No `!important`.** Fix specificity with layers or `cn()`.

## 5. CloudFront CSP (ADR-0021)

- **The policy:** `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: https:`, `frame-ancestors 'none'`.
  - No external script, stylesheet or font CDNs (no Google Fonts); the font stack is the system stack.
  - Inline styles are allowed (bits-ui positioning and the chart `<style>` rely on them); inline scripts are not.
- **Verify layout or third-party UI changes** with `pnpm preview:mock`, which sends the exact header. The console must show no `script-src` or `style-src` violations.
