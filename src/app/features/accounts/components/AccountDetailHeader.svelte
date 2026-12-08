<script lang="ts">
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import AccountBadge from '@app/shared/components/account-badge/AccountBadge.svelte';
  import type { AccountResponse } from '../models/accounts-dto';

  interface Props {
    account: AccountResponse;
    canManage: boolean;
    onEdit: () => void;
  }

  let { account, canManage, onEdit }: Props = $props();
</script>

<div class="fl-page-header">
  <div class="min-w-0 space-y-1.5">
    <h1 class="fl-page-title truncate">{account.name}</h1>
    <div class="flex flex-wrap items-center gap-1.5">
      <AccountBadge kind={account.kind} lastFour={account.last_four} color={account.color} />
      {#if account.bank_name}
        <span class="text-xs text-muted-foreground">{account.bank_name}</span>
      {/if}
      {#if account.deleted_at !== null}
        <Badge variant="outline">{i18n.t('accounts.deletedBadge')}</Badge>
      {/if}
    </div>
  </div>
  {#if canManage}
    <Button size="sm" variant="outline" onclick={onEdit}>{i18n.t('accounts.edit')}</Button>
  {/if}
</div>
