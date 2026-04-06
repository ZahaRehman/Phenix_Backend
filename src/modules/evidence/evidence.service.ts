import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Inject,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IStorageService } from '@shared/storage/interfaces/storage.interface';
import { EventBusService } from '@shared/events/event-bus.service';
import { AuditLogService } from '@shared/audit/audit-log.service';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { EvidencePrismaRepository } from './repositories/evidence.prisma.repository';
import { ClaimItemsPrismaRepository } from '@modules/claims/repositories/claim-items.prisma.repository';
import { ClaimsPrismaRepository } from '@modules/claims/repositories/claims.prisma.repository';
import { ItemEvaluationsPrismaRepository } from '@modules/claims/repositories/item-evaluations.prisma.repository';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import { MulterFile } from '@shared/types/multer.types';
import { IEvidenceService } from './evidence.interface';
import { CreateEvidenceDto, EvidenceDto, AnalyzeEvidenceResponseDto } from './dto';
import { v4 as uuidv4 } from 'uuid';
import {
  CLAIM_EVENT_TYPES,
  EvidenceUploadedPayload,
  EvidenceAnalyzedPayload,
} from '@modules/claims/events/claim-events';
import { validateFileContent } from '@shared/storage/utils/file-validator.util';
import { GoogleAuth } from 'google-auth-library';
import axios, { AxiosError } from 'axios';
import { RedisEvidenceIndexService } from './services/redis-evidence-index.service';
import * as fs from 'fs';

const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  photo: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  document: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  video: ['video/mp4', 'video/quicktime', 'video/x-msvideo'],
  receipt: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'],
  appraisal: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
};

@Injectable()
export class EvidenceService implements IEvidenceService {
  private readonly logger = new Logger(EvidenceService.name);
  private readonly maxFileSize: number;
  private readonly bucketName: string;
  private readonly signedUrlExpirationSeconds: number;
  private readonly googleAuth: GoogleAuth;

