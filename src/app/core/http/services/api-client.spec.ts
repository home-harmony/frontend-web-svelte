import { ApiHttpError } from '../models/api-http-error';
import { createApiClient, type ApiClientDeps } from './api-client';

const API = 'https://api.example.test/dev';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';

type FetchCall = { url: string; method: string; headers: Headers; body: string | undefined };

function setup(responses: Response[], overrides: Partial<ApiClientDeps['auth']> = {}) {
  const calls: FetchCall[] = [];
  let token = 'id-token-1';
  const auth = {
    session: { refreshToken: 'refresh-1' } as { refreshToken?: string } | null,
    getValidIdToken: vi.fn(async () => token),
    refreshSession: vi.fn(async () => {
      token = 'id-token-2';
      return true;
    }),
    clearSession: vi.fn(),
    startLogin: vi.fn(async () => {}),
    ...overrides,
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: init?.body as string | undefined,
    });
    const next = responses.shift();
    if (!next) throw new TypeError('Failed to fetch');
    return next;
  });
  const client = createApiClient({
    apiUrl: `${API}/`,
    auth,
    activeFamily: { activeFamilyId: FAMILY_ID },
    i18n: {
      translateError: (e: unknown) =>
        typeof e === 'object' && e && 'code' in e ? `t:${String(e.code)}` : 't:fallback',
    },
    currentUrl: () => '/workspace/accounts?kind=cash',
    fetch: fetchMock as unknown as typeof fetch,
  });
  return { client, calls, auth };
}

const ok = (body: unknown = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
const status = (code: number) => new Response('null', { status: code });

describe('createApiClient (replaces Angular auth / family / error interceptors)', () => {
  it('attaches Authorization: Bearer <IdToken> and serializes query + JSON body', async () => {
    const { client, calls } = setup([ok({ id: 'a' })]);
    await client.post('/accounts', { name: 'X' }, { query: { dry: true, skip: null } });

    expect(calls[0]?.url).toBe(`${API}/accounts?dry=true`);
    expect(calls[0]?.headers.get('Authorization')).toBe('Bearer id-token-1');
    expect(calls[0]?.headers.get('Content-Type')).toBe('application/json');
    expect(calls[0]?.body).toBe('{"name":"X"}');
  });

  it('sends X-Family-Id on family-scoped routes only (never on the 3 identity-only routes)', async () => {
    const { client, calls } = setup(Array.from({ length: 9 }, () => ok()));
    await client.get('/profile/families');
    await client.post('/families', {});
    await client.post(`/families/${FAMILY_ID}/members`, {});
    await client.get(`/families/${FAMILY_ID}/members`);
    await client.get('/accounts');
    await client.put('/accounts/abc', {});
    await client.delete('/accounts/abc');
    await client.get('/accounts/abc/snapshots');
    await client.patch(`/families/${FAMILY_ID}`, {});

    const withHeader = calls.map((c) => c.headers.get('X-Family-Id'));
    expect(withHeader.slice(0, 3)).toEqual([null, null, null]);
    expect(withHeader.slice(3)).toEqual(Array(6).fill(FAMILY_ID));
  });

  it('refreshes once and retries a 401 with the new token', async () => {
    const { client, calls, auth } = setup([status(401), ok({ items: [] })]);
    await expect(client.get('/accounts')).resolves.toEqual({ items: [] });

    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(calls.map((c) => c.headers.get('Authorization'))).toEqual([
      'Bearer id-token-1',
      'Bearer id-token-2',
    ]);
  });

  it('clears the session and restarts login with the current URL when refresh fails', async () => {
    const { client, auth } = setup([status(401)], { refreshSession: vi.fn(async () => false) });
    await expect(client.get('/accounts')).rejects.toBeInstanceOf(ApiHttpError);

    expect(auth.clearSession).toHaveBeenCalled();
    expect(auth.startLogin).toHaveBeenCalledWith('/workspace/accounts?kind=cash');
  });

  it('maps RFC 9457 problem+json to a localized ApiHttpError without leaking raw detail', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Gone',
      status: 410,
      detail: 'internal: family 123 tombstoned',
      code: 'FAMILY_DELETED',
    };
    const { client } = setup([
      new Response(JSON.stringify(problem), {
        status: 410,
        headers: { 'Content-Type': 'application/problem+json' },
      }),
    ]);

    const error = await client.get('/accounts').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiHttpError);
    expect(error).toMatchObject({
      status: 410,
      code: 'FAMILY_DELETED',
      localizedMessage: 't:FAMILY_DELETED',
    });
    expect((error as ApiHttpError).message).not.toContain('tombstoned');
  });

  it('turns a network failure into status 0 / NETWORK_ERROR and returns undefined for 204', async () => {
    const { client } = setup([new Response(null, { status: 204 })]);
    await expect(client.delete('/accounts/abc')).resolves.toBeUndefined();
    await expect(client.get('/accounts')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
