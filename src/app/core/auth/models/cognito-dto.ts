/** Cognito `/oauth2/token` response (OAuth 2.0, RFC 6749 §5.1). Mapped to `AuthSession`. */
export interface CognitoTokenResponse {
  readonly id_token: string;
  readonly access_token: string;
  readonly refresh_token?: string;
  readonly expires_in: number;
  readonly token_type: string;
}
