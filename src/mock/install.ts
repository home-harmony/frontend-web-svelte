/**
 * `vite --mode mock`: replaces `fetch` for the API base URL and the Cognito domain, and turns the
 * Hosted UI redirects into in-app navigations. Only reachable through the `import.meta.env.MODE`
 * guard in main.ts, so real builds tree-shake it out entirely.
 */
import { auth } from '@app/core/auth/services/auth.svelte';
import { appConfig } from '@app/core/config/models/app-config';
import { isIdentityOnlyRoute, extractApiRelativePath } from '@app/core/http/utils/api-route-scope';
import type {
  AccountResponse,
  CreateAccountRequest,
  UpdateAccountRequest,
} from '@app/features/accounts/models/accounts-dto';
import { loadDb, MOCK_USER, saveDb, type MockDb } from './db';

const LATENCY_MS = 180;

class MockProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

export function installMockBackend(): void {
  const realFetch = globalThis.fetch.bind(globalThis);
  const cognitoBase = appConfig.cognitoDomain.replace(/\/+$/, '');

  globalThis.fetch = async (input, init) => {
    // Match on the raw URL: `new Request()` lower-cases the host, while the configured
    // placeholder bases (YOUR_API_ID, …) are mixed-case.
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (rawUrl.startsWith(`${cognitoBase}/oauth2/token`)) {
      await delay();
      return json(200, tokenResponse());
    }
    const path = extractApiRelativePath(rawUrl, appConfig.apiUrl);
    if (path === null) {
      return realFetch(input, init);
    }
    await delay();
    try {
      return await handleApi(new Request(input, init), rawUrl, path);
    } catch (err) {
      if (err instanceof MockProblem) {
        return problem(err.status, err.code);
      }
      return problem(500, 'INTERNAL_ERROR');
    }
  };

  auth.setRedirect((url) => {
    const target = new URL(url);
    if (target.pathname.endsWith('/oauth2/authorize')) {
      const state = target.searchParams.get('state') ?? '';
      window.location.assign(`/auth/callback?code=mock-code&state=${encodeURIComponent(state)}`);
    } else if (target.pathname.endsWith('/logout')) {
      window.location.assign('/auth/logout');
    }
  });

  console.info('[mock] FamilyLedger mock backend installed (API + Cognito faked in-browser).');
}

