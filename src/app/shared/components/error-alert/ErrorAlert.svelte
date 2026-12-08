<script lang="ts">
  import type { UiError } from '@app/core/errors/models/ui-error';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';

  let { error }: { error: UiError | null } = $props();
</script>

{#if error}
  <div role="alert" class="fl-alert-error" data-error-code={error.code}>
    {i18n.t(error.messageKey)}
  </div>
{/if}
