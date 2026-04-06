import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TenantGuard } from './tenant.guard';
import { AuthModule } from '@modules/auth/auth.module';
import { TenantModule } from '@modules/tenant/tenant.module';
import { TenantAuthorizationGuard } from './tenant-authorization.guard';
import { KeycloakAuthGuard } from './keycloak-auth.guard';
import keycloakConfig from '@modules/auth/keycloak/config/keycloak.config';

@Global()
@Module({
  imports: [AuthModule, TenantModule, ConfigModule.forFeature(keycloakConfig)],
  providers: [TenantGuard, TenantAuthorizationGuard, KeycloakAuthGuard],
  exports: [TenantGuard, TenantAuthorizationGuard, KeycloakAuthGuard],
})
export class GuardsModule {}
