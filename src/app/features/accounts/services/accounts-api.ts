import type { CursorPageResponse } from '@app/core/http/models/cursor-page-dto';
import { api } from '@app/core/http/services/api-client';
import type {
  AccountResponse,
  AccountSnapshotResponse,
  CreateAccountRequest,
  ListAccountsResponse,
  UpdateAccountRequest,
} from '../models/accounts-dto';

/** `/accounts/**` — family-scoped, so every call carries `X-Family-Id` via the API client. */
export const accountsApi = {
  listAccounts: (includeDeleted = false, signal?: AbortSignal) =>
    api.get<ListAccountsResponse>('/accounts', {
      query: { include_deleted: includeDeleted ? 'true' : null },
      ...(signal ? { signal } : {}),
    }),

  getAccount: (accountId: string, signal?: AbortSignal) =>
    api.get<AccountResponse>(
      `/accounts/${encodeURIComponent(accountId)}`,
      signal ? { signal } : undefined,
    ),

  createAccount: (request: CreateAccountRequest) => api.post<AccountResponse>('/accounts', request),

  updateAccount: (accountId: string, request: UpdateAccountRequest) =>
    api.put<AccountResponse>(`/accounts/${encodeURIComponent(accountId)}`, request),

  deleteAccount: (accountId: string) => api.delete(`/accounts/${encodeURIComponent(accountId)}`),

  listSnapshots: (accountId: string, cursor?: string | null, limit = 24, signal?: AbortSignal) =>
    api.get<CursorPageResponse<AccountSnapshotResponse>>(
      `/accounts/${encodeURIComponent(accountId)}/snapshots`,
      { query: { limit, cursor: cursor ?? null }, ...(signal ? { signal } : {}) },
    ),
};
