export interface AppConfig {
  readonly production: boolean;
  readonly apiUrl: string;
  readonly cognitoDomain: string;
  readonly cognitoClientId: string;
  readonly callbackUrl: string;
  readonly logoutUrl: string;
}

/**
 * Runtime endpoints come from `VITE_*` variables (`.env.local`, never committed — see `.env.example`).
 * Placeholders keep the build working without a live stack.
 */
export const appConfig: AppConfig = {
  production: import.meta.env.PROD,
  apiUrl:
    import.meta.env.VITE_API_URL ?? 'https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/dev',
  cognitoDomain:
    import.meta.env.VITE_COGNITO_DOMAIN ??
    'https://familyledger-dev-YOUR_ACCOUNT_ID.auth.YOUR_REGION.amazoncognito.com',
  cognitoClientId: import.meta.env.VITE_COGNITO_CLIENT_ID ?? 'YOUR_COGNITO_WEB_CLIENT_ID',
  callbackUrl: import.meta.env.VITE_CALLBACK_URL ?? 'http://localhost:4200/auth/callback',
  logoutUrl: import.meta.env.VITE_LOGOUT_URL ?? 'http://localhost:4200/auth/logout',
};
