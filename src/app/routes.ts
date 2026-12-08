import { createRouter, type HooksContext } from 'sv-router';
import { requireAuth } from './core/auth/guards/auth';
import RedirectHome from './core/routing/pages/RedirectHome.svelte';
import { workspace } from './core/context/stores/workspace.svelte';

/** Guard for `/workspace/**`: signed in AND member of at least one family, else onboarding. */
async function requireWorkspace(context: HooksContext): Promise<boolean> {
  if (!(await requireAuth(context))) {
    return false;
  }
  const families = await workspace.loadFamilies().catch(() => []);
  if (families.length === 0) {
    throw navigate('/onboarding', { replace: true });
  }
  return true;
}

/** Guard for `/onboarding`: only for signed-in users with no family yet. */
async function requireNoWorkspace(context: HooksContext): Promise<boolean> {
  if (!(await requireAuth(context))) {
    return false;
  }
  const families = await workspace.loadFamilies().catch(() => []);
  if (families.length > 0) {
    throw navigate('/workspace/accounts', { replace: true });
  }
  return true;
}

export const { p, navigate, isActive, route } = createRouter({
  '/auth/callback': () => import('./core/auth/pages/AuthCallback.svelte'),
  '/auth/logout': () => import('./core/auth/pages/AuthLogout.svelte'),
  '/onboarding': {
    '/': () => import('./features/family/pages/Onboarding.svelte'),
    hooks: { beforeLoad: requireNoWorkspace },
  },
  '/workspace': {
    layout: () => import('./shared/components/app-shell/AppShell.svelte'),
    hooks: { beforeLoad: requireWorkspace },
    '/': RedirectHome,
    '/accounts': () => import('./features/accounts/pages/AccountsPortfolio.svelte'),
    '/accounts/:accountId': () => import('./features/accounts/pages/AccountDetail.svelte'),
  },
  '/': RedirectHome,
  '*': RedirectHome,
});
