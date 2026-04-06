import type { UserRecord } from '../repositories/users.prisma.repository';
import type { RolesPrismaRepository } from '../repositories/roles.prisma.repository';
import { UserResponseDto } from '../dto/user-response.dto';

export class UserMapper {
  static async toDto(
    user: UserRecord,
    tenantSlug?: string,
    rolesRepository?: RolesPrismaRepository,
  ): Promise<UserResponseDto>;
  static toDto(
    user: UserRecord,
    tenantSlug?: string,
    rolesRepository?: RolesPrismaRepository,
  ): UserResponseDto | Promise<UserResponseDto> {
    // If rolesRepository is provided, fetch roles asynchronously
    if (tenantSlug && rolesRepository) {
      return rolesRepository.getUserRoles(tenantSlug, user.id).then((roles) => ({
        id: user.id,
        email: user.email,
        metadata: user.metadata || {},
        roles: roles.map((r) => r.name),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt || user.createdAt,
      }));
    }

    // Fallback: return with default role
    return {
      id: user.id,
      email: user.email,
      metadata: user.metadata || {},
      roles: ['user'], // Default role
      createdAt: user.createdAt,
      updatedAt: user.updatedAt || user.createdAt,
    };
  }

  static async toDtoArray(
    users: UserRecord[],
    tenantSlug?: string,
    rolesRepository?: RolesPrismaRepository,
  ): Promise<UserResponseDto[]> {
    if (tenantSlug && rolesRepository) {
      // Fetch roles for all users in parallel
      const userDtos = await Promise.all(
        users.map((user) => this.toDto(user, tenantSlug, rolesRepository)),
      );
      return userDtos;
    }

    // Fallback: return with default roles (synchronous)
    return users.map((user) => ({
      id: user.id,
      email: user.email,
      metadata: user.metadata || {},
      roles: ['user'], // Default role
      createdAt: user.createdAt,
      updatedAt: user.updatedAt || user.createdAt,
    }));
  }
}
