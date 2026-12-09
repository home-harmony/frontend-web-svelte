import type { Role } from '@app/core/context/models/rbac';

/**
 * `GET /families/{id}/members` item: a deliberate subset of the backend `MemberResponse`
 * (only the fields the display lookup reads), so extra wire fields are ignored.
 */
export interface MemberLookupItem {
  readonly id: string;
  readonly display_name: string;
  readonly role: Role;
}

export interface ListMemberLookupResponse {
  readonly items: readonly MemberLookupItem[];
}
