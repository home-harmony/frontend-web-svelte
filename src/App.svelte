<script lang="ts">
  import { Router } from 'sv-router';
  import { Toaster } from '$lib/components/ui/sonner';
  import * as Tooltip from '$lib/components/ui/tooltip';
  import { theme } from './app/core/theme/services/theme.svelte';
  import './app/routes';
</script>

<Tooltip.Provider>
  <Router />
  <Toaster theme={theme.resolvedMode} richColors position="bottom-right" />
</Tooltip.Provider>
