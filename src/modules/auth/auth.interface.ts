import { RegisterDto, LoginDto, LoginResponseDto, RefreshTokenDto } from './dto';
import { UserResponseDto } from '@modules/users/dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';

export interface IAuthService {
  register(tenantSlug: string, dto: RegisterDto, context: RequestContext): Promise<UserResponseDto>;

  login(tenantSlug: string, dto: LoginDto, context: RequestContext): Promise<LoginResponseDto>;

  refreshToken(
    tenantSlug: string,
    dto: RefreshTokenDto,
    context: RequestContext,
  ): Promise<{ accessToken: string; refreshToken: string }>;

  logout(tenantSlug: string, refreshToken: string, context: RequestContext): Promise<void>;
}
