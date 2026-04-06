import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClaimLinksPrismaRepository } from '../repositories/claim-links.prisma.repository';
import { DemoAccessNotes } from '../types/demo-access.types';

@Injectable()
export class DemoLinkService {
  constructor(
    private readonly configService: ConfigService,
    private readonly claimLinksRepository: ClaimLinksPrismaRepository,
  ) {}

  async createDemoLink(
    tenantSlug: string,
    claimId: string,
    email: string,
    keycloakUserId: string,
  ): Promise<void> {
    try {
      const expiresIn = this.configService.get<string>('DEMO_LINK_TOKEN_EXPIRY', '7d');
      const expiresAt = this.calculateExpiration(expiresIn);

      const notes: DemoAccessNotes = {
        keycloakUserId,
      };

      await this.claimLinksRepository.create(tenantSlug, {
        claimId,
        email,
        expiresAt,
        notes: JSON.stringify(notes),
      });
    } catch (error) {
      throw new Error(
        `Failed to create demo link: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private calculateExpiration(expiresIn: string): Date {
    const now = new Date();
    const match = expiresIn.match(/^(\d+)([dhms])$/);
    if (!match) {
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    const multipliers: Record<string, number> = {
      d: 24 * 60 * 60 * 1000,
      h: 60 * 60 * 1000,
      m: 60 * 1000,
      s: 1000,
    };

    return new Date(now.getTime() + value * (multipliers[unit] || multipliers.d));
  }
}
