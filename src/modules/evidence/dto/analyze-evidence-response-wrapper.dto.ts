import { ApiProperty } from '@nestjs/swagger';
import { EvidenceDto } from './evidence.dto';
import { AnalyzeEvidenceResponseDto } from './analyze-evidence-response.dto';

export class AnalyzeEvidenceResponseWrapperDto {
  @ApiProperty({
    type: EvidenceDto,
    description: 'Updated evidence record with analysis results',
  })
  evidence: EvidenceDto;

  @ApiProperty({
    type: AnalyzeEvidenceResponseDto,
    description: 'Detailed analysis results from the Evidence Analysis service',
  })
  analysis: AnalyzeEvidenceResponseDto;
}
