<script lang="ts">
  import * as Table from '$lib/components/ui/table';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import MoneyDisplay from '@app/shared/components/money-display/MoneyDisplay.svelte';
  import type { AccountSnapshotResponse } from '../models/accounts-dto';

  let { snapshots }: { snapshots: readonly AccountSnapshotResponse[] } = $props();
</script>

<Table.Root data-testid="snapshot-table">
  <Table.Header>
    <Table.Row>
      <Table.Head>{i18n.t('accountDetail.colMonth')}</Table.Head>
      <Table.Head class="text-right">{i18n.t('accountDetail.colClosingBalance')}</Table.Head>
      <Table.Head class="max-sm:hidden">{i18n.t('accountDetail.colAsOf')}</Table.Head>
      <Table.Head class="max-sm:hidden">{i18n.t('accountDetail.colComputedAt')}</Table.Head>
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {#each snapshots as snap (snap.id)}
      <Table.Row>
        <Table.Cell class="font-mono">{snap.year_month}</Table.Cell>
        <Table.Cell class="text-right">
          <MoneyDisplay
            amount={snap.closing_balance.amount}
            currency={snap.closing_balance.currency}
            tone="signed"
            size="sm"
          />
        </Table.Cell>
        <Table.Cell class="font-mono text-muted-foreground max-sm:hidden">
          {snap.as_of.slice(0, 10)}
        </Table.Cell>
        <Table.Cell class="font-mono text-muted-foreground max-sm:hidden">
          {snap.computed_at.slice(0, 10)}
        </Table.Cell>
      </Table.Row>
    {/each}
  </Table.Body>
</Table.Root>
