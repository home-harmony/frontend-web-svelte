import { flushSync } from 'svelte';
import { ApiHttpError } from '../../http/models/api-http-error';
import type { CursorPageResponse } from '../../http/models/cursor-page-dto';
import { CursorList } from './cursor-list.svelte';
import { Resource, type ResourceOptions } from './resource.svelte';

/** Deferred promise: lets a test decide when (and in which order) responses arrive. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Runs rune code outside a component: `$effect.root` owns the effects, `flushSync` runs them. */
function withRoot<T>(create: () => T): { value: T; dispose: () => void } {
  let value!: T;
  const dispose = $effect.root(() => {
    value = create();
  });
  flushSync();
  return { value, dispose };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Resource', () => {
  it('loads for the key and reloads when the key changes', async () => {
    let id = $state<string | null>('a');
    const load = vi.fn(async (key: string) => `data-${key}`);
    const { value: res, dispose } = withRoot(
      () => new Resource({ key: () => id, load, initial: '' }),
    );

    expect(res.loading).toBe(true);
    await settle();
    expect(res.data).toBe('data-a');

    id = 'b';
    flushSync();
    expect(res.data).toBe(''); // reset to initial while the new key loads
    await settle();
    expect(res.data).toBe('data-b');
    expect(load).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('does not reload for a structurally equal key', async () => {
    let filter = $state({ deleted: false });
    const load = vi.fn(async () => 1);
    const { dispose } = withRoot(
      () => new Resource({ key: () => ({ ...filter }), load, initial: 0 }),
    );
    await settle();

    filter = { deleted: false };
    flushSync();
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('keeps only the latest response (out-of-order arrival) and aborts the stale one', async () => {
    let id = $state('a');
    const pending = { a: deferred<string>(), b: deferred<string>() };
    const signals: AbortSignal[] = [];
    const load: ResourceOptions<string, string>['load'] = (key, signal) => {
      signals.push(signal);
      return pending[key as 'a' | 'b'].promise;
    };
    const { value: res, dispose } = withRoot(
      () => new Resource({ key: () => id, load, initial: '' }),
    );

    id = 'b';
    flushSync();
    pending.b.resolve('B');
    await settle();
    pending.a.resolve('A'); // late answer for the old key
    await settle();

    expect(res.data).toBe('B');
    expect(signals[0]?.aborted).toBe(true);
    dispose();
  });

  it('a null key disables the resource and resets it', async () => {
    let enabled = $state(true);
    const { value: res, dispose } = withRoot(
      () =>
        new Resource({
          key: () => (enabled ? 'k' : null),
          load: async () => 'x',
          initial: 'empty',
        }),
    );
    await settle();
    expect(res.data).toBe('x');

    enabled = false;
    flushSync();
    expect(res.data).toBe('empty');
    expect(res.loading).toBe(false);
    dispose();
  });

  it('exposes a UiError unless onError handles it', async () => {
    const failure = new ApiHttpError({
      status: 500,
      code: 'E',
      localizedMessage: 'x',
      problem: null,
    });
    const handled = vi.fn(() => true);
    const { value, dispose } = withRoot(() => ({
      plain: new Resource({ key: () => 'k', load: () => Promise.reject(failure), initial: 0 }),
      quiet: new Resource({
        key: () => 'k',
        load: () => Promise.reject(failure),
        initial: 0,
        onError: handled,
      }),
    }));
    await settle();

    expect(value.plain.error?.status).toBe(500);
    expect(value.quiet.error).toBeNull();
    expect(handled).toHaveBeenCalledWith(failure, 'k');
    dispose();
  });
});

describe('CursorList', () => {
  const page = (items: number[], next: string | null): CursorPageResponse<number> => ({
    items,
    next_cursor: next,
    has_more: next !== null,
  });

  it('appends pages with loadMore and stops when exhausted', async () => {
    const loadPage = vi.fn(async (_key: string, cursor: string | null) =>
      cursor === null ? page([1, 2], 'c2') : page([3], null),
    );
    const { value: list, dispose } = withRoot(() => new CursorList({ key: () => 'k', loadPage }));
    await settle();
    expect(list.items).toEqual([1, 2]);
    expect(list.hasMore).toBe(true);

    await list.loadMore();
    expect(list.items).toEqual([1, 2, 3]);
    expect(list.hasMore).toBe(false);

    await list.loadMore(); // no cursor → no request
    expect(loadPage).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('discards a loadMore response that arrives after the key changed', async () => {
    let key = $state('a');
    const more = deferred<CursorPageResponse<number>>();
    const loadPage = vi.fn((k: string, cursor: string | null) =>
      cursor === null ? Promise.resolve(page(k === 'a' ? [1] : [9], 'next')) : more.promise,
    );
    const { value: list, dispose } = withRoot(() => new CursorList({ key: () => key, loadPage }));
    await settle();

    const loading = list.loadMore();
    expect(list.loadingMore).toBe(true);
    key = 'b';
    flushSync();
    await settle();
    more.resolve(page([2], null));
    await loading;

    expect(list.items).toEqual([9]);
    expect(list.loadingMore).toBe(false);
    dispose();
  });
});
