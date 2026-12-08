<script lang="ts">
  import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
  import * as Sidebar from '$lib/components/ui/sidebar';
  import { workspace } from '@app/core/context/stores/workspace.svelte';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  interface Props {
    onSwitched?: () => void;
  }

  let { onSwitched }: Props = $props();

  const active = $derived(workspace.activeWorkspace);
  let open = $state(false);

  function select(familyId: string): void {
    // RadioItems keep the menu open by default; a switch should close it.
    open = false;
    const previous = workspace.activeFamilyId;
    if (workspace.selectFamily(familyId) && previous !== familyId) {
      onSwitched?.();
    }
  }
</script>

<Sidebar.Menu>
  <Sidebar.MenuItem>
    <DropdownMenu.Root bind:open>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <Sidebar.MenuButton
            {...props}
            size="lg"
            variant="outline"
            data-testid="workspace-switcher"
          >
            <div class="grid min-w-0 flex-1 text-left leading-tight">
              <span class="text-[0.625rem] tracking-wide text-muted-foreground uppercase">
                {i18n.t('shell.activeWorkspace')}
              </span>
              <span class="truncate font-medium">{active?.family.name ?? '—'}</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto" />
          </Sidebar.MenuButton>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content class="w-(--bits-dropdown-menu-anchor-width) min-w-56" align="start">
        <DropdownMenu.Label>{i18n.t('shell.workspaces')}</DropdownMenu.Label>
        <DropdownMenu.RadioGroup value={workspace.activeFamilyId ?? ''} onValueChange={select}>
          {#each workspace.families as item (item.family.id)}
            <DropdownMenu.RadioItem value={item.family.id}>
              <span class="flex-1 truncate">{item.family.name}</span>
              <span class="font-mono text-[0.625rem] text-muted-foreground">
                {item.family.home_currency} · {i18n.t(`roles.${item.membership.role}`)}
              </span>
            </DropdownMenu.RadioItem>
          {/each}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </Sidebar.MenuItem>
</Sidebar.Menu>
