import { api } from '@app/core/http/services/api-client';
import type { ListMemberLookupResponse } from '../models/member-lookup-dto';

/** Display-only member lookup; family-scoped, so the API client attaches `X-Family-Id`. */
export function listActiveMembers(
  familyId: string,
  signal?: AbortSignal,
): Promise<ListMemberLookupResponse> {
  return api.get<ListMemberLookupResponse>(
    `/families/${encodeURIComponent(familyId)}/members`,
    signal ? { signal } : undefined,
  );
}
