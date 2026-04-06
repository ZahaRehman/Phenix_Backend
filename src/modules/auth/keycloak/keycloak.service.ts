import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import KcAdminClient from '@keycloak/keycloak-admin-client';
import { IKeycloakService } from './keycloak.interface';

type UserRepresentation = any;
type GroupRepresentation = any;
type CredentialRepresentation = any;

@Injectable()
export class KeycloakService implements OnModuleInit, IKeycloakService {
  private readonly logger = new Logger(KeycloakService.name);
  private kcAdminClient: KcAdminClient;
  private isInitialized = false;

  constructor(private readonly configService: ConfigService) {
    const serverUrl = this.configService.get<string>('keycloak.serverUrl');
    this.kcAdminClient = new KcAdminClient({
      baseUrl: serverUrl,
      //realmName: 'master',
      realmName: this.configService.get<string>('keycloak.adminRealm'),
    });
    this.logger.debug('Keycloak admin client created', {
      baseUrl: serverUrl,
      initialRealm: 'master',
    });
  }

  async onModuleInit() {
    this.initializeAdminClient().catch((error) => {
      this.logger.warn('Failed to initialize Keycloak admin client on startup', {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }

  /**
   * Initialize and authenticate admin client
   */
  private async initializeAdminClient(): Promise<void> {
    try {
      const adminUsername = this.configService.get<string>('keycloak.adminUsername');
      const adminPassword = this.configService.get<string>('keycloak.adminPassword');
      const serverUrl = this.configService.get<string>('keycloak.serverUrl');

      // Ensure we're using master realm for admin authentication
      this.kcAdminClient.setConfig({
        baseUrl: serverUrl,
        realmName: 'master',
      });

      this.logger.debug('Authenticating to Keycloak master realm', {
        serverUrl,
        username: adminUsername,
      });

      // Authenticate to master realm
      await this.kcAdminClient.auth({
        username: adminUsername,
        password: adminPassword,
        grantType: 'password',
        clientId: 'admin-cli',
      });

      // Switch to target realm after successful authentication
      const realm = this.configService.get<string>('keycloak.realm');
      if (!realm) {
        throw new Error('Keycloak realm is not configured');
      }

      this.kcAdminClient.setConfig({
        realmName: realm,
      });

      this.isInitialized = true;
      this.logger.log('Keycloak admin client initialized successfully', {
        realm,
        serverUrl,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorResponse = (error as any)?.response;

      this.logger.error('Failed to initialize Keycloak admin client', {
        error: errorMessage,
        status: errorResponse?.status,
        statusText: errorResponse?.statusText,
        url: errorResponse?.url,
        serverUrl: this.configService.get<string>('keycloak.serverUrl'),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  /**
   * Ensure admin client is authenticated
   */
  private async ensureAuthenticated(): Promise<void> {
    if (!this.isInitialized) {
      await this.initializeAdminClient();
    }

    // Check if token is still valid, re-authenticate if needed
    try {
      const realm = this.configService.get<string>('keycloak.realm');
      if (!realm) {
        throw new Error('Keycloak realm is not configured');
      }
      await this.kcAdminClient.realms.findOne({ realm });
    } catch (error) {
      this.logger.warn('Keycloak token expired, re-authenticating...');
      await this.initializeAdminClient();
    }
  }

  /**
   * Create a new user in Keycloak
   */
  async createUser(userData: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    emailVerified?: boolean;
  }): Promise<string> {
    await this.ensureAuthenticated();

    try {
      const user: UserRepresentation = {
        username: userData.email,
        email: userData.email,
        emailVerified: userData.emailVerified ?? true,
        enabled: true,
      };

      if (userData.firstName && userData.firstName.trim()) {
        user.firstName = userData.firstName.trim();
      }

      if (userData.lastName && userData.lastName.trim()) {
        user.lastName = userData.lastName.trim();
      }

      const createResponse = await this.kcAdminClient.users.create({
        ...user,
      });

      let userId: string;
      const response = createResponse as any;

      if (typeof response === 'string') {
        // If response is a string (location header), extract ID
        const extractedId = response.split('/').pop();
        if (!extractedId) {
          throw new Error('Failed to extract user ID from location header');
        }
        userId = extractedId;
      } else if (response && typeof response === 'object' && 'id' in response) {
        userId = response.id;
      } else {
        // Fallback: find user by email to get ID
        const createdUser = await this.findUserByEmail(userData.email);
        if (!createdUser || !createdUser.id) {
          throw new Error('Failed to extract user ID from Keycloak response');
        }
        userId = createdUser.id;
      }

      // Set password separately (required by Keycloak)
      await this.resetPassword(userId, userData.password);

      this.logger.debug('User created in Keycloak', { userId, email: userData.email });
      return userId;
    } catch (error: any) {
      this.logger.error('Failed to create user in Keycloak', {
        email: userData.email,
        error: error.message || String(error),
      });

      // Handle duplicate user error
      if (error.response?.status === 409 || error.message?.includes('409')) {
        throw new Error(`User with email ${userData.email} already exists in Keycloak`);
      }

      throw error;
    }
  }

  /**
   * Find user by email
   */
  async findUserByEmail(email: string): Promise<UserRepresentation | null> {
    await this.ensureAuthenticated();

    try {
      const users = await this.kcAdminClient.users.find({
        email,
        exact: true,
      });

      return users && users.length > 0 ? users[0] : null;
    } catch (error) {
      this.logger.error('Failed to find user by email in Keycloak', {
        email,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Find user by Keycloak ID
   */
  async findUserById(userId: string): Promise<UserRepresentation | null> {
    await this.ensureAuthenticated();

    try {
      return await this.kcAdminClient.users.findOne({ id: userId });
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      this.logger.error('Failed to find user by ID in Keycloak', {
        userId,
        error: error.message || String(error),
      });
      throw error;
    }
  }

  /**
   * Update user information
   */
  async updateUser(userId: string, userData: Partial<UserRepresentation>): Promise<void> {
    await this.ensureAuthenticated();

    try {
      await this.kcAdminClient.users.update({ id: userId }, userData);
      this.logger.debug('User updated in Keycloak', { userId });
    } catch (error) {
      this.logger.error('Failed to update user in Keycloak', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Reset user password
   */
  async resetPassword(userId: string, password: string, temporary = false): Promise<void> {
    await this.ensureAuthenticated();

    try {
      const credential: CredentialRepresentation = {
        type: 'password',
        value: password,
        temporary,
      };

      await this.kcAdminClient.users.resetPassword({
        id: userId,
        credential,
      });

      // Clear required actions after password is set
      await this.kcAdminClient.users.update(
        { id: userId },
        {
          requiredActions: [],
        },
      );

      this.logger.debug('Password reset in Keycloak', { userId });
    } catch (error) {
      this.logger.error('Failed to reset password in Keycloak', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Get all groups for a user
   */
  async getUserGroups(userId: string): Promise<GroupRepresentation[]> {
    await this.ensureAuthenticated();

    try {
      return await this.kcAdminClient.users.listGroups({ id: userId });
    } catch (error) {
      this.logger.error('Failed to get user groups from Keycloak', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Add user to group
   */
  async addUserToGroup(userId: string, groupId: string): Promise<void> {
    await this.ensureAuthenticated();

    try {
      await this.kcAdminClient.users.addToGroup({
        id: userId,
        groupId,
      });
      this.logger.debug('User added to group in Keycloak', { userId, groupId });
    } catch (error) {
      this.logger.error('Failed to add user to group in Keycloak', {
        userId,
        groupId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async removeUserFromGroup(userId: string, groupId: string): Promise<void> {
    await this.ensureAuthenticated();

    try {
      await this.kcAdminClient.users.delFromGroup({
        id: userId,
        groupId,
      });
      this.logger.debug('User removed from group in Keycloak', { userId, groupId });
    } catch (error) {
      this.logger.error('Failed to remove user from group in Keycloak', {
        userId,
        groupId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Find or create a group
   */
  async findOrCreateGroup(groupName: string): Promise<GroupRepresentation> {
    await this.ensureAuthenticated();

    try {
      // Try to find existing group
      const groups = await this.kcAdminClient.groups.find({ search: groupName });
      const existingGroup = groups.find((g: any) => g.name === groupName);

      if (existingGroup) {
        return existingGroup;
      }

      // Create new group
      const newGroup: GroupRepresentation = {
        name: groupName,
      };

      const createResponse = await this.kcAdminClient.groups.create(newGroup);
      let groupId: string;
      const response = createResponse as any;

      if (typeof response === 'string') {
        // If response is a string (location header), extract ID
        const extractedId = response.split('/').pop();
        if (!extractedId) {
          throw new Error('Failed to extract group ID from location header');
        }
        groupId = extractedId;
      } else if (response && typeof response === 'object' && 'id' in response) {
        groupId = response.id;
      } else {
        // Fallback: find group by name to get ID
        const foundGroup = await this.getGroupByName(groupName);
        if (!foundGroup || !foundGroup.id) {
          throw new Error('Failed to extract group ID from Keycloak response');
        }
        groupId = foundGroup.id;
      }

      const createdGroup = await this.kcAdminClient.groups.findOne({ id: groupId });
      if (!createdGroup) {
        throw new Error('Failed to retrieve created group from Keycloak');
      }

      this.logger.debug('Group created in Keycloak', { groupId, groupName });
      return createdGroup;
    } catch (error) {
      this.logger.error('Failed to find or create group in Keycloak', {
        groupName,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Get group by name
   */
  async getGroupByName(groupName: string): Promise<GroupRepresentation | null> {
    await this.ensureAuthenticated();

    try {
      const groups = await this.kcAdminClient.groups.find({ search: groupName });
      return groups.find((g: any) => g.name === groupName) || null;
    } catch (error) {
      this.logger.error('Failed to get group by name from Keycloak', {
        groupName,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Assign a realm role to a user
   */
  async assignRealmRole(userId: string, roleName: string): Promise<void> {
    await this.ensureAuthenticated();

    try {
      // Find the realm role by name
      const role = await this.kcAdminClient.roles.findOneByName({
        name: roleName,
      });

      if (!role) {
        throw new Error(`Realm role "${roleName}" not found`);
      }

      if (!role.id) {
        throw new Error(`Realm role "${roleName}" does not have an ID`);
      }

      if (!role.name) {
        throw new Error(`Realm role "${roleName}" does not have a name`);
      }

      // Assign the role to the user
      // Map role to the format expected by addRealmRoleMappings
      await this.kcAdminClient.users.addRealmRoleMappings({
        id: userId,
        roles: [
          {
            id: role.id,
            name: role.name,
          },
        ],
      });

      this.logger.debug('Realm role assigned to user in Keycloak', {
        userId,
        roleName,
      });
    } catch (error) {
      this.logger.error('Failed to assign realm role to user in Keycloak', {
        userId,
        roleName,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Get user's realm roles from Keycloak
   */
  async getUserRealmRoles(userId: string): Promise<string[]> {
    await this.ensureAuthenticated();

    try {
      const roles = await this.kcAdminClient.users.listRealmRoleMappings({
        id: userId,
      });

      // Extract role names, filtering out default Keycloak roles
      const roleNames = roles
        .map((role: any) => role.name)
        .filter((name: string) => {
          // Filter out default Keycloak system roles
          return (
            name &&
            !name.startsWith('default-roles-') &&
            name !== 'offline_access' &&
            name !== 'uma_authorization'
          );
        });

      this.logger.debug('User realm roles retrieved from Keycloak', {
        userId,
        roleNames,
      });

      return roleNames;
    } catch (error) {
      this.logger.error('Failed to get user realm roles from Keycloak', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
