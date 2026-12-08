import { DialogSlot } from './dialog-slot.svelte';

describe('DialogSlot', () => {
  it('opens for an item and closes', () => {
    const slot = new DialogSlot<string>();
    expect(slot.isOpen).toBe(false);

    slot.open('acc-1');
    expect(slot.isOpen).toBe(true);
    expect(slot.item).toBe('acc-1');

    slot.close();
    expect(slot.isOpen).toBe(false);
    expect(slot.item).toBeUndefined();
  });

  it('is open for a null item (create mode)', () => {
    const slot = new DialogSlot<string | null>();
    slot.open(null);

    expect(slot.isOpen).toBe(true);
    expect(slot.item).toBeNull();
  });
});
