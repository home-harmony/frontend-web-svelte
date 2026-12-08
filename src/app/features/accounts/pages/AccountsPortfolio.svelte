<script lang="ts">
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { navigate } from '@app/routes';
  import ErrorAlert from '@app/shared/components/error-alert/ErrorAlert.svelte';
  import FamilyDeletedCard from '@app/shared/components/family-deleted-card/FamilyDeletedCard.svelte';
  import AccountCard from '../components/AccountCard.svelte';
  import AccountFormDialog from '../components/AccountFormDialog.svelte';
  import AccountsToolbar from '../components/AccountsToolbar.svelte';
  import DeleteAccountDialog from '../components/DeleteAccountDialog.svelte';
  import { AccountsPortfolioModel } from './accounts-portfolio-model.svelte';

  const m = new AccountsPortfolioModel();
</script>

{#if m.scope.evicted}
  <FamilyDeletedCard
    errorCode={m.scope.evicted.code}
    hasRemaining={m.scope.evicted.hasRemaining}
    onRecover={() => m.scope.recover()}
    onGoToOnboarding={() => navigate('/onboarding')}
  />
{:else if !m.canAccess}
  <Card.Root class="gap-2 p-6" data-testid="accounts-restricted-card">
    <h1 class="fl-page-title">{i18n.t('accounts.restrictedTitle')}</h1>
    <p class="fl-page-subtitle">{i18n.t('accounts.restrictedDesc')}</p>
  </Card.Root>
{:else}
  <div class="fl-page">
    <AccountsToolbar
      bind:kindFilter={m.kindFilter}
      bind:includeDeleted={m.includeDeleted}
      canCreate={m.canCreate}
      onAdd={() => m.form.open(null)}
    />

    {#if m.showScopedNotice}
      <div class="fl-banner-notice" data-testid="accounts-scoped-notice">
        {i18n.t('accounts.scopedNotice')}
      </div>
    {/if}

    <ErrorAlert error={m.portfolio.error} />

    {#if m.isInitialLoading}
      <p class="fl-page-subtitle">{i18n.t('common.loading')}</p>
    {:else if m.isEmpty}
      <Card.Root class="gap-1.5 p-6" data-testid="accounts-empty-state">
        <p class="text-sm font-medium">{i18n.t('accounts.empty')}</p>
        {#if m.canCreate}
          <p class="fl-page-subtitle">{i18n.t('accounts.emptyAddHint')}</p>
        {/if}
      </Card.Root>
    {:else}
      <div class="grid gap-4 md:grid-cols-2">
        {#each m.visibleAccounts as account (account.id)}
          <AccountCard
            {account}
            ownerName={m.ownerName(account)}
            canManage={m.canManage(account)}
            onEdit={(acc) => m.form.open(acc)}
            onDelete={(acc) => m.deleting.open(acc)}
          />
        {/each}
      </div>
    {/if}
  </div>

  {#if m.form.isOpen}
    <AccountFormDialog
      account={m.form.item ?? null}
      defaultCurrency={m.homeCurrency}
      members={m.members.data}
      canAssignOwner={m.canAssignOwner}
      onClose={() => m.form.close()}
      onSaved={(saved) => m.onSaved(saved)}
    />
  {/if}

  {#if m.deleting.item}
    <DeleteAccountDialog
      account={m.deleting.item}
      onClose={() => m.deleting.close()}
      onDeleted={(id) => m.onDeleted(id)}
    />
  {/if}
{/if}
