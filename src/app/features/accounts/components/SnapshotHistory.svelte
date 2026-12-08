<script lang="ts">
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import CursorPagination from '@app/shared/components/cursor-pagination/CursorPagination.svelte';
  import type { AccountSnapshotResponse } from '../models/accounts-dto';
  import SnapshotChart from './SnapshotChart.svelte';
  import SnapshotTable from './SnapshotTable.svelte';

  interface Props {
    snapshots: readonly AccountSnapshotResponse[];
    currency: string;
    hasMore: boolean;
    loadingMore: boolean;
    onLoadMore: () => void;
  }

  let { snapshots, currency, hasMore, loadingMore, onLoadMore }: Props = $props();
</script>

<Card.Root class="gap-4 p-4">
  <div class="flex flex-wrap items-baseline justify-between gap-2">
    <div class="space-y-1">
      <h2 class="text-sm font-semibold">{i18n.t('accountDetail.snapshotsTitle')}</h2>
      <p class="fl-page-subtitle">{i18n.t('accountDetail.snapshotsSubtitle')}</p>
    </div>
    <span class="fl-tabular text-xs text-muted-foreground">
      {snapshots.length}
      {i18n.t('accountDetail.snapshotCount')}
    </span>
  </div>

  {#if snapshots.length === 0}
    <div class="fl-subtle-box" data-testid="snapshots-empty">
      <p class="font-medium">{i18n.t('accountDetail.emptySnapshotsTitle')}</p>
      <p class="text-muted-foreground">{i18n.t('accountDetail.emptySnapshotsDesc')}</p>
    </div>
  {:else}
    <SnapshotChart {snapshots} {currency} />
    <SnapshotTable {snapshots} />
    <CursorPagination count={snapshots.length} {hasMore} loading={loadingMore} {onLoadMore} />
  {/if}
</Card.Root>
