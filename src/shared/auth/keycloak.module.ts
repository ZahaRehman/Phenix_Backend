import { Module } from '@nestjs/common';
import { KeycloakConnectModule, ResourceGuard, RoleGuard } from 'nest-keycloak-connect';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ConfigModule,
    KeycloakConnectModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        authServerUrl: config.get<string>('KEYCLOAK_BASE_URL', 'http://localhost:8080'),
        realm: config.get<string>('KEYCLOAK_REALM', 'phenix'),
        clientId: config.get<string>('KEYCLOAK_CLIENT_ID', 'phenix-backend'),
        secret: config.get<string>('KEYCLOAK_CLIENT_SECRET', ''),
        cookieKey: 'kc-auth',
        bearerOnly: true,
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: ResourceGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
  ],
  exports: [KeycloakConnectModule],
})
export class KeycloakAuthModule {}
