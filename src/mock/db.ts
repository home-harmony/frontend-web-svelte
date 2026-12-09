/**
 * In-browser fake backend state for `pnpm dev:mock`. Persisted to sessionStorage so the full-page
 * Cognito redirect round-trip (also faked) does not wipe it. All identifiers are random demo values.
 */
import type {
  AccountResponse,
  AccountSnapshotResponse,
} from '@app/features/accounts/models/accounts-dto';
import type { UserFamilySummaryDto } from '@app/core/context/models/workspace-dto';
import type { MemberLookupItem } from '@app/shared/models/member-lookup-dto';
import { defaultPermissionsForRole } from '@app/core/context/utils/rbac';

export interface MockDb {
  families: UserFamilySummaryDto[];
  /** familyId → members (display lookup). */
  members: Record<string, MemberLookupItem[]>;
  /** familyId → accounts. */
  accounts: Record<string, AccountResponse[]>;
  /** accountId → snapshots, newest first. */
  snapshots: Record<string, AccountSnapshotResponse[]>;
  /** Families whose family-scoped calls answer 410 FAMILY_DELETED (eviction demo). */
  deletedFamilyIds: string[];
}

const STORAGE_KEY = 'fl_mock_db';

export const MOCK_USER = {
  sub: '7c1e4a52-2f0b-4e57-9a43-6b1d2c3e4f50',
  email: 'demo.user@example.test',
  name: 'Demo User',
} as const;

const FAMILY_HOME = 'a1b2c3d4-0001-4000-8000-000000000001';
const FAMILY_COTTAGE = 'a1b2c3d4-0002-4000-8000-000000000002';
const FAMILY_ARCHIVED = 'a1b2c3d4-0003-4000-8000-000000000003';
const ME_HOME = 'b1000000-0000-4000-8000-000000000001';
const PARTNER_HOME = 'b1000000-0000-4000-8000-000000000002';
const ME_COTTAGE = 'b2000000-0000-4000-8000-000000000001';
const OWNER_COTTAGE = 'b2000000-0000-4000-8000-000000000002';
const ME_ARCHIVED = 'b3000000-0000-4000-8000-000000000001';

export function loadDb(): MockDb {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as MockDb;
    } catch {
      // fall through to a fresh seed
    }
  }
  const seeded = seed();
  saveDb(seeded);
  return seeded;
}

export function saveDb(db: MockDb): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function family(
  id: string,
  name: string,
  currency: string,
  memberId: string,
  role: 'owner' | 'child',
): UserFamilySummaryDto {
  return {
    family: { id, name, home_currency: currency },
    membership: {
      member_id: memberId,
      role,
      permissions: defaultPermissionsForRole(role),
      display_name: MOCK_USER.name,
    },
  };
}

function money(amount: string, currency: string) {
  return { amount, currency };
}

function account(
  familyId: string,
  id: string,
  partial: Partial<AccountResponse> &
    Pick<AccountResponse, 'name' | 'kind' | 'currency' | 'owner_member_id'>,
): AccountResponse {
  return {
    id,
    family_id: familyId,
    opening_balance: money('0.00', partial.currency),
    current_balance: money('0.00', partial.currency),
    credit_limit: null,
    last_four: null,
    bank_name: null,
    color: null,
    included_in_budget: true,
    created_at: '2024-01-15T09:00:00Z',
    deleted_at: null,
    ...partial,
  };
}

/** Deterministic month-end balances in exact 1/100 units (integer math only). */
function snapshotSeries(
  accountId: string,
  currency: string,
  months: number,
  startCents: bigint,
  stepCents: bigint,
): AccountSnapshotResponse[] {
  const out: AccountSnapshotResponse[] = [];
  const now = new Date();
  for (let i = 1; i <= months; i += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const ym = d.toISOString().slice(0, 7);
    const wobble = BigInt(((i * 7919) % 23) - 11) * 1_500n;
    const cents = startCents - stepCents * BigInt(i) + wobble;
    out.push({
      id: `${accountId.slice(0, 8)}-snap-${ym}`,
      account_id: accountId,
      year_month: ym,
      closing_balance: money(centsToDecimal(cents), currency),
      as_of: `${ym}-28T23:59:59Z`,
      computed_at: `${ym}-28T23:59:59Z`,
    });
  }
  return out;
}

