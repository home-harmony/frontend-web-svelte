<script lang="ts">
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  // Spike placeholder: create-family / join-by-invite flows stay in the Angular app for now.
</script>

<main class="fl-standalone-shell fl-standalone-main">
  <div class="grid w-full max-w-3xl gap-6">
    <div class="space-y-2 text-center">
      <Badge variant="outline">{i18n.t('onboarding.badge')}</Badge>
      <h1 class="fl-page-title">{i18n.t('onboarding.title')}</h1>
      <p class="fl-page-subtitle">{i18n.t('onboarding.subtitle')}</p>
    </div>
    <div class="grid gap-4 md:grid-cols-2">
      <Card.Root class="gap-3 p-6">
        <h2 class="text-sm font-semibold">{i18n.t('onboarding.create.title')}</h2>
        <p class="fl-page-subtitle">{i18n.t('onboarding.create.description')}</p>
        <Button size="sm" disabled>{i18n.t('onboarding.create.action')}</Button>
      </Card.Root>
      <Card.Root class="gap-3 p-6">
        <h2 class="text-sm font-semibold">{i18n.t('onboarding.join.title')}</h2>
        <p class="fl-page-subtitle">{i18n.t('onboarding.join.description')}</p>
        <Button size="sm" variant="outline" disabled>{i18n.t('onboarding.join.action')}</Button>
      </Card.Root>
    </div>
  </div>
</main>
