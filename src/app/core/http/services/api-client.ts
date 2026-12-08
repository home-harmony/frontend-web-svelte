import { auth } from '../../auth/services/auth.svelte';
import { appConfig } from '../../config/models/app-config';
import { activeFamily } from '../../context/stores/active-family.svelte';
import { isProblemDetails } from '../../errors/utils/problem-details';
import { i18n } from '../../i18n/services/i18n.svelte';
import { ApiHttpError } from '../models/api-http-error';
import { requiresFamilyHeader } from '../utils/api-route-scope';

export type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  /** Cancels the request; an aborted request rejects with the native `AbortError`, untouched. */
  readonly signal?: AbortSignal;
}

export interface ApiClientDeps {
  readonly apiUrl: string;
  readonly auth: {
    readonly session: { readonly refreshToken?: string } | null;
    getValidIdToken(): Promise<string | null>;
    refreshSession(): Promise<boolean>;
    clearSession(): void;
    startLogin(returnUrl?: string): Promise<void>;
  };
  readonly activeFamily: { readonly activeFamilyId: string | null };
  readonly i18n: { translateError(error: unknown): string };
  readonly currentUrl: () => string;
  readonly fetch: typeof fetch;
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * One `fetch` wrapper replaces Angular's three HTTP interceptors:
 * 1. `Authorization: Bearer <IdToken>` with a single refresh-and-retry on 401;
 * 2. `X-Family-Id` on family-scoped routes only (never on identity-only routes, ADR-0011);
 * 3. RFC 9457 `application/problem+json` → localized {@link ApiHttpError} (raw `detail` never shown).
 */
export function createApiClient(deps: ApiClientDeps) {
  const baseUrl = deps.apiUrl.replace(/\/+$/, '');

  async function request<T>(
    method: string,
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const url = buildUrl(baseUrl, path, options.query);
    const token = await deps.auth.getValidIdToken();
    let response = await send(method, url, options, token);

    if (response.status === 401) {
      response = await retryAfterRefresh(method, url, options, response);
    }
    if (!response.ok) {
      throw await toApiError(response);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  async function retryAfterRefresh(
    method: string,
    url: string,
    options: ApiRequestOptions,
    unauthorized: Response,
  ): Promise<Response> {
    const refreshed = deps.auth.session?.refreshToken ? await deps.auth.refreshSession() : false;
    const nextToken = refreshed ? await deps.auth.getValidIdToken() : null;
    if (!nextToken) {
      deps.auth.clearSession();
      void deps.auth.startLogin(deps.currentUrl());
      return unauthorized;
    }
    const retried = await send(method, url, options, nextToken);
    if (retried.status === 401) {
      deps.auth.clearSession();
      void deps.auth.startLogin(deps.currentUrl());
    }
    return retried;
  }

  async function send(
    method: string,
    url: string,
    options: ApiRequestOptions,
    token: string | null,
  ): Promise<Response> {
    const headers = new Headers({ Accept: 'application/json', ...options.headers });
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const familyId = deps.activeFamily.activeFamilyId;
    if (familyId && !headers.has('X-Family-Id') && requiresFamilyHeader(method, url, baseUrl)) {
      headers.set('X-Family-Id', familyId);
    }
    if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    try {
      return await deps.fetch(url, {
        method,
        headers,
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
    } catch (cause) {
      if (options.signal?.aborted) {
        throw cause;
      }
      throw new ApiHttpError({
        status: 0,
        code: 'NETWORK_ERROR',
        localizedMessage: deps.i18n.translateError({ status: 0 }),
        problem: null,
        cause,
      });
    }
  }

  async function toApiError(response: Response): Promise<ApiHttpError> {
    const body: unknown = await response.json().catch(() => null);
    const problem = isProblemDetails(body) ? body : null;
    return new ApiHttpError({
      status: response.status,
      code: problem?.code ?? 'UNKNOWN_ERROR',
      localizedMessage: deps.i18n.translateError(problem ?? { status: response.status }),
      problem,
    });
  }

  return {
    get: <T>(path: string, options?: ApiRequestOptions) => request<T>('GET', path, options),
    post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('POST', path, { ...options, body }),
    put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PUT', path, { ...options, body }),
    patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>('PATCH', path, { ...options, body }),
    delete: <T = void>(path: string, options?: ApiRequestOptions) =>
      request<T>('DELETE', path, options),
  };
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, QueryValue>>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined) {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}${search ? `?${search}` : ''}`;
}

export const api = createApiClient({
  apiUrl: appConfig.apiUrl,
  auth,
  activeFamily,
  i18n,
  currentUrl: () => `${window.location.pathname}${window.location.search}`,
  fetch: (...args) => globalThis.fetch(...args),
});
