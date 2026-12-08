<script lang="ts">
  import { navigate } from '@app/routes';

  // `/`, `/workspace` and unknown URLs land on the accounts portfolio (the spike's home screen).
  $effect(() => {
    void navigate('/workspace/accounts', { replace: true });
  });
</script>
