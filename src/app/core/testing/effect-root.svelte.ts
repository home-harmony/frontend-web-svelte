import { flushSync } from 'svelte';

/**
 * Test helper: builds rune classes that register `$effect`s (primitives, page models) outside a
 * component. `$effect.root` owns the effects, `flushSync` runs them; call `dispose()` at the end.
 */
export function withEffectRoot<T>(create: () => T): { value: T; dispose: () => void } {
  let value!: T;
  const dispose = $effect.root(() => {
    value = create();
  });
  flushSync();
  return { value, dispose };
}

/** Lets mocked async loaders settle (a macrotask flush, not a timed sleep). */
export function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
