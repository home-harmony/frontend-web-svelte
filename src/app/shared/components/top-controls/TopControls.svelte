<script lang="ts">
  import LogOutIcon from '@lucide/svelte/icons/log-out';
  import { Button } from '$lib/components/ui/button';
  import * as Select from '$lib/components/ui/select';
  import { auth } from '@app/core/auth/services/auth.svelte';
  import { workspace } from '@app/core/context/stores/workspace.svelte';
  import { SUPPORTED_LOCALES, type SupportedLocale } from '@app/core/i18n/models/locale';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import {
    COLOR_MODES,
    THEME_IDS,
    type ColorMode,
    type ThemeId,
  } from '@app/core/theme/models/theme';
  import { theme } from '@app/core/theme/services/theme.svelte';

  function signOut(): void {
    workspace.reset();
    auth.logout();
  }
</script>

<div class="flex flex-wrap items-center gap-1.5">
  <Select.Root
    type="single"
    value={theme.theme}
    onValueChange={(value) => theme.setTheme(value as ThemeId)}
  >
    <Select.Trigger
      size="sm"
      class="w-40"
      aria-label={i18n.t('theme.label')}
      data-testid="theme-select"
    >
      {i18n.t(`theme.${theme.theme}`)}
    </Select.Trigger>
    <Select.Content>
      {#each THEME_IDS as id (id)}
        <Select.Item value={id} label={i18n.t(`theme.${id}`)} />
      {/each}
    </Select.Content>
  </Select.Root>

  <Select.Root
    type="single"
    value={theme.colorMode}
    onValueChange={(value) => theme.setColorMode(value as ColorMode)}
  >
    <Select.Trigger size="sm" class="w-28" aria-label={i18n.t('theme.mode.label')}>
      {i18n.t(`theme.mode.${theme.colorMode}`)}
    </Select.Trigger>
    <Select.Content>
      {#each COLOR_MODES as mode (mode)}
        <Select.Item value={mode} label={i18n.t(`theme.mode.${mode}`)} />
      {/each}
    </Select.Content>
  </Select.Root>

  <div class="flex" role="group" aria-label={i18n.t('common.language')}>
    {#each SUPPORTED_LOCALES as locale (locale)}
      <Button
        size="sm"
        variant={i18n.locale === locale ? 'default' : 'outline'}
        aria-pressed={i18n.locale === locale}
        data-locale={locale}
        onclick={() => i18n.setLocale(locale as SupportedLocale)}
      >
        {locale.toUpperCase()}
      </Button>
    {/each}
  </div>

  <Button size="sm" variant="outline" onclick={signOut} data-testid="sign-out">
    <LogOutIcon />
    <span class="max-sm:sr-only">{i18n.t('common.signOut')}</span>
  </Button>
</div>
