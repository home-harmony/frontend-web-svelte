import { ApiHttpError } from '../../http/models/api-http-error';
import type { UiError } from '../models/ui-error';
import { resolveProblemErrorKey } from './problem-details';

/** Normalizes anything thrown by an API call into a {@link UiError} (never exposes raw `detail`). */
export function toUiError(err: unknown): UiError {
  if (err instanceof ApiHttpError) {
    return {
      status: err.status,
      code: err.code,
      messageKey: resolveProblemErrorKey(err.problem ?? { status: err.status }),
    };
  }
  return { status: -1, code: 'UNKNOWN_ERROR', messageKey: 'errors.UNKNOWN_ERROR' };
}
