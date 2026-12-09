<script lang="ts">
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import MoneyDisplay from '@app/shared/components/money-display/MoneyDisplay.svelte';
  import type { PositiveMoneyDto } from '@app/shared/models/financial-dto';
  import { computeCreditUtilizationPercent } from '../utils/chart-scale';

  interface Props {
    /** Current balance (decimal string); negative = used credit. */
    balance: string;
    limit: PositiveMoneyDto;
  }

  let { balance, limit }: Props = $props();

  const percent = $derived(computeCreditUtilizationPercent(balance, limit.amount) ?? 0);
</script>

<div class="grid gap-1.5">
  <div class="flex items-center justify-between gap-2 text-xs">
    <span class="text-muted-foreground">{i18n.t('accounts.creditUtilization')}</span>
    <span class="fl-tabular font-medium">
      {percent}% ·
      <MoneyDisplay amount={limit.amount} currency={limit.currency} size="sm" />
    </span>
  </div>
  <div class="h-2 w-full overflow-hidden bg-muted">
    <div class="h-full bg-destructive" style:width="{percent}%"></div>
  </div>
</div>
