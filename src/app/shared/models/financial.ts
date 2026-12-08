export type AccountKind = 'credit_card' | 'debit_card' | 'cash' | 'bank_account';

/**
 * Wire shape shared by the backend `SignedMoney` and `PositiveMoney` value objects:
 * `amount` is an exact decimal string (never a JS number), `currency` an ISO 4217 code.
 */
interface MoneyWire {
  readonly amount: string;
  readonly currency: string;
}

/** Backend `SignedMoney`: negative, zero and positive amounts are all valid. */
export type SignedMoneyDto = MoneyWire;

/** Backend `PositiveMoney`: `amount` is strictly greater than zero. */
export type PositiveMoneyDto = MoneyWire;

export interface CursorPageResponse<T> {
  readonly items: readonly T[];
  readonly next_cursor: string | null;
  readonly has_more: boolean;
}
