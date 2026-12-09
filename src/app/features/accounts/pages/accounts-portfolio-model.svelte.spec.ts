import { flushSync } from 'svelte';
import type { Role } from '@app/core/context/models/rbac';
import type { UserFamilySummaryDto } from '@app/core/context/models/workspace-dto';
import { ActiveFamilyStore } from '@app/core/context/stores/active-family.svelte';
import { WorkspaceStore } from '@app/core/context/stores/workspace.svelte';
import { defaultPermissionsForRole } from '@app/core/context/utils/rbac';
import { settle, withEffectRoot } from '@app/core/testing/effect-root.svelte';
import type { AccountResponse } from '../models/accounts-dto';
import { AccountsPortfolioModel } from './accounts-portfolio-model.svelte';

const FAMILY = 'aaaaaaaa-0000-4000-8000-000000000001';
const ME = 'm-me';

function account(id: string, overrides: Partial<AccountResponse> = {}): AccountResponse {
  return {
    id,
    family_id: FAMILY,
    owner_member_id: ME,
    name: `Account ${id}`,
    kind: 'debit_card',
    currency: 'MDL',
    opening_balance: { amount: '0.00', currency: 'MDL' },
    current_balance: { amount: '0.00', currency: 'MDL' },
    credit_limit: null,
    last_four: null,
    bank_name: null,
    color: null,
    included_in_budget: true,
    created_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  };
}

async function setup(role: Role, accounts: AccountResponse[]) {
  localStorage.clear();
  const fam: UserFamilySummaryDto = {
    family: { id: FAMILY, name: 'F', home_currency: 'EUR' },
    membership: {
      member_id: ME,
      role,
      permissions: defaultPermissionsForRole(role),
      display_name: 'Me',
    },
  };
  const workspace = new WorkspaceStore({
    activeFamily: new ActiveFamilyStore(),
    listUserFamilies: async () => ({ items: [fam] }),
    translateError: () => 'err',
  });
  await workspace.loadFamilies();
  const listAccounts = vi.fn(async () => ({ items: accounts }));
  const listMembers = vi.fn(async () => ({
    items: [{ id: ME, display_name: 'Me', role }],
  }));
  const root = withEffectRoot(
    () => new AccountsPortfolioModel({ workspace, listAccounts, listMembers }),
  );
  await settle();
  return { m: root.value, dispose: root.dispose, listAccounts };
}

describe('AccountsPortfolioModel', () => {
  it('loads the portfolio and member names for the active family', async () => {
    const { m, dispose } = await setup('owner', [account('1')]);

    expect(m.portfolio.data.map((a) => a.id)).toEqual(['1']);
    expect(m.ownerName(m.portfolio.data[0]!)).toBe('Me');
    expect(m.homeCurrency).toBe('EUR');
    expect(m.canAssignOwner).toBe(true);
    dispose();
  });

  it('filters by kind without refetching', async () => {
    const { m, dispose, listAccounts } = await setup('owner', [
      account('1', { kind: 'cash' }),
      account('2', { kind: 'credit_card' }),
    ]);

    m.kindFilter = 'cash';
    expect(m.visibleAccounts.map((a) => a.id)).toEqual(['1']);
    expect(listAccounts).toHaveBeenCalledTimes(1);
    dispose();
  });

  it('refetches with includeDeleted and closes open dialogs', async () => {
    const { m, dispose, listAccounts } = await setup('owner', [account('1')]);
    m.deleting.open(m.portfolio.data[0]!);

    m.includeDeleted = true;
    flushSync();
    await settle();

    expect(listAccounts).toHaveBeenLastCalledWith(true, expect.any(AbortSignal));
    expect(m.deleting.isOpen).toBe(false);
    dispose();
  });

  it('patches the list after save (replace or prepend) and closes the form', async () => {
    const { m, dispose } = await setup('owner', [account('1')]);
    m.form.open(null);

    m.onSaved(account('2'));
    m.onSaved(account('1', { name: 'Renamed' }));

    expect(m.portfolio.data.map((a) => [a.id, a.name])).toEqual([
      ['2', 'Account 2'],
      ['1', 'Renamed'],
    ]);
    expect(m.form.isOpen).toBe(false);
    dispose();
  });

  it('removes a deleted account locally, or reloads when deleted rows are shown', async () => {
    const { m, dispose, listAccounts } = await setup('owner', [account('1'), account('2')]);

    m.onDeleted('1');
    expect(m.portfolio.data.map((a) => a.id)).toEqual(['2']);

    m.includeDeleted = true;
    flushSync();
    await settle();
    const calls = listAccounts.mock.calls.length;
    m.onDeleted('2');
    expect(listAccounts).toHaveBeenCalledTimes(calls + 1);
    dispose();
  });

  it('applies the RBAC policy: Child manages only own accounts and sees the scoped notice', async () => {
    const { m, dispose } = await setup('child', [
      account('own'),
      account('foreign', { owner_member_id: 'other' }),
    ]);
    const [own, foreign] = m.portfolio.data;

    expect(m.showScopedNotice).toBe(true);
    expect(m.canManage(own!)).toBe(true);
    expect(m.canManage(foreign!)).toBe(false);
    expect(m.canAssignOwner).toBe(false);
    dispose();
  });
});
