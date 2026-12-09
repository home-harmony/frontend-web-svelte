import type { AccountKind } from '@app/shared/models/financial-dto';

export type AccountKindFilter = 'all' | AccountKind;

export const ACCOUNT_KIND_FILTERS: readonly AccountKindFilter[] = [
  'all',
  'debit_card',
  'credit_card',
  'bank_account',
  'cash',
];
