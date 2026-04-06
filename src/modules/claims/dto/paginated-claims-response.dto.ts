import { ApiProperty } from '@nestjs/swagger';
import { ClaimDto } from './claim.dto';

class PaginationMetaDto {
  @ApiProperty({
    example: 1,
    description: 'Current page number (1-indexed)',
    minimum: 1,
  })
  page: number;

  @ApiProperty({
    example: 20,
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
  })
  limit: number;

  @ApiProperty({
    example: 50,
    description: 'Total number of claims matching the filters (across all pages)',
    minimum: 0,
  })
  total: number;

  @ApiProperty({
    example: 3,
    description: 'Total number of pages available based on total and limit',
    minimum: 0,
  })
  totalPages: number;

  @ApiProperty({
    example: true,
    description: 'Indicates if there are more pages available after the current page',
  })
  hasNext: boolean;

  @ApiProperty({
    example: false,
    description: 'Indicates if there are pages available before the current page',
  })
  hasPrevious: boolean;
}

export class PaginatedClaimsResponseDto {
  @ApiProperty({
    type: [ClaimDto],
    description:
      'Array of claim objects. Each claim includes its associated items from the claim_items table.',
    example: [
      {
        id: 1,
        claimId: 'PHX-2024-001',
        userId: '880e8400-e29b-41d4-a716-446655440001',
        claimantName: 'John Doe',
        claimantEmail: 'john@example.com',
        insurerName: 'ABC Insurance',
        policyNumber: 'POL-12345',
        items: [
          {
            id: 1,
            itemNumber: 1,
            category: 'electronics',
            description: 'Samsung 55" 4K Smart TV',
            estimatedValue: 1299.99,
            status: 'pending',
            notes: null,
            createdAt: '2024-01-15T10:00:00Z',
            updatedAt: null,
          },
        ],
        status: 'ongoing',
        summary: 'Home contents claim for fire damage',
        isDemo: false,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: null,
      },
    ],
  })
  data: ClaimDto[];

  @ApiProperty({
    type: PaginationMetaDto,
    description: 'Pagination metadata',
  })
  meta: PaginationMetaDto;
}
