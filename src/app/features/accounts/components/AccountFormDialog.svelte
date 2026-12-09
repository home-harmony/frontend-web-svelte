<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import * as Dialog from '$lib/components/ui/dialog';
  import { Input } from '$lib/components/ui/input';
  import { Label } from '$lib/components/ui/label';
  import { Submission } from '@app/core/data/primitives/submission.svelte';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import CurrencyCombobox from '@app/shared/components/currency-combobox/CurrencyCombobox.svelte';
  import ErrorAlert from '@app/shared/components/error-alert/ErrorAlert.svelte';
  import type { AccountKind } from '@app/shared/models/financial-dto';
  import type { MemberLookupItem } from '@app/shared/models/member-lookup-dto';
  import type { AccountResponse } from '../models/accounts-dto';
  import { accountsApi } from '../services/accounts-api';
  import AccountKindPicker from './AccountKindPicker.svelte';
  import AccountOwnerSelect from './AccountOwnerSelect.svelte';
  import ColorSwatchPicker from './ColorSwatchPicker.svelte';
  import { AccountFormState } from './account-form-state.svelte';

  interface Props {
    account: AccountResponse | null;
    defaultCurrency: string;
    members: readonly MemberLookupItem[];
    canAssignOwner: boolean;
    onClose: () => void;
    onSaved: (account: AccountResponse) => void;
  }

  let { account, defaultCurrency, members, canAssignOwner, onClose, onSaved }: Props = $props();

  // The dialog is mounted fresh per open (`{#if}` in the page), so initial values are read once.
  // svelte-ignore state_referenced_locally
  const form = new AccountFormState(account, defaultCurrency, canAssignOwner);
  // svelte-ignore state_referenced_locally
  const target = account;
  const submission = new Submission();

  function selectKind(next: AccountKind): void {
    if (form.selectKind(next)) submission.reset();
  }

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    form.submitted = true;
    submission.reset();
    if (form.hasValidationErrors) {
      return;
    }
    const result = await submission.run(() =>
      target
        ? accountsApi.updateAccount(target.id, form.toUpdateRequest())
        : accountsApi.createAccount(form.toCreateRequest()),
    );
    if (result.ok) onSaved(result.value);
  }
</script>

<Dialog.Root
  open
  onOpenChange={(next) => {
    if (!next && !submission.pending) onClose();
  }}
>
  <Dialog.Content
    class="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
    data-testid="account-form-dialog"
  >
    <Dialog.Header>
      <Dialog.Title>
        {form.isEdit ? i18n.t('accountDialog.editTitle') : i18n.t('accountDialog.createTitle')}
      </Dialog.Title>
      <Dialog.Description>
        {#if target}
          {i18n.t('accountDialog.editSubtitle')} <strong>{target.name}</strong>
        {:else}
          {i18n.t('accountDialog.createSubtitle')}
        {/if}
      </Dialog.Description>
    </Dialog.Header>

    <form class="grid gap-4" novalidate onsubmit={submit}>
      {#if form.isEdit}
        <div class="fl-banner-notice">{i18n.t('accountDialog.immutableNotice')}</div>
      {/if}

      <div class="fl-field">
        <Label for="account-name">{i18n.t('accountDialog.nameLabel')}</Label>
        <Input
          id="account-name"
          bind:value={form.name}
          maxlength={80}
          placeholder={i18n.t('accountDialog.namePlaceholder')}
          aria-invalid={form.submitted && form.nameInvalid}
        />
        {#if form.submitted && form.nameInvalid}
          <p class="fl-field-error">{i18n.t('accountDialog.nameRequired')}</p>
        {/if}
      </div>

      <AccountKindPicker kind={form.kind} locked={form.isEdit} onSelect={selectKind} />

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="fl-field">
          <Label for="account-currency">{i18n.t('accountDialog.currencyLabel')}</Label>
          <CurrencyCombobox
            id="account-currency"
            bind:value={form.currency}
            disabled={form.isEdit}
          />
        </div>

        <div class="fl-field">
          <Label for="account-opening">{i18n.t('accountDialog.openingBalanceLabel')}</Label>
          <Input
            id="account-opening"
            inputmode="decimal"
            class="fl-tabular"
            bind:value={form.openingBalance}
            disabled={form.isEdit}
            aria-invalid={form.openingBalanceInvalid}
          />
          {#if form.openingBalanceInvalid}
            <p class="fl-field-error">{i18n.t('accountDialog.openingBalanceInvalid')}</p>
          {:else if !form.isEdit}
            <p class="fl-field-hint">{i18n.t('accountDialog.openingBalanceHint')}</p>
          {/if}
        </div>
      </div>

      {#if form.showCreditLimit}
        <div class="fl-field">
          <Label for="account-credit-limit">{i18n.t('accountDialog.creditLimitLabel')}</Label>
          <Input
            id="account-credit-limit"
            inputmode="decimal"
            class="fl-tabular"
            bind:value={form.creditLimit}
            aria-invalid={form.creditLimitInvalid}
          />
          {#if form.creditLimitInvalid}
            <p class="fl-field-error">{i18n.t('accountDialog.creditLimitInvalid')}</p>
          {/if}
        </div>
      {/if}

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="fl-field">
          <Label for="account-bank">{i18n.t('accountDialog.bankNameLabel')}</Label>
          <Input
            id="account-bank"
            bind:value={form.bankName}
            placeholder={i18n.t('accountDialog.bankNamePlaceholder')}
          />
        </div>

        <div class="fl-field">
          <Label for="account-last-four">{i18n.t('accountDialog.lastFourLabel')}</Label>
          {#if form.showLastFour}
            <Input
              id="account-last-four"
              inputmode="numeric"
              maxlength={4}
              class="fl-tabular"
              bind:value={form.lastFour}
              placeholder={i18n.t('accountDialog.lastFourPlaceholder')}
              aria-invalid={form.lastFourInvalid}
            />
            {#if form.lastFourInvalid}
              <p class="fl-field-error">{i18n.t('accountDialog.lastFourInvalid')}</p>
            {/if}
          {:else}
            <p class="fl-field-hint">{i18n.t('accountDialog.cashNoDigitsHint')}</p>
          {/if}
        </div>
      </div>

      {#if form.canAssignOwner && !form.isEdit && members.length > 0}
        <AccountOwnerSelect {members} bind:value={form.ownerMemberId} />
      {/if}

      <ColorSwatchPicker bind:value={form.color} />

      <Label class="flex items-center gap-2 font-normal">
        <Checkbox bind:checked={form.includedInBudget} />
        {i18n.t('accountDialog.includedInBudgetLabel')}
      </Label>

      <ErrorAlert error={submission.error} />

      <Dialog.Footer>
        <Button type="button" variant="outline" disabled={submission.pending} onclick={onClose}>
          {i18n.t('accountDialog.cancel')}
        </Button>
        <Button type="submit" disabled={submission.pending} data-testid="submit-account">
          {#if form.isEdit}
            {submission.pending
              ? i18n.t('accountDialog.saving')
              : i18n.t('accountDialog.editSubmit')}
          {:else}
            {submission.pending
              ? i18n.t('accountDialog.creating')
              : i18n.t('accountDialog.createSubmit')}
          {/if}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
