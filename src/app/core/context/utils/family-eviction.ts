import { ApiHttpError } from '../../http/models/api-http-error';

/** 410 FAMILY_DELETED / 403 USER_NOT_IN_FAMILY: the active workspace must leave the switcher. */
export function isFamilyEvictionError(err: unknown): err is ApiHttpError {
  return (
    err instanceof ApiHttpError &&
    (err.code === 'FAMILY_DELETED' || err.code === 'USER_NOT_IN_FAMILY')
  );
}
