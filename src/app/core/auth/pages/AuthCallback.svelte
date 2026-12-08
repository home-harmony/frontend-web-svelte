<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { TranslationKey } from '@app/core/i18n/models/messages-en';
  import { navigate } from '@app/routes';
  import type { AuthErrorReason } from '../models/auth';
  import { auth } from '../services/auth.svelte';

  let errorReason = $state<AuthErrorReason | null>(null);
  const errorKey = $derived<TranslationKey | null>(
    errorReason ? `auth.error.${errorReason}` : null,
  );

  $effect(() => {
    // Read the raw query: sv-router coerces numeric-looking search values to numbers.
    const query = new URLSearchParams(window.location.search);
    void auth
      .handleCallback({
        code: query.get('code'),
        state: query.get('state'),
        error: query.get('error'),
      })
      .then(async (outcome) => {
        if (outcome.ok) {
          // returnUrl is sanitized to a same-origin path; it is not one of the typed routes.
          await (navigate as (path: string, options: { replace: boolean }) => Promise<unknown>)(
            outcome.returnUrl,
            { replace: true },
          );
        } else {
          errorReason = outcome.reason;
        }
      });
  });
</script>

<main class="fl-standalone-shell fl-standalone-main">
  <Card.Root class="w-full max-w-sm gap-4 p-6">
    {#if errorKey}
      <p class="fl-field-error">{i18n.t(errorKey)}</p>
      <Button size="sm" onclick={() => auth.startLogin('/')}>{i18n.t('auth.retrySignIn')}</Button>
    {:else}
      <p class="fl-page-subtitle">{i18n.t('auth.signingIn')}</p>
    {/if}
  </Card.Root>
</main>
