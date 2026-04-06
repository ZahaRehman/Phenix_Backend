import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  InternalServerErrorException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClaimLinksPrismaRepository } from '../repositories/claim-links.prisma.repository';
import { DemoAccessLogsPrismaRepository } from '../repositories/demo-access-logs.prisma.repository';
import { IKeycloakService } from '@modules/auth/keycloak/keycloak.interface';
import { IKeycloakSyncService } from '@modules/auth/keycloak/keycloak-sync.interface';
import { ClaimsPrismaRepository } from '../repositories/claims.prisma.repository';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { KeycloakTokenResponse } from '@modules/auth/types/keycloak.types';
import {
  DemoAccessNotes,
  DemoAccessResponse,
  KeycloakUserRepresentation,
} from '../types/demo-access.types';
import axios, { AxiosError } from 'axios';

const KEYCLOAK_API_TIMEOUT_MS = 10000;
const GRANT_TYPE_PASSWORD = 'password';
const CONTENT_TYPE_FORM_URLENCODED = 'application/x-www-form-urlencoded';

@Injectable()
export class DemoAccessValidationService {
  constructor(
    private readonly configService: ConfigService,
    private readonly claimLinksRepository: ClaimLinksPrismaRepository,
    private readonly demoAccessLogsRepository: DemoAccessLogsPrismaRepository,
    @Inject('IKeycloakService')
    private readonly keycloakService: IKeycloakService,
    @Inject('IKeycloakSyncService')
    private readonly keycloakSyncService: IKeycloakSyncService,
    private readonly claimsRepository: ClaimsPrismaRepository,
  ) {}

