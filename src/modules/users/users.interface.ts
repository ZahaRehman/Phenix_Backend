import { UserResponseDto, CreateUserDto } from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import type { UserRecord } from './repositories/users.prisma.repository';

export interface IUsersService {
  createUser(
    tenantId: string,
    dto: CreateUserDto,
    context: RequestContext,
  ): Promise<UserResponseDto>;

  findByEmail(tenantId: string, email: string): Promise<UserResponseDto | null>;

  findEntityByEmail(tenantId: string, email: string): Promise<UserRecord | null>;

  findById(tenantId: string, userId: string): Promise<UserResponseDto | null>;

  emailExists(tenantId: string, email: string): Promise<boolean>;
}