async function handleApi(request: Request, rawUrl: string, path: string): Promise<Response> {
  const method = request.method.toUpperCase();
  const familyHeader = request.headers.get('X-Family-Id');
  const db = loadDb();

  // ADR-0011 invariant check: identity-only routes must never carry X-Family-Id.
  if (isIdentityOnlyRoute(method, path)) {
    if (familyHeader) {
      console.error(`[mock] X-Family-Id must not be sent on ${method} ${path}`);
      throw new MockProblem(400, 'INVALID_FAMILY_ID');
    }
    if (method === 'GET' && path === '/profile/families') {
      return json(200, { items: db.families });
    }
  }

  if (!request.headers.get('Authorization')?.startsWith('Bearer ')) {
    throw new MockProblem(401, 'MISSING_CLAIMS');
  }
  if (!familyHeader) {
    throw new MockProblem(400, 'MISSING_FAMILY_ID');
  }
  const membership = db.families.find((f) => f.family.id === familyHeader);
  if (!membership) {
    throw new MockProblem(403, 'USER_NOT_IN_FAMILY');
  }
  if (db.deletedFamilyIds.includes(familyHeader)) {
    throw new MockProblem(410, 'FAMILY_DELETED');
  }

  const url = new URL(rawUrl);
  const segments = path.split('/').filter(Boolean);
  const familyAccounts = (db.accounts[familyHeader] ??= []);
  const myId = membership.membership.member_id;
  const isOwnerLike =
    membership.membership.role === 'owner' || membership.membership.role === 'member';
  const visible = (acc: AccountResponse) => isOwnerLike || acc.owner_member_id === myId;

  // GET /families/{id}/members
  if (method === 'GET' && segments[0] === 'families' && segments[2] === 'members') {
    if (segments[1] !== familyHeader) throw new MockProblem(400, 'FAMILY_ID_MISMATCH');
    return json(200, { items: db.members[familyHeader] ?? [] });
  }

  if (segments[0] !== 'accounts') {
    throw new MockProblem(404, 'UNKNOWN_ERROR');
  }

  // /accounts
  if (segments.length === 1) {
    if (method === 'GET') {
      const includeDeleted = url.searchParams.get('include_deleted') === 'true';
      const items = familyAccounts.filter(
        (a) => visible(a) && (includeDeleted || a.deleted_at === null),
      );
      return json(200, { items });
    }
    if (method === 'POST') {
      const body = (await request.json()) as CreateAccountRequest;
      validateName(body.name);
      if (body.kind !== 'credit_card' && body.credit_limit)
        throw new MockProblem(422, 'CREDIT_LIMIT_NOT_ALLOWED');
      const opening = body.opening_balance ?? '0.00';
      const created: AccountResponse = {
        id: crypto.randomUUID(),
        family_id: familyHeader,
        owner_member_id: (isOwnerLike && body.owner_member_id) || myId,
        name: body.name,
        kind: body.kind,
        currency: body.currency,
        opening_balance: { amount: opening, currency: body.currency },
        current_balance: { amount: opening, currency: body.currency },
        credit_limit: body.credit_limit
          ? { amount: body.credit_limit, currency: body.currency }
          : null,
        last_four: body.last_four ?? null,
        bank_name: body.bank_name ?? null,
        color: body.color ?? null,
        included_in_budget: body.included_in_budget,
        created_at: new Date().toISOString(),
        deleted_at: null,
      };
      familyAccounts.unshift(created);
      saveDb(db);
      return json(201, created);
    }
  }

  const accountId = segments[1] ?? '';
  const index = familyAccounts.findIndex((a) => a.id === accountId && visible(a));
  const target = familyAccounts[index];
  if (!target) {
    throw new MockProblem(404, 'ACCOUNT_NOT_FOUND');
  }

  if (segments.length === 2) {
    if (method === 'GET') return json(200, target);
    if (target.deleted_at !== null) throw new MockProblem(410, 'ACCOUNT_DELETED');
    if (method === 'PUT') {
      const body = (await request.json()) as UpdateAccountRequest;
      validateName(body.name);
      const updated: AccountResponse = {
        ...target,
        name: body.name,
        credit_limit: body.credit_limit
          ? { amount: body.credit_limit, currency: target.currency }
          : null,
        last_four: body.last_four ?? null,
        bank_name: body.bank_name ?? null,
        color: body.color ?? null,
        included_in_budget: body.included_in_budget,
      };
      familyAccounts[index] = updated;
      saveDb(db);
      return json(200, updated);
    }
    if (method === 'DELETE') {
      familyAccounts[index] = { ...target, deleted_at: new Date().toISOString() };
      saveDb(db);
      return new Response(null, { status: 204 });
    }
  }

  // GET /accounts/{id}/snapshots?limit&cursor — cursor is an opaque offset token.
  if (segments[2] === 'snapshots' && method === 'GET') {
    const all = db.snapshots[accountId] ?? [];
    const limit = Number(url.searchParams.get('limit') ?? '24');
    if (!Number.isInteger(limit) || limit < 1 || limit > 50)
      throw new MockProblem(400, 'INVALID_PAGE_LIMIT');
    const cursor = url.searchParams.get('cursor');
    const offset = cursor ? Number(atob(cursor)) : 0;
    if (!Number.isInteger(offset) || offset < 0) throw new MockProblem(400, 'INVALID_CURSOR');
    const items = all.slice(offset, offset + limit);
    const nextOffset = offset + items.length;
    const hasMore = nextOffset < all.length;
    return json(200, {
      items,
      has_more: hasMore,
      next_cursor: hasMore ? btoa(String(nextOffset)) : null,
    });
  }

  throw new MockProblem(405, 'METHOD_NOT_ALLOWED');
}

function validateName(name: string): void {
  const len = name.trim().length;
  if (len === 0 || len > 80) throw new MockProblem(422, 'INVALID_ACCOUNT_NAME');
}

function tokenResponse() {
  const now = Math.floor(Date.now() / 1000);
  const idToken = unsignedJwt({
    token_use: 'id',
    aud: appConfig.cognitoClientId,
    sub: MOCK_USER.sub,
    email: MOCK_USER.email,
    email_verified: true,
    name: MOCK_USER.name,
    iat: now,
    exp: now + 3600,
  });
  return {
    id_token: idToken,
    access_token: unsignedJwt({ token_use: 'access', sub: MOCK_USER.sub, exp: now + 3600 }),
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    token_type: 'Bearer',
  };
}

function unsignedJwt(payload: Record<string, unknown>): string {
  const encode = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.mock-signature`;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function problem(status: number, code: string): Response {
  const body = { type: 'about:blank', title: code, status, detail: `mock: ${code}`, code };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
}

export type { MockDb };
