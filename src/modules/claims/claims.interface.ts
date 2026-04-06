import {
  CreateClaimDto,
  UpdateClaimDto,
  UpdateClaimStatusDto,
  ClaimDto,
  SummarizeClaimDto,
  SummarizeClaimResponseDto,
  CreateItemEvaluationDto,
  ItemEvaluationDto,
  SendClaimAccessEmailResponseDto,
} from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';

export interface IClaimsService {
  createClaim(tenantSlug: string, dto: CreateClaimDto, context: RequestContext): Promise<ClaimDto>;

  sendClaimAccessEmail(
    tenantSlug: string,
    claimId: string,
    context: RequestContext,
  ): Promise<SendClaimAccessEmailResponseDto>;

  updateClaim(
    tenantSlug: string,
    claimId: string,
    dto: UpdateClaimDto,
    context: RequestContext,
  ): Promise<ClaimDto>;

  updateClaimStatus(
    tenantSlug: string,
    claimId: string,
    dto: UpdateClaimStatusDto,
    context: RequestContext,
    tenantId?: string,
  ): Promise<ClaimDto>;

  getClaim(tenantSlug: string, claimId: string): Promise<ClaimDto | null>;

  getAllClaims(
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
  }>;

  summarizeClaim(
    tenantSlug: string,
    dto: SummarizeClaimDto,
    context: RequestContext,
  ): Promise<SummarizeClaimResponseDto>;

  createItemEvaluation(
    tenantSlug: string,
    dto: CreateItemEvaluationDto,
    context: RequestContext,
  ): Promise<ItemEvaluationDto>;
}
