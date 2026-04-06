import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Storage } from '@google-cloud/storage';
import * as fs from 'fs';
import { IStorageService, UploadFileOptions, UploadResult } from './interfaces/storage.interface';

@Injectable()
export class GcsStorageService implements IStorageService {
  private readonly logger = new Logger(GcsStorageService.name);
  private readonly storage: Storage;

  constructor(private readonly configService: ConfigService) {
    const projectId = this.configService.get<string>('GCP_PROJECT_ID');
    // GCS Storage uses GCP_SERVICE_ACCOUNT_JSON specifically for file/image uploads
    const credentialsJson =
      this.configService.get<string>('GCP_SERVICE_ACCOUNT_JSON') ||
      process.env.GCP_SERVICE_ACCOUNT_JSON;
    const keyFilename = this.configService.get<string>('GOOGLE_APPLICATION_CREDENTIALS');

    // Validate credentials file path if provided
    if (keyFilename) {
      try {
        const stats = fs.statSync(keyFilename);
        if (stats.isDirectory()) {
          throw new Error(
            `GOOGLE_APPLICATION_CREDENTIALS points to a directory, not a file: ${keyFilename}. Please provide a file path to a JSON credentials file.`,
          );
        }
        this.logger.debug('Credentials file path validated', {
          keyFilename,
          isFile: stats.isFile(),
        });
      } catch (error) {
        if (error instanceof Error && error.message.includes('directory')) {
          this.logger.error('Invalid credentials path - directory instead of file', {
            keyFilename,
            error: error.message,
          });
          throw error; // Re-throw our custom error
        } else if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          this.logger.warn('Credentials file not found (will use ADC if available)', {
            keyFilename,
          });
        } else {
          // Other errors (permissions, etc.) will be caught by GCS SDK initialization
          this.logger.debug('Error checking credentials file path', {
            keyFilename,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    let credentials: any = undefined;
    if (credentialsJson) {
      try {
        credentials = JSON.parse(credentialsJson);
        this.logger.log('GCS credentials loaded from GCP_SERVICE_ACCOUNT_JSON', {
          hasProjectId: !!credentials.project_id,
        });
      } catch (error) {
        this.logger.error('Failed to parse GCP_SERVICE_ACCOUNT_JSON', {
          error: error instanceof Error ? error.message : String(error),
          credentialsLength: credentialsJson?.length || 0,
        });
        throw new Error(
          'Invalid GCP_SERVICE_ACCOUNT_JSON format. Please check GCP_SERVICE_ACCOUNT_JSON environment variable.',
        );
      }
    } else {
      this.logger.warn(
        'GCP_SERVICE_ACCOUNT_JSON not found. Using Application Default Credentials (ADC) for GCS.',
        {
          hasKeyFilename: !!keyFilename,
          hasProjectId: !!projectId,
        },
      );
    }

    try {
      this.storage = new Storage({
        projectId,
        credentials: credentials || undefined,
        keyFilename: credentials ? undefined : keyFilename || undefined,
      });
      this.logger.log('GCS Storage client initialized', {
        projectId: projectId || 'not set',
        hasCredentials: !!credentials,
        hasKeyFilename: !!keyFilename && !credentials,
      });
    } catch (error) {
      this.logger.error('Failed to initialize GCS Storage client', {
        error: error instanceof Error ? error.message : String(error),
        projectId,
        hasCredentials: !!credentials,
      });
      throw new Error(
        `Failed to initialize GCS Storage: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async uploadFile(
    bucketName: string,
    filePath: string,
    fileBuffer: Buffer,
    options?: UploadFileOptions,
  ): Promise<UploadResult> {
    // Validate fileBuffer before use
    if (!fileBuffer) {
      throw new BadRequestException('File buffer is required');
    }
    if (!(fileBuffer instanceof Buffer)) {
      throw new BadRequestException(
        `File buffer must be a Buffer instance, got ${typeof fileBuffer}`,
      );
    }
    if (fileBuffer.length === 0) {
      throw new BadRequestException('File buffer is empty');
    }

    this.logger.debug('File buffer validation passed', {
      bufferType: typeof fileBuffer,
      isBuffer: fileBuffer instanceof Buffer,
      bufferLength: fileBuffer.length,
      filePath,
    });

    try {
      const bucket = this.storage.bucket(bucketName);
      const file = bucket.file(filePath);

      const fileSize = fileBuffer.length;
      const useResumable = fileSize > 5 * 1024 * 1024;

      const uploadOptions: any = {
        metadata: {
          contentType: options?.contentType || 'application/octet-stream',
          metadata: options?.metadata || {},
        },
      };

      if (useResumable) {
        uploadOptions.resumable = true;
        uploadOptions.validation = 'crc32c';
        this.logger.debug('Using resumable upload for large file', {
          bucketName,
          filePath,
          size: fileSize,
        });
      }

      await file.save(fileBuffer, uploadOptions);

      const gcsUrl = `gs://${bucketName}/${filePath}`;

      this.logger.debug('File uploaded to GCS', {
        bucketName,
        filePath,
        size: fileSize,
        resumable: useResumable,
      });

      return {
        gcsUrl,
        fileName: filePath,
        size: fileSize,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorDetails: any = {
        bucketName,
        filePath,
        fileSize: fileBuffer.length,
        error: errorMessage,
      };

      // Add more context for common errors
      if (errorMessage.includes('EISDIR')) {
        const keyFilename = this.configService.get<string>('GOOGLE_APPLICATION_CREDENTIALS');
        errorDetails.suggestion =
          'GOOGLE_APPLICATION_CREDENTIALS path appears to be a directory. Please ensure it points to a JSON file, not a directory. ' +
          `Current path: ${keyFilename || 'not set'}`;
        errorDetails.credentialsPath = keyFilename;
      } else if (errorMessage.includes('permission') || errorMessage.includes('Access denied')) {
        errorDetails.suggestion =
          'Check that the service account has Storage Object Creator and Storage Object Viewer roles';
      } else if (errorMessage.includes('not found') || errorMessage.includes('does not exist')) {
        errorDetails.suggestion = 'Verify that the bucket exists and the bucket name is correct';
      } else if (errorMessage.includes('credentials') || errorMessage.includes('authentication')) {
        errorDetails.suggestion =
          'Check GCP_SERVICE_ACCOUNT_JSON environment variable and service account permissions';
      }

      this.logger.error('Failed to upload file to GCS', errorDetails);

      // Wrap error with more context
      const enhancedError = new Error(
        `GCS upload failed: ${errorMessage}${errorDetails.suggestion ? ` - ${errorDetails.suggestion}` : ''}`,
      );
      (enhancedError as any).originalError = error;
      throw enhancedError;
    }
  }

  async generateSignedUrl(
    bucketName: string,
    fileName: string,
    expiresInSeconds: number = 3600,
  ): Promise<string> {
    try {
      const bucket = this.storage.bucket(bucketName);
      const file = bucket.file(fileName);

      const [signedUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + expiresInSeconds * 1000,
      });

      this.logger.debug('Generated signed URL', {
        bucketName,
        fileName,
        expiresInSeconds,
      });

      return signedUrl;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error('Failed to generate signed URL', {
        bucketName,
        fileName,
        expiresInSeconds,
        error: errorMessage,
      });

      // Wrap error with more context
      const enhancedError = new Error(
        `Failed to generate signed URL for ${fileName}: ${errorMessage}`,
      );
      (enhancedError as any).originalError = error;
      throw enhancedError;
    }
  }

  async deleteFile(bucketName: string, fileName: string): Promise<void> {
    try {
      const bucket = this.storage.bucket(bucketName);
      const file = bucket.file(fileName);

      await file.delete();

      this.logger.debug('File deleted from GCS', {
        bucketName,
        fileName,
      });
    } catch (error) {
      this.logger.error('Failed to delete file from GCS', {
        bucketName,
        fileName,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
