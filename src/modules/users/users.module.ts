import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersPrismaRepository } from './repositories/users.prisma.repository';
import { RolesPrismaRepository } from './repositories/roles.prisma.repository';
import { TenantModule } from '@modules/tenant/tenant.module';

@Module({
  imports: [TenantModule],
  providers: [
    UsersService,
    UsersPrismaRepository,
    RolesPrismaRepository,
    {
      provide: 'IUsersService',
      useClass: UsersService,
    },
  ],
  exports: [
    'IUsersService',
    UsersPrismaRepository, // Export for KeycloakModule
    RolesPrismaRepository, // Export for role management
  ],
})
export class UsersModule {}
