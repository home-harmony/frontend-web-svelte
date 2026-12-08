import type { HooksContext } from 'sv-router';
import { auth } from '../services/auth.svelte';

/**
 * `beforeLoad` guard: lets authenticated users through (refreshing near-expiry tokens), otherwise
 * starts the Cognito PKCE login and cancels the navigation.
 */
export async function requireAuth(context: HooksContext): Promise<boolean> {
  if (auth.isAuthenticated || (await auth.getValidIdToken())) {
    return true;
  }
  void auth.startLogin(`${context.pathname}${serializeSearch(context.search)}`);
  return false;
}

function serializeSearch(search: HooksContext['search']): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}
