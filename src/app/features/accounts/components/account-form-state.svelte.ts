import type { AccountKind } from '@app/shared/models/financial-dto';
import type {
  AccountResponse,
  CreateAccountRequest,
  UpdateAccountRequest,
} from '../models/accounts-dto';
import {
  isValidCreditLimitInput,
  isValidDecimalInput,
  isValidLastFourInput,
} from '../utils/account-policy';

export const ACCOUNT_KINDS: readonly AccountKind[] = [
  'debit_card',
  'credit_card',
  'bank_account',
  'cash',
];

/**
 * Field state, validation and payload building for the account form, independent of the DOM.
 * Created once per dialog opening (the dialog is mounted fresh), so `initial` is read once.
 */
export class AccountFormState {
  readonly isEdit: boolean;
  readonly canAssignOwner: boolean;

  name = $state('');
  kind = $state<AccountKind>('debit_card');
  currency = $state('MDL');
  openingBalance = $state('0.00');
  creditLimit = $state('');
  bankName = $state('');
  lastFour = $state('');
  color = $state<string | null>(null);
  includedInBudget = $state(true);
  ownerMemberId = $state('');
  /** Field errors are shown only after the first submit attempt. */
  submitted = $state(false);

  readonly showCreditLimit = $derived.by(() => this.kind === 'credit_card');
  readonly showLastFour = $derived.by(() => this.kind !== 'cash');

  readonly nameInvalid = $derived.by(() => {
    const length = this.name.trim().length;
    return length === 0 || length > 80;
  });
  readonly openingBalanceInvalid = $derived.by(
    () =>
      !this.isEdit &&
      this.openingBalance.trim().length > 0 &&
      !isValidDecimalInput(this.openingBalance, true),
  );
  readonly creditLimitInvalid = $derived.by(
    () =>
      this.showCreditLimit &&
      this.creditLimit.trim().length > 0 &&
      !isValidCreditLimitInput(this.creditLimit.trim()),
  );
  readonly lastFourInvalid = $derived.by(
    () => this.showLastFour && !isValidLastFourInput(this.lastFour),
  );
  readonly hasValidationErrors = $derived.by(
    () =>
      this.nameInvalid ||
      this.openingBalanceInvalid ||
      this.creditLimitInvalid ||
      this.lastFourInvalid,
  );

  constructor(initial: AccountResponse | null, defaultCurrency: string, canAssignOwner: boolean) {
    this.isEdit = initial !== null;
    this.canAssignOwner = canAssignOwner;
    if (initial) {
      this.name = initial.name;
      this.kind = initial.kind;
      this.currency = initial.currency;
      this.openingBalance = initial.opening_balance.amount;
      this.creditLimit = initial.credit_limit?.amount ?? '';
      this.bankName = initial.bank_name ?? '';
      this.lastFour = initial.last_four ?? '';
      this.color = initial.color;
      this.includedInBudget = initial.included_in_budget;
      this.ownerMemberId = initial.owner_member_id;
    } else {
      this.currency = defaultCurrency || 'MDL';
    }
  }

  /** Kind is immutable after creation; switching clears fields the new kind doesn't have. */
  selectKind(next: AccountKind): boolean {
    if (this.isEdit || next === this.kind) {
      return false;
    }
    this.kind = next;
    if (next !== 'credit_card') this.creditLimit = '';
    if (next === 'cash') this.lastFour = '';
    return true;
  }

  toCreateRequest(): CreateAccountRequest {
    const owner = this.canAssignOwner ? this.ownerMemberId.trim() : '';
    return {
      name: this.name.trim(),
      kind: this.kind,
      currency: this.currency.trim().toUpperCase(),
      opening_balance: this.openingBalance.trim() || null,
      credit_limit: (this.showCreditLimit && this.creditLimit.trim()) || null,
      last_four: (this.showLastFour && this.lastFour.trim()) || null,
      bank_name: this.bankName.trim() || null,
      color: this.color,
      included_in_budget: this.includedInBudget,
      owner_member_id: owner || null,
    };
  }

  toUpdateRequest(): UpdateAccountRequest {
    return {
      name: this.name.trim(),
      credit_limit: (this.showCreditLimit && this.creditLimit.trim()) || null,
      last_four: (this.showLastFour && this.lastFour.trim()) || null,
      bank_name: this.bankName.trim() || null,
      color: this.color,
      included_in_budget: this.includedInBudget,
    };
  }
}
