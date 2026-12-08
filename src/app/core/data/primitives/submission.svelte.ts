import type { UiError } from '../../errors/models/ui-error';
import { toUiError } from '../../errors/utils/ui-error';

export type SubmitResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false };

/**
 * One mutation at a time (form submit, delete): tracks `pending` and a display-ready `error`,
 * and ignores re-entrant calls (double clicks). Safe to create anywhere (no effects).
 */
export class Submission {
  pending = $state(false);
  error = $state.raw<UiError | null>(null);

  async run<T>(task: () => Promise<T>): Promise<SubmitResult<T>> {
    if (this.pending) {
      return { ok: false };
    }
    this.pending = true;
    this.error = null;
    try {
      return { ok: true, value: await task() };
    } catch (err: unknown) {
      this.error = toUiError(err);
      return { ok: false };
    } finally {
      this.pending = false;
    }
  }

  reset(): void {
    this.error = null;
  }
}
