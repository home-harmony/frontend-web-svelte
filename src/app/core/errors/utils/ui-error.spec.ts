import { ApiHttpError } from '../../http/models/api-http-error';
import { toUiError } from './ui-error';

describe('toUiError', () => {
  it('maps a known problem code to its translation key, never to raw detail', () => {
    const err = new ApiHttpError({
      status: 404,
      code: 'ACCOUNT_NOT_FOUND',
      localizedMessage: 'x',
      problem: {
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        code: 'ACCOUNT_NOT_FOUND',
        detail: 'internal detail',
      },
    });

    expect(toUiError(err)).toEqual({
      status: 404,
      code: 'ACCOUNT_NOT_FOUND',
      messageKey: 'errors.ACCOUNT_NOT_FOUND',
    });
  });

  it('maps a network failure (status 0) by status', () => {
    const err = new ApiHttpError({
      status: 0,
      code: 'NETWORK_ERROR',
      localizedMessage: 'x',
      problem: null,
    });

    const ui = toUiError(err);
    expect(ui.status).toBe(0);
    expect(ui.messageKey).toMatch(/^errors\./);
  });

  it('maps anything else to UNKNOWN_ERROR', () => {
    expect(toUiError(new TypeError('boom'))).toEqual({
      status: -1,
      code: 'UNKNOWN_ERROR',
      messageKey: 'errors.UNKNOWN_ERROR',
    });
  });
});
