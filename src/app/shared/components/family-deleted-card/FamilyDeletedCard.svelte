<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  interface Props {
    errorCode: string;
    hasRemaining: boolean;
    onRecover: () => void;
    onGoToOnboarding: () => void;
  }

  let { errorCode, hasRemaining, onRecover, onGoToOnboarding }: Props = $props();
</script>

<Card.Root class="gap-4 p-6" data-testid="family-deleted-card">
  <div class="fl-alert-error font-mono">{errorCode}</div>
  <div class="space-y-1">
    <h2 class="text-base font-semibold tracking-tight">{i18n.t('familyDeleted.title')}</h2>
    <p class="fl-page-subtitle">{i18n.t('familyDeleted.subtitle')}</p>
  </div>
  <div class="flex flex-wrap gap-2">
    {#if hasRemaining}
      <Button onclick={onRecover}>{i18n.t('familyDeleted.switchRemaining')}</Button>
    {/if}
    <Button variant={hasRemaining ? 'outline' : 'default'} onclick={onGoToOnboarding}>
      {i18n.t('familyDeleted.goOnboarding')}
    </Button>
  </div>
</Card.Root>
