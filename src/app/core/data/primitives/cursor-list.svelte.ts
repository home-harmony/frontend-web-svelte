import { toUiError } from '../../errors/utils/ui-error';
import type { CursorPageResponse } from '../../http/models/cursor-page-dto';
import { Resource } from './resource.svelte';

export interface CursorListOptions<K, T> {
  readonly key: () => K | null;
  readonly loadPage: (
    key: NoInfer<K>,
    cursor: string | null,
    signal: AbortSignal,
  ) => Promise<CursorPageResponse<T>>;
  readonly onError?: (err: unknown, key: NoInfer<K>) => boolean;
}

const EMPTY: CursorPageResponse<never> = { items: [], next_cursor: null, has_more: false };

/**
 * Cursor-paginated list: the first page loads with the key (like {@link Resource});
 * `loadMore()` appends pages and is discarded if the key changes meanwhile.
 * `data` holds the accumulated wire page; read it through `items` / `hasMore`.
 */
export class CursorList<K, T> extends Resource<K, CursorPageResponse<T>> {
  loadingMore = $state(false);

  readonly #loadPage: CursorListOptions<K, T>['loadPage'];

  constructor(options: CursorListOptions<K, T>) {
    super({
      key: options.key,
      initial: EMPTY,
      load: (key, signal) => options.loadPage(key, null, signal),
      ...(options.onError ? { onError: options.onError } : {}),
    });
    this.#loadPage = options.loadPage;
  }

  get items(): readonly T[] {
    return this.data.items;
  }

  get hasMore(): boolean {
    return this.data.has_more;
  }

  async loadMore(): Promise<void> {
    const key = this.currentKey;
    const cursor = this.data.next_cursor;
    if (key === null || cursor === null || this.loadingMore || this.loading) {
      return;
    }
    const ticket = this.joinRequest();
    this.loadingMore = true;
    try {
      const page = await this.#loadPage(key, cursor, ticket.signal);
      if (ticket.isCurrent()) {
        this.data = { ...page, items: [...this.data.items, ...page.items] };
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
