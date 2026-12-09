import type { Role } from '../models/rbac';
import type { UserFamilySummaryDto } from '../models/workspace-dto';
import { defaultPermissionsForRole } from '../utils/rbac';
import { ActiveFamilyStore } from './active-family.svelte';
import { WorkspaceStore } from './workspace.svelte';

const FAM_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const FAM_B = 'bbbbbbbb-0000-4000-8000-000000000002';

function summary(
  id: string,
  role: Role,
  permissions = defaultPermissionsForRole(role),
): UserFamilySummaryDto {
  return {
    family: { id, name: `Family ${id.slice(0, 4)}`, home_currency: 'MDL' },
    membership: { member_id: `m-${id.slice(0, 4)}`, role, permissions, display_name: 'Demo' },
  };
}

function setup(items: UserFamilySummaryDto[]) {
  localStorage.clear();
  const activeFamily = new ActiveFamilyStore();
  const listUserFamilies = vi.fn(async () => ({ items }));
  const store = new WorkspaceStore({ activeFamily, listUserFamilies, translateError: () => 'err' });
  return { store, activeFamily, listUserFamilies };
}

describe('WorkspaceStore', () => {
  it('handles 0 families and clears activeFamilyId', async () => {
    const { store, activeFamily } = setup([]);
    activeFamily.setActiveFamilyId(FAM_A);

    await expect(store.loadFamilies()).resolves.toEqual([]);
    expect(store.loaded).toBe(true);
    expect(activeFamily.activeFamilyId).toBeNull();
    expect(store.activeWorkspace).toBeNull();
  });

  it('auto-selects the first family and shares one in-flight request', async () => {
    const { store, listUserFamilies } = setup([summary(FAM_A, 'owner'), summary(FAM_B, 'member')]);
    await Promise.all([store.loadFamilies(), store.loadFamilies()]);

    expect(listUserFamilies).toHaveBeenCalledTimes(1);
    expect(store.activeFamilyId).toBe(FAM_A);
    expect(store.activeRole).toBe('owner');
  });

  it('keeps a valid stored family, falls back when stale, and bumps switchVersion on switch', async () => {
    const { store, activeFamily } = setup([summary(FAM_A, 'owner'), summary(FAM_B, 'child')]);
    activeFamily.setActiveFamilyId(FAM_B);
    await store.loadFamilies();
    expect(store.activeFamilyId).toBe(FAM_B);

    const before = store.switchVersion;
    expect(store.selectFamily(FAM_A)).toBe(true);
    expect(store.switchVersion).toBe(before + 1);
    expect(store.selectFamily(FAM_A)).toBe(true);
    expect(store.switchVersion).toBe(before + 1);
    expect(store.selectFamily('cccccccc-0000-4000-8000-000000000003')).toBe(false);
  });

  it('evicts a deleted family and returns the next active id', async () => {
    const { store } = setup([summary(FAM_A, 'owner'), summary(FAM_B, 'member')]);
    await store.loadFamilies();

    expect(store.evictFamily(FAM_A)).toBe(FAM_B);
    expect(store.families.map((f) => f.family.id)).toEqual([FAM_B]);
    expect(store.evictFamily(FAM_B)).toBeNull();
    expect(store.activeFamilyId).toBeNull();
  });

  it('derives RBAC selectors for Owner, Child and Guest (custom permissions)', async () => {
    const { store } = setup([
      summary(FAM_A, 'child'),
      summary(FAM_B, 'guest', ['view_all_accounts']),
    ]);
    await store.loadFamilies();

    expect(store.canAccessAccounts).toBe(true);
    expect(store.canViewAllAccounts).toBe(false);
    expect(store.canManageOwnAccounts).toBe(true);
    expect(store.canViewLoans).toBe(false);

    store.selectFamily(FAM_B);
    expect(store.canAccessAccounts).toBe(true);
    expect(store.canViewAllAccounts).toBe(true);
    expect(store.canManageOwnAccounts).toBe(false);
    expect(store.canAccessLedger).toBe(false);
  });

  it('registers a created family as Owner and reset() clears everything', () => {
    const { store, activeFamily } = setup([]);
    store.registerCreatedFamily({ id: FAM_A, name: 'New', home_currency: 'EUR' }, 'Demo', 'm-1');

    expect(store.activeRole).toBe('owner');
    expect(activeFamily.activeFamilyId).toBe(FAM_A);

    store.reset();
    expect(store.families).toEqual([]);
    expect(store.loaded).toBe(false);
    expect(activeFamily.activeFamilyId).toBeNull();
  });
});
