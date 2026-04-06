import { registerAs } from '@nestjs/config';

export default registerAs('keycloak', () => {
  const config = {
    serverUrl: process.env.KEYCLOAK_URL,
    realm: process.env.KEYCLOAK_REALM,
    clientId: process.env.KEYCLOAK_CLIENT_ID,
    clientSecret: process.env.KEYCLOAK_CLIENT_SECRET,
    adminUsername: process.env.KEYCLOAK_ADMIN_USERNAME,
    adminPassword: process.env.KEYCLOAK_ADMIN_PASSWORD,
  };

  return {
    ...config,

    get tokenEndpoint(): string {
      return `${this.serverUrl}/realms/${this.realm}/protocol/openid-connect/token`;
    },
    get logoutEndpoint(): string {
      return `${this.serverUrl}/realms/${this.realm}/protocol/openid-connect/logout`;
    },
    get userInfoEndpoint(): string {
      return `${this.serverUrl}/realms/${this.realm}/protocol/openid-connect/userinfo`;
    },
    get jwksUri(): string {
      return `${this.serverUrl}/realms/${this.realm}/protocol/openid-connect/certs`;
    },
    get adminApiUrl(): string {
      return `${this.serverUrl}/admin/realms/${this.realm}`;
    },
  };
});
