import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { IKeycloakService } from './keycloak.interface';
import { ITenantAccessService } from './tenant-access.interface';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';

@Injectable()
export class TenantAccessService implements ITenantAccessService {
  private readonly logger = new Logger(TenantAccessService.name);

  constructor(
    @Inject('IKeycloakService')
    private readonly keycloakService: IKeycloakService,
    private readonly tenantsRepository: TenantsRepository,
  ) {}

  async grantTenantAccess(keycloakUserId: string, tenantSlug: string): Promise<void> {
    this.logger.debug('Granting tenant access', {
      keycloakUserId,
      tenantSlug,
    });

    try {
      // Validate tenant exists and is active
      const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
      if (!tenant) {
        throw new NotFoundException(`Tenant '${tenantSlug}' not found`);
      }

      if (tenant.status !== 'active') {
        throw new Error(`Tenant '${tenantSlug}' is not active`);
      }

      // Get or create tenant group
      const groupName = this.getTenantGroupName(tenantSlug);
      const group = await this.keycloakService.findOrCreateGroup(groupName);

      if (!group.id) {
        throw new Error(`Failed to get group ID for '${groupName}'`);
      }

      // Add user to group
      await this.keycloakService.addUserToGroup(keycloakUserId, group.id);

      this.logger.log('Tenant access granted', {
        keycloakUserId,
        tenantSlug,
        groupName,
      });
    } catch (error) {
      this.logger.error('Failed to grant tenant access', {
        keycloakUserId,
        tenantSlug,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async revokeTenantAccess(keycloakUserId: string, tenantSlug: string): Promise<void> {
    this.logger.debug('Revoking tenant access', {
      keycloakUserId,
      tenantSlug,
    });

    try {
      const groupName = this.getTenantGroupName(tenantSlug);
      const group = await this.keycloakService.getGroupByName(groupName);

      if (!group || !group.id) {
        this.logger.warn('Group not found, cannot revoke access', {
          groupName,
          tenantSlug,
        });
        return;
      }

      await this.keycloakService.removeUserFromGroup(keycloakUserId, group.id);

      this.logger.log('Tenant access revoked', {
        keycloakUserId,
        tenantSlug,
        groupName,
      });
    } catch (error) {
      this.logger.error('Failed to revoke tenant access', {
        keycloakUserId,
        tenantSlug,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async hasTenantAccess(keycloakUserId: string, tenantSlug: string): Promise<boolean> {
    try {
      const userGroups = await this.keycloakService.getUserGroups(keycloakUserId);
      const expectedGroupName = this.getTenantGroupName(tenantSlug);

      return userGroups.some((group) => group.name === expectedGroupName);
    } catch (error) {
      this.logger.error('Failed to check tenant access', {
        keycloakUserId,
        tenantSlug,
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  async getUserTenants(keycloakUserId: string): Promise<string[]> {
    try {
      const userGroups = await this.keycloakService.getUserGroups(keycloakUserId);
      const tenantSlugs: string[] = [];

      for (const group of userGroups) {
        if (group.name?.startsWith('tenant:')) {
          const tenantSlug = group.name.replace('tenant:', '');
          tenantSlugs.push(tenantSlug);
        }
      }

      return tenantSlugs;
    } catch (error) {
      this.logger.error('Failed to get user tenants', {
        keycloakUserId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  getTenantsFromToken(groups: string[]): string[] {
    const tenantSlugs: string[] = [];

    for (const group of groups) {
      // Support both formats: "tenant:slug" and "/tenant:slug"
      const match = group.match(/\/?tenant:(.+)/);
      if (match && match[1]) {
        tenantSlugs.push(match[1]);
      }
    }

    return tenantSlugs;
  }

  private getTenantGroupName(tenantSlug: string): string {
    return `tenant:${tenantSlug}`;
  }
}
