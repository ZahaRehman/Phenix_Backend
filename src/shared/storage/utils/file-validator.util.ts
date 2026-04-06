import { BadRequestException } from '@nestjs/common';

interface FileSignature {
  mimeType: string;
  signatures: number[][];
  offset?: number;
}

const FILE_SIGNATURES: Record<string, FileSignature> = {
  'image/jpeg': {
    mimeType: 'image/jpeg',
    signatures: [[0xff, 0xd8, 0xff]],
  },
  'image/png': {
    mimeType: 'image/png',
    signatures: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  },
  'image/webp': {
    mimeType: 'image/webp',
    signatures: [
      [0x52, 0x49, 0x46, 0x46], // RIFF
    ],
    offset: 8, // WEBP signature is at offset 8
  },
  'application/pdf': {
    mimeType: 'application/pdf',
    signatures: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  },
  'application/msword': {
    mimeType: 'application/msword',
    signatures: [
      [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], // OLE2 (DOC)
    ],
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    signatures: [
      [0x50, 0x4b, 0x03, 0x04], // ZIP signature (DOCX is a ZIP file)
    ],
  },
  'video/mp4': {
    mimeType: 'video/mp4',
    signatures: [
      [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // ftyp box
      [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], // ftyp box variant
    ],
  },
  'video/quicktime': {
    mimeType: 'video/quicktime',
    signatures: [
      [0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74], // QuickTime
    ],
  },
  'video/x-msvideo': {
    mimeType: 'video/x-msvideo',
    signatures: [[0x52, 0x49, 0x46, 0x46]], // RIFF (AVI)
  },
};

function matchesSignature(buffer: Buffer, signature: number[], offset: number = 0): boolean {
  if (buffer.length < offset + signature.length) {
    return false;
  }

  for (let i = 0; i < signature.length; i++) {
    if (buffer[offset + i] !== signature[i]) {
      return false;
    }
  }

  return true;
}

function validateWebP(buffer: Buffer): boolean {
  if (buffer.length < 12) {
    return false;
  }

  const riffSignature = [0x52, 0x49, 0x46, 0x46];
  const webpSignature = [0x57, 0x45, 0x42, 0x50];

  if (!matchesSignature(buffer, riffSignature, 0)) {
    return false;
  }

  return matchesSignature(buffer, webpSignature, 8);
}

export function validateFileContent(buffer: Buffer, expectedMimeType: string): void {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestException('File buffer is empty');
  }

  const fileSignature = FILE_SIGNATURES[expectedMimeType];
  if (!fileSignature) {
    throw new BadRequestException(
      `File content validation not supported for MIME type: ${expectedMimeType}`,
    );
  }

  let isValid = false;

  if (expectedMimeType === 'image/webp') {
    isValid = validateWebP(buffer);
  } else {
    for (const signature of fileSignature.signatures) {
      const offset = fileSignature.offset || 0;
      if (matchesSignature(buffer, signature, offset)) {
        isValid = true;
        break;
      }
    }
  }

  if (!isValid) {
    throw new BadRequestException(
      `File content does not match expected MIME type: ${expectedMimeType}. The file may be corrupted or have an incorrect extension.`,
    );
  }
}
