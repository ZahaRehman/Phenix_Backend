import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const multer = require('multer');
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { MulterFile } from '@shared/types/multer.types';
import { UploadService } from './upload.service';

@ApiTags('upload')
@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Upload a file to Google Cloud Storage',
    description:
      'Simple endpoint to upload any file/image to GCS and get back a signed URL. No authentication required.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'File or image to upload',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'File uploaded successfully',
    schema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Signed URL to access the uploaded file',
          example: 'https://storage.googleapis.com/bucket/path/to/file.jpg?X-Goog-Algorithm=...',
        },
        gcsUrl: {
          type: 'string',
          description: 'GCS URI (gs://bucket/path)',
          example: 'gs://phenix-insurance/uploads/1234567890-abc123.jpg',
        },
        fileName: {
          type: 'string',
          description: 'File path in GCS',
          example: 'uploads/1234567890-abc123.jpg',
        },
        size: {
          type: 'number',
          description: 'File size in bytes',
          example: 102400,
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'No file provided or invalid file',
  })
  async uploadFile(@UploadedFile() file: MulterFile) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    return this.uploadService.uploadFile(file);
  }
}
