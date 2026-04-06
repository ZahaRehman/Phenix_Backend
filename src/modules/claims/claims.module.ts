import { Module, forwardRef } from '@nestjs/common';
import { ClaimsService } from './claims.service';
import { ClaimsPrismaRepository } from './repositories/claims.prisma.repository';
import { ClaimsController } from './claims.controller';
import { TenantModule } from '@modules/tenant/tenant.module';
import { AuditModule } from '@shared/audit/audit.module';
import { EmailModule } from '@shared/email/email.module';
import { KeycloakModule } from '@modules/auth/keycloak/keycloak.module';
import { AuthModule } from '@modules/auth/auth.module';
import { ClaimLinksPrismaRepository } from './repositories/claim-links.prisma.repository';
import { ClaimItemsPrismaRepository } from './repositories/claim-items.prisma.repository';
import { DemoAccessLogsPrismaRepository } from './repositories/demo-access-logs.prisma.repository';
import { DemoAccessService } from './services/demo-access.service';
import { DemoLinkService } from './services/demo-link.service';
import { DemoAccessValidationService } from './services/demo-access-validation.service';
import { PasswordEncryptionService } from './services/password-encryption.service';
import { EvidencePrismaRepository } from '@modules/evidence/repositories/evidence.prisma.repository';
import { ValuationsPrismaRepository } from './repositories/valuations.prisma.repository';
import { ItemEvaluationsPrismaRepository } from './repositories/item-evaluations.prisma.repository';
import { ConversationsPrismaRepository } from '@modules/memory/repositories/conversations.prisma.repository';
import { MemoryModule } from '@modules/memory/memory.module';
import { EvidenceModule } from '@modules/evidence/evidence.module';

@Module({
  imports: [
    TenantModule,
    AuditModule,
    EmailModule,
    KeycloakModule,
    AuthModule,
    forwardRef(() => MemoryModule),
    EvidenceModule,
  ],
  providers: [
    ClaimsService,
    ClaimsPrismaRepository,
    ClaimItemsPrismaRepository,
    ClaimLinksPrismaRepository,
    DemoAccessLogsPrismaRepository,
    DemoAccessService,
    DemoLinkService,
    DemoAccessValidationService,
    PasswordEncryptionService,
    EvidencePrismaRepository,
    ValuationsPrismaRepository,
    ItemEvaluationsPrismaRepository,
    ConversationsPrismaRepository,
    {
      provide: 'IClaimsService',
      useClass: ClaimsService,
    },
  ],
  controllers: [ClaimsController],
  exports: ['IClaimsService'],
})
export class ClaimsModule {}
