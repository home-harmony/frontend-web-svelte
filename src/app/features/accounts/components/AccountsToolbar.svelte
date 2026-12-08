<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { Label } from '$lib/components/ui/label';
  import { Switch } from '$lib/components/ui/switch';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { ACCOUNT_KIND_FILTERS, type AccountKindFilter } from '../models/account-kind-filter';

  interface Props {
    kindFilter: AccountKindFilter;
    includeDeleted: boolean;
    canCreate: boolean;
    onAdd: () => void;
  }

  let {
    kindFilter = $bindable(),
    includeDeleted = $bindable(),
    canCreate,
    onAdd,
  }: Props = $props();
</script>

<div class="fl-page-header">
  <div class="space-y-1">
    <h1 class="fl-page-title">{i18n.t('accounts.title')}</h1>
    <p class="fl-page-subtitle">{i18n.t('accounts.subtitle')}</p>
  </div>
  {#if canCreate}
    <Button size="sm" data-testid="add-account-btn" onclick={onAdd}>
      {i18n.t('accounts.add')}
    </Button>
  {/if}
</div>

<div class="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
  <div class="flex flex-wrap gap-1.5">
    {#each ACCOUNT_KIND_FILTERS as filter (filter)}
      <Button
        size="sm"
        variant={kindFilter === filter ? 'default' : 'outline'}
        data-kind-filter={filter}
        aria-pressed={kindFilter === filter}
        onclick={() => (kindFilter = filter)}
      >
        {filter === 'all' ? i18n.t('accounts.filterAll') : i18n.t(`accounts.kind.${filter}`)}
      </Button>
    {/each}
  </div>
  <Label class="flex items-center gap-2 text-xs font-normal text-muted-foreground">
    <Switch bind:checked={includeDeleted} size="sm" data-testid="include-deleted-switch" />
    {i18n.t('accounts.showDeleted')}
  </Label>
</div>
