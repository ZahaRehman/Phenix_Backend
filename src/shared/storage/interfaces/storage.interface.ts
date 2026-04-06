export interface UploadFileOptions {
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface UploadResult {
  gcsUrl: string;
  fileName: string;
  size: number;
}

export interface IStorageService {
  uploadFile(
    bucketName: string,
    filePath: string,
    fileBuffer: Buffer,
    options?: UploadFileOptions,
  ): Promise<UploadResult>;

  generateSignedUrl(
    bucketName: string,
    fileName: string,
    expiresInSeconds?: number,
  ): Promise<string>;

  deleteFile(bucketName: string, fileName: string): Promise<void>;
}
