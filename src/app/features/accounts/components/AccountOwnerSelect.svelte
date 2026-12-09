<script lang="ts">
  import { Label } from '$lib/components/ui/label';
  import * as Select from '$lib/components/ui/select';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { MemberLookupItem } from '@app/shared/models/member-lookup-dto';

  interface Props {
    members: readonly MemberLookupItem[];
    value: string;
  }

  let { members, value = $bindable() }: Props = $props();

  const label = $derived(members.find((m) => m.id === value)?.display_name ?? '—');
</script>

<div class="fl-field">
  <Label for="account-owner">{i18n.t('accountDialog.ownerMemberLabel')}</Label>
  <Select.Root type="single" bind:value>
    <Select.Trigger id="account-owner" class="w-full">{label}</Select.Trigger>
    <Select.Content>
      {#each members as member (member.id)}
        <Select.Item value={member.id} label={member.display_name}>
          {member.display_name}
          <span class="ml-auto text-muted-foreground">{i18n.t(`roles.${member.role}`)}</span>
        </Select.Item>
      {/each}
    </Select.Content>
  </Select.Root>
</div>
