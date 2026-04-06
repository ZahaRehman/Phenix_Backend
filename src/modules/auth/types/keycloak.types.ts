export interface KeycloakTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
  refresh_expires_in?: number;
  token_type?: string;
  session_state?: string;
  scope?: string;
}

export interface KeycloakDecodedToken {
  sub: string; // User ID
  email?: string;
  preferred_username?: string;
  given_name?: string;
  family_name?: string;
  email_verified?: boolean;
  groups?: string[];
  sid?: string; // Session ID
  exp?: number; // Expiration timestamp
  iat?: number; // Issued at timestamp
  iss?: string; // Issuer
  aud?: string | string[]; // Audience
  realm_access?: {
    roles?: string[];
  };
  resource_access?: {
    [resource: string]: {
      roles?: string[];
    };
  };
  [key: string]: any; // Allow additional claims
}

/**
 * Keycloak configuration from ConfigService
 */
export interface KeycloakConfig {
  serverUrl: string;
  realm: string;
  clientId: string;
  clientSecret: string;
  adminUsername: string;
  adminPassword: string;
  tokenEndpoint: string;
  logoutEndpoint: string;
  userInfoEndpoint: string;
  jwksUri: string;
  adminApiUrl: string;
}
