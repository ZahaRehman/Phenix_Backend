import { Injectable, Logger, BadRequestException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IStorageService } from '@shared/storage/interfaces/storage.interface';
import { MulterFile } from '@shared/types/multer.types';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly bucketName: string;
  private readonly signedUrlExpirationSeconds: number;

  constructor(
    @Inject('IStorageService')
    private readonly storageService: IStorageService,
    private readonly configService: ConfigService,
  ) {
    this.bucketName = this.configService.get<string>('GCS_BUCKET_NAME') || 'phenix-insurance';
    this.signedUrlExpirationSeconds =
      this.configService.get<number>('GCS_SIGNED_URL_EXPIRATION_SECONDS') || 3600;
  }

  async uploadFile(file: MulterFile): Promise<{
    url: string;
    gcsUrl: string;
    fileName: string;
    size: number;
  }> {
    // Comprehensive file validation
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (!file.buffer || !(file.buffer instanceof Buffer)) {
      this.logger.error('Invalid file buffer', {
        hasBuffer: !!file.buffer,
        bufferType: file.buffer ? typeof file.buffer : 'undefined',
        isBuffer: file.buffer instanceof Buffer,
        originalName: file.originalname,
      });
      throw new BadRequestException(
        `File buffer must be a Buffer instance. Got ${file.buffer ? typeof file.buffer : 'undefined'}`,
      );
    }
    if (file.buffer.length === 0) {
      throw new BadRequestException('File buffer is empty');
    }
    if (file.size === 0) {
      throw new BadRequestException('File size is zero');
    }

    this.logger.debug('File validation passed', {
      originalName: file.originalname,
      size: file.size,
      bufferLength: file.buffer.length,
      mimetype: file.mimetype,
    });

    // Generate unique file path
    const timestamp = Date.now();
    const fileExtension = file.originalname.split('.').pop() || 'bin';
    const sanitizedFileName = `${timestamp}-${uuidv4()}.${fileExtension}`;
    const gcsPath = `uploads/${sanitizedFileName}`;

    this.logger.log('Uploading file to GCS', {
      fileName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
      gcsPath,
    });

    try {
      // Upload to GCS
      const uploadResult = await this.storageService.uploadFile(
        this.bucketName,
        gcsPath,
        file.buffer,
        {
          contentType: file.mimetype,
          metadata: {
            originalName: file.originalname,
            uploadedAt: new Date().toISOString(),
          },
        },
      );

      // Generate signed URL
      const signedUrl = await this.storageService.generateSignedUrl(
        this.bucketName,
        gcsPath,
        this.signedUrlExpirationSeconds,
      );

      this.logger.log('File uploaded successfully', {
        gcsPath,
        size: uploadResult.size,
      });

      return {
        url: signedUrl,
        gcsUrl: uploadResult.gcsUrl,
        fileName: uploadResult.fileName,
        size: uploadResult.size,
      };
    } catch (error) {
      this.logger.error('Failed to upload file', {
        error: error instanceof Error ? error.message : String(error),
        gcsPath,
      });
      throw new BadRequestException(
        `Failed to upload file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
