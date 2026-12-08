<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import { ACCOUNT_COLOR_SWATCHES } from '../utils/account-policy';

  let { value = $bindable() }: { value: string | null } = $props();
</script>

<div class="fl-field">
  <span class="text-xs font-medium">{i18n.t('accountDialog.colorLabel')}</span>
  <div class="flex flex-wrap items-center gap-1.5">
    {#each ACCOUNT_COLOR_SWATCHES as swatch (swatch)}
      <button
        type="button"
        class="size-6 border-2 transition-transform aria-pressed:scale-110 aria-pressed:border-foreground"
        style:background-color={swatch}
        aria-label={swatch}
        aria-pressed={value === swatch}
        onclick={() => (value = swatch)}
      ></button>
    {/each}
    <Button type="button" size="xs" variant="ghost" onclick={() => (value = null)}>
      {i18n.t('accountDialog.clearColor')}
    </Button>
  </div>
</div>
