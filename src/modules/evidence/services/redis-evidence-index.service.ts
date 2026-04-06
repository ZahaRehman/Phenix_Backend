import { Injectable, Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { EvidenceRedisData } from '../interfaces/redis-evidence-index.interface';

@Injectable()
export class RedisEvidenceIndexService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisEvidenceIndexService.name);
  private readonly redis: Redis;
  private readonly evidenceTtlSeconds: number;

  private static readonly DEFAULT_TTL_SECONDS = 3600;

  constructor(
    @Inject('REDIS_CLIENT') private readonly redisClient: Redis | null,
    private readonly configService: ConfigService,
  ) {
    if (!redisClient) {
      this.logger.warn('Redis client not available. Evidence indexing will be disabled.');
      // Create a dummy Redis instance to prevent errors
      this.redis = new Redis({ lazyConnect: true, enableOfflineQueue: false });
    } else {
      this.redis = redisClient;
    }

    this.evidenceTtlSeconds =
      this.configService.get<number>(
        'REDIS_EVIDENCE_TTL_SECONDS',
        RedisEvidenceIndexService.DEFAULT_TTL_SECONDS,
      ) || RedisEvidenceIndexService.DEFAULT_TTL_SECONDS;
  }

  async onModuleInit(): Promise<void> {
    if (!this.redisClient) {
      this.logger.warn('Redis client not available. Evidence indexing disabled.');
      return;
    }

    try {
      await this.redis.ping();
      this.logger.log('Redis evidence index connection established');

      this.redis.on('error', (err) => {
        this.logger.error('Redis connection error', { error: err.message });
      });

      this.redis.on('connect', () => {
        this.logger.log('Redis evidence index reconnected');
      });
    } catch (error) {
      this.logger.error('Failed to initialize Redis evidence index', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis && this.redis.status !== 'end') {
      await this.redis.quit();
      this.logger.log('Redis evidence index connection closed');
    }
  }

  /**
   * Stores evidence data in Redis with proper indexing
   */
  async storeEvidence(data: EvidenceRedisData): Promise<void> {
    if (!this.redisClient) {
      this.logger.debug('Redis client not available, skipping evidence storage');
      return;
    }

    try {
      const evidenceKey = this.getEvidenceKey(data.evidenceId);
      const claimEvidenceSetKey = this.getClaimEvidenceSetKey(data.claimId);
      const claimItemEvidenceSetKey = this.getClaimItemEvidenceSetKey(
        data.claimId,
        data.claimItemId,
      );
      const tenantEvidenceSetKey = this.getTenantEvidenceSetKey(data.tenantSlug);

      // Use pipeline for atomic operations
      const pipeline = this.redis.pipeline();

      // Store evidence data as hash
      pipeline.hset(evidenceKey, {
        evidenceId: data.evidenceId,
        claimId: data.claimId,
        claimItemId: data.claimItemId,
        evidenceType: data.evidenceType,
        filePath: data.filePath || '',
        gcsUrl: data.gcsUrl || '',
        signedUrl: data.signedUrl || '',
        signedUrlExpiresAt: data.signedUrlExpiresAt || '',
        auditStatus: data.auditStatus,
        metadata: data.metadata,
        createdAt: data.createdAt,
        tenantSlug: data.tenantSlug,
        uploadedBy: data.uploadedBy || '',
        fileSize: data.fileSize.toString(),
        fileType: data.fileType,
      });

      // Add to index sets
      pipeline.sadd(claimEvidenceSetKey, data.evidenceId);
      pipeline.sadd(claimItemEvidenceSetKey, data.evidenceId);
      pipeline.sadd(tenantEvidenceSetKey, data.evidenceId);

      // Set TTL on all keys
      pipeline.expire(evidenceKey, this.evidenceTtlSeconds);
      pipeline.expire(claimEvidenceSetKey, this.evidenceTtlSeconds);
      pipeline.expire(claimItemEvidenceSetKey, this.evidenceTtlSeconds);
      pipeline.expire(tenantEvidenceSetKey, this.evidenceTtlSeconds);

      const results = await pipeline.exec();
      if (!results || results.some(([err]) => err)) {
        const errors = results?.filter(([err]) => err).map(([err]) => err) || [];
        throw new Error(`Failed to store evidence in Redis: ${errors.join(', ')}`);
      }

      this.logger.debug('Evidence stored in Redis', {
        evidenceId: data.evidenceId,
        claimId: data.claimId,
        claimItemId: data.claimItemId,
      });
    } catch (error) {
      this.logger.error('Failed to store evidence in Redis', {
        evidenceId: data.evidenceId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Don't throw - allow the main flow to continue even if Redis fails
    }
  }

  /**
   * Retrieves evidence data from Redis by evidence ID
   */
  async getEvidence(evidenceId: string): Promise<EvidenceRedisData | null> {
    if (!this.redisClient) {
      return null;
    }

    try {
      const evidenceKey = this.getEvidenceKey(evidenceId);
      const data = await this.redis.hgetall(evidenceKey);

      if (!data || Object.keys(data).length === 0) {
        return null;
      }

      return {
        evidenceId: data.evidenceId,
        claimId: data.claimId,
        claimItemId: data.claimItemId,
        evidenceType: data.evidenceType,
        filePath: data.filePath || null,
        gcsUrl: data.gcsUrl || null,
        signedUrl: data.signedUrl || null,
        signedUrlExpiresAt: data.signedUrlExpiresAt || null,
        auditStatus: data.auditStatus,
        metadata: data.metadata,
        createdAt: data.createdAt,
        tenantSlug: data.tenantSlug,
        uploadedBy: data.uploadedBy || null,
        fileSize: parseInt(data.fileSize, 10),
        fileType: data.fileType,
      };
    } catch (error) {
      this.logger.error('Failed to retrieve evidence from Redis', {
        evidenceId,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Gets all evidence IDs for a specific claim
   */
  async getEvidenceIdsByClaim(claimId: string): Promise<string[]> {
    if (!this.redisClient) {
      return [];
    }

    try {
      const claimEvidenceSetKey = this.getClaimEvidenceSetKey(claimId);
      const evidenceIds = await this.redis.smembers(claimEvidenceSetKey);
      return evidenceIds || [];
    } catch (error) {
      this.logger.error('Failed to get evidence IDs by claim', {
        claimId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  /**
   * Gets all evidence IDs for a specific claim item
   */
  async getEvidenceIdsByClaimItem(claimId: string, claimItemId: string): Promise<string[]> {
    if (!this.redisClient) {
      return [];
    }

    try {
      const claimItemEvidenceSetKey = this.getClaimItemEvidenceSetKey(claimId, claimItemId);
      const evidenceIds = await this.redis.smembers(claimItemEvidenceSetKey);
      return evidenceIds || [];
    } catch (error) {
      this.logger.error('Failed to get evidence IDs by claim item', {
        claimId,
        claimItemId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  /**
   * Gets all evidence data for a specific claim item
   * Optimized with pipeline for batch retrieval
   */
  async getEvidenceByClaimItem(claimId: string, claimItemId: string): Promise<EvidenceRedisData[]> {
    if (!this.redisClient) {
      return [];
    }

    try {
      const evidenceIds = await this.getEvidenceIdsByClaimItem(claimId, claimItemId);

      if (evidenceIds.length === 0) {
        return [];
      }

      // Use pipeline for efficient batch retrieval
      const pipeline = this.redis.pipeline();
      evidenceIds.forEach((evidenceId) => {
        pipeline.hgetall(this.getEvidenceKey(evidenceId));
      });

      const results = await pipeline.exec();
      if (!results) {
        return [];
      }

      const evidenceData: EvidenceRedisData[] = [];
      for (let i = 0; i < results.length; i++) {
        const [error, data] = results[i];
        if (error || !data || Object.keys(data).length === 0) {
          continue;
        }

        try {
          const evidenceRecord = data as Record<string, string>;
          evidenceData.push({
            evidenceId: evidenceRecord.evidenceId,
            claimId: evidenceRecord.claimId,
            claimItemId: evidenceRecord.claimItemId,
            evidenceType: evidenceRecord.evidenceType,
            filePath: evidenceRecord.filePath || null,
            gcsUrl: evidenceRecord.gcsUrl || null,
            signedUrl: evidenceRecord.signedUrl || null,
            signedUrlExpiresAt: evidenceRecord.signedUrlExpiresAt || null,
            auditStatus: evidenceRecord.auditStatus,
            metadata: evidenceRecord.metadata,
            createdAt: evidenceRecord.createdAt,
            tenantSlug: evidenceRecord.tenantSlug,
            uploadedBy: evidenceRecord.uploadedBy || null,
            fileSize: parseInt(evidenceRecord.fileSize, 10),
            fileType: evidenceRecord.fileType,
          });
        } catch (parseError) {
          this.logger.warn('Failed to parse evidence data from Redis', {
            evidenceId: evidenceIds[i],
            error: parseError instanceof Error ? parseError.message : String(parseError),
          });
        }
      }

      return evidenceData;
    } catch (error) {
      this.logger.error('Failed to get evidence by claim item', {
        claimId,
        claimItemId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  /**
   * Updates evidence data in Redis (e.g., when audit status changes)
   */
  async updateEvidence(evidenceId: string, updates: Partial<EvidenceRedisData>): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      const evidenceKey = this.getEvidenceKey(evidenceId);
      const exists = await this.redis.exists(evidenceKey);

      if (!exists) {
        this.logger.debug('Evidence not found in Redis, skipping update', { evidenceId });
        return;
      }

      const pipeline = this.redis.pipeline();

      // Update fields
      const fieldsToUpdate: Record<string, string> = {};
      if (updates.auditStatus !== undefined) {
        fieldsToUpdate.auditStatus = updates.auditStatus;
      }
      if (updates.metadata !== undefined) {
        fieldsToUpdate.metadata = updates.metadata;
      }
      if (updates.filePath !== undefined) {
        fieldsToUpdate.filePath = updates.filePath || '';
      }
      if (updates.gcsUrl !== undefined) {
        fieldsToUpdate.gcsUrl = updates.gcsUrl || '';
      }
      if (updates.signedUrl !== undefined) {
        fieldsToUpdate.signedUrl = updates.signedUrl || '';
      }
      if (updates.signedUrlExpiresAt !== undefined) {
        fieldsToUpdate.signedUrlExpiresAt = updates.signedUrlExpiresAt || '';
      }

      if (Object.keys(fieldsToUpdate).length > 0) {
        pipeline.hset(evidenceKey, fieldsToUpdate);
        pipeline.expire(evidenceKey, this.evidenceTtlSeconds);
      }

      const results = await pipeline.exec();
      if (!results || results.some(([err]) => err)) {
        const errors = results?.filter(([err]) => err).map(([err]) => err) || [];
        this.logger.warn('Failed to update evidence in Redis', {
          evidenceId,
          errors: errors.map((e) => (e instanceof Error ? e.message : String(e))),
        });
      } else {
        this.logger.debug('Evidence updated in Redis', { evidenceId });
      }
    } catch (error) {
      this.logger.error('Failed to update evidence in Redis', {
        evidenceId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Removes evidence from Redis (e.g., when evidence is deleted)
   */
  async removeEvidence(
    evidenceId: string,
    claimId: string,
    claimItemId: string,
    tenantSlug: string,
  ): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      const evidenceKey = this.getEvidenceKey(evidenceId);
      const claimEvidenceSetKey = this.getClaimEvidenceSetKey(claimId);
      const claimItemEvidenceSetKey = this.getClaimItemEvidenceSetKey(claimId, claimItemId);
      const tenantEvidenceSetKey = this.getTenantEvidenceSetKey(tenantSlug);

      const pipeline = this.redis.pipeline();
      pipeline.del(evidenceKey);
      pipeline.srem(claimEvidenceSetKey, evidenceId);
      pipeline.srem(claimItemEvidenceSetKey, evidenceId);
      pipeline.srem(tenantEvidenceSetKey, evidenceId);

      const results = await pipeline.exec();
      if (!results || results.some(([err]) => err)) {
        const errors = results?.filter(([err]) => err).map(([err]) => err) || [];
        this.logger.warn('Failed to remove evidence from Redis', {
          evidenceId,
          errors: errors.map((e) => (e instanceof Error ? e.message : String(e))),
        });
      } else {
        this.logger.debug('Evidence removed from Redis', { evidenceId });
      }
    } catch (error) {
      this.logger.error('Failed to remove evidence from Redis', {
        evidenceId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Health check for Redis connection
   */
  async isHealthy(): Promise<boolean> {
    if (!this.redisClient) {
      return false;
    }

    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  // Private helper methods for key generation

  private getEvidenceKey(evidenceId: string): string {
    return `evidence:${evidenceId}`;
  }

  private getClaimEvidenceSetKey(claimId: string): string {
    return `claim:${claimId}:evidence`;
  }

  private getClaimItemEvidenceSetKey(claimId: string, claimItemId: string): string {
    return `claim:${claimId}:item:${claimItemId}:evidence`;
  }

  private getTenantEvidenceSetKey(tenantSlug: string): string {
    return `tenant:${tenantSlug}:evidence`;
  }
}
