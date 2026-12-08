<script lang="ts">
  import * as AlertDialog from '$lib/components/ui/alert-dialog';
  import { Submission } from '@app/core/data/primitives/submission.svelte';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import AccountBadge from '@app/shared/components/account-badge/AccountBadge.svelte';
  import ErrorAlert from '@app/shared/components/error-alert/ErrorAlert.svelte';
  import type { AccountResponse } from '../models/accounts-dto';
  import { accountsApi } from '../services/accounts-api';

  interface Props {
    account: AccountResponse;
    onClose: () => void;
    onDeleted: (accountId: string) => void;
  }

  let { account, onClose, onDeleted }: Props = $props();

  const submission = new Submission();

  async function confirmDelete(event: Event): Promise<void> {
    event.preventDefault();
    const { id } = account;
    const result = await submission.run(() => accountsApi.deleteAccount(id));
    if (result.ok) onDeleted(id);
  }
</script>

<AlertDialog.Root
  open
  onOpenChange={(next) => {
    if (!next && !submission.pending) onClose();
  }}
>
  <AlertDialog.Content data-testid="delete-account-dialog">
    <AlertDialog.Header>
      <AlertDialog.Title>{i18n.t('deleteAccountDialog.title')}</AlertDialog.Title>
      <AlertDialog.Description>{i18n.t('deleteAccountDialog.warning')}</AlertDialog.Description>
    </AlertDialog.Header>

    <div class="fl-subtle-box space-y-1.5">
      <div class="text-muted-foreground">{i18n.t('deleteAccountDialog.targetLabel')}</div>
      <div class="font-semibold">{account.name}</div>
      <AccountBadge kind={account.kind} lastFour={account.last_four} color={account.color} />
    </div>

    <ErrorAlert error={submission.error} />

    <AlertDialog.Footer>
      <AlertDialog.Cancel disabled={submission.pending}>
        {i18n.t('deleteAccountDialog.cancel')}
      </AlertDialog.Cancel>
      <AlertDialog.Action
        variant="destructive"
        disabled={submission.pending}
        onclick={confirmDelete}
        data-testid="confirm-delete-account"
      >
        {submission.pending
          ? i18n.t('deleteAccountDialog.deleting')
          : i18n.t('deleteAccountDialog.confirm')}
      </AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
