import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Request,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const multer = require('multer');
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { KeycloakAuthGuard } from '@shared/guards/keycloak-auth.guard';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { MulterFile } from '@shared/types/multer.types';
import { EvidenceService } from './evidence.service';
import {
  CreateEvidenceDto,
  EvidenceDto,
  AnalyzeEvidenceResponseDto,
  AnalyzeEvidenceResponseWrapperDto,
} from './dto';

@ApiTags('evidence')
@Controller('evidence')
@UseGuards(TenantGuard, KeycloakAuthGuard)
@ApiBearerAuth('JWT-auth')
export class EvidenceController {
  constructor(private readonly evidenceService: EvidenceService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Upload evidence file for a claim item',
    description:
      'Uploads an evidence file (photo, document, video, receipt, or appraisal) for a specific claim item. The file will be stored in Google Cloud Storage and metadata saved in the database.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Evidence file to upload',
        },
        claimId: {
          type: 'string',
          description: 'Claim ID that the claim item belongs to',
          example: 'PHX-2024-001',
        },
        claimItemId: {
          type: 'number',
          description: 'ID of the claim item this evidence belongs to',
          example: 1,
        },
        evidenceType: {
          type: 'string',
          enum: ['photo', 'document', 'video', 'receipt', 'appraisal'],
          description: 'Type of evidence',
          example: 'photo',
        },
        metadata: {
          type: 'object',
          description: 'Additional metadata (optional)',
          example: { notes: 'Front view of damaged item' },
        },
      },
      required: ['file', 'claimId', 'claimItemId', 'evidenceType'],
    },
  })
  @ApiResponse({
    status: 201,
    type: EvidenceDto,
    description: 'Evidence uploaded successfully',
  })
  @ApiBadRequestResponse({
    description: 'Invalid input data, file too large, or unsupported file type',
  })
  @ApiNotFoundResponse({
    description: 'Claim item not found',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async uploadEvidence(
    @UploadedFile() file: MulterFile,
    @Body() dto: CreateEvidenceDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<EvidenceDto> {
    return this.evidenceService.uploadEvidence(req.tenant.slug, file, dto, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get evidence by ID',
    description:
      'Retrieves a single evidence record by ID. If the signed URL has expired, a new one will be generated automatically.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Evidence ID',
  })
  @ApiResponse({
    status: 200,
    type: EvidenceDto,
    description: 'Evidence found and returned',
  })
  @ApiNotFoundResponse({ description: 'Evidence not found' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async getEvidence(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
  ): Promise<EvidenceDto | null> {
    return this.evidenceService.getEvidence(req.tenant.slug, id);
  }

  @Get('claim-item/:claimItemId')
  @ApiOperation({
    summary: 'Get all evidence for a claim item',
    description: 'Retrieves all evidence records associated with a specific claim item.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimItemId',
    type: Number,
    example: 1,
    description: 'Claim item ID',
  })
  @ApiResponse({
    status: 200,
    type: [EvidenceDto],
    description: 'List of evidence records',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async getEvidenceByClaimItem(
    @Param('claimItemId', ParseIntPipe) claimItemId: number,
    @Request() req: any,
  ): Promise<EvidenceDto[]> {
    return this.evidenceService.getEvidenceByClaimItem(req.tenant.slug, claimItemId);
  }

  @Post(':id/signed-url')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Regenerate signed URL',
    description:
      'Generates a new signed URL for accessing the evidence file. Signed URLs expire after 1 hour.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Evidence ID',
  })
  @ApiResponse({
    status: 200,
    type: EvidenceDto,
    description: 'New signed URL generated successfully',
  })
  @ApiNotFoundResponse({ description: 'Evidence not found' })
  @ApiBadRequestResponse({
    description: 'Evidence file path not found',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async regenerateSignedUrl(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
  ): Promise<EvidenceDto> {
    return this.evidenceService.regenerateSignedUrl(req.tenant.slug, id);
  }

  @Post(':id/analyze')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Analyze evidence using AI service',
    description:
      'Evaluates evidence using the Evidence Analysis service. Analyzes relevance to claim, ownership proof, valuation proof, and authenticity (AI/fake detection). Updates the evidence record with analysis results.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Evidence ID to analyze',
  })
  @ApiResponse({
    status: 200,
    type: AnalyzeEvidenceResponseWrapperDto,
    description: 'Evidence analyzed successfully',
  })
  @ApiNotFoundResponse({ description: 'Evidence not found' })
  @ApiBadRequestResponse({
    description: 'Evidence file URL is not available or invalid input',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async analyzeEvidence(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<{ evidence: EvidenceDto; analysis: AnalyzeEvidenceResponseDto }> {
    return this.evidenceService.analyzeEvidence(req.tenant.slug, id, {
      ...context,
      userId: req.user?.id,
    });
  }
}
