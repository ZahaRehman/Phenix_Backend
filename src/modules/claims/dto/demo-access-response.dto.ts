import { ApiProperty } from '@nestjs/swagger';

export class DemoAccessResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Keycloak access token',
  })
  accessToken: string;

  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Keycloak refresh token',
  })
  refreshToken: string;

  @ApiProperty({
    example: 'PHX-2024-001',
    description: 'Claim ID',
  })
  claimId: string;

  @ApiProperty({
    example: false,
    description:
      'Indicates if this is a preview access (demo link already used). When true, the link was previously used but access is still granted.',
    required: false,
  })
  preview?: boolean;

  @ApiProperty({
    description: 'User information',
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'john@example.com',
      keycloakId: 'keycloak-user-id',
      firstName: 'John',
      lastName: 'Doe',
    },
  })
  user: {
    id: string;
    email: string;
    keycloakId: string | null;
    firstName?: string | null;
    lastName?: string | null;
  };
}
