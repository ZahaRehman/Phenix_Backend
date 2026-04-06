import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ElevenLabsService } from './elevenlabs.service';
import { ElevenLabsController } from './elevenlabs.controller';
import { TenantModule } from '@modules/tenant/tenant.module';

@Module({
  imports: [ConfigModule, TenantModule],
  providers: [ElevenLabsService],
  controllers: [ElevenLabsController],
  exports: [ElevenLabsService],
})
export class ElevenLabsModule {}
