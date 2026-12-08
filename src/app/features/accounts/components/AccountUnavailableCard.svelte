<script lang="ts">
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  let { code }: { code: string } = $props();
</script>

<Card.Root class="gap-2 p-6" data-testid="account-unavailable">
  <div class="fl-alert-error font-mono">{code}</div>
  <h1 class="fl-page-title">{i18n.t('accountDetail.unavailableTitle')}</h1>
  <p class="fl-page-subtitle">{i18n.t('accountDetail.unavailableDesc')}</p>
</Card.Root>
