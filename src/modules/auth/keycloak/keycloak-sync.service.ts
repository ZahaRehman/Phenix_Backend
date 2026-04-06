import { Injectable, Logger, Inject } from '@nestjs/common';
import { IKeycloakService } from './keycloak.interface';
import { IKeycloakSyncService } from './keycloak-sync.interface';
import { IUsersService } from '@modules/users/users.interface';
import { UsersPrismaRepository } from '@modules/users/repositories/users.prisma.repository';
import { RolesPrismaRepository } from '@modules/users/repositories/roles.prisma.repository';
import type { UserRecord } from '@modules/users/repositories/users.prisma.repository';

@Injectable()
export class KeycloakSyncService implements IKeycloakSyncService {
  private readonly logger = new Logger(KeycloakSyncService.name);

  constructor(
    @Inject('IKeycloakService')
    private readonly keycloakService: IKeycloakService,
    @Inject('IUsersService')
    private readonly usersService: IUsersService,
    private readonly usersRepository: UsersPrismaRepository,
    private readonly rolesRepository: RolesPrismaRepository,
  ) {}

  async syncUserToTenant(
    tenantSlug: string,
    keycloakUserId: string,
    email: string,
    metadata?: {
      firstName?: string;
      lastName?: string;
      emailVerified?: boolean;
    },
  ): Promise<UserRecord> {
    this.logger.debug('Syncing user to tenant database', {
      tenantSlug,
      keycloakUserId,
      email,
    });

    try {
      // Normalize email
      const normalizedEmail = email.toLowerCase().trim();

      // Check if user already exists by email
      let user = await this.usersService.findEntityByEmail(tenantSlug, normalizedEmail);

      if (user) {
        // Update keycloak_id if missing
        if (!user.keycloakId) {
          this.logger.debug('User exists but missing keycloak_id, updating...', {
            userId: user.id,
            keycloakUserId,
          });
        }
        // Sync roles from Keycloak for existing user
        await this.syncRolesFromKeycloak(tenantSlug, user.id, keycloakUserId);
        return user;
      }

      // Check if user exists by keycloak_id
      const userByKeycloakId = await this.usersRepository.findByKeycloakId(
        tenantSlug,
        keycloakUserId,
      );
      if (userByKeycloakId) {
        // Sync roles from Keycloak for existing user
        await this.syncRolesFromKeycloak(tenantSlug, userByKeycloakId.id, keycloakUserId);
        return userByKeycloakId;
      }

      // Create new user in tenant schema directly via repository
      // Note: passwordHash is null - Keycloak handles passwords
      user = await this.usersRepository.create(tenantSlug, {
        email: normalizedEmail,
        passwordHash: null, // Keycloak handles passwords
        keycloakId: keycloakUserId,
        metadata: {
          ...metadata,
          syncedAt: new Date().toISOString(),
        },
      });

      // Sync roles from Keycloak to database
      await this.syncRolesFromKeycloak(tenantSlug, user.id, keycloakUserId);

      this.logger.log('User synced to tenant database', {
        tenantSlug,
        userId: user.id,
        keycloakUserId,
        email: normalizedEmail,
      });

      return user;
    } catch (error) {
      this.logger.error('Failed to sync user to tenant database', {
        tenantSlug,
        keycloakUserId,
        email,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Sync user from decoded JWT token
   */
  async syncUserFromToken(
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
  ): Promise<UserRecord> {
    const email = tokenPayload.email || tokenPayload.preferred_username;
    if (!email) {
      throw new Error('Email not found in token payload');
    }

    return this.syncUserToTenant(tenantSlug, tokenPayload.sub, email, {
      firstName: tokenPayload.given_name,
      lastName: tokenPayload.family_name,
      emailVerified: tokenPayload.email_verified ?? false,
    });
  }

  /**
   * Update local user metadata from Keycloak
   */
  async updateUserFromKeycloak(
    tenantSlug: string,
    keycloakUserId: string,
  ): Promise<UserRecord | null> {
    try {
      const keycloakUser = await this.keycloakService.findUserById(keycloakUserId);
      if (!keycloakUser) {
        return null;
      }

      const email = keycloakUser.email || keycloakUser.username;
      if (!email) {
        throw new Error('Email not found in Keycloak user');
      }

      return this.syncUserToTenant(tenantSlug, keycloakUserId, email, {
        firstName: keycloakUser.firstName,
        lastName: keycloakUser.lastName,
        emailVerified: keycloakUser.emailVerified ?? false,
      });
    } catch (error) {
      this.logger.error('Failed to update user from Keycloak', {
        tenantSlug,
        keycloakUserId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Find user by Keycloak ID
   */
  async findUserByKeycloakId(
    tenantSlug: string,
    keycloakUserId: string,
  ): Promise<UserRecord | null> {
    return this.usersRepository.findByKeycloakId(tenantSlug, keycloakUserId);
  }

  /**
   * Sync roles from Keycloak to tenant database
   */
  private async syncRolesFromKeycloak(
    tenantSlug: string,
    userId: string,
    keycloakUserId: string,
  ): Promise<void> {
    try {
      // Get realm roles from Keycloak
      const keycloakRoles = await this.keycloakService.getUserRealmRoles(keycloakUserId);

      if (keycloakRoles.length === 0) {
        // No roles in Keycloak, assign default "user" role
        this.logger.debug('No Keycloak roles found, assigning default user role', {
          userId,
          tenantSlug,
        });
        await this.rolesRepository.assignRoleToUserByName(tenantSlug, userId, 'user');
        return;
      }

      // Map Keycloak realm roles to database roles
      // Keycloak roles: admin, staff, viewer
      // Database roles: admin, staff, user
      const roleMapping: Record<string, string> = {
        admin: 'admin',
        staff: 'staff',
        viewer: 'user', // viewer maps to user in database
      };

      // Assign roles from Keycloak
      for (const keycloakRole of keycloakRoles) {
        const dbRoleName = roleMapping[keycloakRole] || 'user';

        try {
          await this.rolesRepository.assignRoleToUserByName(tenantSlug, userId, dbRoleName);
          this.logger.debug('Role synced from Keycloak to database', {
            userId,
            keycloakRole,
            dbRoleName,
            tenantSlug,
          });
        } catch (error) {
          this.logger.warn('Failed to assign role from Keycloak', {
            userId,
            keycloakRole,
            dbRoleName,
            tenantSlug,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      // If no valid roles were assigned, assign default "user" role
      const assignedRoles = await this.rolesRepository.getUserRoles(tenantSlug, userId);
      if (assignedRoles.length === 0) {
        this.logger.debug('No roles assigned, assigning default user role', {
          userId,
          tenantSlug,
        });
        await this.rolesRepository.assignRoleToUserByName(tenantSlug, userId, 'user');
      }
    } catch (error) {
      this.logger.warn('Failed to sync roles from Keycloak', {
        userId,
        keycloakUserId,
        tenantSlug,
        error: error instanceof Error ? error.message : String(error),
      });
      // Fallback: assign default "user" role
      try {
        await this.rolesRepository.assignRoleToUserByName(tenantSlug, userId, 'user');
      } catch (fallbackError) {
        this.logger.error('Failed to assign default role as fallback', {
          userId,
          tenantSlug,
          error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
        });
      }
    }
  }
}
