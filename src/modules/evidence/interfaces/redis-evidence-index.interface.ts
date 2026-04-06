/**
 * Interface for evidence data stored in Redis
 */
export interface EvidenceRedisData {
  evidenceId: string;
  claimId: string;
  claimItemId: string;
  evidenceType: string;
  filePath: string | null;
  gcsUrl: string | null;
  signedUrl: string | null;
  signedUrlExpiresAt: string | null; // ISO string
  auditStatus: string;
  metadata: string; // JSON stringified
  createdAt: string; // ISO string
  tenantSlug: string;
  uploadedBy: string | null;
  fileSize: number;
  fileType: string;
}

/**
 * Interface for evidence index metadata
 */
export interface EvidenceIndexMetadata {
  evidenceId: string;
  claimId: string;
  claimItemId: string;
  uploadedAt: number; // timestamp
  tenantSlug: string;
}
