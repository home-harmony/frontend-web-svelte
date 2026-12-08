import { untrack } from 'svelte';
import type { UiError } from '../../errors/models/ui-error';
import { toUiError } from '../../errors/utils/ui-error';
import { LatestRequest, type RequestTicket } from '../utils/latest-request';

export interface ResourceOptions<K, T> {
  /** Reactive key. A new value (by JSON identity) triggers a load; `null` disables and resets. */
  readonly key: () => K | null;
  readonly load: (key: NoInfer<K>, signal: AbortSignal) => Promise<T>;
  /** Value while disabled or before the first response for a key. */
  readonly initial: T;
  /** Return `true` when the error was fully handled (it is then not exposed as `error`). */
  readonly onError?: (err: unknown, key: NoInfer<K>) => boolean;
}

/**
 * Keyed async data for a component: loads when `key()` changes, keeps only the latest response
 * (older ones are aborted/ignored), and exposes `data`, `loading`, `error`.
 *
 * Create it during component initialisation (it registers `$effect`s, like any rune-based helper).
 */
export class Resource<K, T> {
  data = $state.raw() as T;
  loading = $state(false);
  error = $state.raw<UiError | null>(null);

  readonly #options: ResourceOptions<K, T>;
  readonly #request = new LatestRequest();
  #key: K | null = null;
  #keyId: string | null = null;

  constructor(options: ResourceOptions<K, T>) {
    this.#options = options;
    this.data = options.initial;

    $effect(() => {
      const key = options.key();
      untrack(() => this.#applyKey(key));
    });
    $effect(() => () => this.#request.cancel());
  }

  /** The key of the current data, or `null` while disabled. */
  get currentKey(): K | null {
    return this.#key;
  }

  /** Re-fetches the current key (e.g. after a mutation elsewhere). */
  reload(): Promise<void> {
    return this.#key === null ? Promise.resolve() : this.#fetch(this.#key);
  }

  /** Local patch after a successful mutation, without a round trip. */
  update(mutator: (current: T) => T): void {
    this.data = mutator(this.data);
  }

  /** Ticket bound to the current generation, for follow-up requests (see CursorList). */
  protected joinRequest(): RequestTicket {
    return this.#request.join();
  }

  /** Hook for subclasses: called whenever state resets (new key, disable, reload start). */
  protected onReset(): void {}

  #applyKey(key: K | null): void {
    const keyId = key === null ? null : JSON.stringify(key);
    if (keyId === this.#keyId) {
      return;
    }
    this.#keyId = keyId;
    this.#key = key;
    this.data = this.#options.initial;
    if (key === null) {
      this.#request.cancel();
      this.loading = false;
      this.error = null;
      this.onReset();
      return;
    }
    void this.#fetch(key);
  }

  async #fetch(key: K): Promise<void> {
    const ticket = this.#request.start();
    this.loading = true;
    this.error = null;
    this.onReset();
    try {
      const value = await this.#options.load(key, ticket.signal);
      if (ticket.isCurrent()) {
        this.data = value;
      }
    } catch (err: unknown) {
      if (ticket.isCurrent() && !this.#options.onError?.(err, key)) {
        this.error = toUiError(err);
      }
    } finally {
      if (ticket.isCurrent()) {
        this.loading = false;
      }
    }
  }
}
