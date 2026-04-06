import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ElevenLabsConnectionDto {
  @ApiProperty({
    example: 'https://api.elevenlabs.io/v1/convai/conversation',
    description: 'ElevenLabs API endpoint URL',
  })
  endpoint: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Signed token for frontend to authenticate with ElevenLabs',
  })
  token: string;

  @ApiProperty({
    example: 'sk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    description:
      'ElevenLabs API key for frontend authentication. Token expires in 30 minutes (1800 seconds) by default.',
  })
  apiKey: string;

  @ApiPropertyOptional({
    example: 3600,
    description: 'Token expiration time in seconds',
  })
  expiresIn?: number;

  @ApiPropertyOptional({
    example: '2024-01-15T11:00:00Z',
    description: 'Token expiration timestamp',
  })
  expiresAt?: string;

  @ApiPropertyOptional({
    example: 'wss://api.elevenlabs.io/v1/convai/conversation',
    description: 'WebSocket URL for real-time connection',
  })
  websocketUrl?: string;
}
