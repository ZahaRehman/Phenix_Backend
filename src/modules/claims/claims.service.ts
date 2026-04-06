import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  InternalServerErrorException,
  Inject,
} from '@nestjs/common';
import { ClaimsPrismaRepository } from './repositories/claims.prisma.repository';
import { ClaimItemsPrismaRepository } from './repositories/claim-items.prisma.repository';
import { ClaimLinksPrismaRepository } from './repositories/claim-links.prisma.repository';
import { IClaimsService } from './claims.interface';
import {
  CreateClaimDto,
  UpdateClaimDto,
  UpdateClaimStatusDto,
  ClaimDto,
  ExtractEmailDto,
  ExtractEmailResponseDto,
  ClaimDetailsDto,
  SummarizeClaimDto,
  SummarizeClaimResponseDto,
  SummarizeEventDto,
  CreateItemEvaluationDto,
  ItemEvaluationDto,
  SendClaimAccessEmailResponseDto,
} from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { EventBusService } from '@shared/events/event-bus.service';
import { AuditLogService } from '@shared/audit/audit-log.service';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import {
  CLAIM_EVENT_TYPES,
  ClaimCreatedPayload,
  ClaimUpdatedPayload,
  ClaimStatusChangedPayload,
  ClaimAccessEmailSentPayload,
} from './events/claim-events';
import { DemoAccessService } from './services/demo-access.service';
import { DemoLinkService } from './services/demo-link.service';
import { EmailService } from '@shared/email/email.service';
import { ClaimAccessEmail } from '@shared/email/templates/claim-access-email';
import { ConfigService } from '@nestjs/config';
import { PaginationUtil } from '@shared/pagination';
import axios, { AxiosError } from 'axios';
import { GoogleAuth } from 'google-auth-library';
import { EvidencePrismaRepository } from '@modules/evidence/repositories/evidence.prisma.repository';
import { ValuationsPrismaRepository } from './repositories/valuations.prisma.repository';
import { ItemEvaluationsPrismaRepository } from './repositories/item-evaluations.prisma.repository';
import { ConversationsPrismaRepository } from '@modules/memory/repositories/conversations.prisma.repository';
import { IStorageService } from '@shared/storage/interfaces/storage.interface';
import { RedisChatIndexService } from '@modules/memory/services/redis-chat-index.service';
import { RedisEvidenceIndexService } from '@modules/evidence/services/redis-evidence-index.service';

@Injectable()
export class ClaimsService implements IClaimsService {
  private readonly logger = new Logger(ClaimsService.name);
  private readonly googleAuth: GoogleAuth;

  constructor(
    private readonly repository: ClaimsPrismaRepository,
    private readonly claimItemsRepository: ClaimItemsPrismaRepository,
    private readonly claimLinksRepository: ClaimLinksPrismaRepository,
    private readonly eventBus: EventBusService,
    private readonly auditLog: AuditLogService,
    private readonly tenantsRepository: TenantsRepository,
    private readonly demoAccessService: DemoAccessService,
    private readonly demoLinkService: DemoLinkService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly evidenceRepository: EvidencePrismaRepository,
    private readonly valuationsRepository: ValuationsPrismaRepository,
    private readonly itemEvaluationsRepository: ItemEvaluationsPrismaRepository,
    private readonly conversationsRepository: ConversationsPrismaRepository,
    @Inject('IStorageService')
    private readonly storageService: IStorageService,
    private readonly redisChatIndex: RedisChatIndexService,
    private readonly redisEvidenceIndex: RedisEvidenceIndexService,
  ) {
    // Google Auth for external service calls (agents)
    // Uses GCP_SERVICE_ACCOUNT specifically for agent/external service authentication
    const credentialsJson =
      this.configService.get<string>('GCP_SERVICE_ACCOUNT') || process.env.GCP_SERVICE_ACCOUNT;

    if (credentialsJson) {
      try {
        const credentials = JSON.parse(credentialsJson);
        this.googleAuth = new GoogleAuth({
          credentials: credentials,
          projectId: credentials.project_id,
        });
        this.logger.log('Google Auth initialized with GCP_SERVICE_ACCOUNT for agent services', {
          projectId: credentials.project_id,
        });
      } catch (error) {
        this.logger.error('Failed to parse GCP_SERVICE_ACCOUNT', {
          error: error instanceof Error ? error.message : String(error),
          credentialsLength: credentialsJson?.length || 0,
        });
        throw new Error(
          'Invalid GCP_SERVICE_ACCOUNT format. Please check GCP_SERVICE_ACCOUNT environment variable.',
        );
      }
    } else {
      this.logger.warn(
        'GCP_SERVICE_ACCOUNT not found. Using Application Default Credentials (ADC) for Google Auth.',
      );
      this.googleAuth = new GoogleAuth();
    }
  }

