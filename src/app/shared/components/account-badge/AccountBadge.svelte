<script lang="ts">
  import { Badge } from '$lib/components/ui/badge';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { AccountKind } from '@app/shared/models/financial-dto';

  const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

  interface Props {
    kind: AccountKind;
    name?: string | null;
    lastFour?: string | null;
    color?: string | null;
  }

  let { kind, name = null, lastFour = null, color = null }: Props = $props();

  const safeColor = $derived.by(() => {
    const raw = color?.trim() ?? '';
    return HEX_COLOR_PATTERN.test(raw) ? raw : null;
  });
  const digits = $derived(lastFour?.trim() || null);
</script>

<Badge variant="outline" class="gap-1.5" data-account-kind={kind}>
  {#if safeColor}
    <span class="size-2 border border-border" aria-hidden="true" style:background-color={safeColor}
    ></span>
  {/if}
  {#if name}
    <span class="max-w-40 truncate">{name}</span>
    <span aria-hidden="true">·</span>
  {/if}
  <span>{i18n.t(`accounts.kind.${kind}`)}</span>
  {#if digits}
    <span class="fl-tabular text-muted-foreground">•••• {digits}</span>
  {/if}
</Badge>
