import { flushSync } from 'svelte';
import type { UserFamilySummaryDto } from '@app/core/context/models/workspace-dto';
import { ActiveFamilyStore } from '@app/core/context/stores/active-family.svelte';
import { WorkspaceStore } from '@app/core/context/stores/workspace.svelte';
import { defaultPermissionsForRole } from '@app/core/context/utils/rbac';
import { ApiHttpError } from '@app/core/http/models/api-http-error';
import { settle, withEffectRoot } from '@app/core/testing/effect-root.svelte';
import type { AccountResponse } from '../models/accounts-dto';
import { AccountDetailModel, SNAPSHOT_PAGE_SIZE } from './account-detail-model.svelte';

const FAM_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const FAM_B = 'bbbbbbbb-0000-4000-8000-000000000002';

function family(id: string): UserFamilySummaryDto {
  return {
    family: { id, name: id, home_currency: 'MDL' },
    membership: {
      member_id: 'm-me',
      role: 'owner',
      permissions: defaultPermissionsForRole('owner'),
      display_name: 'Me',
    },
  };
}

const ACCOUNT: AccountResponse = {
  id: 'acc-1',
  family_id: FAM_A,
  owner_member_id: 'm-me',
  name: 'Daily',
  kind: 'debit_card',
  currency: 'MDL',
  opening_balance: { amount: '0.00', currency: 'MDL' },
  current_balance: { amount: '1.00', currency: 'MDL' },
  credit_limit: null,
  last_four: null,
  bank_name: null,
  color: null,
  included_in_budget: true,
  created_at: '2026-01-01T00:00:00Z',
  deleted_at: null,
};

async function setup(getAccount: () => Promise<AccountResponse>) {
  localStorage.clear();
  const workspace = new WorkspaceStore({
    activeFamily: new ActiveFamilyStore(),
    listUserFamilies: async () => ({ items: [family(FAM_A), family(FAM_B)] }),
    translateError: () => 'err',
  });
  await workspace.loadFamilies();
  const listSnapshots = vi.fn(async () => ({ items: [], next_cursor: null, has_more: false }));
  const leave = vi.fn();
  const root = withEffectRoot(
    () =>
      new AccountDetailModel(() => 'acc-1', {
        workspace,
        getAccount: vi.fn(getAccount),
        listSnapshots,
        leave,
      }),
  );
  await settle();
  return { m: root.value, dispose: root.dispose, workspace, listSnapshots, leave };
}

describe('AccountDetailModel', () => {
  it('loads the account and the first snapshot page', async () => {
    const { m, dispose, listSnapshots } = await setup(async () => ACCOUNT);

    expect(m.account.data?.name).toBe('Daily');
    expect(m.canManage).toBe(true);
    expect(listSnapshots).toHaveBeenCalledWith(
      'acc-1',
      null,
      SNAPSHOT_PAGE_SIZE,
      expect.any(AbortSignal),
    );
    dispose();
  });

  it('maps ACCOUNT_NOT_FOUND to the unavailable card', async () => {
    const notFound = new ApiHttpError({
      status: 404,
      code: 'ACCOUNT_NOT_FOUND',
      localizedMessage: 'x',
      problem: null,
    });
    const { m, dispose } = await setup(() => Promise.reject(notFound));

    expect(m.unavailableCode).toBe('ACCOUNT_NOT_FOUND');
    dispose();
  });

  it('leaves the page when the user switches workspace', async () => {
    const { dispose, workspace, leave } = await setup(async () => ACCOUNT);

    workspace.selectFamily(FAM_B);
    flushSync();

    expect(leave).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('shows the eviction card instead of leaving on 410', async () => {
    const gone = new ApiHttpError({
      status: 410,
      code: 'FAMILY_DELETED',
      localizedMessage: 'x',
      problem: null,
    });
    const { m, dispose, leave } = await setup(() => Promise.reject(gone));
    flushSync();

    expect(m.scope.evicted?.code).toBe('FAMILY_DELETED');
    expect(leave).not.toHaveBeenCalled();
    m.recover();
    expect(leave).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('applies a saved edit locally and closes the dialog', async () => {
    const { m, dispose } = await setup(async () => ACCOUNT);
    m.edit.open(ACCOUNT);

    m.onSaved({ ...ACCOUNT, name: 'Renamed' });

    expect(m.account.data?.name).toBe('Renamed');
    expect(m.edit.isOpen).toBe(false);
    dispose();
  });
});
