import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Inject,
} from '@nestjs/common';
import { IKeycloakService } from '@modules/auth/keycloak/keycloak.interface';
import { IKeycloakSyncService } from '@modules/auth/keycloak/keycloak-sync.interface';
import { ITenantAccessService } from '@modules/auth/keycloak/tenant-access.interface';
import { CreateUserForClaimResult, ClaimData } from '../types/demo-access.types';
import * as crypto from 'crypto';

@Injectable()
export class DemoAccessService {
  constructor(
    @Inject('IKeycloakService')
    private readonly keycloakService: IKeycloakService,
    @Inject('IKeycloakSyncService')
    private readonly keycloakSyncService: IKeycloakSyncService,
    @Inject('ITenantAccessService')
    private readonly tenantAccessService: ITenantAccessService,
  ) {}

  async createUserForClaim(
    tenantSlug: string,
    claimData: ClaimData,
  ): Promise<CreateUserForClaimResult> {
    if (!claimData.claimantEmail) {
      throw new BadRequestException('Claimant email is required');
    }

    const email = claimData.claimantEmail.toLowerCase().trim();
    const { firstName, lastName } = this.parseName(claimData.claimantName || '');
    const password = this.generateRandomPassword();

    const existingUser = await this.keycloakService.findUserByEmail(email);
    if (existingUser) {
      await this.keycloakService.resetPassword(existingUser.id, password);

      if (firstName || lastName) {
        await this.keycloakService.updateUser(existingUser.id, {
          firstName: firstName || undefined,
          lastName: lastName || undefined,
        });
      }

      await this.tenantAccessService.grantTenantAccess(existingUser.id, tenantSlug);
      await this.keycloakSyncService.syncUserToTenant(tenantSlug, existingUser.id, email, {
        firstName,
        lastName,
        emailVerified: true,
      });
      return { keycloakUserId: existingUser.id };
    }

    try {
      const keycloakUserId = await this.keycloakService.createUser({
        email,
        password,
        firstName,
        lastName,
        emailVerified: true,
      });

      await this.tenantAccessService.grantTenantAccess(keycloakUserId, tenantSlug);
      await this.keycloakSyncService.syncUserToTenant(tenantSlug, keycloakUserId, email, {
        firstName,
        lastName,
        emailVerified: true,
      });

      return { keycloakUserId };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      if (errorMessage.includes('already exists') || errorMessage.includes('409')) {
        const foundUser = await this.keycloakService.findUserByEmail(email);
        if (foundUser) {
          await this.keycloakService.resetPassword(foundUser.id, password);

          if (firstName || lastName) {
            await this.keycloakService.updateUser(foundUser.id, {
              firstName: firstName || undefined,
              lastName: lastName || undefined,
            });
          }

          await this.tenantAccessService.grantTenantAccess(foundUser.id, tenantSlug);
          await this.keycloakSyncService.syncUserToTenant(tenantSlug, foundUser.id, email, {
            firstName,
            lastName,
            emailVerified: true,
          });
          return { keycloakUserId: foundUser.id };
        }
      }

      throw new InternalServerErrorException(`Failed to create user account: ${errorMessage}`);
    }
  }

  private parseName(fullName: string): { firstName: string; lastName: string } {
    const trimmed = fullName.trim();
    if (!trimmed) {
      return { firstName: '', lastName: '' };
    }

    const parts = trimmed.split(/\s+/);
    return parts.length === 1
      ? { firstName: parts[0], lastName: '' }
      : { firstName: parts[0], lastName: parts.slice(1).join(' ') };
  }

  private generateRandomPassword(): string {
    return crypto.randomBytes(32).toString('base64');
  }
}
