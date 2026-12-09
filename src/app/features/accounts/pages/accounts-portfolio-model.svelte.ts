import { untrack } from 'svelte';
import { FamilyScope, type FamilyKey } from '@app/core/context/primitives/family-scope.svelte';
import {
  workspace as defaultWorkspace,
  type WorkspaceStore,
} from '@app/core/context/stores/workspace.svelte';
import { Resource } from '@app/core/data/primitives/resource.svelte';
import { DialogSlot } from '@app/core/ui/primitives/dialog-slot.svelte';
import type {
  ListMemberLookupResponse,
  MemberLookupItem,
} from '@app/shared/models/member-lookup-dto';
import { listActiveMembers } from '@app/shared/services/family-members-lookup';
import type { AccountKindFilter } from '../models/account-kind-filter';
import type { AccountResponse, ListAccountsResponse } from '../models/accounts-dto';
import { accountsApi } from '../services/accounts-api';
import { canAssignAccountOwner, canManageAccount } from '../utils/account-policy';

export interface AccountsPortfolioDeps {
  readonly workspace: WorkspaceStore;
  readonly listAccounts: (
    includeDeleted: boolean,
    signal: AbortSignal,
  ) => Promise<ListAccountsResponse>;
  readonly listMembers: (
    familyId: string,
    signal: AbortSignal,
  ) => Promise<ListMemberLookupResponse>;
}

const defaultDeps = (): AccountsPortfolioDeps => ({
  workspace: defaultWorkspace,
  listAccounts: accountsApi.listAccounts,
  listMembers: listActiveMembers,
});

/**
 * Page model of the accounts portfolio: data, filters, dialogs and mutation outcomes.
 * The `.svelte` page only renders it. Create during component initialisation (registers effects).
 */
export class AccountsPortfolioModel {
  kindFilter = $state<AccountKindFilter>('all');
  includeDeleted = $state(false);

  /** Create (`null`) or edit (an account). */
  readonly form = new DialogSlot<AccountResponse | null>();
  readonly deleting = new DialogSlot<AccountResponse>();

  readonly scope: FamilyScope;
  readonly portfolio: Resource<FamilyKey<{ includeDeleted: boolean }>, readonly AccountResponse[]>;
  readonly members: Resource<FamilyKey<true>, readonly MemberLookupItem[]>;

  readonly #ws: WorkspaceStore;

  readonly visibleAccounts = $derived.by(() =>
    this.kindFilter === 'all'
      ? this.portfolio.data
      : this.portfolio.data.filter((acc) => acc.kind === this.kindFilter),
  );

  constructor(deps: AccountsPortfolioDeps = defaultDeps()) {
    const ws = deps.workspace;
    this.#ws = ws;
    this.scope = new FamilyScope(ws);

    const portfolioKey = this.scope.key(() =>
      ws.canAccessAccounts ? { includeDeleted: this.includeDeleted } : null,
    );
    const membersKey = this.scope.key(() => (ws.canAccessAccounts ? true : null));

    this.portfolio = new Resource({
      key: portfolioKey,
      load: async ({ params }, signal) =>
        (await deps.listAccounts(params.includeDeleted, signal)).items,
      initial: [] as readonly AccountResponse[],
      onError: this.scope.onError,
    });

    this.members = new Resource({
      key: membersKey,
      load: async ({ familyId }, signal) => (await deps.listMembers(familyId, signal)).items,
      initial: [] as readonly MemberLookupItem[],
      // Optional display lookup never blocks portfolio rendering.
      onError: (err, key) => {
        this.scope.onError(err, key);
        return true;
      },
    });

    // Dialogs belong to the data they were opened for.
    $effect(() => {
      void ws.activeFamilyId;
      void this.includeDeleted;
      untrack(() => this.closeDialogs());
    });
  }

  get canAccess(): boolean {
    return this.#ws.canAccessAccounts;
  }

  get canCreate(): boolean {
    return this.#ws.canManageOwnAccounts;
  }

  get canAssignOwner(): boolean {
    return canAssignAccountOwner(this.#ws.activeRole);
  }

  get showScopedNotice(): boolean {
    return this.#ws.canAccessAccounts && !this.#ws.canViewAllAccounts;
  }

  get homeCurrency(): string {
    return this.#ws.activeWorkspace?.family.home_currency ?? 'MDL';
  }

  get isInitialLoading(): boolean {
    return this.portfolio.loading && this.portfolio.data.length === 0;
  }

  get isEmpty(): boolean {
    return this.visibleAccounts.length === 0 && !this.portfolio.error;
  }

  ownerName(account: AccountResponse): string | undefined {
    return this.members.data.find((m) => m.id === account.owner_member_id)?.display_name;
  }

  canManage(account: AccountResponse): boolean {
    return canManageAccount(
      account,
      this.#ws.activeRole,
      this.#ws.activeMemberId,
      this.#ws.canManageOwnAccounts,
    );
  }

  closeDialogs(): void {
    this.form.close();
    this.deleting.close();
  }

  onSaved(saved: AccountResponse): void {
    this.form.close();
    this.portfolio.update((list) =>
      list.some((item) => item.id === saved.id)
        ? list.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...list],
    );
  }

  onDeleted(accountId: string): void {
    this.deleting.close();
    if (this.includeDeleted) {
      void this.portfolio.reload(); // the row stays, now with `deleted_at`
      return;
    }
    this.portfolio.update((list) => list.filter((item) => item.id !== accountId));
  }
}
