import { FamilyScope, type FamilyKey } from '@app/core/context/primitives/family-scope.svelte';
import {
  workspace as defaultWorkspace,
  type WorkspaceStore,
} from '@app/core/context/stores/workspace.svelte';
import { CursorList } from '@app/core/data/primitives/cursor-list.svelte';
import { Resource } from '@app/core/data/primitives/resource.svelte';
import type { CursorPageResponse } from '@app/core/http/models/cursor-page-dto';
import { DialogSlot } from '@app/core/ui/primitives/dialog-slot.svelte';
import { navigate } from '@app/routes';
import type { AccountResponse, AccountSnapshotResponse } from '../models/accounts-dto';
import { accountsApi } from '../services/accounts-api';
import { canManageAccount } from '../utils/account-policy';

export const SNAPSHOT_PAGE_SIZE = 24;
const UNAVAILABLE_CODES = new Set(['ACCOUNT_NOT_FOUND', 'ACCOUNT_DELETED', 'INVALID_ACCOUNT_ID']);

export interface AccountDetailDeps {
  readonly workspace: WorkspaceStore;
  readonly getAccount: (accountId: string, signal: AbortSignal) => Promise<AccountResponse>;
  readonly listSnapshots: (
    accountId: string,
    cursor: string | null,
    limit: number,
    signal: AbortSignal,
  ) => Promise<CursorPageResponse<AccountSnapshotResponse>>;
  /** Leaves the page (to the portfolio) after a workspace switch or an eviction recover. */
  readonly leave: () => void;
}

const defaultDeps = (): AccountDetailDeps => ({
  workspace: defaultWorkspace,
  getAccount: accountsApi.getAccount,
  listSnapshots: accountsApi.listSnapshots,
  leave: () => void navigate('/workspace/accounts'),
});

/**
 * Page model of one account: the account, its snapshot history, edit dialog and access rules.
 * Create during component initialisation (registers effects).
 */
export class AccountDetailModel {
  readonly edit = new DialogSlot<AccountResponse>();

  /** Account and snapshots share one scope: either 410/403 evicts once and pauses both. */
  readonly scope: FamilyScope;
  readonly account: Resource<FamilyKey<string>, AccountResponse | null>;
  readonly snapshots: CursorList<FamilyKey<string>, AccountSnapshotResponse>;

  readonly #ws: WorkspaceStore;
  readonly #leave: () => void;

  /** Code to show on the "account unavailable" card (missing, deleted or malformed id). */
  readonly unavailableCode = $derived.by(() => {
    const err = this.account.error;
    return err && (UNAVAILABLE_CODES.has(err.code) || err.status === 404) ? err.code : null;
  });

  readonly loadError = $derived.by(() => this.account.error ?? this.snapshots.error);

  constructor(accountId: () => string, deps: AccountDetailDeps = defaultDeps()) {
    const ws = deps.workspace;
    this.#ws = ws;
    this.#leave = deps.leave;
    this.scope = new FamilyScope(ws);

    const key = this.scope.key(() => {
      const id = accountId();
      return ws.canAccessAccounts && id ? id : null;
    });

    this.account = new Resource({
      key,
      load: ({ params }, signal) => deps.getAccount(params, signal),
      initial: null as AccountResponse | null,
      onError: this.scope.onError,
    });

    this.snapshots = new CursorList({
      key,
      loadPage: ({ params }, cursor, signal) =>
        deps.listSnapshots(params, cursor, SNAPSHOT_PAGE_SIZE, signal),
      onError: this.scope.onError,
    });

    // A workspace switch makes this account foreign.
    this.scope.leaveOnSwitch(deps.leave);
  }

  get isInitialLoading(): boolean {
    return this.account.loading && this.account.data === null;
  }

  get canManage(): boolean {
    const account = this.account.data;
    return (
      account !== null &&
      canManageAccount(
        account,
        this.#ws.activeRole,
        this.#ws.activeMemberId,
        this.#ws.canManageOwnAccounts,
      )
    );
  }

  onSaved(updated: AccountResponse): void {
    this.account.update(() => updated);
    this.edit.close();
  }

  recover(): void {
    this.#leave();
  }
}
