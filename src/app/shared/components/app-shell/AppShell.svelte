<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Badge } from '$lib/components/ui/badge';
  import * as Sidebar from '$lib/components/ui/sidebar';
  import { auth } from '@app/core/auth/services/auth.svelte';
  import { workspace } from '@app/core/context/stores/workspace.svelte';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { TranslationKey } from '@app/core/i18n/models/messages-en';
  import { isActive, p } from '@app/routes';
  import TopControls from '../top-controls/TopControls.svelte';
  import WorkspaceSwitcher from '../workspace-switcher/WorkspaceSwitcher.svelte';

  let { children }: { children: Snippet } = $props();

  let switchBannerVisible = $state(false);
  let sidebarOpen = $state(true);

  const active = $derived(workspace.activeWorkspace);

  /** Modules that exist only in the Angular app — shown so the nav keeps its shape in the spike. */
  const notPortedNav: readonly TranslationKey[] = [
    'shell.nav.overview',
    'shell.nav.ledger',
    'shell.nav.members',
    'shell.nav.settings',
  ];
</script>

<Sidebar.Provider bind:open={sidebarOpen}>
  <Sidebar.Root collapsible="offcanvas">
    <Sidebar.Header class="gap-3">
      <div class="flex items-center justify-between">
        <div class="fl-brand">
          <span class="fl-brand-mark">F</span>
          <span class="fl-brand-name">{i18n.t('app.name')}</span>
        </div>
        {#if active}
          <Badge variant="outline" class="font-mono">{active.family.home_currency}</Badge>
        {/if}
      </div>
      <WorkspaceSwitcher onSwitched={() => (switchBannerVisible = true)} />
    </Sidebar.Header>

    <Sidebar.Content>
      <Sidebar.Group>
        <Sidebar.Menu>
          {#if workspace.canAccessAccounts}
            <Sidebar.MenuItem>
              <Sidebar.MenuButton isActive={isActive.startsWith('/workspace/accounts')}>
                {#snippet child({ props })}
                  <a href={p('/workspace/accounts')} {...props}>{i18n.t('shell.nav.accounts')}</a>
                {/snippet}
              </Sidebar.MenuButton>
            </Sidebar.MenuItem>
          {/if}
          {#each notPortedNav as key (key)}
            <Sidebar.MenuItem>
              <Sidebar.MenuButton aria-disabled="true" class="text-muted-foreground">
                {i18n.t(key)}
              </Sidebar.MenuButton>
            </Sidebar.MenuItem>
          {/each}
        </Sidebar.Menu>
      </Sidebar.Group>

      <Sidebar.Group>
        <Sidebar.GroupLabel>{i18n.t('shell.nav.upcoming')}</Sidebar.GroupLabel>
        <Sidebar.Menu>
          {#if workspace.canViewLoans}
            <Sidebar.MenuItem class="px-2 py-1 text-xs text-muted-foreground">
              {i18n.t('shell.nav.debt')}
            </Sidebar.MenuItem>
          {/if}
          <Sidebar.MenuItem class="px-2 py-1 text-xs text-muted-foreground">
            {i18n.t('shell.nav.budget')}
          </Sidebar.MenuItem>
        </Sidebar.Menu>
      </Sidebar.Group>
    </Sidebar.Content>

    {#if active}
      <Sidebar.Footer>
        <div class="flex items-center justify-between gap-2 border-t pt-3 text-xs">
          <div class="min-w-0">
            <div class="truncate font-medium">{active.membership.display_name}</div>
            {#if auth.user}
              <div class="truncate text-muted-foreground">{auth.user.email}</div>
            {/if}
          </div>
          <Badge class="shrink-0">{i18n.t(`roles.${active.membership.role}`)}</Badge>
        </div>
      </Sidebar.Footer>
    {/if}
  </Sidebar.Root>

  <Sidebar.Inset>
    <header
      class="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b bg-background/95 px-4 py-2.5"
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <Sidebar.Trigger aria-label={i18n.t('shell.openMenu')} />
        <div class="truncate text-xs text-muted-foreground">
          {i18n.t('shell.workspaces')} /
          <strong class="text-foreground">{active?.family.name ?? ''}</strong>
        </div>
      </div>
      <TopControls />
    </header>

    <main class="grid gap-4 p-4 md:p-6">
      {#if switchBannerVisible}
        <div class="fl-banner-notice flex items-center justify-between gap-2" role="status">
          <span>{i18n.t('shell.switchSuccess')}</span>
          <button
            type="button"
            class="shrink-0 font-medium underline"
            onclick={() => (switchBannerVisible = false)}
          >
            {i18n.t('shell.dismiss')}
          </button>
        </div>
      {/if}
      {@render children()}
    </main>
  </Sidebar.Inset>
</Sidebar.Provider>
