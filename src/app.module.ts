import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
// Removed TypeORM root config; Prisma is primary ORM
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EventsModule } from './shared/events/events.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClaimsModule } from './modules/claims/claims.module';
import { MemoryModule } from './modules/memory/memory.module';
import { EvidenceModule } from './modules/evidence/evidence.module';
import { UploadModule } from './modules/upload/upload.module';
import { ElevenLabsModule } from './modules/elevenlabs/elevenlabs.module';
import { GuardsModule } from './shared/guards/guards.module';
import { KeycloakAuthModule } from './shared/auth/keycloak.module';
import { AuditModule } from './shared/audit/audit.module';
import { EmailModule } from './shared/email/email.module';
import { CorrelationIdInterceptor } from './shared/interceptors/correlation-id.interceptor';
import { LoggingInterceptor } from './shared/interceptors/logging.interceptor';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Database: Prisma is used via PrismaService and PrismaTenantClientFactory

    // Event system (includes EventEmitter2 + Redis Streams adapter)
    EventsModule,

    // Audit logging (global)
    AuditModule,

    // Email service (global)
    EmailModule,

    // Tenant resolution and multi-tenancy support
    TenantModule,

    // Database utilities provided via PrismaService/Factory (no TypeORM)

    // Guards (Authentication & Authorization)
    GuardsModule,

    // Keycloak (SSO)
    KeycloakAuthModule,

    // Feature modules
    AuthModule,
    ClaimsModule,
    MemoryModule,
    EvidenceModule,
    UploadModule,
    ElevenLabsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Global interceptors
    {
      provide: APP_INTERCEPTOR,
      useClass: CorrelationIdInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
  ],
})
export class AppModule {}