  constructor(
    @Inject('IStorageService')
    private readonly storageService: IStorageService,
    private readonly evidenceRepository: EvidencePrismaRepository,
    private readonly claimItemsRepository: ClaimItemsPrismaRepository,
    private readonly claimsRepository: ClaimsPrismaRepository,
    private readonly itemEvaluationsRepository: ItemEvaluationsPrismaRepository,
    private readonly tenantsRepository: TenantsRepository,
    private readonly eventBus: EventBusService,
    private readonly auditLog: AuditLogService,
    private readonly configService: ConfigService,
    private readonly redisEvidenceIndex: RedisEvidenceIndexService,
  ) {
    this.maxFileSize = 52428800;
    this.bucketName = this.configService.get<string>('GCS_BUCKET_NAME') || 'phenix-insurance';
    this.signedUrlExpirationSeconds = 3600;

    // Initialize Google Auth for external service calls (agents)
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

  async uploadEvidence(
    tenantSlug: string,
    file: MulterFile,
    dto: CreateEvidenceDto,
    context: RequestContext,
  ): Promise<EvidenceDto> {
    this.logger.debug('Uploading evidence', {
      tenantSlug,
      claimId: dto.claimId,
      claimItemId: dto.claimItemId,
      evidenceType: dto.evidenceType,
      correlationId: context.correlationId,
    });

    if (!file) {
      throw new BadRequestException('File is required');
    }

    // Validate file structure - with memory storage, buffer should always be present
    if (!file.buffer && !file.path) {
      this.logger.error('File has neither buffer nor path', {
        tenantSlug,
        claimId: dto.claimId,
        originalname: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        correlationId: context.correlationId,
      });
      throw new BadRequestException(
        'File buffer or path is required. This may indicate multer is not configured correctly. Ensure memory storage is enabled.',
      );
    }

    // Log warning if using disk path instead of buffer (shouldn't happen with memory storage)
    if (!file.buffer && file.path) {
      this.logger.warn(
        'File using disk path instead of buffer - memory storage may not be configured',
        {
          tenantSlug,
          claimId: dto.claimId,
          path: file.path,
          originalname: file.originalname,
          correlationId: context.correlationId,
        },
      );
    }

    // Validate file.path is actually a file before proceeding (if using disk storage fallback)
    if (!file.buffer && file.path) {
      try {
        const stats = fs.statSync(file.path);
        if (!stats.isFile()) {
          this.logger.error('File path points to a directory before processing', {
            tenantSlug,
            claimId: dto.claimId,
            path: file.path,
            isDirectory: stats.isDirectory(),
            originalname: file.originalname,
            correlationId: context.correlationId,
          });
          throw new BadRequestException(
            `File path '${file.path}' is a directory, not a file. This typically occurs when multer uses disk storage in a read-only filesystem. Ensure FileInterceptor is configured with memory storage.`,
          );
        }
      } catch (error) {
        if (error instanceof BadRequestException) {
          throw error;
        }
        // If statSync fails, let getFileBuffer handle it with better error messages
      }
    }

    const { fileBuffer, shouldCleanup } = this.getFileBuffer(file);
    this.validateFile(file, fileBuffer, dto.evidenceType);

    const [tenant, claim, claimItemRecord] = await Promise.all([
      this.tenantsRepository.findBySlug(tenantSlug),
      this.claimsRepository.findByClaimId(tenantSlug, dto.claimId),
      this.claimItemsRepository.findById(tenantSlug, dto.claimItemId),
    ]);

    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    if (!claim) {
      throw new NotFoundException(`Claim with ID ${dto.claimId} not found`);
    }

    if (!claimItemRecord) {
      throw new NotFoundException(`Claim item with ID ${dto.claimItemId} not found`);
    }

    if (claimItemRecord.claimId !== dto.claimId) {
      throw new BadRequestException(
        `Claim item ${dto.claimItemId} does not belong to claim ${dto.claimId}`,
      );
    }

    const sanitizedFileName = this.generateFileName(file.originalname);
    const gcsPath = `${tenantSlug}/${dto.claimId}/${sanitizedFileName}`;

    let uploadResult: { gcsUrl: string; fileName: string; size: number } | null = null;
    let evidence: any = null;

    try {
      this.logger.log('Uploading evidence file to GCS', {
        tenantSlug,
        claimId: dto.claimId,
        claimItemId: dto.claimItemId,
        fileName: sanitizedFileName,
        gcsPath,
        fileSize: file.size,
        fileType: file.mimetype,
        originalName: file.originalname,
        evidenceType: dto.evidenceType,
      });

      try {
        uploadResult = await this.storageService.uploadFile(this.bucketName, gcsPath, fileBuffer, {
          contentType: file.mimetype,
          metadata: {
            originalName: file.originalname,
            evidenceType: dto.evidenceType,
            claimId: dto.claimId,
            claimItemId: String(dto.claimItemId),
          },
        });
      } catch (uploadError) {
        const errorMessage =
          uploadError instanceof Error ? uploadError.message : String(uploadError);
        this.logger.error('GCS upload failed during evidence upload', {
          tenantSlug,
          claimId: dto.claimId,
          claimItemId: dto.claimItemId,
          bucketName: this.bucketName,
          gcsPath,
          error: errorMessage,
        });
        throw new InternalServerErrorException(
          `Failed to upload file to storage: ${errorMessage}. Please check GCS configuration and permissions.`,
        );
      }

      let signedUrl: string;
      try {
        signedUrl = await this.storageService.generateSignedUrl(
          this.bucketName,
          gcsPath,
          this.signedUrlExpirationSeconds,
        );
      } catch (signedUrlError) {
        const errorMessage =
          signedUrlError instanceof Error ? signedUrlError.message : String(signedUrlError);
        this.logger.error('Signed URL generation failed during evidence upload', {
          tenantSlug,
          claimId: dto.claimId,
          claimItemId: dto.claimItemId,
          bucketName: this.bucketName,
          gcsPath,
          error: errorMessage,
        });
        // Rollback the upload since we can't generate a signed URL
        await this.rollbackUpload(uploadResult);
        throw new InternalServerErrorException(
          `Failed to generate signed URL for uploaded file: ${errorMessage}. Please check GCS configuration and permissions.`,
        );
      }

      if (!uploadResult || !signedUrl) {
        this.logger.error('Upload result or signed URL is missing', {
          hasUploadResult: !!uploadResult,
          hasSignedUrl: !!signedUrl,
        });
        await this.rollbackUpload(uploadResult);
        throw new InternalServerErrorException(
          'GCS upload or signed URL generation failed. Upload result or signed URL is missing.',
        );
      }

      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + this.signedUrlExpirationSeconds);

      evidence = await this.evidenceRepository.create(tenantSlug, {
        claimItemId: dto.claimItemId,
        evidenceType: dto.evidenceType,
        filePath: gcsPath,
        gcsUrl: uploadResult.gcsUrl,
        auditStatus: 'pending',
        metadata: dto.metadata || {},
        signedUrl: signedUrl,
        signedUrlExpiresAt: expiresAt,
      });

      await Promise.all([
        this.logAudit(tenant.id, context, evidence, dto, file),
        this.emitEvidenceUploadedEvent(tenant.id, context, evidence, dto, file),
        this.storeEvidenceInRedis(tenantSlug, context, evidence, dto, file),
      ]);

      this.logger.log('Evidence uploaded successfully', {
        evidenceId: evidence.id,
        claimId: dto.claimId,
        claimItemId: dto.claimItemId,
        correlationId: context.correlationId,
      });

      return this.toDto(evidence);
    } catch (error) {
      await this.rollbackUpload(uploadResult);
      throw error;
    } finally {
      this.cleanupTempFile(file.path, shouldCleanup);
    }
  }

