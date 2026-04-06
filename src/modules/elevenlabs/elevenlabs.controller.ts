import { Controller, Get, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiHeader,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { KeycloakAuthGuard } from '@shared/guards/keycloak-auth.guard';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { ElevenLabsService } from './elevenlabs.service';
import { ElevenLabsConnectionDto } from './dto';

@ApiTags('elevenlabs')
@Controller('elevenlabs')
@UseGuards(TenantGuard, KeycloakAuthGuard)
@ApiBearerAuth('JWT-auth')
export class ElevenLabsController {
  constructor(private readonly elevenLabsService: ElevenLabsService) {}

  @Get('connection')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get ElevenLabs connection token',
    description:
      'Returns a signed token and connection information including API key that the frontend can use to connect to ElevenLabs Conversational AI. The token is temporary and expires after the configured time period.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    type: ElevenLabsConnectionDto,
    description: 'Connection token generated successfully',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid authentication token, or tenant not specified',
  })
  async getConnectionToken(
    @Request() req: any,
    @RequestContext() context: RequestContext,
  ): Promise<ElevenLabsConnectionDto> {
    return this.elevenLabsService.getConnectionToken({
      ...context,
      userId: req.user?.id,
    });
  }
}
