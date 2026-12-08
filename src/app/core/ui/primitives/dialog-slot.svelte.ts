/**
 * "Which item is this dialog open for": replaces an `open` flag plus a `selected` variable.
 * The item may itself be `null` (e.g. a form dialog in create mode), hence the wrapper.
 * Safe to create anywhere (no effects).
 */
export class DialogSlot<T> {
  #state = $state.raw<{ readonly item: T } | null>(null);

  get isOpen(): boolean {
    return this.#state !== null;
  }

  /** The item the dialog was opened for; `undefined` while closed. */
  get item(): T | undefined {
    return this.#state?.item;
  }

  open(item: T): void {
    this.#state = { item };
  }

  close(): void {
    this.#state = null;
  }
}
