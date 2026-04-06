import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KeycloakService } from './keycloak.service';
import { KeycloakSyncService } from './keycloak-sync.service';
import { TenantAccessService } from './tenant-access.service';
import keycloakConfig from './config/keycloak.config';
import { UsersModule } from '@modules/users/users.module';
import { TenantModule } from '@modules/tenant/tenant.module';

@Module({
  imports: [ConfigModule.forFeature(keycloakConfig), UsersModule, TenantModule],
  providers: [
    KeycloakService,
    KeycloakSyncService,
    TenantAccessService,
    {
      provide: 'IKeycloakService',
      useClass: KeycloakService,
    },
    {
      provide: 'IKeycloakSyncService',
      useClass: KeycloakSyncService,
    },
    {
      provide: 'ITenantAccessService',
      useClass: TenantAccessService,
    },
  ],
  exports: ['IKeycloakService', 'IKeycloakSyncService', 'ITenantAccessService'],
})
export class KeycloakModule {}
