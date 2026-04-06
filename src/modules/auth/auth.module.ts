import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersModule } from '@modules/users/users.module';
import { BcryptPasswordHasher } from './providers/bcrypt-password-hasher.service';
import { SessionsPrismaRepository } from './repositories/sessions.prisma.repository';
import { KeycloakModule } from './keycloak/keycloak.module';
import authConfig from './config/auth.config';

@Module({
  imports: [
    // Import UsersModule to access IUsersService
    UsersModule,
    // Import KeycloakModule for Keycloak integration
    KeycloakModule,
    // JWT Module configuration (kept for backward compatibility if needed)
    JwtModule.registerAsync({
      imports: [ConfigModule.forFeature(authConfig)],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const authConf = configService.get('auth');
        return {
          secret: authConf.secret,
          signOptions: {
            expiresIn: authConf.accessTokenExpiry,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    {
      provide: 'IAuthService',
      useClass: AuthService,
    },
    // Password hasher provider
    BcryptPasswordHasher,
    {
      provide: 'PasswordHasher',
      useClass: BcryptPasswordHasher,
    },
    // Sessions repository (Prisma)
    SessionsPrismaRepository,
  ],
  exports: [
    'IAuthService',
    'PasswordHasher', // Export for potential reuse in other modules
    JwtModule, // Export JwtModule so JwtAuthGuard can use JwtService
  ],
})
export class AuthModule {}
