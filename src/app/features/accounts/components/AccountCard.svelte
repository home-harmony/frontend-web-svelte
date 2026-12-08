<script lang="ts">
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { p } from '@app/routes';
  import AccountBadge from '@app/shared/components/account-badge/AccountBadge.svelte';
  import MoneyDisplay from '@app/shared/components/money-display/MoneyDisplay.svelte';
  import type { AccountResponse } from '../models/accounts-dto';
  import CreditUtilizationBar from './CreditUtilizationBar.svelte';

  interface Props {
    account: AccountResponse;
    ownerName?: string | undefined;
    canManage: boolean;
    onEdit: (account: AccountResponse) => void;
    onDelete: (account: AccountResponse) => void;
  }

  let { account, ownerName, canManage, onEdit, onDelete }: Props = $props();
</script>

<Card.Root
  class="gap-3.5 p-4 data-[deleted=true]:opacity-65"
  data-account-id={account.id}
  data-deleted={account.deleted_at !== null}
>
  <div class="flex items-start justify-between gap-2">
    <div class="min-w-0 space-y-1.5">
      <div class="flex flex-wrap items-center gap-2">
        {#if account.color}
          <span
            class="size-2.5 shrink-0 border"
            aria-hidden="true"
            style:background-color={account.color}
          ></span>
        {/if}
        <h2 class="truncate text-sm font-semibold">{account.name}</h2>
        {#if account.deleted_at !== null}
          <Badge variant="outline">{i18n.t('accounts.deletedBadge')}</Badge>
        {/if}
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <AccountBadge kind={account.kind} lastFour={account.last_four} />
        {#if account.bank_name}
          <span class="text-xs text-muted-foreground">{account.bank_name}</span>
        {/if}
        {#if ownerName}
          <span class="text-xs text-muted-foreground">· {ownerName}</span>
        {/if}
      </div>
    </div>
    <Badge variant="outline" class="shrink-0">
      {account.included_in_budget ? i18n.t('accounts.inBudget') : i18n.t('accounts.excludedBudget')}
    </Badge>
  </div>

  <div class="flex items-baseline justify-between gap-3">
    <div>
      <div class="fl-page-subtitle">{i18n.t('accounts.currentBalance')}</div>
      <MoneyDisplay
        amount={account.current_balance.amount}
        currency={account.current_balance.currency}
        tone="signed"
        size="lg"
      />
    </div>
    <div class="text-right">
      <div class="fl-page-subtitle">{i18n.t('accounts.openingBalance')}</div>
      <MoneyDisplay
        amount={account.opening_balance.amount}
        currency={account.opening_balance.currency}
        size="sm"
      />
    </div>
  </div>

  {#if account.credit_limit}
    <CreditUtilizationBar balance={account.current_balance.amount} limit={account.credit_limit} />
  {/if}

  <div class="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
    <Button
      size="sm"
      variant="outline"
      href={p('/workspace/accounts/:accountId', { params: { accountId: account.id } })}
      data-view-account-id={account.id}
    >
      {i18n.t('accounts.viewDetails')}
    </Button>
    {#if canManage}
      <div class="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          data-edit-account-id={account.id}
          onclick={() => onEdit(account)}
        >
          {i18n.t('accounts.edit')}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          data-delete-account-id={account.id}
          onclick={() => onDelete(account)}
        >
          {i18n.t('accounts.delete')}
        </Button>
      </div>
    {/if}
  </div>
</Card.Root>
