import type { AccountSnapshotResponse } from '../models/accounts-dto';
import {
  computeCreditUtilizationPercent,
  decimalToScaledUnits,
  scaledUnitsToDecimal,
  toSnapshotChartSeries,
} from './chart-scale';

function makeSnapshot(yearMonth: string, amount: string): AccountSnapshotResponse {
  return {
    id: `snap-${yearMonth}`,
    account_id: 'acc-1',
    year_month: yearMonth,
    closing_balance: { amount, currency: 'MDL' },
    as_of: `${yearMonth}-28T23:59:59Z`,
    computed_at: `${yearMonth}-28T23:59:59Z`,
  };
}

describe('chart-scale', () => {
  it('parses high-precision decimal strings to 4-decimal BigInt units', () => {
    expect(decimalToScaledUnits('28450.50')).toBe(284505000n);
    expect(decimalToScaledUnits('-4250.0025')).toBe(-42500025n);
    expect(decimalToScaledUnits('0')).toBe(0n);
    expect(decimalToScaledUnits('garbage')).toBe(0n);
  });

  it('round-trips scaled units back to decimal strings for axis ticks', () => {
    expect(scaledUnitsToDecimal(284505000n)).toBe('28450.50');
    expect(scaledUnitsToDecimal(-42500025)).toBe('-4250.0025');
    expect(scaledUnitsToDecimal(0)).toBe('0.00');
  });

  it('computes credit utilization percentage without JS float drift', () => {
    expect(computeCreditUtilizationPercent('-4250.00', '20000.00')).toBe(21);
    expect(computeCreditUtilizationPercent('500.00', '20000.00')).toBe(0);
    expect(computeCreditUtilizationPercent('-25000.00', '20000.00')).toBe(100);
    expect(computeCreditUtilizationPercent('-100.00', null)).toBeNull();
  });

  it('orders snapshots chronologically and plots exact integer units', () => {
    const series = toSnapshotChartSeries([
      makeSnapshot('2026-11', '-4250.00'),
      makeSnapshot('2026-09', '1000.00'),
      makeSnapshot('2026-10', '0.00'),
    ]);

    expect(series.map((p) => p.yearMonth)).toEqual(['2026-09', '2026-10', '2026-11']);
    expect(series.map((p) => p.units)).toEqual([10_000_000, 0, -42_500_000]);
    expect(series.every((p) => Number.isInteger(p.units))).toBe(true);
    expect(series[2]?.isNegative).toBe(true);
    expect(series[0]?.date.toISOString()).toBe('2026-09-01T00:00:00.000Z');
    expect(toSnapshotChartSeries([])).toEqual([]);
  });
});
