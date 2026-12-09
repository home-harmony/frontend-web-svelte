import { appConfig, type AppConfig } from '../../config/models/app-config';
import { activeFamily, type ActiveFamilyStore } from '../../context/stores/active-family.svelte';
import { readStorage, writeStorage } from '../../storage/utils/safe-storage';
import type { AuthErrorReason, AuthSession, AuthUser, CallbackOutcome } from '../models/auth';
import type { CognitoTokenResponse } from '../models/cognito-dto';
import { deriveCodeChallenge, generateCodeVerifier, generateOAuthState } from '../utils/pkce';
import { parseAndValidateIdToken, sanitizeReturnUrl } from '../utils/token-validator';

const SESSION_STORAGE_KEY = 'fl_auth_session';
const PKCE_VERIFIER_KEY = 'fl_pkce_verifier';
const OAUTH_STATE_KEY = 'fl_oauth_state';
const RETURN_URL_KEY = 'fl_return_url';

const CLOCK_SKEW_BUFFER_MS = 5_000;
const REFRESH_THRESHOLD_MS = 30_000;

export interface AuthDeps {
  readonly config: AppConfig;
  readonly activeFamily: Pick<ActiveFamilyStore, 'clear'>;
  /** Full-page redirect to Cognito Hosted UI; swapped in tests and in mock mode. */
  redirect: (url: string) => void;
  readonly fetch: typeof fetch;
}

/**
 * Cognito Hosted UI, OAuth 2.0 Authorization Code + PKCE (ADR-0021). Tokens live in
 * `sessionStorage`; the API client attaches the **IdToken**, never the access token.
 */
export class AuthService {
  #inFlightRefresh: Promise<boolean> | null = null;
  readonly #deps: AuthDeps;

  session = $state.raw<AuthSession | null>(null);
  authError = $state<AuthErrorReason | null>(null);
  user = $derived<AuthUser | null>(this.session?.user ?? null);

  constructor(deps: AuthDeps) {
    this.#deps = deps;
    this.session = this.#restoreSession();
  }

  get isAuthenticated(): boolean {
    const current = this.session;
    return current !== null && current.expiresAt > Date.now() + CLOCK_SKEW_BUFFER_MS;
  }

  /** Replaces the redirect target (mock mode routes Cognito URLs back into the SPA). */
  setRedirect(redirect: (url: string) => void): void {
    this.#deps.redirect = redirect;
  }

  async startLogin(returnUrl?: string): Promise<void> {
    const verifier = generateCodeVerifier();
    const challenge = await deriveCodeChallenge(verifier);
    const state = generateOAuthState();

    writeStorage('session', PKCE_VERIFIER_KEY, verifier);
    writeStorage('session', OAUTH_STATE_KEY, state);
    writeStorage('session', RETURN_URL_KEY, sanitizeReturnUrl(returnUrl));
    this.authError = null;

    const query = new URLSearchParams({
      response_type: 'code',
      client_id: this.#deps.config.cognitoClientId,
      redirect_uri: this.#deps.config.callbackUrl,
      scope: 'openid email profile',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
    });
    this.#deps.redirect(`${this.#cognitoBase()}/oauth2/authorize?${query.toString()}`);
  }

