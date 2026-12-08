// Ported verbatim from frontend-web (framework-agnostic pure functions).
import { formatMoneyString, parseDecimalSign } from './decimal-format';

describe('decimal-format', () => {
  it('detects sign accurately for positive, negative, zero, and signed zero strings', () => {
    expect(parseDecimalSign('125.50')).toBe('positive');
    expect(parseDecimalSign('+0.01')).toBe('positive');
    expect(parseDecimalSign('-42.10')).toBe('negative');
    expect(parseDecimalSign('0')).toBe('zero');
    expect(parseDecimalSign('-0')).toBe('zero');
    expect(parseDecimalSign('-0.00')).toBe('zero');
    expect(parseDecimalSign('+0.0000')).toBe('zero');
  });

  it('formats 20-digit amounts without float precision loss in EN and RU locales', () => {
    expect(formatMoneyString('99999999999999999.99', 'usd', 'en')).toEqual({
      sign: 'positive',
      displayAmount: '99,999,999,999,999,999.99',
      currency: 'USD',
      fullText: '99,999,999,999,999,999.99 USD',
    });
    expect(formatMoneyString('99999999999999999.99', 'MDL', 'ru')).toEqual({
      sign: 'positive',
      displayAmount: '99 999 999 999 999 999,99',
      currency: 'MDL',
      fullText: '99 999 999 999 999 999,99 MDL',
    });
  });

  it('normalizes negative zero and pads fewer than 2 decimal digits', () => {
    expect(formatMoneyString('-0.00', 'EUR', 'en', { showPlusSign: true })).toEqual({
      sign: 'zero',
      displayAmount: '0.00',
      currency: 'EUR',
      fullText: '0.00 EUR',
    });
    expect(formatMoneyString('42', 'USD', 'en').displayAmount).toBe('42.00');
    expect(formatMoneyString('-1234.5', 'MDL', 'ru').displayAmount).toBe('-1 234,50');
  });

  it('preserves 4-decimal FX precision and optional plus prefix', () => {
    expect(formatMoneyString('17.8450', 'MDL', 'en', { showPlusSign: true }).displayAmount).toBe(
      '+17.8450',
    );
    expect(formatMoneyString('-0.0025', 'EUR', 'ru', { showPlusSign: true }).displayAmount).toBe(
      '-0,0025',
    );
  });
});
