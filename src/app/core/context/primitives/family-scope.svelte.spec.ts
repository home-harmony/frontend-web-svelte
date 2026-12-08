import { flushSync } from 'svelte';
import { ApiHttpError } from '../../http/models/api-http-error';
import { FamilyScope } from './family-scope.svelte';

class FakeWorkspace {
  activeFamilyId = $state<string | null>('f1');
  switchVersion = $state(0);
  evictFamily = vi.fn((id: string) => {
    this.activeFamilyId = id === 'f1' ? 'f2' : null;
    this.switchVersion += 1;
    return this.activeFamilyId;
  });
}

const gone = new ApiHttpError({
  status: 410,
  code: 'FAMILY_DELETED',
  localizedMessage: 'x',
  problem: null,
});

describe('FamilyScope', () => {
  it('prefixes the active family and disables without one or without params', () => {
    const ws = new FakeWorkspace();
    const scope = new FamilyScope(ws);
    let allowed = true;
    const key = scope.key(() => (allowed ? { page: 1 } : null));

    expect(key()).toEqual({ familyId: 'f1', params: { page: 1 } });
    allowed = false;
    expect(key()).toBeNull();
    allowed = true;
    ws.activeFamilyId = null;
    expect(key()).toBeNull();
  });

  it('turns 410 FAMILY_DELETED into one eviction and pauses keys until recover()', () => {
    const ws = new FakeWorkspace();
    const scope = new FamilyScope(ws);
    const key = scope.key(() => true);

    expect(scope.onError(gone, { familyId: 'f1', params: true })).toBe(true);
    expect(scope.onError(gone, { familyId: 'f1', params: true })).toBe(true); // sibling resource
    expect(ws.evictFamily).toHaveBeenCalledTimes(1);
    expect(scope.evicted).toEqual({ code: 'FAMILY_DELETED', hasRemaining: true });
    expect(key()).toBeNull();

    scope.recover();
    flushSync();
    expect(key()).toEqual({ familyId: 'f2', params: true });
  });

  it('leaves other errors to the resource', () => {
    const scope = new FamilyScope(new FakeWorkspace());
    const other = new ApiHttpError({
      status: 500,
      code: 'E',
      localizedMessage: 'x',
      problem: null,
    });

    expect(scope.onError(other, { familyId: 'f1', params: null })).toBe(false);
    expect(scope.evicted).toBeNull();
  });

  it('leaveOnSwitch fires on a workspace switch but not on an eviction', () => {
    const switched = new FakeWorkspace();
    const evicted = new FakeWorkspace();
    const onSwitch = vi.fn();
    const onEvict = vi.fn();
    const dispose = $effect.root(() => {
      new FamilyScope(switched).leaveOnSwitch(onSwitch);
      const scope = new FamilyScope(evicted);
      scope.leaveOnSwitch(onEvict);
      scope.onError(gone, { familyId: 'f1', params: true });
    });
    flushSync();
    expect(onSwitch).not.toHaveBeenCalled();

    switched.switchVersion += 1;
    flushSync();
    expect(onSwitch).toHaveBeenCalledTimes(1);
    expect(onEvict).not.toHaveBeenCalled();
    dispose();
  });
});
