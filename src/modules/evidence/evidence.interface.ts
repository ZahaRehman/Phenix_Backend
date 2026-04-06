import { RequestContext } from '@shared/decorators/request-context.decorator';
import { MulterFile } from '@shared/types/multer.types';
import { CreateEvidenceDto, EvidenceDto, AnalyzeEvidenceResponseDto } from './dto';

export interface IEvidenceService {
  uploadEvidence(
    tenantSlug: string,
    file: MulterFile,
    dto: CreateEvidenceDto,
    context: RequestContext,
  ): Promise<EvidenceDto>;

  getEvidence(tenantSlug: string, id: number): Promise<EvidenceDto | null>;

  getEvidenceByClaimItem(tenantSlug: string, claimItemId: number): Promise<EvidenceDto[]>;

  regenerateSignedUrl(tenantSlug: string, id: number): Promise<EvidenceDto>;

  analyzeEvidence(
    tenantSlug: string,
    evidenceId: number,
    context: RequestContext,
  ): Promise<{ evidence: EvidenceDto; analysis: AnalyzeEvidenceResponseDto }>;
}
