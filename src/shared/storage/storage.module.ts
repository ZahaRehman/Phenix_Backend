import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GcsStorageService } from './gcs-storage.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    GcsStorageService,
    {
      provide: 'IStorageService',
      useClass: GcsStorageService,
    },
  ],
  exports: [GcsStorageService, 'IStorageService'],
})
export class StorageModule {}
