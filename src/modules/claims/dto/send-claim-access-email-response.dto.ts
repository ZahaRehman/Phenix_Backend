import { ApiProperty } from '@nestjs/swagger';

export class SendClaimAccessEmailResponseDto {
  @ApiProperty({ example: 'PHX-2024-001' })
  claimId: string;

  @ApiProperty({ example: 'jane.doe@example.com' })
  email: string;

  @ApiProperty({ example: 'Access email sent successfully' })
  message: string;
}
