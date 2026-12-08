<script lang="ts">
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { formatMoneyString } from '@app/shared/utils/decimal-format';

  interface Props {
    amount: string;
    currency: string;
    showPlusSign?: boolean;
    tone?: 'neutral' | 'signed';
    size?: 'sm' | 'md' | 'lg';
  }

  let { amount, currency, showPlusSign = false, tone = 'neutral', size = 'md' }: Props = $props();

  const formatted = $derived(formatMoneyString(amount, currency, i18n.locale, { showPlusSign }));
</script>

<span class="money-display fl-tabular" data-sign={formatted.sign} data-tone={tone} data-size={size}>
  <span class="money-amount">{formatted.displayAmount}</span>
  {#if formatted.currency}
    <span class="money-currency">{formatted.currency}</span>
  {/if}
</span>

<style>
  .money-display {
    display: inline-flex;
    align-items: baseline;
    gap: 0.3em;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--foreground);

    &[data-size='sm'] {
      font-size: 0.75rem;
      line-height: 1.125rem;
    }
    &[data-size='md'] {
      font-size: 0.875rem;
      line-height: 1.25rem;
    }
    &[data-size='lg'] {
      font-size: 1.25rem;
      line-height: 1.75rem;
    }
    &[data-tone='signed'][data-sign='positive'] .money-amount {
      color: var(--chart-1);
    }
    &[data-sign='negative'] .money-amount {
      color: var(--destructive);
    }
    &[data-sign='zero'] .money-amount {
      color: var(--muted-foreground);
    }
  }

  .money-currency {
    font-size: 0.78em;
    font-weight: 500;
    color: var(--muted-foreground);
  }
</style>
