/** Handle for one in-flight request generation. */
export interface RequestTicket {
  readonly signal: AbortSignal;
  /** False once a newer generation started or the guard was cancelled. */
  isCurrent(): boolean;
}

/**
 * "Only the latest request wins": `start()` aborts the previous generation and opens a new one;
 * `join()` attaches follow-up work (load more) to the current generation without aborting it.
 */
export class LatestRequest {
  #generation = 0;
  #controller = new AbortController();

  start(): RequestTicket {
    this.#controller.abort();
    this.#controller = new AbortController();
    this.#generation += 1;
    return this.join();
  }

  join(): RequestTicket {
    const generation = this.#generation;
    const { signal } = this.#controller;
    return { signal, isCurrent: () => generation === this.#generation && !signal.aborted };
  }

  cancel(): void {
    this.#controller.abort();
    this.#generation += 1;
  }
}
