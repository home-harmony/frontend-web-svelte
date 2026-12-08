<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  interface Props {
    count: number;
    hasMore: boolean;
    loading: boolean;
    onLoadMore: () => void;
  }

  let { count, hasMore, loading, onLoadMore }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
  <span class="fl-tabular text-muted-foreground">
    {i18n.t('pagination.showingCount', { count })}
  </span>
  {#if hasMore}
    <Button
      size="sm"
      variant="outline"
      disabled={loading}
      onclick={onLoadMore}
      data-testid="load-more"
    >
      {loading ? i18n.t('pagination.loadingMore') : i18n.t('pagination.loadMore')}
    </Button>
  {:else}
    <span class="text-muted-foreground">{i18n.t('pagination.allLoaded')}</span>
  {/if}
</div>
