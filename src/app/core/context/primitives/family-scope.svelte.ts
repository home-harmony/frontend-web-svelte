import { untrack } from 'svelte';
import { workspace as defaultWorkspace, type WorkspaceStore } from '../stores/workspace.svelte';
import { isFamilyEvictionError } from '../utils/family-eviction';

export interface FamilyKey<P> {
  readonly familyId: string;
  readonly params: P;
}

export interface Eviction {
  readonly code: string;
  readonly hasRemaining: boolean;
}

export type FamilyScopeWorkspace = Pick<
  WorkspaceStore,
  'activeFamilyId' | 'switchVersion' | 'evictFamily'
>;

/**
 * Ties one or more Resources to the active family workspace:
 * - `key(params)` prefixes the active family id, so a workspace switch reloads automatically;
 * - `onError` turns 410 FAMILY_DELETED / 403 USER_NOT_IN_FAMILY into an eviction, and pauses every
 *   resource of this scope (no self-inflicted reload) until `recover()`;
 * - `leaveOnSwitch(fn)` runs `fn` when the user switches workspace (detail pages of foreign data).
 */
export class FamilyScope {
  evicted = $state.raw<Eviction | null>(null);

  readonly #workspace: FamilyScopeWorkspace;

  constructor(workspace: FamilyScopeWorkspace = defaultWorkspace) {
    this.#workspace = workspace;
  }

  /** `params()` returning `null` disables the resource (e.g. missing permission). */
  key<P>(params: () => P | null): () => FamilyKey<P> | null {
    return () => {
      if (this.evicted) {
        return null;
      }
      const familyId = this.#workspace.activeFamilyId;
      const value = params();
      return familyId && value !== null ? { familyId, params: value } : null;
    };
  }

  readonly onError = (err: unknown, key: FamilyKey<unknown>): boolean => {
    if (!isFamilyEvictionError(err)) {
      return false;
    }
    if (this.evicted) {
      return true; // a sibling resource of this scope already evicted the family
    }
    const nextId = this.#workspace.evictFamily(key.familyId);
    this.evicted = { code: err.code, hasRemaining: nextId !== null };
    return true;
  };

  recover(): void {
    this.evicted = null;
  }

  /**
   * Calls `onLeave` once the user switches to another workspace (an eviction is not a switch:
   * the eviction card handles it). Call during component initialisation (registers an effect).
   */
  leaveOnSwitch(onLeave: () => void): void {
    const mountedVersion = untrack(() => this.#workspace.switchVersion);
    $effect(() => {
      if (this.#workspace.switchVersion !== mountedVersion && !this.evicted) {
        untrack(onLeave);
      }
    });
  }
}