  async createClaim(
    tenantSlug: string,
    dto: CreateClaimDto,
    context: RequestContext,
  ): Promise<ClaimDto> {
    this.logger.debug('Creating claim', {
      tenantSlug,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    let claimId = dto.claimId;

    if (claimId) {
      const existing = await this.repository.findByClaimId(tenantSlug, claimId);
      if (existing) {
        throw new BadRequestException(`Claim with ID ${claimId} already exists`);
      }
    } else {
      const year = new Date().getFullYear();
      const sequence = await this.repository.getNextClaimSequence(tenantSlug, year);
      claimId = `PHX-${year}-${sequence.toString().padStart(3, '0')}`;
    }

    const claim = await this.repository.create(tenantSlug, {
      claimId,
      userId: context.userId ?? null,
      claimantName: dto.claimantName ?? null,
      claimantEmail: dto.claimantEmail ?? null,
      insurerName: dto.insurerName,
      policyNumber: dto.policyNumber,
      status: 'pending',
      summary: dto.summary ?? null,
      claimDescription: dto.claimDescription ?? null,
      numberOfClaimItems: dto.numberOfClaimItems ?? null,
      excess: dto.excess ?? null,
      perItemLimit: dto.perItemLimit ?? null,
      policyLimit: dto.policyLimit ?? null,
      delegatedAuthority: dto.delegatedAuthority ?? false,
      insuredFirstName: dto.insuredFirstName ?? null,
      insuredLastName: dto.insuredLastName ?? null,
      contactFirstName: dto.contactFirstName ?? null,
      contactLastName: dto.contactLastName ?? null,
      relationshipToInsured: dto.relationshipToInsured ?? null,
      contactEmail: dto.contactEmail ?? null,
      contactMobile: dto.contactMobile ?? null,
      contactHomePhone: dto.contactHomePhone ?? null,
      preferredContact: dto.preferredContact ?? null,
      brokerage: dto.brokerage ?? null,
      isDemo: dto.isDemo ?? false,
    });

    const claimItems = await this.claimItemsRepository.createMany(
      tenantSlug,
      dto.items.map((item, index) => ({
        claimId,
        itemNumber: index + 1,
        category: item.category,
        description: item.description,
        estimatedValue: item.estimatedValue ?? null,
        status: 'pending',
        notes: null,
      })),
    );

    await this.repository.addTimelineEntry(
      tenantSlug,
      claimId,
      'claim.created',
      'Claim created',
      context.userId ?? null,
      context.userId ? 'user' : 'system',
      {},
    );

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'claim.created',
      resourceType: 'claim',
      resourceId: claimId,
      changes: { claim, items: claimItems },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    await this.eventBus.emitEvent<ClaimCreatedPayload>(
      CLAIM_EVENT_TYPES.CREATED,
      'claims',
      {
        claimId,
        createdBy: context.userId ?? 'system',
        status: claim.status,
        itemsCount: claimItems.length,
      },
      tenant.id,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );

    // Create demo access and link if email and name are provided (but don't send email yet)
    if (dto.claimantEmail && dto.claimantName) {
      try {
        this.logger.debug('Creating demo access for claim', {
          claimId,
          email: dto.claimantEmail,
          correlationId: context.correlationId,
        });

        const { keycloakUserId } = await this.demoAccessService.createUserForClaim(tenantSlug, {
          claimantName: dto.claimantName,
          claimantEmail: dto.claimantEmail,
        });

        this.logger.debug('User created in Keycloak, creating demo link', {
          claimId,
          keycloakUserId,
          correlationId: context.correlationId,
        });

        await this.demoLinkService.createDemoLink(
          tenantSlug,
          claimId,
          dto.claimantEmail,
          keycloakUserId,
        );

        this.logger.log('Demo link created successfully', {
          claimId,
          email: dto.claimantEmail,
          correlationId: context.correlationId,
        });
      } catch (error) {
        this.logger.error('Failed to create demo link', {
          claimId,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          correlationId: context.correlationId,
        });
        // Don't throw - claim is created, demo link failure is non-critical
      }
    } else {
      this.logger.debug('Skipping demo link creation - missing email or name', {
        claimId,
        hasEmail: !!dto.claimantEmail,
        hasName: !!dto.claimantName,
        correlationId: context.correlationId,
      });
    }

    const items = await this.claimItemsRepository.findByClaimId(tenantSlug, claimId);
    return this.toDto(claim, items);
  }

  async sendClaimAccessEmail(
    tenantSlug: string,
    claimId: string,
    context: RequestContext,
  ): Promise<SendClaimAccessEmailResponseDto> {
    this.logger.debug('Sending claim access email', {
      tenantSlug,
      claimId,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    const claim = await this.repository.findByClaimId(tenantSlug, claimId);
    if (!claim) {
      throw new NotFoundException(`Claim with ID ${claimId} not found`);
    }

    if (!claim.claimantEmail || !claim.claimantName) {
      throw new BadRequestException(
        'Claim is missing claimant name or email. Please update the claim before sending.',
      );
    }

    const firstName = claim.claimantName ? claim.claimantName.trim().split(/\s+/)[0] : '';

    try {
      // Check if demo link already exists (created during claim creation)
      let existingLink = await this.claimLinksRepository.findByClaimId(tenantSlug, claimId);
      let keycloakUserId: string;

      if (existingLink && existingLink.notes) {
        // Extract keycloakUserId from existing link notes
        try {
          const notes = JSON.parse(existingLink.notes);
          keycloakUserId = notes.keycloakUserId;
          this.logger.debug('Using existing demo link', {
            claimId,
            keycloakUserId,
            correlationId: context.correlationId,
          });
        } catch (parseError) {
          this.logger.warn('Failed to parse existing demo link notes, creating new link', {
            claimId,
            correlationId: context.correlationId,
          });
          // Fall through to create new link
          existingLink = null;
        }
      }

      if (!existingLink) {
        // Demo link doesn't exist, create user and link
        this.logger.debug('Creating demo access for claim', {
          claimId,
          email: claim.claimantEmail,
          correlationId: context.correlationId,
        });

        const userResult = await this.demoAccessService.createUserForClaim(tenantSlug, {
          claimantName: claim.claimantName,
          claimantEmail: claim.claimantEmail,
        });
        keycloakUserId = userResult.keycloakUserId;

        this.logger.debug('User created in Keycloak, creating demo link', {
          claimId,
          keycloakUserId,
          correlationId: context.correlationId,
        });

        await this.demoLinkService.createDemoLink(
          tenantSlug,
          claimId,
          claim.claimantEmail,
          keycloakUserId,
        );
      }

      const baseUrl =
        this.configService.get<string>('FRONTEND_BASE_URL') || 'https://live.sophie.ayla.app'; //hardcoaded for now i will add this in the .env afterwards
      const accessLink = `${baseUrl}/chat-new?claimId=${encodeURIComponent(claimId)}&fname=${encodeURIComponent(firstName)}`;

      const emailHtml = ClaimAccessEmail({
        claimantName: claim.claimantName,
        firstName,
        claimId,
        accessLink,
        expiresInDays: 7,
      });

      await this.emailService.sendRawEmail(
        claim.claimantEmail,
        'Access Your Insurance Claim',
        emailHtml,
      );

      await this.repository.addTimelineEntry(
        tenantSlug,
        claimId,
        CLAIM_EVENT_TYPES.ACCESS_EMAIL_SENT,
        'Claim access email sent',
        context.userId ?? null,
        context.userId ? 'user' : 'system',
        {
          email: claim.claimantEmail,
        },
      );

      await this.auditLog.log({
        tenantId: tenant.id,
        userId: context.userId,
        action: CLAIM_EVENT_TYPES.ACCESS_EMAIL_SENT,
        resourceType: 'claim',
        resourceId: claimId,
        changes: { email: claim.claimantEmail },
        ipAddress: context.ipAddress,
        correlationId: context.correlationId,
      });

      await this.eventBus.emitEvent<ClaimAccessEmailSentPayload>(
        CLAIM_EVENT_TYPES.ACCESS_EMAIL_SENT,
        'claims',
        {
          claimId,
          email: claim.claimantEmail,
          sentBy: context.userId ?? 'system',
        },
        tenant.id,
        context.userId ? { id: context.userId, role: 'user' } : undefined,
        { correlationId: context.correlationId },
      );

      return {
        claimId,
        email: claim.claimantEmail,
        message: 'Access email sent successfully',
      };
    } catch (error) {
      this.logger.error('Failed to send claim access email', {
        claimId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        correlationId: context.correlationId,
      });
      throw new InternalServerErrorException('Failed to send claim access email');
    }
  }

  async updateClaim(
    tenantSlug: string,
    claimId: string,
    dto: UpdateClaimDto,
    context: RequestContext,
  ): Promise<ClaimDto> {
    this.logger.debug('Updating claim', {
      tenantSlug,
      claimId,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    const existing = await this.repository.findByClaimId(tenantSlug, claimId);
    if (!existing) {
      throw new NotFoundException(`Claim with ID ${claimId} not found`);
    }

    const previousStatus = existing.status;
    const previousValues = {
      claimantName: existing.claimantName,
      claimantEmail: existing.claimantEmail,
      insurerName: existing.insurerName,
      policyNumber: existing.policyNumber,
      status: existing.status,
      summary: existing.summary,
    };

    const updateData: Partial<typeof existing> = {};
    if (dto.claimantName !== undefined) updateData.claimantName = dto.claimantName;
    if (dto.claimantEmail !== undefined) updateData.claimantEmail = dto.claimantEmail;
    if (dto.insurerName !== undefined) updateData.insurerName = dto.insurerName;
    if (dto.policyNumber !== undefined) updateData.policyNumber = dto.policyNumber;
    if (dto.summary !== undefined) updateData.summary = dto.summary;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.isDemo !== undefined) updateData.isDemo = dto.isDemo;

    if (dto.claimDescription !== undefined) updateData.claimDescription = dto.claimDescription;
    if (dto.numberOfClaimItems !== undefined)
      updateData.numberOfClaimItems = dto.numberOfClaimItems;
    if (dto.excess !== undefined) updateData.excess = dto.excess;
    if (dto.perItemLimit !== undefined) updateData.perItemLimit = dto.perItemLimit;
    if (dto.policyLimit !== undefined) updateData.policyLimit = dto.policyLimit;
    if (dto.delegatedAuthority !== undefined)
      updateData.delegatedAuthority = dto.delegatedAuthority;
    if (dto.insuredFirstName !== undefined) updateData.insuredFirstName = dto.insuredFirstName;
    if (dto.insuredLastName !== undefined) updateData.insuredLastName = dto.insuredLastName;
    if (dto.contactFirstName !== undefined) updateData.contactFirstName = dto.contactFirstName;
    if (dto.contactLastName !== undefined) updateData.contactLastName = dto.contactLastName;
    if (dto.relationshipToInsured !== undefined)
      updateData.relationshipToInsured = dto.relationshipToInsured;
    if (dto.contactEmail !== undefined) updateData.contactEmail = dto.contactEmail;
    if (dto.contactMobile !== undefined) updateData.contactMobile = dto.contactMobile;
    if (dto.contactHomePhone !== undefined) updateData.contactHomePhone = dto.contactHomePhone;
    if (dto.preferredContact !== undefined) updateData.preferredContact = dto.preferredContact;
    if (dto.brokerage !== undefined) updateData.brokerage = dto.brokerage;

    const updated = await this.repository.update(tenantSlug, claimId, updateData);

    const changedFields = Object.keys(updateData);

    await this.repository.addTimelineEntry(
      tenantSlug,
      claimId,
      'claim.updated',
      `Claim updated: ${changedFields.join(', ')}`,
      context.userId ?? null,
      context.userId ? 'user' : 'system',
      { changedFields },
    );

    if (dto.status !== undefined && dto.status !== previousStatus) {
      await this.repository.addTimelineEntry(
        tenantSlug,
        claimId,
        'claim.status.changed',
        `Status changed from ${previousStatus} to ${dto.status}`,
        context.userId ?? null,
        context.userId ? 'user' : 'system',
        {
          oldStatus: previousStatus,
          newStatus: dto.status,
        },
      );

      await this.eventBus.emitEvent<ClaimStatusChangedPayload>(
        CLAIM_EVENT_TYPES.STATUS_CHANGED,
        'claims',
        {
          claimId,
          previousStatus,
          newStatus: dto.status,
          changedBy: context.userId ?? 'system',
        },
        tenant.id,
        context.userId ? { id: context.userId, role: 'user' } : undefined,
        { correlationId: context.correlationId },
      );
    }

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'claim.updated',
      resourceType: 'claim',
      resourceId: claimId,
      changes: {
        previous: previousValues,
        current: {
          claimantName: updated.claimantName,
          claimantEmail: updated.claimantEmail,
          insurerName: updated.insurerName,
          policyNumber: updated.policyNumber,
          status: updated.status,
          summary: updated.summary,
        },
      },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    await this.eventBus.emitEvent<ClaimUpdatedPayload>(
      CLAIM_EVENT_TYPES.UPDATED,
      'claims',
      {
        claimId,
        updatedBy: context.userId ?? 'system',
        status: updated.status,
        changedFields,
        previousValues,
      },
      tenant.id,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );

    this.logger.log('Claim updated successfully', {
      claimId,
      tenantSlug,
      correlationId: context.correlationId,
    });

    const items = await this.claimItemsRepository.findByClaimId(tenantSlug, claimId);
    return this.toDto(updated, items);
  }

  async updateClaimStatus(
    tenantSlug: string,
    claimId: string,
    dto: UpdateClaimStatusDto,
    context: RequestContext,
    tenantId?: string,
  ): Promise<ClaimDto> {
    const existing = await this.repository.findByClaimId(tenantSlug, claimId);
    if (!existing) {
      throw new NotFoundException(`Claim with ID ${claimId} not found`);
    }

    if (dto.status === existing.status) {
      return this.toDto(existing, []);
    }

    const previousStatus = existing.status;
    const updated = await this.repository.updateStatus(tenantSlug, claimId, dto.status);

    const timelineDescription = dto.reason
      ? `Status changed from ${previousStatus} to ${dto.status}. Reason: ${dto.reason}`
      : `Status changed from ${previousStatus} to ${dto.status}`;

    const eventPayload: ClaimStatusChangedPayload = {
      claimId,
      previousStatus,
      newStatus: dto.status,
      changedBy: context.userId ?? 'system',
      reason: dto.reason,
    };

    Promise.all([
      this.repository.addTimelineEntry(
        tenantSlug,
        claimId,
        'claim.status.changed',
        timelineDescription,
        context.userId ?? null,
        context.userId ? 'user' : 'system',
        {
          oldStatus: previousStatus,
          newStatus: dto.status,
          reason: dto.reason || null,
        },
      ),
      tenantId &&
        this.eventBus.emitEvent<ClaimStatusChangedPayload>(
          CLAIM_EVENT_TYPES.STATUS_CHANGED,
          'claims',
          eventPayload,
          tenantId,
          context.userId ? { id: context.userId, role: 'user' } : undefined,
          { correlationId: context.correlationId },
        ),
      tenantId &&
        this.auditLog.log({
          tenantId,
          userId: context.userId,
          action: 'claim.status.changed',
          resourceType: 'claim',
          resourceId: claimId,
          changes: {
            previousStatus,
            newStatus: dto.status,
            reason: dto.reason || null,
          },
          ipAddress: context.ipAddress,
          correlationId: context.correlationId,
        }),
    ]).catch((error) => {
      this.logger.error('Failed to log status change side effects', {
        claimId,
        error: error instanceof Error ? error.message : String(error),
      });
    });

    return this.toDto(updated, []);
  }

  async getClaim(tenantSlug: string, claimId: string): Promise<ClaimDto | null> {
    const claim = await this.repository.findByClaimId(tenantSlug, claimId);
    if (!claim) {
      return null;
    }

    const items = await this.claimItemsRepository.findByClaimId(tenantSlug, claimId);
    return this.toDto(claim, items);
  }

  async getAllClaims(
    tenantSlug: string,
    options: {
      page?: number;
      limit?: number;
      status?: string;
      claimId?: string;
      insurerName?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{
    data: ClaimDto[];
    meta: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrevious: boolean;
    };
  }> {
    const { page, limit } = PaginationUtil.normalizeOptions({
      page: options.page,
      limit: options.limit,
    });

    const { claims, total } = await this.repository.findAll(tenantSlug, {
      page,
      limit,
      status: options.status,
      claimId: options.claimId,
      insurerName: options.insurerName,
      sortBy: options.sortBy,
      sortOrder: options.sortOrder,
    });

    const claimIds = claims.map((c) => c.claimId);
    const itemsMap =
      claimIds.length > 0
        ? await this.claimItemsRepository.findByClaimIds(tenantSlug, claimIds)
        : new Map<string, any[]>(); // eslint-disable-line @typescript-eslint/no-explicit-any

    const conversationIdsMap =
      claimIds.length > 0
        ? await this.conversationsRepository.findConversationIdsByClaimIds(tenantSlug, claimIds)
        : new Map<string, { conversationId: string; status: string }>();

    const claimDtos = claims.map((claim) => {
      const items = itemsMap.get(claim.claimId) ?? [];
      const conversationData = conversationIdsMap.get(claim.claimId);
      const conversationId = conversationData?.conversationId ?? null;
      const conversationStatus = conversationData?.status ?? null;
      return this.toDto(claim, items, conversationId, conversationStatus);
    });

    return PaginationUtil.createResponse(claimDtos, total, page, limit);
  }

  async extractEmailDetails(
    tenantSlug: string,
    dto: ExtractEmailDto,
    context: RequestContext,
  ): Promise<ExtractEmailResponseDto> {
    const serviceUrl = this.configService.get<string>('CLAIM_EXTRACTOR_SERVICE_URL');

    if (!serviceUrl) {
      throw new InternalServerErrorException('Claim extractor service URL is not configured');
    }

    if (!this.googleAuth) {
      throw new InternalServerErrorException(
        'GoogleAuth not initialized. Please ensure GCP_SERVICE_ACCOUNT is configured.',
      );
    }

    try {
      const client = await this.googleAuth.getIdTokenClient(serviceUrl);
      const idToken = await client.idTokenProvider.fetchIdToken(serviceUrl);

      if (!idToken) {
        throw new InternalServerErrorException(
          'Failed to generate identity token for claim extractor service',
        );
      }

      const response = await axios.post<ExtractEmailResponseDto>(
        serviceUrl,
        { text: dto.email },
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        },
      );

      return response.data;
    } catch (error) {
      this.handleExtractionError(error, tenantSlug, context.correlationId || '');
    }
  }

  private handleExtractionError(
    error: unknown,
    _tenantSlug: string,
    _correlationId: string,
  ): never {
    const axiosError = error as AxiosError;
    const status = axiosError.response?.status;
    const errorCode = axiosError.code;

    // Handle HTTP status codes
    switch (status) {
      case 400:
        throw new BadRequestException(
          axiosError.response?.data || 'Invalid email content provided',
        );
      case 401:
        throw new InternalServerErrorException(
          'Failed to authenticate with claim extractor service. Check service account credentials.',
        );
      case 403:
        const serviceAccountEmail = this.getServiceAccountEmail();
        throw new InternalServerErrorException(
          `Permission denied. Service account '${serviceAccountEmail}' does not have permission to invoke the Cloud Run service. ` +
            `Grant the 'Cloud Run Invoker' role to the service account on the Cloud Run service.`,
        );
    }

    if (errorCode === 'ECONNREFUSED' || errorCode === 'ETIMEDOUT') {
      throw new InternalServerErrorException(
        'Claim extractor service is currently unavailable. Please try again later.',
      );
    }

    // Forward Cloud Run / Python app error body when present (e.g. 500 with {"error": "..."})
    const responseData = axiosError.response?.data;
    const cloudError =
      typeof responseData === 'object' && responseData !== null && 'error' in responseData
        ? String((responseData as { error?: string }).error)
        : null;
    const details = cloudError ? ` Claim extractor error: ${cloudError}` : '';

    throw new InternalServerErrorException(
      `Failed to extract email details: ${axiosError.message}${details}`,
    );
  }

  private getServiceAccountEmail(): string {
    try {
      // Uses GCP_SERVICE_ACCOUNT for agent services
      const credentialsJson =
        this.configService.get<string>('GCP_SERVICE_ACCOUNT') || process.env.GCP_SERVICE_ACCOUNT;
      if (credentialsJson) {
        const credentials = JSON.parse(credentialsJson);
        return credentials.client_email || 'unknown';
      }
    } catch {
      // Ignore parsing errors
    }
    return 'unknown';
  }

  async summarizeClaim(
    tenantSlug: string,
    dto: SummarizeClaimDto,
    context: RequestContext,
  ): Promise<SummarizeClaimResponseDto> {
    const serviceUrl = this.configService.get<string>('CLAIM_SUMMARIZER_SERVICE_URL');

    if (!serviceUrl) {
      throw new InternalServerErrorException('Claim summarizer service URL is not configured');
    }

    if (!this.googleAuth) {
      throw new InternalServerErrorException(
        'GoogleAuth not initialized. Please ensure GCP_SERVICE_ACCOUNT is configured.',
      );
    }

    const claim = await this.repository.findByClaimId(tenantSlug, dto.claimId);
    if (!claim) {
      throw new NotFoundException(`Claim with ID ${dto.claimId} not found`);
    }

    let conversation;
    if (dto.conversationId) {
      const conversations = await this.conversationsRepository.listByClaimId(
        tenantSlug,
        dto.claimId,
      );
      conversation = conversations.find((c) => c.id === dto.conversationId);
      if (!conversation) {
        throw new NotFoundException(
          `Conversation with ID ${dto.conversationId} not found for claim ${dto.claimId}`,
        );
      }
    } else {
      const conversations = await this.conversationsRepository.listByClaimId(
        tenantSlug,
        dto.claimId,
      );
      if (conversations.length === 0) {
        throw new NotFoundException(`No conversations found for claim ${dto.claimId}`);
      }
      conversation = conversations[conversations.length - 1];
    }

    const messages = await this.conversationsRepository.getMessages(tenantSlug, conversation.id);
    const transcript = messages
      .map((msg) => {
        const sender = msg.messageType === 'user' ? 'User' : 'Sophie';
        return `${sender}: ${msg.content}`;
      })
      .join('\n');

    if (!transcript || transcript.trim().length === 0) {
      throw new BadRequestException('No messages found in the conversation to summarize');
    }

    const items = await this.claimItemsRepository.findByClaimId(tenantSlug, dto.claimId);
    const claimItemIds = items.map((item) => Number(item.id));

    const evidenceMap =
      claimItemIds.length > 0
        ? await this.evidenceRepository.findByClaimItemIds(tenantSlug, claimItemIds)
        : new Map<number, any[]>();

    const events: SummarizeEventDto[] = [];
    for (const [, evidenceList] of evidenceMap.entries()) {
      for (const evidence of evidenceList) {
        const fileName = evidence.filePath ? evidence.filePath.split('/').pop() : undefined;
        events.push({
          type: 'evidence_upload',
          file_name: fileName,
          file_type: evidence.metadata?.mimeType || undefined,
          uploaded_at: evidence.createdAt.toISOString(),
          description: evidence.metadata?.description || undefined,
        });

        if (evidence.auditResult && evidence.auditStatus === 'approved') {
          events.push({
            type: 'evidence_analysis_result',
            source_file: fileName,
            findings:
              typeof evidence.auditResult === 'string'
                ? evidence.auditResult
                : JSON.stringify(evidence.auditResult),
          });
        }
      }
    }

    const previousConversations = await this.conversationsRepository.listByClaimId(
      tenantSlug,
      dto.claimId,
    );
    const previousSummaries = previousConversations
      .filter((c) => c.id !== conversation.id && c.summary)
      .map((c) => c.summary)
      .filter((s): s is string => s !== null);
    const previousSummary =
      previousSummaries.length > 0 ? previousSummaries.join('\n\n') : undefined;

    try {
      const client = await this.googleAuth.getIdTokenClient(serviceUrl);
      const idToken = await client.idTokenProvider.fetchIdToken(serviceUrl);

      if (!idToken) {
        throw new InternalServerErrorException(
          'Failed to generate identity token for claim summarizer service',
        );
      }

      const requestBody: {
        current_session_transcript: string;
        previous_summary?: string;
        events?: SummarizeEventDto[];
      } = {
        current_session_transcript: transcript,
      };

      if (previousSummary) {
        requestBody.previous_summary = previousSummary;
      }

      if (events.length > 0) {
        requestBody.events = events;
      }

      const response = await axios.post<SummarizeClaimResponseDto>(serviceUrl, requestBody, {
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        timeout: 60000,
      });

      if (response.data.summary) {
        await this.conversationsRepository.update(tenantSlug, conversation.id, {
          summary: response.data.summary,
        });
      }

      await this.auditLog.log({
        tenantId: (await this.tenantsRepository.findBySlug(tenantSlug))?.id || '',
        userId: context.userId,
        action: 'claim.summarized',
        resourceType: 'claim',
        resourceId: dto.claimId,
        changes: {
          conversationId: conversation.id,
          summary: response.data.summary,
        },
        ipAddress: context.ipAddress,
        correlationId: context.correlationId,
      });

      return response.data;
    } catch (error) {
      this.handleSummarizationError(error, tenantSlug, context.correlationId || '');
    }
  }

  private handleSummarizationError(
    error: unknown,
    _tenantSlug: string,
    _correlationId: string,
  ): never {
    const axiosError = error as AxiosError;
    const status = axiosError.response?.status;
    const errorCode = axiosError.code;

    switch (status) {
      case 400:
        throw new BadRequestException(axiosError.response?.data || 'Invalid request data provided');
      case 401:
        throw new InternalServerErrorException(
          'Failed to authenticate with claim summarizer service. Check service account credentials.',
        );
      case 403: {
        const serviceAccountEmail = this.getServiceAccountEmail();
        throw new InternalServerErrorException(
          `Permission denied. Service account '${serviceAccountEmail}' does not have permission to invoke the Cloud Run service. ` +
            `Grant the 'Cloud Run Invoker' role to the service account on the Cloud Run service.`,
        );
      }
      default:
        break;
    }

    if (errorCode === 'ECONNREFUSED' || errorCode === 'ETIMEDOUT') {
      throw new InternalServerErrorException(
        'Claim summarizer service is currently unavailable. Please try again later.',
      );
    }
    throw new InternalServerErrorException(`Failed to summarize claim: ${axiosError.message}`);
  }

  private async getEvidenceForClaimItems(
    tenantSlug: string,
    claimId: string,
    claimItemIds: number[],
  ): Promise<Map<number, any[]>> {
    const evidenceMap = new Map<number, any[]>();
    const itemsToFetchFromDb: number[] = [];

    if (claimItemIds.length === 0) {
      return evidenceMap;
    }

    await Promise.all(
      claimItemIds.map(async (claimItemId) => {
        try {
          const redisEvidence = await this.redisEvidenceIndex.getEvidenceByClaimItem(
            claimId,
            String(claimItemId),
          );

          if (redisEvidence && redisEvidence.length > 0) {
            const convertedEvidence = redisEvidence.map((redisData) => {
              let parsedMetadata = {};
              let parsedAuditResult = null;
              try {
                if (redisData.metadata && redisData.metadata.trim()) {
                  parsedMetadata = JSON.parse(redisData.metadata);
                  // auditResult might be in metadata or separate
                  parsedAuditResult = parsedMetadata;
                }
              } catch (parseError) {
                this.logger.warn('Failed to parse evidence metadata from Redis', {
                  evidenceId: redisData.evidenceId,
                  error: parseError instanceof Error ? parseError.message : String(parseError),
                });
              }

              return {
                id: Number(redisData.evidenceId),
                claimItemId: Number(redisData.claimItemId),
                evidenceType: redisData.evidenceType,
                filePath: redisData.filePath,
                gcsUrl: redisData.gcsUrl,
                vertexAiDocId: null, // Not stored in Redis
                auditStatus: redisData.auditStatus,
                auditResult: parsedAuditResult,
                metadata: parsedMetadata,
                auditTimestamp: redisData.createdAt ? new Date(redisData.createdAt) : null,
                signedUrl: redisData.signedUrl,
                signedUrlExpiresAt: redisData.signedUrlExpiresAt
                  ? new Date(redisData.signedUrlExpiresAt)
                  : null,
                createdAt: new Date(redisData.createdAt),
              };
            });

            evidenceMap.set(claimItemId, convertedEvidence);
            this.logger.debug('Evidence cache hit from Redis', {
              claimId,
              claimItemId,
              count: convertedEvidence.length,
            });
          } else {
            itemsToFetchFromDb.push(claimItemId);
            this.logger.debug('Evidence cache miss, will fetch from DB', {
              claimId,
              claimItemId,
            });
          }
        } catch (error) {
          // Redis error - fallback to DB
          this.logger.warn('Redis error when fetching evidence, falling back to DB', {
            claimId,
            claimItemId,
            error: error instanceof Error ? error.message : String(error),
          });
          itemsToFetchFromDb.push(claimItemId);
        }
      }),
    );

    // Fetch missing evidence from DB
    if (itemsToFetchFromDb.length > 0) {
      try {
        const dbEvidenceMap = await this.evidenceRepository.findByClaimItemIds(
          tenantSlug,
          itemsToFetchFromDb,
        );

        // Merge DB results into the map
        dbEvidenceMap.forEach((evidenceList, itemId) => {
          const existing = evidenceMap.get(itemId) || [];
          evidenceMap.set(itemId, [...existing, ...evidenceList]);
        });

        this.logger.debug('Fetched evidence from DB', {
          claimId,
          itemCount: itemsToFetchFromDb.length,
        });
      } catch (error) {
        this.logger.error('Failed to fetch evidence from DB', {
          claimId,
          error: error instanceof Error ? error.message : String(error),
        });
        // Continue with whatever we have from Redis
      }
    }

    return evidenceMap;
  }

  private async getConversationsForClaim(
    tenantSlug: string,
    claimId: string,
  ): Promise<Array<{ id: string; claimId: string | null; [key: string]: any; messages: any[] }>> {
    // First, get conversation list from DB (conversations are linked to claims in DB)
    let conversations: any[];
    try {
      conversations = await this.conversationsRepository.listByClaimId(tenantSlug, claimId);
    } catch (error) {
      this.logger.error('Failed to fetch conversations from DB', {
        claimId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }

    if (conversations.length === 0) {
      return [];
    }

    // For each conversation, try Redis first for messages, then fallback to DB
    const conversationsWithMessages = await Promise.all(
      conversations.map(async (conversation) => {
        let messages: any[] = [];
        let cacheHit = false;

        // Try Redis first
        try {
          const chatVisualization = await this.redisChatIndex.getChatVisualization(conversation.id);

          if (
            chatVisualization &&
            chatVisualization.messages &&
            chatVisualization.messages.length > 0
          ) {
            // Convert Redis chat messages to DB message format
            // Generate IDs based on timestamp and index for consistency
            messages = chatVisualization.messages.map((msg, index) => ({
              id: `${conversation.id}-${msg.timestamp}-${index}`, // Generate consistent ID
              conversationId: conversation.id,
              messageType: msg.sender === 'ai' ? 'assistant' : 'user',
              content: msg.message,
              timestampMs: msg.timestamp,
              createdAt: new Date(msg.timestamp),
            }));

            cacheHit = true;
            this.logger.debug('Conversation messages cache hit from Redis', {
              conversationId: conversation.id,
              messageCount: messages.length,
            });
          }
        } catch (redisError) {
          // Redis error - will fallback to DB
          this.logger.debug('Redis error or cache miss, will try DB', {
            conversationId: conversation.id,
            error: redisError instanceof Error ? redisError.message : String(redisError),
          });
        }

        // Fallback to DB if Redis didn't have messages
        if (!cacheHit || messages.length === 0) {
          try {
            const dbMessages = await this.conversationsRepository.getMessages(
              tenantSlug,
              conversation.id,
            );

            if (dbMessages.length > 0) {
              messages = dbMessages;
              this.logger.debug('Fetched conversation messages from DB', {
                conversationId: conversation.id,
                messageCount: messages.length,
                wasCacheMiss: !cacheHit,
              });
            }
          } catch (dbError) {
            this.logger.error('Failed to fetch messages from DB', {
              conversationId: conversation.id,
              error: dbError instanceof Error ? dbError.message : String(dbError),
            });
            // Continue with empty messages or Redis messages if available
          }
        }

        return {
          ...conversation,
          messages,
        };
      }),
    );

    return conversationsWithMessages;
  }

  /**
   * Enriches evidence with signed URLs, generating new ones if expired or missing
   * Updates both Redis and DB with new signed URLs
   */
  private async enrichEvidenceWithSignedUrls(
    tenantSlug: string,
    evidenceList: any[],
    bucketName: string,
    expirationSeconds: number,
  ): Promise<any[]> {
    const now = new Date();
    const refreshBufferMinutes = 5;
    const refreshBufferMs = refreshBufferMinutes * 60 * 1000;

    return Promise.all(
      evidenceList.map(async (evidence) => {
        if (!evidence.filePath) {
          return evidence;
        }

        let expiresAt: Date | null = null;
        if (evidence.signedUrlExpiresAt) {
          try {
            if (evidence.signedUrlExpiresAt instanceof Date) {
              expiresAt = evidence.signedUrlExpiresAt;
            } else if (typeof evidence.signedUrlExpiresAt === 'string') {
              expiresAt = new Date(evidence.signedUrlExpiresAt);
              if (isNaN(expiresAt.getTime())) {
                this.logger.warn('Invalid date format for signedUrlExpiresAt', {
                  evidenceId: evidence.id,
                  signedUrlExpiresAt: evidence.signedUrlExpiresAt,
                });
                expiresAt = null;
              }
            }
          } catch (error) {
            this.logger.warn('Error parsing signedUrlExpiresAt', {
              evidenceId: evidence.id,
              signedUrlExpiresAt: evidence.signedUrlExpiresAt,
              error: error instanceof Error ? error.message : String(error),
            });
            expiresAt = null;
          }
        }

        const isExpired =
          !expiresAt || isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime();
        const isExpiringSoon =
          expiresAt && !isNaN(expiresAt.getTime())
            ? expiresAt.getTime() - now.getTime() <= refreshBufferMs
            : true;

        const alwaysRefreshForClaimDetails = true;
        const needsRefresh =
          alwaysRefreshForClaimDetails || !evidence.signedUrl || isExpired || isExpiringSoon;

        if (needsRefresh) {
          try {
            this.logger.debug('Refreshing signed URL for evidence', {
              evidenceId: evidence.id,
              hasSignedUrl: !!evidence.signedUrl,
              expiresAt: expiresAt ? expiresAt.toISOString() : null,
              isExpired,
              isExpiringSoon: isExpiringSoon && !isExpired,
            });

            const signedUrl = await this.storageService.generateSignedUrl(
              bucketName,
              evidence.filePath,
              expirationSeconds,
            );
            const newExpiresAt = new Date();
            newExpiresAt.setSeconds(newExpiresAt.getSeconds() + expirationSeconds);

            await this.evidenceRepository.updateSignedUrl(
              tenantSlug,
              Number(evidence.id),
              signedUrl,
              newExpiresAt,
            );

            try {
              await this.redisEvidenceIndex.updateEvidence(String(evidence.id), {
                signedUrl: signedUrl,
                signedUrlExpiresAt: newExpiresAt.toISOString(),
              });
            } catch (redisError) {
              this.logger.warn('Failed to update signed URL in Redis', {
                evidenceId: evidence.id,
                error: redisError instanceof Error ? redisError.message : String(redisError),
              });
            }

            this.logger.log('Successfully refreshed signed URL for evidence', {
              evidenceId: evidence.id,
              newExpiresAt: newExpiresAt.toISOString(),
            });

            return {
              ...evidence,
              signedUrl,
              signedUrlExpiresAt: newExpiresAt,
            };
          } catch (error) {
            this.logger.error('Failed to generate signed URL for evidence', {
              evidenceId: evidence.id,
              filePath: evidence.filePath,
              error: error instanceof Error ? error.message : String(error),
              stack: error instanceof Error ? error.stack : undefined,
            });

            if (isExpired && !evidence.signedUrl) {
              this.logger.error('Evidence has no valid signed URL and refresh failed', {
                evidenceId: evidence.id,
                filePath: evidence.filePath,
              });
            }

            return evidence;
          }
        }

        if (!alwaysRefreshForClaimDetails) {
          this.logger.debug('Signed URL still valid, no refresh needed', {
            evidenceId: evidence.id,
            expiresAt: expiresAt ? expiresAt.toISOString() : null,
          });
        }

        return evidence;
      }),
    );
  }

  /**
   * Transforms evidence to DTO format
   */
  private transformEvidenceToDto(evidence: any): any {
    return {
      id: Number(evidence.id),
      claimItemId: Number(evidence.claimItemId),
      evidenceType: evidence.evidenceType,
      filePath: evidence.filePath,
      gcsUrl: evidence.gcsUrl,
      vertexAiDocId: evidence.vertexAiDocId,
      auditStatus: evidence.auditStatus,
      auditResult: evidence.auditResult,
      metadata: evidence.metadata || {},
      auditTimestamp: evidence.auditTimestamp,
      signedUrl: evidence.signedUrl,
      signedUrlExpiresAt: evidence.signedUrlExpiresAt,
      createdAt: evidence.createdAt,
    };
  }

  /**
   * Transforms item with all its details (evidence, valuations, evaluations)
   */
  private transformItemWithDetails(
    item: any,
    evidence: any[],
    valuations: any[],
    evaluations: any[],
  ): any {
    return {
      id: Number(item.id),
      itemNumber: item.itemNumber,
      category: item.category,
      description: item.description,
      estimatedValue: item.estimatedValue,
      status: item.status,
      notes: item.notes,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      evidence: evidence.map((e) => this.transformEvidenceToDto(e)),
      valuations: valuations.map((v: any) => ({
        id: Number(v.id),
        claimItemId: Number(v.claimItemId),
        amount: v.amount,
        status: v.status,
        notes: v.notes,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      })),
      evaluations: evaluations.map((e: any) => ({
        id: Number(e.id),
        claimItemId: Number(e.claimItemId),
        evaluationStatus: e.evaluationStatus,
        evaluationResult: e.evaluationResult,
        evaluationCriteria: e.evaluationCriteria || {},
        evaluatorId: e.evaluatorId,
        evaluatorType: e.evaluatorType,
        confidenceScore: e.confidenceScore,
        reasoning: e.reasoning,
        notes: e.notes,
        metadata: e.metadata || {},
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        evaluatedAt: e.evaluatedAt,
      })),
    };
  }

  /**
   * Transforms conversation to DTO format
   */
  private transformConversationToDto(conversation: any): any {
    return {
      id: conversation.id,
      claimId: conversation.claimId,
      elevenlabsConversationId: conversation.elevenlabsConversationId,
      userName: conversation.userName,
      agentId: conversation.agentId,
      status: conversation.status,
      summary: conversation.summary,
      deviceId: conversation.deviceId,
      startedAt: conversation.startedAt,
      endedAt: conversation.endedAt,
      messages: conversation.messages.map((msg: any) => ({
        id: msg.id,
        conversationId: msg.conversationId,
        messageType: msg.messageType,
        content: msg.content,
        timestampMs: msg.timestampMs,
        createdAt: msg.createdAt,
      })),
    };
  }

  async getClaimDetails(tenantSlug: string, claimId: string): Promise<ClaimDetailsDto> {
    this.logger.debug('Getting claim details', {
      tenantSlug,
      claimId,
    });

    // 1. Fetch claim (always from DB - source of truth)
    const claim = await this.repository.findByClaimId(tenantSlug, claimId);
    if (!claim) {
      throw new NotFoundException(`Claim with ID ${claimId} not found`);
    }

    // 2. Fetch items (always from DB)
    const items = await this.claimItemsRepository.findByClaimId(tenantSlug, claimId);
    const claimItemIds = items.map((item) => Number(item.id));

    // 3. Parallel fetch with cache-aside pattern
    const [evidenceMap, valuationsMap, evaluationsMap, conversationsWithMessages, timeline] =
      await Promise.all([
        // Evidence: Redis → DB (cache-aside)
        this.getEvidenceForClaimItems(tenantSlug, claimId, claimItemIds),
        // Valuations: DB only (no Redis yet)
        claimItemIds.length > 0
          ? this.valuationsRepository.findByClaimItemIds(tenantSlug, claimItemIds)
          : Promise.resolve(new Map<number, any[]>()), // eslint-disable-line @typescript-eslint/no-explicit-any
        // Evaluations: DB only (no Redis yet)
        claimItemIds.length > 0
          ? this.itemEvaluationsRepository.findByClaimItemIds(tenantSlug, claimItemIds)
          : Promise.resolve(new Map<number, any[]>()), // eslint-disable-line @typescript-eslint/no-explicit-any
        // Conversations: Redis → DB (cache-aside)
        this.getConversationsForClaim(tenantSlug, claimId),
        // Timeline: DB only
        this.repository.getTimelineByClaimId(tenantSlug, claimId),
      ]);

    // 4. Enrich evidence with signed URLs
    const bucketName = this.configService.get<string>('GCS_BUCKET_NAME', 'phenix-evidence');
    const signedUrlExpirationSeconds =
      this.configService.get<number>('EVIDENCE_SIGNED_URL_EXPIRATION_SECONDS') || 3600;

    const itemsWithDetails = await Promise.all(
      items.map(async (item) => {
        const itemId = Number(item.id);
        const evidenceList = evidenceMap.get(itemId) || [];

        // Enrich evidence with signed URLs
        const evidenceWithUrls = await this.enrichEvidenceWithSignedUrls(
          tenantSlug,
          evidenceList,
          bucketName,
          signedUrlExpirationSeconds,
        );

        // Transform item with all details
        return this.transformItemWithDetails(
          item,
          evidenceWithUrls,
          valuationsMap.get(itemId) || [],
          evaluationsMap.get(itemId) || [],
        );
      }),
    );

    // 5. Transform and assemble response
    return {
      id: Number(claim.id),
      claimId: claim.claimId,
      userId: claim.userId,
      claimantName: claim.claimantName,
      claimantEmail: claim.claimantEmail,
      insurerName: claim.insurerName,
      policyNumber: claim.policyNumber,
      items: itemsWithDetails,
      status: claim.status,
      summary: claim.summary,
      isDemo: claim.isDemo,
      createdAt: claim.createdAt,
      updatedAt: claim.updatedAt,
      conversations: conversationsWithMessages.map((conv) => this.transformConversationToDto(conv)),
      timeline: timeline.map((entry) => ({
        id: Number(entry.id),
        claimId: entry.claimId,
        eventType: entry.eventType,
        description: entry.description,
        timestamp: entry.timestamp,
        actorId: entry.actorId,
        actorType: entry.actorType,
        metadata: entry.metadata || {},
      })),
    };
  }

  private toDto(
    claim: any,
    items: any[] = [],
    conversationId: string | null = null,
    conversationStatus: string | null = null,
  ): ClaimDto {
    return {
      id: claim.id,
      claimId: claim.claimId,
      userId: claim.userId,
      claimantName: claim.claimantName,
      claimantEmail: claim.claimantEmail,
      insurerName: claim.insurerName,
      policyNumber: claim.policyNumber,
      items: items.map((item) => ({
        id: item.id,
        itemNumber: item.itemNumber,
        category: item.category,
        description: item.description,
        estimatedValue: item.estimatedValue,
        status: item.status,
        notes: item.notes,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      status: claim.status,
      summary: claim.summary,
      isDemo: claim.isDemo,

      // New fields mapping
      claimDescription: claim.claimDescription,
      numberOfClaimItems: claim.numberOfClaimItems,
      excess: claim.excess,
      perItemLimit: claim.perItemLimit,
      policyLimit: claim.policyLimit,
      delegatedAuthority: claim.delegatedAuthority,
      insuredFirstName: claim.insuredFirstName,
      insuredLastName: claim.insuredLastName,
      contactFirstName: claim.contactFirstName,
      contactLastName: claim.contactLastName,
      relationshipToInsured: claim.relationshipToInsured,
      contactEmail: claim.contactEmail,
      contactMobile: claim.contactMobile,
      contactHomePhone: claim.contactHomePhone,
      preferredContact: claim.preferredContact,
      brokerage: claim.brokerage,

      conversationId,
      conversationStatus,
      createdAt: claim.createdAt,
      updatedAt: claim.updatedAt,
    };
  }

  async createItemEvaluation(
    tenantSlug: string,
    dto: CreateItemEvaluationDto,
    context: RequestContext,
  ): Promise<ItemEvaluationDto> {
    this.logger.debug('Creating item evaluation', {
      tenantSlug,
      claimItemId: dto.claimItemId,
      correlationId: context.correlationId,
    });

    const claimItem = await this.claimItemsRepository.findById(tenantSlug, dto.claimItemId);
    if (!claimItem) {
      throw new NotFoundException(`Claim item with ID ${dto.claimItemId} not found`);
    }

    const criteria = dto.evaluationCriteria;
    const ownershipStatus = criteria?.ownership_assessment?.status;
    const valuationStatus = criteria?.valuation_assessment?.status;
    const aiFakeLikely = criteria?.ai_signals?.ai_or_fake_likely === true;
    const isRelevant = criteria?.relevance?.is_relevant_to_claim !== false;

    let evaluationStatus = 'needs_review';

    if (!isRelevant) {
      evaluationStatus = 'rejected';
    } else if (aiFakeLikely) {
      evaluationStatus = 'rejected';
    } else if (ownershipStatus === 'rejected' || valuationStatus === 'rejected') {
      evaluationStatus = 'rejected';
    } else if (ownershipStatus === 'accepted' && valuationStatus === 'accepted') {
      evaluationStatus = 'approved';
    } else if (ownershipStatus === 'manual_review' || valuationStatus === 'manual_review') {
      evaluationStatus = 'needs_review';
    }

    const reasoningParts: string[] = [];
    if (criteria?.relevance?.reason) {
      reasoningParts.push(`Relevance: ${criteria.relevance.reason}`);
    }
    if (criteria?.ownership_assessment?.reason) {
      reasoningParts.push(`Ownership: ${criteria.ownership_assessment.reason}`);
    }
    if (criteria?.valuation_assessment?.reason) {
      reasoningParts.push(`Valuation: ${criteria.valuation_assessment.reason}`);
    }
    const reasoning = reasoningParts.length > 0 ? reasoningParts.join(' | ') : null;

    const evaluationResult = `Evaluation Status: ${evaluationStatus}. ${reasoning || 'No additional reasoning provided.'}`;

    const evaluation = await this.itemEvaluationsRepository.create(tenantSlug, {
      claimItemId: dto.claimItemId,
      evaluationStatus,
      evaluationResult,
      evaluationCriteria: criteria,
      evaluatorId: dto.evaluatorId || 'agent_evaluation_01',
      evaluatorType: 'agent',
      reasoning,
      notes: dto.notes,
      metadata: {},
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'item.evaluation.created',
      resourceType: 'item_evaluation',
      resourceId: String(evaluation.id),
      changes: {
        claimItemId: dto.claimItemId,
        evaluationStatus,
      },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    this.logger.log('Item evaluation created successfully', {
      evaluationId: evaluation.id,
      claimItemId: dto.claimItemId,
      evaluationStatus,
      correlationId: context.correlationId,
    });

    return {
      id: Number(evaluation.id),
      claimItemId: Number(evaluation.claimItemId),
      evaluationStatus: evaluation.evaluationStatus,
      evaluationResult: evaluation.evaluationResult,
      evaluationCriteria: evaluation.evaluationCriteria,
      evaluatorId: evaluation.evaluatorId,
      evaluatorType: evaluation.evaluatorType,
      confidenceScore: evaluation.confidenceScore,
      reasoning: evaluation.reasoning,
      notes: evaluation.notes,
      metadata: evaluation.metadata,
      createdAt: evaluation.createdAt,
      updatedAt: evaluation.updatedAt,
      evaluatedAt: evaluation.evaluatedAt,
    } as ItemEvaluationDto;
  }
}