  async handleCallback(params: {
    readonly code?: string | null;
    readonly state?: string | null;
    readonly error?: string | null;
  }): Promise<CallbackOutcome> {
    const expectedState = consume(OAUTH_STATE_KEY);
    const verifier = consume(PKCE_VERIFIER_KEY);
    const returnUrl = sanitizeReturnUrl(consume(RETURN_URL_KEY));

    if (params.error) {
      return this.#failCallback('OAUTH_ERROR');
    }
    if (!params.code) {
      return this.#failCallback('MISSING_CODE');
    }
    if (!expectedState || !verifier || params.state !== expectedState) {
      return this.#failCallback('STATE_MISMATCH');
    }

    try {
      const response = await this.#postTokenRequest({
        grant_type: 'authorization_code',
        client_id: this.#deps.config.cognitoClientId,
        code: params.code,
        redirect_uri: this.#deps.config.callbackUrl,
        code_verifier: verifier,
      });
      const validation = parseAndValidateIdToken(
        response.id_token,
        this.#deps.config.cognitoClientId,
      );
      if (!validation.ok) {
        return this.#failCallback(validation.reason);
      }
      this.#saveSession({
        idToken: response.id_token,
        accessToken: response.access_token,
        ...(response.refresh_token ? { refreshToken: response.refresh_token } : {}),
        expiresAt: validation.expiresAt,
        user: validation.user,
      });
      this.authError = null;
      return { ok: true, returnUrl };
    } catch {
      return this.#failCallback('TOKEN_EXCHANGE_FAILED');
    }
  }

  /** Single-flight refresh: concurrent 401s share one token request. */
  refreshSession(): Promise<boolean> {
    this.#inFlightRefresh ??= this.#performRefresh().finally(() => {
      this.#inFlightRefresh = null;
    });
    return this.#inFlightRefresh;
  }

  async getValidIdToken(): Promise<string | null> {
    const current = this.session;
    if (!current) {
      return null;
    }
    if (current.expiresAt > Date.now() + REFRESH_THRESHOLD_MS) {
      return current.idToken;
    }
    if (!current.refreshToken) {
      return null;
    }
    return (await this.refreshSession()) ? (this.session?.idToken ?? null) : null;
  }

  clearSession(): void {
    this.session = null;
    writeStorage('session', SESSION_STORAGE_KEY, null);
  }

  logout(redirectToCognito = true): void {
    this.clearSession();
    for (const key of [PKCE_VERIFIER_KEY, OAUTH_STATE_KEY, RETURN_URL_KEY]) {
      writeStorage('session', key, null);
    }
    this.authError = null;
    this.#deps.activeFamily.clear();

    if (redirectToCognito) {
      const query = new URLSearchParams({
        client_id: this.#deps.config.cognitoClientId,
        logout_uri: this.#deps.config.logoutUrl,
      });
      this.#deps.redirect(`${this.#cognitoBase()}/logout?${query.toString()}`);
    }
  }

  async #performRefresh(): Promise<boolean> {
    const current = this.session;
    if (!current?.refreshToken) {
      this.clearSession();
      return false;
    }
    try {
      const response = await this.#postTokenRequest({
        grant_type: 'refresh_token',
        client_id: this.#deps.config.cognitoClientId,
        refresh_token: current.refreshToken,
      });
      const validation = parseAndValidateIdToken(
        response.id_token,
        this.#deps.config.cognitoClientId,
      );
      if (!validation.ok) {
        this.clearSession();
        this.authError = validation.reason;
        return false;
      }
      this.#saveSession({
        idToken: response.id_token,
        accessToken: response.access_token,
        refreshToken: response.refresh_token ?? current.refreshToken,
        expiresAt: validation.expiresAt,
        user: validation.user,
      });
      return true;
    } catch {
      this.clearSession();
      return false;
    }
  }

  async #postTokenRequest(body: Record<string, string>): Promise<CognitoTokenResponse> {
    // Direct fetch: token calls must bypass the API client (no Bearer, no X-Family-Id).
    const response = await this.#deps.fetch(`${this.#cognitoBase()}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString(),
    });
    if (!response.ok) {
      throw new Error(`Token endpoint returned ${response.status}`);
    }
    return (await response.json()) as CognitoTokenResponse;
  }

  #failCallback(reason: AuthErrorReason): CallbackOutcome {
    this.authError = reason;
    return { ok: false, reason };
  }

  #restoreSession(): AuthSession | null {
    const raw = readStorage('session', SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<AuthSession> | null;
      if (
        typeof parsed?.idToken !== 'string' ||
        typeof parsed.expiresAt !== 'number' ||
        typeof parsed.user?.userId !== 'string'
      ) {
        return null;
      }
      const session = parsed as AuthSession;
      const validation = parseAndValidateIdToken(
        session.idToken,
        this.#deps.config.cognitoClientId,
      );
      return validation.ok || session.refreshToken ? session : null;
    } catch {
      return null;
    }
  }

  #saveSession(next: AuthSession): void {
    this.session = next;
    writeStorage('session', SESSION_STORAGE_KEY, JSON.stringify(next));
  }

  #cognitoBase(): string {
    return this.#deps.config.cognitoDomain.replace(/\/+$/, '');
  }
}

function consume(key: string): string | null {
  const value = readStorage('session', key);
  writeStorage('session', key, null);
  return value;
}

export const auth = new AuthService({
  config: appConfig,
  activeFamily,
  redirect: (url) => window.location.assign(url),
  fetch: (...args) => globalThis.fetch(...args),
});
