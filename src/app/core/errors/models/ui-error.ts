import type { TranslationKey } from '../../i18n/models/messages-en';

/**
 * A failure ready for display. It stores the dictionary key, not translated text, so the message
 * follows locale switches: render it with `i18n.t(error.messageKey)` (or `<ErrorAlert>`).
 */
export interface UiError {
  /** HTTP status; `0` = network failure, `-1` = non-HTTP error. */
  readonly status: number;
  /** Backend `ProblemDetails.code`, `NETWORK_ERROR` or `UNKNOWN_ERROR`. */
  readonly code: string;
  readonly messageKey: TranslationKey;
}
