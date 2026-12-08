import type { SupportedLocale } from '@app/core/i18n/models/locale';
import { formatMoneyString } from '@app/shared/utils/decimal-format';
import type { AccountSnapshotResponse } from '../models/accounts-dto';

const SCALE = 10000n;
const DECIMAL_INPUT_PATTERN = /^([+-])?(\d+)(?:\.(\d+))?$/;

/** One chronological chart point. `units` is the balance in exact 1/10 000 units (an integer). */
export interface SnapshotChartPoint {
  readonly id: string;
  readonly yearMonth: string;
  readonly date: Date;
  readonly units: number;
  readonly amount: string;
  readonly currency: string;
  readonly isNegative: boolean;
}

export function decimalToScaledUnits(raw: string): bigint {
  const match = DECIMAL_INPUT_PATTERN.exec(raw.trim());
  if (!match) {
    return 0n;
  }
  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2] ?? '0');
  const frac = BigInt((match[3] ?? '').slice(0, 4).padEnd(4, '0'));
  return sign * (whole * SCALE + frac);
}

/** Inverse of {@link decimalToScaledUnits} for axis ticks: integer units back to a decimal string. */
export function scaledUnitsToDecimal(units: number | bigint): string {
  const value = typeof units === 'bigint' ? units : BigInt(Math.round(units));
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / SCALE;
  const frac = (abs % SCALE)
    .toString()
    .padStart(4, '0')
    .replace(/0{1,2}$/, '');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

/** Axis/tooltip label: exact integer units → decimal string → locale-formatted (no float math). */
export function formatChartUnits(units: number, locale: SupportedLocale): string {
  return formatMoneyString(scaledUnitsToDecimal(units), '', locale).displayAmount;
}

/** Axis/tooltip label for a month point (`YYYY-MM`). */
export function formatChartMonth(date: Date): string {
  return date.toISOString().slice(0, 7);
}

export function computeCreditUtilizationPercent(
  currentBalance: string,
  creditLimit: string | null,
): number | null {
  if (!creditLimit) {
    return null;
  }
  const limitUnits = decimalToScaledUnits(creditLimit);
  if (limitUnits <= 0n) {
    return null;
  }
  const balanceUnits = decimalToScaledUnits(currentBalance);
  if (balanceUnits >= 0n) {
    return 0;
  }
  const usedUnits = -balanceUnits;
  const pct = Number((usedUnits * 100n + limitUnits / 2n) / limitUnits);
  return pct > 100 ? 100 : pct;
}

/**
 * Chronological series for the snapshot chart. Balances are plotted as exact integer units
 * (decimal string → BigInt → integer), so no float arithmetic ever touches a monetary value;
 * integers stay exact up to ±9 × 10^11 currency units.
 */
export function toSnapshotChartSeries(
  snapshots: readonly AccountSnapshotResponse[],
): SnapshotChartPoint[] {
  return [...snapshots]
    .sort((a, b) => a.year_month.localeCompare(b.year_month))
    .map((snap) => {
      const units = decimalToScaledUnits(snap.closing_balance.amount);
      return {
        id: snap.id,
        yearMonth: snap.year_month,
        date: new Date(`${snap.year_month}-01T00:00:00Z`),
        units: Number(units),
        amount: snap.closing_balance.amount,
        currency: snap.closing_balance.currency,
        isNegative: units < 0n,
      };
    });
}
