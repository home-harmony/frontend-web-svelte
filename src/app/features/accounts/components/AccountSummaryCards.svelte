<script lang="ts">
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import MoneyDisplay from '@app/shared/components/money-display/MoneyDisplay.svelte';
  import type { AccountResponse } from '../models/accounts-dto';
  import { computeCreditUtilizationPercent } from '../utils/chart-scale';

  let { account }: { account: AccountResponse } = $props();

  const utilizationPct = $derived(
    computeCreditUtilizationPercent(
      account.current_balance.amount,
      account.credit_limit?.amount ?? null,
    ),
  );
</script>

<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <Card.Root class="gap-1 p-4">
    <div class="fl-page-subtitle">{i18n.t('accountDetail.currentBalance')}</div>
    <MoneyDisplay
      amount={account.current_balance.amount}
      currency={account.current_balance.currency}
      tone="signed"
      size="lg"
    />
  </Card.Root>
  <Card.Root class="gap-1 p-4">
    <div class="fl-page-subtitle">{i18n.t('accountDetail.openingBalance')}</div>
    <MoneyDisplay
      amount={account.opening_balance.amount}
      currency={account.opening_balance.currency}
    />
  </Card.Root>
  <Card.Root class="gap-1 p-4">
    <div class="fl-page-subtitle">{i18n.t('accountDetail.creditLimit')}</div>
    {#if account.credit_limit}
      <MoneyDisplay amount={account.credit_limit.amount} currency={account.credit_limit.currency} />
      <span class="fl-tabular text-xs text-muted-foreground">{utilizationPct ?? 0}%</span>
    {:else}
      <span class="text-sm text-muted-foreground">{i18n.t('accountDetail.noCreditLimit')}</span>
    {/if}
  </Card.Root>
  <Card.Root class="gap-1 p-4">
    <div class="fl-page-subtitle">{i18n.t('accountDetail.budgetScope')}</div>
    <span class="text-sm font-medium">
      {account.included_in_budget ? i18n.t('accounts.inBudget') : i18n.t('accounts.excludedBudget')}
    </span>
  </Card.Root>
</div>
