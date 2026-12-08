import { readStorage, writeStorage } from '../../storage/utils/safe-storage';

const ACTIVE_FAMILY_STORAGE_KEY = 'fl_active_family_id';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The persisted `X-Family-Id` source of truth (ADR-0011). */
export class ActiveFamilyStore {
  activeFamilyId = $state<string | null>(readStoredFamilyId());

  setActiveFamilyId(familyId: string | null): void {
    const normalized = familyId && UUID_PATTERN.test(familyId) ? familyId : null;
    this.activeFamilyId = normalized;
    writeStorage('local', ACTIVE_FAMILY_STORAGE_KEY, normalized);
  }

  clear(): void {
    this.setActiveFamilyId(null);
  }
}

function readStoredFamilyId(): string | null {
  const raw = readStorage('local', ACTIVE_FAMILY_STORAGE_KEY);
  return raw && UUID_PATTERN.test(raw) ? raw : null;
}

export const activeFamily = new ActiveFamilyStore();
