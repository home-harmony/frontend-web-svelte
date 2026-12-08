import type { AccountResponse } from '../models/accounts-dto';
import { AccountFormState } from './account-form-state.svelte';

const EXISTING: AccountResponse = {
  id: 'acc-1',
  family_id: 'f',
  owner_member_id: 'm-1',
  name: 'Visa',
  kind: 'credit_card',
  currency: 'EUR',
  opening_balance: { amount: '0.00', currency: 'EUR' },
  current_balance: { amount: '-10.00', currency: 'EUR' },
  credit_limit: { amount: '500.00', currency: 'EUR' },
  last_four: '1234',
  bank_name: 'Bank',
  color: '#2F6F4E',
  included_in_budget: false,
  created_at: '2026-01-01T00:00:00Z',
  deleted_at: null,
};

describe('AccountFormState', () => {
  it('starts a create form with the default currency and builds a normalized payload', () => {
    const form = new AccountFormState(null, 'mdl', true);
    form.name = '  Wallet ';
    form.bankName = '   ';
    form.ownerMemberId = 'm-2';

    expect(form.isEdit).toBe(false);
    expect(form.toCreateRequest()).toEqual({
      name: 'Wallet',
      kind: 'debit_card',
      currency: 'MDL',
      opening_balance: '0.00',
      credit_limit: null,
      last_four: null,
      bank_name: null,
      color: null,
      included_in_budget: true,
      owner_member_id: 'm-2',
    });
  });

  it('drops the owner when the role may not assign one', () => {
    const form = new AccountFormState(null, 'MDL', false);
    form.name = 'Mine';
    form.ownerMemberId = 'm-2';

    expect(form.toCreateRequest().owner_member_id).toBeNull();
  });

  it('switching kind clears fields the new kind does not have', () => {
    const form = new AccountFormState(null, 'MDL', false);
    form.selectKind('credit_card');
    form.creditLimit = '100';
    form.lastFour = '1234';

    expect(form.selectKind('cash')).toBe(true);
    expect(form.creditLimit).toBe('');
    expect(form.lastFour).toBe('');
    expect(form.showLastFour).toBe(false);
  });

  it('validates name, opening balance, credit limit and last four', () => {
    const form = new AccountFormState(null, 'MDL', false);
    expect(form.nameInvalid).toBe(true);

    form.name = 'ok';
    form.openingBalance = '12.345678';
    form.selectKind('credit_card');
    form.creditLimit = '0';
    form.lastFour = '12';

    expect(form.openingBalanceInvalid).toBe(true);
    expect(form.creditLimitInvalid).toBe(true);
    expect(form.lastFourInvalid).toBe(true);
    expect(form.hasValidationErrors).toBe(true);

    form.openingBalance = '-12.50';
    form.creditLimit = '1000';
    form.lastFour = '4821';
    expect(form.hasValidationErrors).toBe(false);
  });

  it('prefills an edit form, locks the kind and builds an update payload', () => {
    const form = new AccountFormState(EXISTING, 'MDL', true);

    expect(form.isEdit).toBe(true);
    expect(form.selectKind('cash')).toBe(false);
    expect(form.kind).toBe('credit_card');
    expect(form.toUpdateRequest()).toEqual({
      name: 'Visa',
      credit_limit: '500.00',
      last_four: '1234',
      bank_name: 'Bank',
      color: '#2F6F4E',
      included_in_budget: false,
    });
  });
});
