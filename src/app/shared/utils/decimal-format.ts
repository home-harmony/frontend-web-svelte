import type { SupportedLocale } from '@app/core/i18n/models/locale';

export type DecimalSign = 'positive' | 'negative' | 'zero';

export interface FormatMoneyOptions {
  readonly showPlusSign?: boolean;
}

export interface FormattedMoney {
  readonly sign: DecimalSign;
  readonly displayAmount: string;
  readonly currency: string;
  readonly fullText: string;
}

const DECIMAL_PATTERN = /^([+-])?(\d+)(?:\.(\d+))?$/;

interface ParsedDecimalParts {
  readonly rawSign: '+' | '-' | '';
  readonly integerDigits: string;
  readonly fractionDigits: string;
}

export function parseDecimalSign(raw: string): DecimalSign {
  const parts = parseDecimalParts(raw);
  if (!parts) {
    return 'zero';
  }
  if (isAllZeroDigits(parts.integerDigits) && isAllZeroDigits(parts.fractionDigits)) {
    return 'zero';
  }
  return parts.rawSign === '-' ? 'negative' : 'positive';
}

/** Formats a backend decimal string for display without ever converting it to a JS float. */
export function formatMoneyString(
  amount: string,
  currency: string,
  locale: SupportedLocale,
  options: FormatMoneyOptions = {},
): FormattedMoney {
  const normalizedCurrency = currency.trim().toUpperCase();
  const groupSep = locale === 'ru' ? ' ' : ',';
  const decimalSep = locale === 'ru' ? ',' : '.';
  const parts = parseDecimalParts(amount);

  if (!parts) {
    const fallback = `0${decimalSep}00`;
    return {
      sign: 'zero',
      displayAmount: fallback,
      currency: normalizedCurrency,
      fullText: normalizedCurrency ? `${fallback} ${normalizedCurrency}` : fallback,
    };
  }

  const normalizedInt = stripLeadingZeros(parts.integerDigits);
  const sign = resolveNormalizedSign(parts.rawSign, normalizedInt, parts.fractionDigits);
  const groupedInt = insertThousandsSeparator(normalizedInt, groupSep);
  const paddedFraction =
    parts.fractionDigits.length >= 2 ? parts.fractionDigits : parts.fractionDigits.padEnd(2, '0');
  const signPrefix = resolveSignPrefix(sign, options.showPlusSign ?? false);
  const displayAmount = `${signPrefix}${groupedInt}${decimalSep}${paddedFraction}`;

  return {
    sign,
    displayAmount,
    currency: normalizedCurrency,
    fullText: normalizedCurrency ? `${displayAmount} ${normalizedCurrency}` : displayAmount,
  };
}

function parseDecimalParts(raw: string): ParsedDecimalParts | null {
  const match = DECIMAL_PATTERN.exec(raw.trim());
  if (!match) {
    return null;
  }
  const rawSign = match[1] === '+' || match[1] === '-' ? match[1] : '';
  return { rawSign, integerDigits: match[2] ?? '0', fractionDigits: match[3] ?? '' };
}

function stripLeadingZeros(digits: string): string {
  const stripped = digits.replace(/^0+/, '');
  return stripped.length > 0 ? stripped : '0';
}

function isAllZeroDigits(digits: string): boolean {
  for (const ch of digits) {
    if (ch !== '0') {
      return false;
    }
  }
  return true;
}

function resolveNormalizedSign(
  rawSign: '+' | '-' | '',
  normalizedInt: string,
  fractionDigits: string,
): DecimalSign {
  if (normalizedInt === '0' && isAllZeroDigits(fractionDigits)) {
    return 'zero';
  }
  return rawSign === '-' ? 'negative' : 'positive';
}

function resolveSignPrefix(sign: DecimalSign, showPlusSign: boolean): string {
  if (sign === 'negative') {
    return '-';
  }
  return sign === 'positive' && showPlusSign ? '+' : '';
}

function insertThousandsSeparator(digits: string, separator: string): string {
  let result = '';
  let count = 0;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    if (count > 0 && count % 3 === 0) {
      result = `${separator}${result}`;
    }
    result = `${digits[i]}${result}`;
    count += 1;
  }
  return result;
}