  async validateAndAuthenticate(
    tenantSlug: string,
    claimId: string | undefined,
    firstName: string | undefined,
    policyNumber: string | undefined,
    context: RequestContext,
  ): Promise<DemoAccessResponse> {
    // Validate that at least claimId OR policyNumber is provided
    if (!claimId && !policyNumber) {
      throw new UnauthorizedException(
        'Either claimId or policyNumber must be provided to access the claim.',
      );
    }

    let resolvedClaimId: string;
    let claim: { claimantName: string | null; claimId: string };

    // Priority: If policyNumber is provided, use it to find the claim
    if (policyNumber) {
      const foundClaim = await this.claimsRepository.findByPolicyNumber(tenantSlug, policyNumber);
      if (!foundClaim) {
        throw new NotFoundException('Claim not found with the provided policy number');
      }
      resolvedClaimId = foundClaim.claimId;
      claim = {
        claimantName: foundClaim.claimantName,
        claimId: foundClaim.claimId,
      };

      // If claimId was also provided, validate it matches
      if (claimId && claimId !== resolvedClaimId) {
        throw new UnauthorizedException(
          'Provided claimId does not match the claim found by policy number',
        );
      }
    } else {
      // Use claimId path
      resolvedClaimId = claimId!;
      const foundClaim = await this.claimsRepository.findByClaimId(tenantSlug, resolvedClaimId);
      if (!foundClaim) {
        throw new NotFoundException('Claim not found with the provided claim ID');
      }
      claim = {
        claimantName: foundClaim.claimantName,
        claimId: foundClaim.claimId,
      };
    }

    // Validate demo link
    const { demoLink, isPreview } = await this.validateDemoLink(tenantSlug, resolvedClaimId);

    // If firstName is provided, validate it matches the claim
    // Note: firstName validation is optional but recommended for security
    if (firstName) {
      try {
        this.validateFirstName(claim.claimantName, firstName);
      } catch (error) {
        // Log the validation failure for debugging
        console.error('[Claim Access Validation] First name validation failed', {
          claimId: resolvedClaimId,
          policyNumber,
          claimantName: claim.claimantName,
          providedFirstName: firstName,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    }

    const keycloakUserId = this.extractKeycloakUserId(demoLink.notes);
    const email = demoLink.email;

    const keycloakUser = await this.getKeycloakUser(keycloakUserId);
    const tokenResponse = await this.getKeycloakTokenForUser(email, keycloakUserId);
    const user = await this.syncUser(tenantSlug, keycloakUserId, keycloakUser, email);

    // Log access attempt
    await this.demoAccessLogsRepository.create(tenantSlug, {
      token: resolvedClaimId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      userId: user.id,
      signedIn: true,
    });

    // Only mark as used if it's the first time (not a preview)
    if (!isPreview) {
      await this.claimLinksRepository.markAsUsed(tenantSlug, Number(demoLink.id), new Date());
    }

    return {
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      claimId: resolvedClaimId,
      preview: isPreview,
      user: {
        id: user.id,
        email: user.email,
        keycloakId: user.keycloakId ?? null,
        firstName: keycloakUser.firstName ?? user.metadata?.firstName ?? null,
        lastName: keycloakUser.lastName ?? user.metadata?.lastName ?? null,
      },
    };
  }

  private async validateDemoLink(
    tenantSlug: string,
    claimId: string,
  ): Promise<{
    demoLink: { id: number | bigint; notes: DemoAccessNotes; email: string };
    isPreview: boolean;
    claim: { claimantName: string | null };
  }> {
    const demoLink = await this.claimLinksRepository.findByClaimId(tenantSlug, claimId);
    if (!demoLink) {
      throw new NotFoundException('Demo link not found for this claim');
    }

    if (new Date(demoLink.expiresAt) < new Date()) {
      throw new UnauthorizedException('Demo link has expired');
    }

    const notes: DemoAccessNotes = demoLink.notes ? JSON.parse(demoLink.notes) : {};
    const isPreview = notes.used === true;

    const claim = await this.claimsRepository.findByClaimId(tenantSlug, claimId);
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    return {
      demoLink: { id: demoLink.id, notes, email: demoLink.email },
      isPreview,
      claim: { claimantName: claim.claimantName },
    };
  }

  private validateFirstName(claimantName: string | null, providedFirstName: string): void {
    if (!claimantName) {
      throw new UnauthorizedException('Claimant name not found on claim');
    }

    const extractedFirstName = this.extractFirstName(claimantName);
    if (!extractedFirstName) {
      throw new UnauthorizedException('Unable to extract first name from claim');
    }

    // Normalize both names: lowercase, trim, remove extra spaces, remove special characters
    const normalizedExtracted = this.normalizeName(extractedFirstName);
    const normalizedProvided = this.normalizeName(providedFirstName);

    if (normalizedExtracted !== normalizedProvided) {
      throw new UnauthorizedException(
        `First name does not match the claim. Expected: "${extractedFirstName}", Provided: "${providedFirstName}"`,
      );
    }
  }

  private extractFirstName(fullName: string): string {
    const trimmed = fullName.trim();
    if (!trimmed) {
      return '';
    }

    const parts = trimmed.split(/\s+/);
    return parts.length > 0 ? parts[0] : '';
  }

  /**
   * Normalize name for comparison: lowercase, trim, remove extra spaces, remove special characters
   */
  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .replace(/[^\w\s-]/g, '') // Remove special characters except hyphens and underscores
      .replace(/-/g, ' ') // Replace hyphens with spaces
      .replace(/_/g, ' ') // Replace underscores with spaces
      .trim();
  }

  private extractKeycloakUserId(notes: DemoAccessNotes): string {
    const keycloakUserId = notes.keycloakUserId;
    if (!keycloakUserId) {
      throw new InternalServerErrorException('Keycloak user ID not found');
    }
    return keycloakUserId;
  }

  private async getKeycloakUser(keycloakUserId: string): Promise<KeycloakUserRepresentation> {
    const keycloakUser = await this.keycloakService.findUserById(keycloakUserId);
    if (!keycloakUser) {
      throw new NotFoundException('Keycloak user not found');
    }
    return keycloakUser as KeycloakUserRepresentation;
  }

  private extractEmail(keycloakUser: KeycloakUserRepresentation): string {
    const email = keycloakUser.email || keycloakUser.username;
    if (!email) {
      throw new InternalServerErrorException('User email not found');
    }
    return email;
  }

  private async syncUser(
    tenantSlug: string,
    keycloakUserId: string,
    keycloakUser: KeycloakUserRepresentation,
    email: string,
  ) {
    return this.keycloakSyncService.syncUserFromToken(tenantSlug, {
      sub: keycloakUserId,
      email,
      preferred_username: keycloakUser.username,
      given_name: keycloakUser.firstName,
      family_name: keycloakUser.lastName,
      email_verified: keycloakUser.emailVerified ?? false,
      groups: [],
    });
  }

  private async getKeycloakTokenForUser(
    email: string,
    keycloakUserId: string,
  ): Promise<KeycloakTokenResponse> {
    const config = this.configService.get<{
      serverUrl: string;
      realm: string;
      clientId: string;
      clientSecret: string;
    }>('keycloak');

    if (!config?.serverUrl || !config?.realm || !config?.clientId || !config?.clientSecret) {
      throw new InternalServerErrorException('Keycloak configuration incomplete');
    }

    const tokenEndpoint = `${config.serverUrl}/realms/${config.realm}/protocol/openid-connect/token`;
    const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

    const temporaryPassword = this.generateTemporaryPassword();

    try {
      await this.keycloakService.resetPassword(keycloakUserId, temporaryPassword, true);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to set temporary password for user: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const requestParams = new URLSearchParams({
      grant_type: GRANT_TYPE_PASSWORD,
      username: email,
      password: temporaryPassword,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });

    try {
      const response = await axios.post<KeycloakTokenResponse>(tokenEndpoint, requestParams, {
        headers: {
          'Content-Type': CONTENT_TYPE_FORM_URLENCODED,
          Authorization: `Basic ${basicAuth}`,
        },
        timeout: KEYCLOAK_API_TIMEOUT_MS,
      });
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === 401) {
        throw new UnauthorizedException('Invalid email or password');
      }
      const errorMessage = axiosError.response?.data
        ? JSON.stringify(axiosError.response.data)
        : axiosError.message || 'Unknown error';
      throw new InternalServerErrorException(
        `Failed to authenticate with Keycloak: ${errorMessage}`,
      );
    }
  }

  private generateTemporaryPassword(): string {
    return `Temp${Date.now()}${Math.random().toString(36).substring(2, 15)}!`;
  }
}
