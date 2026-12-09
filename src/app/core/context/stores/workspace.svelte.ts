import { api } from '../../http/services/api-client';
import { ApiHttpError } from '../../http/models/api-http-error';
import { i18n } from '../../i18n/services/i18n.svelte';
import type { Permission, Role } from '../models/rbac';
import type {
  FamilySummaryDto,
  ListUserFamiliesResponse,
  UserFamilySummaryDto,
} from '../models/workspace-dto';
import {
  canRoleAccessAccounts,
  canRoleAccessLedger,
  defaultPermissionsForRole,
  roleHasPermission,
} from '../utils/rbac';
import { activeFamily, type ActiveFamilyStore } from './active-family.svelte';

export interface WorkspaceDeps {
  readonly activeFamily: ActiveFamilyStore;
  readonly listUserFamilies: () => Promise<ListUserFamiliesResponse>;
  readonly translateError: (error: unknown) => string;
}

/** Families the user belongs to, the active one, and the RBAC selectors derived from it. */
export class WorkspaceStore {
  readonly #deps: WorkspaceDeps;
  #inFlightLoad: Promise<readonly UserFamilySummaryDto[]> | null = null;

  families = $state.raw<readonly UserFamilySummaryDto[]>([]);
  loaded = $state(false);
  loading = $state(false);
  errorMessage = $state<string | null>(null);
  /** Bumped on every workspace switch so pages can drop stale family-scoped state. */
  switchVersion = $state(0);

  activeWorkspace = $derived.by<UserFamilySummaryDto | null>(() => {
    const id = this.activeFamilyId;
    return id ? (this.families.find((item) => item.family.id === id) ?? null) : null;
  });
  activeRole = $derived<Role | null>(this.activeWorkspace?.membership.role ?? null);
  activeMemberId = $derived<string | null>(this.activeWorkspace?.membership.member_id ?? null);
  activePermissions = $derived<readonly Permission[]>(
    this.activeWorkspace?.membership.permissions ?? [],
  );

  canAccessAccounts = $derived(canRoleAccessAccounts(this.activeRole, this.activePermissions));
  canViewAllAccounts = $derived(this.hasPermission('view_all_accounts'));
  canManageOwnAccounts = $derived(this.hasPermission('manage_own_accounts'));
  canAccessLedger = $derived(canRoleAccessLedger(this.activeRole, this.activePermissions));
  canViewLoans = $derived(this.hasPermission('view_loans'));

  constructor(deps: WorkspaceDeps) {
    this.#deps = deps;
  }

  get activeFamilyId(): string | null {
    return this.#deps.activeFamily.activeFamilyId;
  }

  hasPermission(permission: Permission): boolean {
    return roleHasPermission(this.activeRole, this.activePermissions, permission);
  }

  loadFamilies(force = false): Promise<readonly UserFamilySummaryDto[]> {
    if (!force && this.loaded) {
      return Promise.resolve(this.families);
    }
    this.#inFlightLoad ??= this.#fetchFamilies().finally(() => {
      this.#inFlightLoad = null;
    });
    return this.#inFlightLoad;
  }

  selectFamily(familyId: string): boolean {
    if (!this.families.some((item) => item.family.id === familyId)) {
      return false;
    }
    if (this.activeFamilyId !== familyId) {
      this.#deps.activeFamily.setActiveFamilyId(familyId);
      this.switchVersion += 1;
    }
    return true;
  }

  registerCreatedFamily(
    family: FamilySummaryDto,
    ownerDisplayName: string,
    ownerMemberId: string,
  ): void {
    const summary: UserFamilySummaryDto = {
      family: { id: family.id, name: family.name, home_currency: family.home_currency },
      membership: {
        member_id: ownerMemberId,
        role: 'owner',
        permissions: defaultPermissionsForRole('owner'),
        display_name: ownerDisplayName,
      },
    };
    this.families = [summary, ...this.families];
    this.loaded = true;
    this.errorMessage = null;
    this.#deps.activeFamily.setActiveFamilyId(family.id);
    this.switchVersion += 1;
  }

  /** Drops a deleted/revoked family (410 FAMILY_DELETED / 403 USER_NOT_IN_FAMILY); returns the next id. */
  evictFamily(familyId: string): string | null {
    this.families = this.families.filter((item) => item.family.id !== familyId);
    const nextId = this.families[0]?.family.id ?? null;
    this.#deps.activeFamily.setActiveFamilyId(nextId);
    this.switchVersion += 1;
    return nextId;
  }

  reset(): void {
    this.families = [];
    this.loaded = false;
    this.loading = false;
    this.errorMessage = null;
    this.switchVersion = 0;
    this.#deps.activeFamily.clear();
  }

  async #fetchFamilies(): Promise<readonly UserFamilySummaryDto[]> {
    this.loading = true;
    this.errorMessage = null;
    try {
      const { items } = await this.#deps.listUserFamilies();
      this.families = items;
      this.loaded = true;
      this.#reconcileActiveFamily(items);
      return items;
    } catch (err: unknown) {
      this.errorMessage =
        err instanceof ApiHttpError ? err.localizedMessage : this.#deps.translateError(err);
      throw err;
    } finally {
      this.loading = false;
    }
  }

  #reconcileActiveFamily(items: readonly UserFamilySummaryDto[]): void {
    const first = items[0];
    if (!first) {
      this.#deps.activeFamily.clear();
      return;
    }
    const currentId = this.activeFamilyId;
    if (!currentId || !items.some((item) => item.family.id === currentId)) {
      this.#deps.activeFamily.setActiveFamilyId(first.family.id);
    }
  }
}

export const workspace = new WorkspaceStore({
  activeFamily,
  listUserFamilies: () => api.get<ListUserFamiliesResponse>('/profile/families'),
  translateError: i18n.translateError,
});
