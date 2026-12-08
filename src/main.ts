import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import './app/core/theme/services/theme.svelte';

// `pnpm dev:mock` / `preview:mock`: in-browser fake API + Cognito. Dead-code-eliminated from real builds.
if (import.meta.env.MODE === 'mock') {
  const { installMockBackend } = await import('./mock/install');
  installMockBackend();
}

const target = document.getElementById('app');
if (!target) {
  throw new Error('#app mount point missing from index.html');
}

export default mount(App, { target });
