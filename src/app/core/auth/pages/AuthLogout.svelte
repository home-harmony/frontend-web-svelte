<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { auth } from '../services/auth.svelte';

  $effect(() => {
    auth.logout(false);
  });
</script>

<main class="fl-standalone-shell fl-standalone-main">
  <Card.Root class="w-full max-w-sm gap-4 p-6">
    <p class="text-sm">{i18n.t('auth.signedOut')}</p>
    <Button size="sm" onclick={() => auth.startLogin('/')}>{i18n.t('auth.signInAgain')}</Button>
  </Card.Root>
</main>
