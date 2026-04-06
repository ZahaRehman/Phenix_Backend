import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiBody,
} from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { KeycloakAuthGuard } from '@shared/guards/keycloak-auth.guard';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { ClaimsService } from './claims.service';
import {
  CreateClaimDto,
  UpdateClaimDto,
  UpdateClaimStatusDto,
  ClaimDto,
  ValidateDemoAccessDto,
  DemoAccessResponseDto,
  GetClaimsQueryDto,
  PaginatedClaimsResponseDto,
  ExtractEmailDto,
  ExtractEmailResponseDto,
  ClaimDetailsDto,
  SummarizeClaimDto,
  SummarizeClaimResponseDto,
  CreateItemEvaluationDto,
  ItemEvaluationDto,
  SendClaimAccessEmailResponseDto,
} from './dto';
import { DemoAccessValidationService } from './services/demo-access-validation.service';

@ApiTags('claims')
@Controller('claims')
export class ClaimsController {
  constructor(
    private readonly claimsService: ClaimsService,
    private readonly demoAccessValidationService: DemoAccessValidationService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Create a new insurance claim',
    description:
      'Creates a new insurance claim with associated claim items. Each item will be stored in the claim_items table. You can provide a custom claimId, or it will be auto-generated in the format PHX-YYYY-XXX.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 201,
    type: ClaimDto,
    description: 'Claim created successfully with all items',
  })
  @ApiBadRequestResponse({ description: 'Invalid input data or missing required fields' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async createClaim(
    @Body() dto: CreateClaimDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ClaimDto> {
    return this.claimsService.createClaim(req.tenant.slug, dto, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Post(':claimId/send-access-email')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Send claim access email to claimant',
    description:
      'Sends the access email to the claimant email stored on the claim. The email includes a demo access link generated for this claim.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimId',
    example: 'PHX-2024-001',
    description: 'Unique claim identifier to send the access email for',
  })
  @ApiResponse({
    status: 200,
    type: SendClaimAccessEmailResponseDto,
    description: 'Access email sent successfully',
  })
  @ApiBadRequestResponse({
    description: 'Claim is missing claimant name or email, or request is invalid',
  })
  @ApiNotFoundResponse({ description: 'Claim or tenant not found' })
  async sendClaimAccessEmail(
    @Param('claimId') claimId: string,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<SendClaimAccessEmailResponseDto> {
    return this.claimsService.sendClaimAccessEmail(req.tenant.slug, claimId, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Post('access/validate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Validate demo access using claim ID, policy number, or both',
    description:
      'Validates demo access and returns Keycloak tokens. Accepts claimId, firstName, and/or policyNumber in any combination. At least claimId OR policyNumber must be provided. If firstName is provided, it will be validated against the claim. If the demo link has already been used, access is still granted but the response includes preview: true.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    type: DemoAccessResponseDto,
    description:
      'Claim validated and authenticated successfully. If preview is true, the demo link was previously used but access is still granted.',
  })
  @ApiUnauthorizedResponse({ description: 'Demo link expired or invalid credentials' })
  @ApiNotFoundResponse({ description: 'Claim or demo link not found' })
  async validateDemoAccess(
    @Body() dto: ValidateDemoAccessDto,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<DemoAccessResponseDto> {
    return this.demoAccessValidationService.validateAndAuthenticate(
      req.tenant.slug,
      dto.claimId,
      dto.firstName,
      dto.policyNumber,
      context,
    );
  }

  @Patch(':claimId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Update an existing claim',
    description:
      'Updates one or more fields of an existing claim. Only provided fields will be updated. Claim items are managed separately and are not updated through this endpoint.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimId',
    example: 'PHX-2024-001',
    description: 'Unique claim identifier to update',
  })
  @ApiResponse({
    status: 200,
    type: ClaimDto,
    description: 'Claim updated successfully. Response includes all claim items.',
  })
  @ApiNotFoundResponse({ description: 'Claim with the specified ID not found' })
  @ApiBadRequestResponse({ description: 'Invalid input data or validation errors' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async updateClaim(
    @Param('claimId') claimId: string,
    @Body() dto: UpdateClaimDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ClaimDto> {
    return this.claimsService.updateClaim(req.tenant.slug, claimId, dto, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Patch(':claimId/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Update claim status',
    description:
      'Updates the status of a claim. Valid status values: ongoing, approved, rejected, pending, closed. The status change is logged to the audit trail and timeline, and a status change event is emitted.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimId',
    example: 'PHX-2024-001',
    description: 'Unique claim identifier to update status',
  })
  @ApiBody({
    type: UpdateClaimStatusDto,
    description: 'New status and optional reason for the status change',
  })
  @ApiResponse({
    status: 200,
    type: ClaimDto,
    description: 'Claim status updated successfully. Response includes all claim items.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid status value or validation errors',
  })
  @ApiNotFoundResponse({ description: 'Claim with the specified ID not found' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async updateClaimStatus(
    @Param('claimId') claimId: string,
    @Body() dto: UpdateClaimStatusDto,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ClaimDto> {
    return this.claimsService.updateClaimStatus(
      req.tenant.slug,
      claimId,
      dto,
      {
        ...context,
        userId: req.user?.id,
      },
      req.tenant.id,
    );
  }

  @Get()
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get all claims',
    description:
      'Retrieves a paginated list of all claims for the tenant. Supports filtering by status, claim ID pattern, and insurer name. Supports sorting by createdAt, updatedAt, claimId, status, or insurerName. Results are ordered by creation date (newest first) by default. Each claim includes its associated items from the claim_items table.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (1-indexed). Defaults to 1. Minimum value is 1.',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Number of items per page. Defaults to 20. Minimum is 1, maximum is 100.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['ongoing', 'approved', 'rejected', 'pending', 'closed'],
    description:
      'Filter claims by status. Valid values: ongoing, approved, rejected, pending, closed.',
    example: 'ongoing',
  })
  @ApiQuery({
    name: 'claimId',
    required: false,
    type: String,
    example: 'PHX-2024',
    description:
      'Filter by claim ID pattern using partial match (case-sensitive). Useful for finding claims by year or prefix.',
  })
  @ApiQuery({
    name: 'insurerName',
    required: false,
    type: String,
    example: 'ABC Insurance',
    description: 'Filter by insurer name using partial match (case-insensitive).',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['createdAt', 'updatedAt', 'claimId', 'status', 'insurerName'],
    description:
      'Field to sort by. Valid values: createdAt, updatedAt, claimId, status, insurerName. Defaults to createdAt.',
    example: 'createdAt',
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order. Valid values: asc (ascending), desc (descending). Defaults to desc.',
    example: 'desc',
  })
  @ApiResponse({
    status: 200,
    type: PaginatedClaimsResponseDto,
    description:
      'Paginated list of claims retrieved successfully. Response includes pagination metadata and all claim items for each claim.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid query parameters (e.g., page < 1, limit > 100, invalid status value)',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async getAllClaims(
    @Query() query: GetClaimsQueryDto,
    @Request() req: any,
  ): Promise<PaginatedClaimsResponseDto> {
    return this.claimsService.getAllClaims(req.tenant.slug, {
      page: query.page,
      limit: query.limit,
      status: query.status,
      claimId: query.claimId,
      insurerName: query.insurerName,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
  }

  @Get(':claimId/details')
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Get comprehensive claim details (Public)',
    description:
      'Retrieves all data related to a claim including claim info, items with evidence/valuations/evaluations, conversations with messages, and timeline entries. This endpoint provides a complete view of the claim. This is a public endpoint and does not require authentication.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimId',
    example: 'PHX-2024-001',
    description: 'Unique claim identifier',
  })
  @ApiResponse({
    status: 200,
    type: ClaimDetailsDto,
    description: 'Complete claim details including all related data',
  })
  @ApiNotFoundResponse({ description: 'Claim with the specified ID not found' })
  @ApiUnauthorizedResponse({
    description: 'Tenant not specified. Provide X-Tenant-Id header.',
  })
  async getClaimDetails(
    @Param('claimId') claimId: string,
    @Request() req: any,
  ): Promise<ClaimDetailsDto> {
    return this.claimsService.getClaimDetails(req.tenant.slug, claimId);
  }

  @Get(':claimId')
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get claim by ID',
    description:
      'Retrieves a single claim by its unique identifier. The response includes all associated claim items from the claim_items table.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiParam({
    name: 'claimId',
    example: 'PHX-2024-001',
    description: 'Unique claim identifier',
  })
  @ApiResponse({
    status: 200,
    type: ClaimDto,
    description: 'Claim found and returned with all associated items',
  })
  @ApiNotFoundResponse({ description: 'Claim with the specified ID not found' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async getClaim(@Param('claimId') claimId: string, @Request() req: any): Promise<ClaimDto | null> {
    return this.claimsService.getClaim(req.tenant.slug, claimId);
  }

  @Post('extract-email')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Extract claim details from email content',
    description:
      'Sends the email content to the ClaimExtractorAgent API to extract structured claim information including claimant details, items, incident information, and policy details.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    type: ExtractEmailResponseDto,
    description: 'Email details extracted successfully',
  })
  @ApiBadRequestResponse({ description: 'Invalid email content or missing required fields' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async extractEmail(
    @Body() dto: ExtractEmailDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ExtractEmailResponseDto> {
    return this.claimsService.extractEmailDetails(req.tenant.slug, dto, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Post('summarize')
  @HttpCode(HttpStatus.OK)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Summarize claim session',
    description:
      'Generates a human-readable summary of the conversation with Sophie, evidence uploaded during the session, evidence analysis results, and outstanding next steps. This endpoint should be called when the 11labs agent has completed communication and the session has ended.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiBody({
    type: SummarizeClaimDto,
    description: 'Claim and optional conversation ID to summarize',
  })
  @ApiResponse({
    status: 200,
    type: SummarizeClaimResponseDto,
    description: 'Claim session summarized successfully',
  })
  @ApiBadRequestResponse({ description: 'Invalid request data or missing required fields' })
  @ApiNotFoundResponse({ description: 'Claim or conversation not found' })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async summarizeClaim(
    @Body() dto: SummarizeClaimDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<SummarizeClaimResponseDto> {
    return this.claimsService.summarizeClaim(req.tenant.slug, dto, {
      ...context,
      userId: req.user?.id,
    });
  }

  @Post('items/evaluations')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(TenantGuard, KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Create item evaluation',
    description:
      'Creates an evaluation record for a claim item based on AI analysis results. Stores the evaluation criteria and determines the evaluation status based on ownership, valuation, and authenticity assessments.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiBody({
    type: CreateItemEvaluationDto,
    description: 'Evaluation data including claim item ID and analysis criteria',
  })
  @ApiResponse({
    status: 201,
    type: ItemEvaluationDto,
    description: 'Item evaluation created successfully',
  })
  @ApiBadRequestResponse({
    description: 'Invalid request data or missing required fields',
  })
  @ApiNotFoundResponse({
    description: 'Claim item not found',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async createItemEvaluation(
    @Body() dto: CreateItemEvaluationDto,
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ItemEvaluationDto> {
    return this.claimsService.createItemEvaluation(req.tenant.slug, dto, {
      ...context,
      userId: req.user?.id,
    });
  }
}
