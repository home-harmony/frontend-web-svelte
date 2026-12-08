<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { navigate, p, route } from '@app/routes';
  import ErrorAlert from '@app/shared/components/error-alert/ErrorAlert.svelte';
  import FamilyDeletedCard from '@app/shared/components/family-deleted-card/FamilyDeletedCard.svelte';
  import AccountDetailHeader from '../components/AccountDetailHeader.svelte';
  import AccountFormDialog from '../components/AccountFormDialog.svelte';
  import AccountSummaryCards from '../components/AccountSummaryCards.svelte';
  import AccountUnavailableCard from '../components/AccountUnavailableCard.svelte';
  import SnapshotHistory from '../components/SnapshotHistory.svelte';
  import { AccountDetailModel } from './account-detail-model.svelte';

  const m = new AccountDetailModel(() => (route.params as { accountId?: string }).accountId ?? '');
</script>

<div class="fl-page">
  <div>
    <Button variant="ghost" size="sm" href={p('/workspace/accounts')}>
      {i18n.t('accountDetail.backToAccounts')}
    </Button>
  </div>

  {#if m.scope.evicted}
    <FamilyDeletedCard
      errorCode={m.scope.evicted.code}
      hasRemaining={m.scope.evicted.hasRemaining}
      onRecover={() => m.recover()}
      onGoToOnboarding={() => navigate('/onboarding')}
    />
  {:else if m.unavailableCode}
    <AccountUnavailableCard code={m.unavailableCode} />
  {:else if m.isInitialLoading}
    <p class="fl-page-subtitle">{i18n.t('common.loading')}</p>
  {:else if m.account.data}
    {@const account = m.account.data}
    <AccountDetailHeader {account} canManage={m.canManage} onEdit={() => m.edit.open(account)} />
    <ErrorAlert error={m.loadError} />
    <AccountSummaryCards {account} />
    <SnapshotHistory
      snapshots={m.snapshots.items}
      currency={account.currency}
      hasMore={m.snapshots.hasMore}
      loadingMore={m.snapshots.loadingMore}
      onLoadMore={() => m.snapshots.loadMore()}
    />

    {#if m.edit.isOpen}
      <AccountFormDialog
        {account}
        defaultCurrency={account.currency}
        members={[]}
        canAssignOwner={false}
        onClose={() => m.edit.close()}
        onSaved={(updated) => m.onSaved(updated)}
      />
    {/if}
  {:else}
    <ErrorAlert error={m.loadError} />
  {/if}
</div>
