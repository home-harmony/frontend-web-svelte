import type { ProblemDetails } from '../../errors/models/problem-details';

/**
 * Every failed API call rejects with this error. `localizedMessage` is the only user-facing text;
 * the raw backend `detail` stays inside `problem` for diagnostics (ADR-0021).
 */
export class ApiHttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly localizedMessage: string;
  readonly problem: ProblemDetails | null;

  constructor(params: {
    readonly status: number;
    readonly code: string;
    readonly localizedMessage: string;
    readonly problem: ProblemDetails | null;
    readonly cause?: unknown;
  }) {
    super(params.localizedMessage, { cause: params.cause });
    this.name = 'ApiHttpError';
    this.status = params.status;
    this.code = params.code;
    this.localizedMessage = params.localizedMessage;
    this.problem = params.problem;
  }
}
