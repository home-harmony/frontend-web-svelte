<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
  import { Button } from '$lib/components/ui/button';
  import * as Command from '$lib/components/ui/command';
  import * as Popover from '$lib/components/ui/popover';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { COMMON_CURRENCIES } from '@app/shared/models/currency';
  import { cn } from '$lib/utils';

  const ISO_CODE_PATTERN = /^[A-Za-z]{3}$/;

  interface Props {
    value: string;
    id?: string;
    disabled?: boolean;
  }

  let { value = $bindable(), id, disabled = false }: Props = $props();

  let open = $state(false);
  let search = $state('');

  const selectedName = $derived(COMMON_CURRENCIES.find((c) => c.code === value)?.name ?? null);
  const customCode = $derived.by(() => {
    const trimmed = search.trim().toUpperCase();
    return ISO_CODE_PATTERN.test(trimmed) && !COMMON_CURRENCIES.some((c) => c.code === trimmed)
      ? trimmed
      : null;
  });

  function choose(code: string): void {
    value = code;
    open = false;
    search = '';
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger {disabled}>
    {#snippet child({ props })}
      <Button
        {...props}
        {id}
        variant="outline"
        role="combobox"
        aria-expanded={open}
        class="w-full justify-between font-normal"
        data-testid="currency-combobox"
      >
        <span class="truncate">
          <span class="font-mono font-medium">{value}</span>
          {#if selectedName}<span class="text-muted-foreground"> · {selectedName}</span>{/if}
        </span>
        <ChevronsUpDownIcon class="opacity-50" />
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content class="w-(--bits-popover-anchor-width) p-0" align="start">
    <Command.Root>
      <Command.Input
        bind:value={search}
        placeholder={i18n.t('createFamily.currencySearchPlaceholder')}
      />
      <Command.List>
        <Command.Empty>
          {#if customCode}
            <button type="button" class="w-full text-left" onclick={() => choose(customCode)}>
              {i18n.t('createFamily.currencyUseCustom', { code: customCode })}
            </button>
          {:else}
            {i18n.t('createFamily.currencyEmpty')}
          {/if}
        </Command.Empty>
        <Command.Group>
          {#each COMMON_CURRENCIES as currency (currency.code)}
            <Command.Item
              value={`${currency.code} ${currency.name}`}
              onSelect={() => choose(currency.code)}
            >
              <CheckIcon class={cn(value !== currency.code && 'text-transparent')} />
              <span class="font-mono">{currency.code}</span>
              <span class="text-muted-foreground">{currency.name}</span>
            </Command.Item>
          {/each}
        </Command.Group>
      </Command.List>
    </Command.Root>
  </Popover.Content>
</Popover.Root>
