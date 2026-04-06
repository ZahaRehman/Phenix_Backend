import type { UserRecord } from '@modules/users/repositories/users.prisma.repository';

export interface IKeycloakSyncService {
  syncUserToTenant(
    tenantSlug: string,
    keycloakUserId: string,
    email: string,
    metadata?: {
      firstName?: string;
      lastName?: string;
      emailVerified?: boolean;
    },
  ): Promise<UserRecord>;

  syncUserFromToken(
    tenantSlug: string,
    tokenPayload: {
      sub: string;
      email?: string;
      preferred_username?: string;
      given_name?: string;
      family_name?: string;
      email_verified?: boolean;
      groups?: string[];
    },
  ): Promise<UserRecord>;
}
