import { Injectable, ConflictException, Logger } from '@nestjs/common';
import { UsersPrismaRepository, UserRecord } from './repositories/users.prisma.repository';
import { RolesPrismaRepository } from './repositories/roles.prisma.repository';
import { IUsersService } from './users.interface';
import { CreateUserDto, UserResponseDto } from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { UserMapper } from './mappers/user.mapper';
// User entity removed; use Prisma record shape

@Injectable()
export class UsersService implements IUsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepository: UsersPrismaRepository,
    private readonly rolesRepository: RolesPrismaRepository,
  ) {}

  async createUser(
    tenantId: string,
    dto: CreateUserDto,
    context: RequestContext,
  ): Promise<UserResponseDto> {
    this.logger.debug('Creating user', {
      tenantId,
      email: dto.email,
      correlationId: context.correlationId,
    });

    // Check email uniqueness
    const emailExists = await this.usersRepository.emailExists(tenantId, dto.email);

    if (emailExists) {
      throw new ConflictException(
        `A user with email ${dto.email} already exists in this organization.`,
      );
    }

    // Normalize email
    const normalizedEmail = dto.email.toLowerCase().trim();

    // Create user
    const user = await this.usersRepository.create(tenantId, {
      email: normalizedEmail,
      passwordHash: dto.passwordHash ?? null, // Can be null if Keycloak handles passwords
      metadata: dto.metadata || {},
    });

    // Assign default role (user) if no role specified
    const defaultRoleName = dto.role || 'user';
    try {
      await this.rolesRepository.assignRoleToUserByName(tenantId, user.id, defaultRoleName);
      this.logger.debug('Default role assigned to user', {
        userId: user.id,
        role: defaultRoleName,
        tenantId,
      });
    } catch (error) {
      this.logger.warn('Failed to assign default role to user', {
        userId: user.id,
        role: defaultRoleName,
        tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Continue - role assignment is not critical for user creation
    }

    this.logger.log('User created successfully', {
      userId: user.id,
      tenantId,
      email: user.email,
      correlationId: context.correlationId,
    });

    return UserMapper.toDto(user, tenantId, this.rolesRepository);
  }

  async findByEmail(tenantId: string, email: string): Promise<UserResponseDto | null> {
    const user = await this.usersRepository.findByEmail(tenantId, email);

    if (!user) {
      return null;
    }

    return UserMapper.toDto(user, tenantId, this.rolesRepository);
  }

  async findEntityByEmail(tenantId: string, email: string): Promise<UserRecord | null> {
    return this.usersRepository.findByEmail(tenantId, email);
  }

  async findById(tenantId: string, userId: string): Promise<UserResponseDto | null> {
    const user = await this.usersRepository.findById(tenantId, userId);

    if (!user) {
      return null;
    }

    return UserMapper.toDto(user, tenantId, this.rolesRepository);
  }

  async emailExists(tenantId: string, email: string): Promise<boolean> {
    return this.usersRepository.emailExists(tenantId, email);
  }
}