export function centsToDecimal(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  return `${negative ? '-' : ''}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
}

function seed(): MockDb {
  const debit = 'c1000000-0000-4000-8000-000000000001';
  const credit = 'c1000000-0000-4000-8000-000000000002';
  const cash = 'c1000000-0000-4000-8000-000000000003';
  const savings = 'c1000000-0000-4000-8000-000000000004';
  const partnerCard = 'c1000000-0000-4000-8000-000000000005';
  const closed = 'c1000000-0000-4000-8000-000000000006';
  const childCash = 'c2000000-0000-4000-8000-000000000001';

  return {
    families: [
      family(FAMILY_HOME, 'Demo Household', 'MDL', ME_HOME, 'owner'),
      family(FAMILY_COTTAGE, 'Summer Cottage (child view)', 'EUR', ME_COTTAGE, 'child'),
      family(FAMILY_ARCHIVED, 'Archived Family (410 demo)', 'USD', ME_ARCHIVED, 'owner'),
    ],
    members: {
      [FAMILY_HOME]: [
        { id: ME_HOME, display_name: MOCK_USER.name, role: 'owner' },
        { id: PARTNER_HOME, display_name: 'Partner', role: 'member' },
      ],
      [FAMILY_COTTAGE]: [
        { id: OWNER_COTTAGE, display_name: 'Grandparent', role: 'owner' },
        { id: ME_COTTAGE, display_name: MOCK_USER.name, role: 'child' },
      ],
      [FAMILY_ARCHIVED]: [{ id: ME_ARCHIVED, display_name: MOCK_USER.name, role: 'owner' }],
    },
    accounts: {
      [FAMILY_HOME]: [
        account(FAMILY_HOME, debit, {
          name: 'Daily Debit',
          kind: 'debit_card',
          currency: 'MDL',
          owner_member_id: ME_HOME,
          opening_balance: money('12500.00', 'MDL'),
          current_balance: money('18240.55', 'MDL'),
          last_four: '4821',
          bank_name: 'Demo Bank',
          color: '#2F6F4E',
        }),
        account(FAMILY_HOME, credit, {
          name: 'Travel Credit',
          kind: 'credit_card',
          currency: 'EUR',
          owner_member_id: ME_HOME,
          opening_balance: money('0.00', 'EUR'),
          current_balance: money('-1375.40', 'EUR'),
          credit_limit: money('5000.00', 'EUR'),
          last_four: '9034',
          bank_name: 'Demo Bank',
          color: '#2A628F',
        }),
        account(FAMILY_HOME, cash, {
          name: 'Wallet',
          kind: 'cash',
          currency: 'MDL',
          owner_member_id: ME_HOME,
          opening_balance: money('800.00', 'MDL'),
          current_balance: money('0.00', 'MDL'),
        }),
        account(FAMILY_HOME, savings, {
          name: 'Savings',
          kind: 'bank_account',
          currency: 'USD',
          owner_member_id: PARTNER_HOME,
          opening_balance: money('3000.0000', 'USD'),
          current_balance: money('4210.1234', 'USD'),
          bank_name: 'Second Bank',
          color: '#8D6E2F',
          included_in_budget: false,
        }),
        account(FAMILY_HOME, partnerCard, {
          name: 'Partner Debit',
          kind: 'debit_card',
          currency: 'MDL',
          owner_member_id: PARTNER_HOME,
          opening_balance: money('2000.00', 'MDL'),
          current_balance: money('950.00', 'MDL'),
          last_four: '1177',
        }),
        account(FAMILY_HOME, closed, {
          name: 'Old Card',
          kind: 'debit_card',
          currency: 'MDL',
          owner_member_id: ME_HOME,
          last_four: '0001',
          deleted_at: '2025-06-30T12:00:00Z',
        }),
      ],
      [FAMILY_COTTAGE]: [
        account(FAMILY_COTTAGE, childCash, {
          name: 'Pocket Money',
          kind: 'cash',
          currency: 'EUR',
          owner_member_id: ME_COTTAGE,
          opening_balance: money('20.00', 'EUR'),
          current_balance: money('47.50', 'EUR'),
          color: '#6B5B95',
        }),
      ],
      [FAMILY_ARCHIVED]: [],
    },
    snapshots: {
      [debit]: snapshotSeries(debit, 'MDL', 30, 1_824_055n, 18_000n),
      [credit]: snapshotSeries(credit, 'EUR', 14, -137_540n, -9_000n),
      [savings]: snapshotSeries(savings, 'USD', 8, 421_012n, 12_000n),
    },
    deletedFamilyIds: [FAMILY_ARCHIVED],
  };
}
