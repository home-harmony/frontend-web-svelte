import { toUiError } from '../../errors/utils/ui-error';
import { Resource } from './resource.svelte';

/** Backend cursor page shape (`CursorPageResponse<T>`). */
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly next_cursor: string | null;
  readonly has_more: boolean;
}

export interface CursorListState<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
}

export interface CursorListOptions<K, T> {
  readonly key: () => K | null;
  readonly loadPage: (
    key: NoInfer<K>,
    cursor: string | null,
    signal: AbortSignal,
  ) => Promise<CursorPage<T>>;
  readonly onError?: (err: unknown, key: NoInfer<K>) => boolean;
}

const EMPTY: CursorListState<never> = { items: [], nextCursor: null, hasMore: false };

/**
 * Cursor-paginated list: the first page loads with the key (like {@link Resource});
 * `loadMore()` appends pages and is discarded if the key changes meanwhile.
 */
export class CursorList<K, T> extends Resource<K, CursorListState<T>> {
  loadingMore = $state(false);

  readonly #loadPage: CursorListOptions<K, T>['loadPage'];

  constructor(options: CursorListOptions<K, T>) {
    super({
      key: options.key,
      initial: EMPTY,
      load: async (key, signal) => toState(await options.loadPage(key, null, signal)),
      ...(options.onError ? { onError: options.onError } : {}),
    });
    this.#loadPage = options.loadPage;
  }

  get items(): readonly T[] {
    return this.data.items;
  }

  get hasMore(): boolean {
    return this.data.hasMore;
  }

  async loadMore(): Promise<void> {
    const key = this.currentKey;
    const cursor = this.data.nextCursor;
    if (key === null || cursor === null || this.loadingMore || this.loading) {
      return;
    }
    const ticket = this.joinRequest();
    this.loadingMore = true;
    try {
      const page = await this.#loadPage(key, cursor, ticket.signal);
      if (ticket.isCurrent()) {
        const next = toState(page);
        this.data = { ...next, items: [...this.data.items, ...next.items] };
      }
    } catch (err: unknown) {
      if (ticket.isCurrent()) {
        this.error = toUiError(err);
      }
    } finally {
      if (ticket.isCurrent()) {
        this.loadingMore = false;
      }
    }
  }

  protected override onReset(): void {
    this.loadingMore = false;
  }
}

function toState<T>(page: CursorPage<T>): CursorListState<T> {
  return { items: page.items, nextCursor: page.next_cursor, hasMore: page.has_more };
}