  private getFileBuffer(file: MulterFile): { fileBuffer: Buffer; shouldCleanup: boolean } {
    // Log file structure for debugging
    this.logger.debug('Getting file buffer', {
      hasBuffer: !!file.buffer,
      bufferLength: file.buffer?.length || 0,
      hasPath: !!file.path,
      path: file.path,
      size: file.size,
      mimetype: file.mimetype,
      originalname: file.originalname,
    });

    // Memory storage should always provide buffer - prefer this path
    if (file.buffer) {
      if (file.buffer.length === 0) {
        this.logger.error('File buffer is empty', {
          originalname: file.originalname,
          size: file.size,
        });
        throw new BadRequestException(
          'File buffer is empty. The uploaded file may be corrupted or empty.',
        );
      }
      return { fileBuffer: file.buffer, shouldCleanup: false };
    }

    // Fallback to disk path (should not happen with memory storage, but handle gracefully)
    if (!file.path) {
      this.logger.error('File has neither buffer nor path', {
        originalname: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
      });
      throw new BadRequestException(
        'File buffer or path is required. This may indicate a multer configuration issue. Ensure memory storage is enabled.',
      );
    }

    // Validate path exists and is a file (not a directory) before attempting to read
    try {
      const stats = fs.statSync(file.path);
      if (!stats.isFile()) {
        this.logger.error('Uploaded path is a directory, not a file', {
          path: file.path,
          isDirectory: stats.isDirectory(),
          isFile: stats.isFile(),
          originalname: file.originalname,
        });
        throw new BadRequestException(
          `Uploaded path is a directory, not a file. Path: ${file.path}. This may indicate a filesystem permission issue in production. Ensure multer is configured to use memory storage.`,
        );
      }

      const fileBuffer = fs.readFileSync(file.path);
      if (fileBuffer.length === 0) {
        this.logger.error('File read from disk is empty', {
          path: file.path,
          originalname: file.originalname,
        });
        throw new BadRequestException('File read from disk is empty. The file may be corrupted.');
      }

      return { fileBuffer, shouldCleanup: true };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      // Handle EISDIR error specifically (common in production when multer uses disk storage)
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        errorMessage.includes('EISDIR') ||
        errorMessage.includes('illegal operation on a directory')
      ) {
        this.logger.error('EISDIR error: Attempted to read a directory as a file', {
          path: file.path,
          originalname: file.originalname,
          error: errorMessage,
          suggestion:
            'This usually indicates multer is using disk storage instead of memory storage, or filesystem permissions are incorrect.',
        });
        throw new BadRequestException(
          `EISDIR: Illegal operation on a directory. Path '${file.path}' is a directory, not a file. This typically occurs when multer uses disk storage in a read-only filesystem (e.g., Cloud Run). Ensure FileInterceptor is configured with memory storage: FileInterceptor('file', { storage: multer.memoryStorage() }).`,
        );
      }

      this.logger.error('Failed to read file from disk', {
        path: file.path,
        error: errorMessage,
        originalname: file.originalname,
      });
      throw new BadRequestException(
        `Failed to read uploaded file from path '${file.path}': ${errorMessage}`,
      );
    }
  }

  private validateFile(file: MulterFile, fileBuffer: Buffer, evidenceType: string): void {
    if (file.size > this.maxFileSize) {
      throw new BadRequestException(
        `File size exceeds maximum allowed size of ${this.maxFileSize} bytes`,
      );
    }

    const allowedTypes = ALLOWED_FILE_TYPES[evidenceType];
    if (!allowedTypes || !allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type ${file.mimetype} is not allowed for evidence type ${evidenceType}`,
      );
    }

    validateFileContent(fileBuffer, file.mimetype);
  }

  private generateFileName(originalName: string): string {
    const timestamp = Date.now();
    const fileExtension = originalName.split('.').pop() || 'bin';
    return `${timestamp}-${uuidv4()}.${fileExtension}`;
  }

  private async rollbackUpload(
    uploadResult: { gcsUrl: string; fileName: string; size: number } | null,
  ): Promise<void> {
    if (!uploadResult?.fileName) {
      return;
    }

    this.logger.warn('Rolling back GCS upload', {
      gcsPath: uploadResult.fileName,
    });

    try {
      await this.storageService.deleteFile(this.bucketName, uploadResult.fileName);
      this.logger.log('Successfully rolled back GCS upload', {
        gcsPath: uploadResult.fileName,
      });
    } catch (rollbackError) {
      this.logger.error('Failed to rollback GCS upload', {
        gcsPath: uploadResult.fileName,
        error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
      });
    }
  }

  private cleanupTempFile(filePath: string | undefined, shouldCleanup: boolean): void {
    if (!shouldCleanup || !filePath) {
      return;
    }

    try {
      fs.unlinkSync(filePath);
      this.logger.debug('Cleaned up temporary file', { path: filePath });
    } catch (cleanupError) {
      this.logger.warn('Failed to clean up temporary file', {
        path: filePath,
        error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
      });
    }
  }

  private async logAudit(
    tenantId: string,
    context: RequestContext,
    evidence: any,
    dto: CreateEvidenceDto,
    file: MulterFile,
  ): Promise<void> {
    await this.auditLog.log({
      tenantId,
      userId: context.userId,
      action: 'evidence.uploaded',
      resourceType: 'evidence',
      resourceId: String(evidence.id),
      changes: {
        claimId: dto.claimId,
        claimItemId: dto.claimItemId,
        evidenceType: dto.evidenceType,
        fileSize: file.size,
      },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });
  }

  private async emitEvidenceUploadedEvent(
    tenantId: string,
    context: RequestContext,
    evidence: any,
    dto: CreateEvidenceDto,
    file: MulterFile,
  ): Promise<void> {
    await this.eventBus.emitEvent<EvidenceUploadedPayload>(
      CLAIM_EVENT_TYPES.EVIDENCE_UPLOADED,
      'evidence',
      {
        claimId: dto.claimId,
        claimItemId: Number(evidence.claimItemId),
        evidenceId: String(evidence.id),
        evidenceType: dto.evidenceType,
        uploadedBy: context.userId || 'system',
        fileSize: file.size,
        fileType: file.mimetype,
      },
      tenantId,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );
  }

  private async storeEvidenceInRedis(
    tenantSlug: string,
    context: RequestContext,
    evidence: any,
    dto: CreateEvidenceDto,
    file: MulterFile,
  ): Promise<void> {
    try {
      await this.redisEvidenceIndex.storeEvidence({
        evidenceId: String(evidence.id),
        claimId: dto.claimId,
        claimItemId: String(evidence.claimItemId),
        evidenceType: dto.evidenceType,
        filePath: evidence.filePath,
        gcsUrl: evidence.gcsUrl,
        signedUrl: evidence.signedUrl,
        signedUrlExpiresAt: evidence.signedUrlExpiresAt
          ? evidence.signedUrlExpiresAt.toISOString()
          : null,
        auditStatus: evidence.auditStatus || 'pending',
        metadata: JSON.stringify(evidence.metadata || {}),
        createdAt: evidence.createdAt.toISOString(),
        tenantSlug: tenantSlug,
        uploadedBy: context.userId || null,
        fileSize: file.size,
        fileType: file.mimetype,
      });

      this.logger.debug('Evidence data stored in Redis', {
        evidenceId: evidence.id,
        claimId: dto.claimId,
        claimItemId: dto.claimItemId,
      });
    } catch (error) {
      this.logger.warn('Failed to store evidence in Redis', {
        evidenceId: evidence.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async getEvidence(tenantSlug: string, id: number): Promise<EvidenceDto | null> {
    const evidence = await this.evidenceRepository.findById(tenantSlug, id);
    if (!evidence) {
      return null;
    }

    let signedUrl = evidence.signedUrl;
    if (
      !signedUrl ||
      !evidence.signedUrlExpiresAt ||
      new Date(evidence.signedUrlExpiresAt) < new Date()
    ) {
      if (evidence.filePath) {
        signedUrl = await this.storageService.generateSignedUrl(
          this.bucketName,
          evidence.filePath,
          this.signedUrlExpirationSeconds,
        );

        const expiresAt = new Date();
        expiresAt.setSeconds(expiresAt.getSeconds() + this.signedUrlExpirationSeconds);

        await this.evidenceRepository.updateSignedUrl(tenantSlug, id, signedUrl, expiresAt);
      }
    }

    const evidenceWithSignedUrl = {
      ...evidence,
      signedUrl,
      signedUrlExpiresAt: evidence.signedUrlExpiresAt || new Date(),
    };

    // Update signed URL in Redis if it was regenerated
    if (signedUrl !== evidence.signedUrl) {
      try {
        await this.redisEvidenceIndex.updateEvidence(String(evidence.id), {
          signedUrl: signedUrl,
          signedUrlExpiresAt: evidenceWithSignedUrl.signedUrlExpiresAt.toISOString(),
        });
      } catch (error) {
        // Log error but don't fail the retrieval if Redis fails
        this.logger.warn('Failed to update signed URL in Redis (non-critical)', {
          evidenceId: evidence.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return this.toDto(evidenceWithSignedUrl);
  }

  async getEvidenceByClaimItem(tenantSlug: string, claimItemId: number): Promise<EvidenceDto[]> {
    const evidenceList = await this.evidenceRepository.findByClaimItemId(tenantSlug, claimItemId);

    const refreshedEvidence = await this.refreshEvidenceSignedUrls(tenantSlug, evidenceList);

    return refreshedEvidence.map((e) => this.toDto(e));
  }

  async regenerateSignedUrl(tenantSlug: string, id: number): Promise<EvidenceDto> {
    const evidence = await this.evidenceRepository.findById(tenantSlug, id);
    if (!evidence) {
      throw new NotFoundException(`Evidence with ID ${id} not found`);
    }

    if (!evidence.filePath) {
      throw new BadRequestException('Evidence file path not found');
    }

    const signedUrl = await this.storageService.generateSignedUrl(
      this.bucketName,
      evidence.filePath,
      this.signedUrlExpirationSeconds,
    );

    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + this.signedUrlExpirationSeconds);

    const updated = await this.evidenceRepository.updateSignedUrl(
      tenantSlug,
      id,
      signedUrl,
      expiresAt,
    );

    // Update signed URL in Redis
    try {
      await this.redisEvidenceIndex.updateEvidence(String(id), {
        signedUrl: signedUrl,
        signedUrlExpiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      // Log error but don't fail the regeneration if Redis fails
      this.logger.warn('Failed to update signed URL in Redis (non-critical)', {
        evidenceId: id,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return this.toDto(updated);
  }

  async analyzeEvidence(
    tenantSlug: string,
    evidenceId: number,
    context: RequestContext,
  ): Promise<{ evidence: EvidenceDto; analysis: AnalyzeEvidenceResponseDto }> {
    this.logger.debug('Analyzing evidence', {
      tenantSlug,
      evidenceId,
      correlationId: context.correlationId,
    });

    // Fetch evidence
    const evidence = await this.evidenceRepository.findById(tenantSlug, evidenceId);
    if (!evidence) {
      throw new NotFoundException(`Evidence with ID ${evidenceId} not found`);
    }

    // Fetch claim item to get claim ID
    const claimItem = await this.claimItemsRepository.findById(
      tenantSlug,
      Number(evidence.claimItemId),
    );
    if (!claimItem) {
      throw new NotFoundException(`Claim item with ID ${evidence.claimItemId} not found`);
    }

    // Fetch claim details
    const claim = await this.claimsRepository.findByClaimId(tenantSlug, claimItem.claimId);
    if (!claim) {
      throw new NotFoundException(`Claim with ID ${claimItem.claimId} not found`);
    }

    // Fetch all claim items for the claim
    const claimItems = await this.claimItemsRepository.findByClaimId(tenantSlug, claimItem.claimId);

    // Generate signed URL for evidence file
    let evidenceUrl = evidence.gcsUrl;
    if (evidence.filePath) {
      try {
        const signedUrl = await this.storageService.generateSignedUrl(
          this.bucketName,
          evidence.filePath,
          this.signedUrlExpirationSeconds,
        );
        evidenceUrl = signedUrl;
      } catch (error) {
        this.logger.warn('Failed to generate signed URL, using GCS URL', {
          evidenceId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (!evidenceUrl) {
      throw new BadRequestException('Evidence file URL is not available');
    }

    // Build CLAIM_CONTEXT
    // Include the specific claim item this evidence belongs to as targetItem
    // so the validator can focus on validating evidence relevance to that specific item
    const claimContext = {
      claimId: claim.claimId,
      claimantName: claim.claimantName,
      insurerName: claim.insurerName,
      policyNumber: claim.policyNumber,
      // Target item: the specific claim item this evidence is for
      targetItem: {
        id: Number(claimItem.id),
        itemNumber: claimItem.itemNumber,
        category: claimItem.category,
        description: claimItem.description,
        estimatedValue: claimItem.estimatedValue,
      },
      // All items in the claim for full context
      items: claimItems.map((item) => ({
        itemNumber: item.itemNumber,
        category: item.category,
        description: item.description,
        estimatedValue: item.estimatedValue,
      })),
    };

    // Get service URL from config
    const serviceUrl = this.configService.get<string>('EVIDENCE_ANALYSIS_SERVICE_URL');
    if (!serviceUrl) {
      throw new InternalServerErrorException('Evidence analysis service URL is not configured');
    }

    if (!this.googleAuth) {
      throw new InternalServerErrorException(
        'GoogleAuth not initialized. Please ensure GCP_SERVICE_ACCOUNT is configured.',
      );
    }

    let analysisResult: AnalyzeEvidenceResponseDto;
    let auditStatus = 'error';
    let auditTimestamp = new Date();

    try {
      // Get ID token for authentication
      const client = await this.googleAuth.getIdTokenClient(serviceUrl);
      const idToken = await client.idTokenProvider.fetchIdToken(serviceUrl);

      if (!idToken) {
        throw new InternalServerErrorException(
          'Failed to generate identity token for evidence analysis service',
        );
      }

      // Call evidence analysis service
      const response = await axios.post<AnalyzeEvidenceResponseDto>(
        serviceUrl,
        {
          file_url: evidenceUrl,
          claim_context: claimContext,
        },
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        },
      );

      analysisResult = response.data;

      // Map analysis results to audit status
      auditStatus = this.mapAnalysisToAuditStatus(analysisResult);
      auditTimestamp = new Date();

      // Update evidence record with analysis results
      await this.evidenceRepository.update(tenantSlug, evidenceId, {
        auditStatus,
        auditResult: analysisResult,
        auditTimestamp,
      });

      // Update evidence data in Redis with new audit status
      try {
        await this.redisEvidenceIndex.updateEvidence(String(evidenceId), {
          auditStatus,
          metadata: JSON.stringify(analysisResult || {}),
        });
      } catch (error) {
        // Log error but don't fail the analysis if Redis fails
        this.logger.warn('Failed to update evidence in Redis (non-critical)', {
          evidenceId,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      const ownershipStatus = analysisResult?.ownership_assessment?.status;
      const valuationStatus = analysisResult?.valuation_assessment?.status;
      const aiFakeLikely = analysisResult?.ai_signals?.ai_or_fake_likely === true;
      const isRelevant = analysisResult?.relevance?.is_relevant_to_claim !== false;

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
      if (analysisResult?.relevance?.reason) {
        reasoningParts.push(`Relevance: ${analysisResult.relevance.reason}`);
      }
      if (analysisResult?.ownership_assessment?.reason) {
        reasoningParts.push(`Ownership: ${analysisResult.ownership_assessment.reason}`);
      }
      if (analysisResult?.valuation_assessment?.reason) {
        reasoningParts.push(`Valuation: ${analysisResult.valuation_assessment.reason}`);
      }
      const reasoning = reasoningParts.length > 0 ? reasoningParts.join(' | ') : null;

      const evaluationResult = `Evaluation Status: ${evaluationStatus}. ${reasoning || 'No additional reasoning provided.'}`;

      await this.itemEvaluationsRepository.create(tenantSlug, {
        claimItemId: Number(evidence.claimItemId),
        evaluationStatus,
        evaluationResult,
        evaluationCriteria: analysisResult,
        evaluatorId: 'agent_evaluation_01',
        evaluatorType: 'agent',
        reasoning,
        notes: null,
        metadata: {},
      });

      this.logger.log('Evidence analyzed successfully', {
        evidenceId,
        claimId: claim.claimId,
        auditStatus,
        evaluationStatus,
        correlationId: context.correlationId,
      });
    } catch (error) {
      let errorMessage: string;
      let errorDetails: any = null;

      if (error instanceof AxiosError) {
        errorDetails = {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          url: error.config?.url,
        };
        errorMessage =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          'Request failed';
      } else {
        errorMessage = error instanceof Error ? error.message : String(error);
      }

      this.logger.error('Failed to analyze evidence', {
        evidenceId,
        claimId: claim.claimId,
        error: errorMessage,
        errorDetails,
        correlationId: context.correlationId,
      });

      // Update evidence with error status
      await this.evidenceRepository.update(tenantSlug, evidenceId, {
        auditStatus: 'error',
        auditResult: {
          error: errorMessage,
          timestamp: auditTimestamp.toISOString(),
        },
        auditTimestamp,
      });

      // Include more details in error message if available
      const fullErrorMessage =
        errorDetails && errorDetails.data
          ? `${errorMessage} - ${JSON.stringify(errorDetails.data)}`
          : errorMessage;

      throw new InternalServerErrorException(`Failed to analyze evidence: ${fullErrorMessage}`);
    }

    // Get tenant for audit log
    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    // Log to audit
    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'evidence.analyzed',
      resourceType: 'evidence',
      resourceId: String(evidenceId),
      changes: {
        claimId: claim.claimId,
        claimItemId: Number(evidence.claimItemId),
        auditStatus,
        analysisCompleted: true,
      },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    // Emit event
    await this.eventBus.emitEvent<EvidenceAnalyzedPayload>(
      CLAIM_EVENT_TYPES.EVIDENCE_ANALYZED,
      'evidence',
      {
        claimId: claim.claimId,
        claimItemId: Number(evidence.claimItemId),
        evidenceId: String(evidenceId),
        evidenceType: evidence.evidenceType || 'unknown',
        auditStatus,
        analysisResult: analysisResult as any,
        analyzedBy: context.userId || 'system',
      },
      tenant.id,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );

    // Fetch updated evidence
    const updatedEvidence = await this.evidenceRepository.findById(tenantSlug, evidenceId);
    if (!updatedEvidence) {
      throw new NotFoundException(`Evidence with ID ${evidenceId} not found after update`);
    }

    const refreshedEvidence = await this.refreshEvidenceSignedUrls(tenantSlug, [updatedEvidence]);

    return {
      evidence: this.toDto(refreshedEvidence[0]),
      analysis: analysisResult,
    };
  }

  private async refreshEvidenceSignedUrls(tenantSlug: string, evidenceList: any[]): Promise<any[]> {
    const now = new Date();

    return Promise.all(
      evidenceList.map(async (evidence) => {
        const expiresAt = evidence.signedUrlExpiresAt
          ? new Date(evidence.signedUrlExpiresAt)
          : null;
        const isExpired = !expiresAt || expiresAt <= now;

        if (evidence.filePath && (!evidence.signedUrl || isExpired)) {
          try {
            const signedUrl = await this.storageService.generateSignedUrl(
              this.bucketName,
              evidence.filePath,
              this.signedUrlExpirationSeconds,
            );

            const newExpiresAt = new Date();
            newExpiresAt.setSeconds(newExpiresAt.getSeconds() + this.signedUrlExpirationSeconds);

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
              this.logger.warn('Failed to update signed URL in Redis (non-critical)', {
                evidenceId: evidence.id,
                error: redisError instanceof Error ? redisError.message : String(redisError),
              });
            }

            return {
              ...evidence,
              signedUrl,
              signedUrlExpiresAt: newExpiresAt,
            };
          } catch (error) {
            this.logger.warn('Failed to generate signed URL for evidence', {
              evidenceId: evidence.id,
              filePath: evidence.filePath,
              error: error instanceof Error ? error.message : String(error),
            });
            return evidence;
          }
        }
        return evidence;
      }),
    );
  }

  /**
   * Maps analysis results to audit status based on the outcome matrices
   */
  private mapAnalysisToAuditStatus(analysis: AnalyzeEvidenceResponseDto): string {
    // If not relevant to claim, reject
    if (analysis.relevance?.is_relevant_to_claim === false) {
      return 'rejected';
    }

    // If AI/fake likely, reject
    if (analysis.ai_signals?.ai_or_fake_likely === true) {
      return 'rejected';
    }

    const ownershipStatus = analysis.ownership_assessment?.status;
    const valuationStatus = analysis.valuation_assessment?.status;

    // If both ownership and valuation are accepted, approve
    if (ownershipStatus === 'accepted' && valuationStatus === 'accepted') {
      return 'approved';
    }

    // If either is manual_review, set to manual_review
    if (ownershipStatus === 'manual_review' || valuationStatus === 'manual_review') {
      return 'manual_review';
    }

    // If both are not_applicable, set to not_applicable
    if (ownershipStatus === 'not_applicable' && valuationStatus === 'not_applicable') {
      return 'not_applicable';
    }

    // If either is rejected, set to rejected
    if (ownershipStatus === 'rejected' || valuationStatus === 'rejected') {
      return 'rejected';
    }

    // Default to manual_review
    return 'manual_review';
  }

  private toDto(evidence: any): EvidenceDto {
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
}
