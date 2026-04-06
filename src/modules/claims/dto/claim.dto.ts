import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ClaimItemResponseDto {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the claim item',
  })
  id: number;

  @ApiProperty({
    example: 1,
    description: 'Sequential item number within the claim (1, 2, 3, etc.)',
  })
  itemNumber: number;

  @ApiProperty({
    example: 'electronics',
    description: 'Category of the item (e.g., electronics, jewelry, furniture)',
  })
  category: string;

  @ApiProperty({
    example: 'Samsung 55" 4K Smart TV',
    description: 'Detailed description of the item',
  })
  description: string;

  @ApiPropertyOptional({
    example: 1299.99,
    description: 'Estimated value of the item in the claim currency',
  })
  estimatedValue?: number | null;

  @ApiProperty({
    example: 'pending',
    enum: ['pending', 'approved', 'rejected', 'under_review'],
    description: 'Current status of the item evaluation',
  })
  status: string;

  @ApiPropertyOptional({
    example: 'Item requires additional documentation',
    description: 'Additional notes or comments about the item',
  })
  notes?: string | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the item was created',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '2024-01-16T14:30:00Z',
    description: 'Timestamp when the item was last updated',
  })
  updatedAt?: Date | null;
}

export class ClaimDto {
  @ApiProperty({
    example: 1,
    description: 'Unique database identifier for the claim',
  })
  id: number;

  @ApiProperty({
    example: 'PHX-2024-001',
    description: 'Business identifier for the claim (format: PHX-YYYY-XXX or custom)',
  })
  claimId: string;

  @ApiPropertyOptional({
    example: '880e8400-e29b-41d4-a716-446655440001',
    description: 'UUID of the user who created the claim. Null if created anonymously.',
  })
  userId?: string | null;

  @ApiPropertyOptional({
    example: 'John Doe',
    description: 'Full name of the claimant',
  })
  claimantName?: string | null;

  @ApiPropertyOptional({
    example: 'john@example.com',
    description: 'Email address of the claimant',
  })
  claimantEmail?: string | null;

  @ApiPropertyOptional({
    example: 'ABC Insurance',
    description: 'Name of the insurance company',
  })
  insurerName?: string | null;

  @ApiPropertyOptional({
    example: 'POL-12345',
    description: 'Policy number associated with the claim',
  })
  policyNumber?: string | null;

  @ApiProperty({
    type: [ClaimItemResponseDto],
    description:
      'Array of items associated with this claim. Items are stored in the claim_items table and include category, description, estimated value, and evaluation status.',
    example: [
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
  })
  items: ClaimItemResponseDto[];

  @ApiProperty({
    example: 'ongoing',
    enum: ['ongoing', 'approved', 'rejected', 'pending', 'closed'],
    description:
      'Current status of the claim. Valid values: ongoing, approved, rejected, pending, closed.',
  })
  status: string;

  @ApiPropertyOptional({
    example: 'Home contents claim for fire damage',
    description: 'Summary or description of the claim',
  })
  summary?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Indicates if this is a demo/test claim',
  })
  isDemo?: boolean | null;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID of the most recent conversation associated with this claim',
  })
  conversationId?: string | null;

  @ApiPropertyOptional({
    example: 'active',
    enum: ['active', 'completed', 'abandoned'],
    description: 'Status of the most recent conversation associated with this claim',
  })
  conversationStatus?: string | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the claim was created',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '2024-01-16T14:30:00Z',
    description: 'Timestamp when the claim was last updated',
  })
  updatedAt?: Date | null;

  // Claim Details
  @ApiPropertyOptional()
  claimDescription?: string | null;

  @ApiPropertyOptional()
  numberOfClaimItems?: number | null;

  @ApiPropertyOptional()
  excess?: number | null;

  @ApiPropertyOptional()
  perItemLimit?: number | null;

  @ApiPropertyOptional()
  policyLimit?: number | null;

  @ApiPropertyOptional()
  delegatedAuthority?: boolean | null;

  // Insured Person
  @ApiPropertyOptional()
  insuredFirstName?: string | null;

  @ApiPropertyOptional()
  insuredLastName?: string | null;

  // Contact Person
  @ApiPropertyOptional()
  contactFirstName?: string | null;

  @ApiPropertyOptional()
  contactLastName?: string | null;

  @ApiPropertyOptional()
  relationshipToInsured?: string | null;

  @ApiPropertyOptional()
  contactEmail?: string | null;

  @ApiPropertyOptional()
  contactMobile?: string | null;

  @ApiPropertyOptional()
  contactHomePhone?: string | null;

  @ApiPropertyOptional()
  preferredContact?: string | null;

  @ApiPropertyOptional()
  brokerage?: string | null;
}
