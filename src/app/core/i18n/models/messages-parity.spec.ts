import { EN_MESSAGES } from './messages-en';
import { RU_MESSAGES } from './messages-ru';

describe('EN/RU dictionary parity', () => {
  it('has identical key sets', () => {
    expect(Object.keys(RU_MESSAGES).sort()).toEqual(Object.keys(EN_MESSAGES).sort());
  });

  it('has no empty translations and keeps {{placeholders}} aligned', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    for (const [key, en] of Object.entries(EN_MESSAGES)) {
      const ru = RU_MESSAGES[key as keyof typeof EN_MESSAGES];
      expect(ru.trim(), key).not.toBe('');
      expect(placeholders(ru), key).toEqual(placeholders(en));
    }
  });
});
