<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { AccountKind } from '@app/shared/models/financial-dto';
  import { ACCOUNT_KINDS } from './account-form-state.svelte';

  interface Props {
    kind: AccountKind;
    /** Edit mode: kind is immutable, other options are disabled. */
    locked: boolean;
    onSelect: (kind: AccountKind) => void;
  }

  let { kind, locked, onSelect }: Props = $props();
</script>

<fieldset class="fl-field">
  <legend class="mb-1.5 text-xs font-medium">{i18n.t('accountDialog.kindLabel')}</legend>
  <div class="grid grid-cols-2 gap-1.5" role="radiogroup">
    {#each ACCOUNT_KINDS as option (option)}
      <Button
        type="button"
        size="sm"
        role="radio"
        aria-checked={kind === option}
        variant={kind === option ? 'default' : 'outline'}
        disabled={locked && kind !== option}
        data-kind-option={option}
        onclick={() => onSelect(option)}
      >
        {i18n.t(`accounts.kind.${option}`)}
      </Button>
    {/each}
  </div>
</fieldset>
