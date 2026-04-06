import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ElevenLabsConnectionDto } from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class ElevenLabsService {
  private readonly logger = new Logger(ElevenLabsService.name);
  private readonly apiKey: string | undefined;
  private readonly tokenSecret: string;
  private readonly tokenExpirationSeconds: number;

  constructor(private readonly configService: ConfigService) {
    this.apiKey =
      this.configService.get<string>('ELEVENLABS_API_KEY') ||
      this.configService.get<string>('VITE_ELEVENLABS_API_KEY');
    this.tokenSecret =
      this.configService.get<string>('ELEVENLABS_TOKEN_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'default-secret-change-in-production';
    this.tokenExpirationSeconds =
      this.configService.get<number>('ELEVENLABS_TOKEN_EXPIRATION_SECONDS', 1800) || 1800;
  }

  async getConnectionToken(context: RequestContext): Promise<ElevenLabsConnectionDto> {
    if (!this.apiKey) {
      throw new InternalServerErrorException(
        'ElevenLabs API key is not configured. Please set ELEVENLABS_API_KEY environment variable.',
      );
    }

    try {
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + this.tokenExpirationSeconds);

      const tokenPayload = {
        userId: context.userId,
        correlationId: context.correlationId,
      };

      const token = jwt.sign(tokenPayload, this.tokenSecret, {
        expiresIn: this.tokenExpirationSeconds,
      });

      const endpoint = this.configService.get<string>(
        'ELEVENLABS_ENDPOINT',
        'https://api.elevenlabs.io/v1/convai/conversation',
      );

      const websocketUrl = this.configService.get<string>(
        'ELEVENLABS_WEBSOCKET_URL',
        'wss://api.elevenlabs.io/v1/convai/conversation',
      );

      this.logger.log('Generated ElevenLabs connection token', {
        userId: context.userId,
        correlationId: context.correlationId,
        expiresAt: expiresAt.toISOString(),
      });

      return {
        endpoint,
        token,
        apiKey: this.apiKey,
        expiresIn: this.tokenExpirationSeconds,
        expiresAt: expiresAt.toISOString(),
        websocketUrl,
      };
    } catch (error) {
      this.logger.error('Failed to generate ElevenLabs connection token', {
        error: error instanceof Error ? error.message : String(error),
        correlationId: context.correlationId,
      });
      throw new InternalServerErrorException('Failed to generate ElevenLabs connection token');
    }
  }
}
