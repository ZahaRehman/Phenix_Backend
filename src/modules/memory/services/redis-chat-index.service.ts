import { Injectable, Logger, Inject, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import {
  ChatMetadata,
  ChatMessage,
  ActiveChatMetadata,
} from '../interfaces/redis-chat-index.interface';

@Injectable()
export class RedisChatIndexService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisChatIndexService.name);
  private readonly redis: Redis;
  private readonly activeChatsKey = 'activeChats';
  private expirationSubscriber: Redis | null = null;

  private static readonly MAX_STREAM_LENGTH = 2000;
  private static readonly RETRY_DELAY_BASE_MS = 50;
  private static readonly MAX_RETRY_DELAY_MS = 2000;
  private static readonly DEFAULT_MAX_RETRIES = 3;
  private static readonly MAX_MESSAGE_LENGTH = 10000;
  private static readonly CHAT_TTL_SECONDS = 3600;

  constructor(
    @Inject('REDIS_CHAT_CLIENT') private readonly redisClient: Redis | null,
    private readonly configService: ConfigService,
  ) {
    if (!redisClient) {
      throw new Error('Redis chat client is required but not provided');
    }
    this.redis = redisClient;
  }

  async onModuleInit() {
    try {
      await this.redis.ping();
      this.logger.log('Redis chat index connection established');

      this.redis.on('error', (err) => {
        this.logger.error('Redis connection error', { error: err.message });
      });

      this.redis.on('connect', () => {
        this.logger.log('Redis chat index reconnected');
      });

      await this.setupExpirationListener();
    } catch (error) {
      this.logger.error('Failed to initialize Redis chat index', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async onModuleDestroy() {
    if (this.expirationSubscriber && this.expirationSubscriber.status !== 'end') {
      await this.expirationSubscriber.quit();
      this.expirationSubscriber = null;
    }
    if (this.redis && this.redis.status !== 'end') {
      await this.redis.quit();
      this.logger.log('Redis chat index connection closed');
    }
  }

  async isHealthy(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  private getChatMetaKey(chatId: string): string {
    return `chat:${chatId}:meta`;
  }

  private getChatMessagesKey(chatId: string): string {
    return `chat:${chatId}:messages`;
  }

  private validateChatId(chatId: string): void {
    if (!chatId || typeof chatId !== 'string' || chatId.length > 255) {
      throw new Error('Invalid chatId: must be a non-empty string with max 255 characters');
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(chatId)) {
      throw new Error('Invalid chatId format: must be a valid UUID');
    }
  }

  private validateMessage(message: string): void {
    if (!message || typeof message !== 'string') {
      throw new Error('Invalid message: must be a non-empty string');
    }
    if (message.length > RedisChatIndexService.MAX_MESSAGE_LENGTH) {
      throw new Error(
        `Invalid message: exceeds maximum length of ${RedisChatIndexService.MAX_MESSAGE_LENGTH} characters`,
      );
    }
  }

  private setChatTTL(
    chatId: string,
    pipeline: ReturnType<Redis['pipeline']> | ReturnType<Redis['multi']>,
  ): void {
    const metaKey = this.getChatMetaKey(chatId);
    const messagesKey = this.getChatMessagesKey(chatId);
    const ttl = RedisChatIndexService.CHAT_TTL_SECONDS;

    pipeline.expire(metaKey, ttl);
    pipeline.expire(messagesKey, ttl);
  }

  private async cleanupStaleChats(chatIds: string[]): Promise<void> {
    if (chatIds.length === 0) {
      return;
    }

    try {
      const pipeline = this.redis.pipeline();
      chatIds.forEach((chatId) => {
        pipeline.srem(this.activeChatsKey, chatId);
      });

      const results = await pipeline.exec();
      if (results && results.some(([err]) => err)) {
        const errors = results.filter(([err]) => err).map(([err]) => err);
        this.logger.warn('Some stale chats could not be removed from activeChats', {
          errors: errors.map((e) => (e instanceof Error ? e.message : String(e))),
        });
      } else {
        this.logger.debug('Cleaned up stale chats from activeChats', {
          count: chatIds.length,
        });
      }
    } catch (error) {
      this.logger.error('Failed to cleanup stale chats', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async setupExpirationListener(): Promise<void> {
    try {
      const redisHost = this.configService.get<string>('REDIS_HOST') || 'localhost';
      const redisPort = this.configService.get<number>('REDIS_PORT', 6379);
      const redisPassword = this.configService.get<string>('REDIS_PASSWORD');
      const redisDb = this.configService.get<number>('REDIS_DB', 0);

      this.expirationSubscriber = new Redis({
        host: redisHost,
        port: redisPort,
        password: redisPassword,
        db: redisDb,
        retryStrategy: (times: number) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        enableReadyCheck: true,
      });

      await this.expirationSubscriber.connect();

      await this.redis.config('SET', 'notify-keyspace-events', 'Ex');

      const metaPattern = `__keyspace@${redisDb}__:chat:*:meta`;
      const messagesPattern = `__keyspace@${redisDb}__:chat:*:messages`;

      await this.expirationSubscriber.psubscribe(metaPattern);
      await this.expirationSubscriber.psubscribe(messagesPattern);

      this.expirationSubscriber.on('pmessage', (pattern, channel, message) => {
        if (message === 'expired') {
          this.handleExpiredKey(channel).catch((error) => {
            this.logger.error('Error in expiration handler', {
              channel,
              error: error instanceof Error ? error.message : String(error),
            });
          });
        }
      });

      this.expirationSubscriber.on('error', (err) => {
        this.logger.error('Expiration subscriber error', { error: err.message });
      });

      this.expirationSubscriber.on('reconnecting', () => {
        this.logger.warn('Expiration subscriber reconnecting');
      });

      this.logger.log('Redis expiration listener setup complete', {
        patterns: [metaPattern, messagesPattern],
      });
    } catch (error) {
      this.logger.error('Failed to setup expiration listener', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async handleExpiredKey(channel: string): Promise<void> {
    try {
      const metaMatch = channel.match(/chat:([0-9a-f-]+):meta/);
      const messagesMatch = channel.match(/chat:([0-9a-f-]+):messages/);

      const chatId = metaMatch?.[1] || messagesMatch?.[1];
      if (!chatId) {
        return;
      }

      const metaKey = this.getChatMetaKey(chatId);
      const messagesKey = this.getChatMessagesKey(chatId);

      const pipeline = this.redis.pipeline();

      pipeline.srem(this.activeChatsKey, chatId);

      const results = await pipeline.exec();

      if (results && results[0] && results[0][0] === null) {
        const removed = results[0][1] as number;
        if (removed > 0) {
          this.logger.log('Chat expired and cleaned up from Redis', {
            chatId,
            channel,
            removedFromActiveChats: removed > 0,
          });
        } else {
          this.logger.debug('Chat already removed from activeChats', { chatId });
        }
      }

      const [metaExists, messagesExists, inActiveChats] = await Promise.all([
        this.redis.exists(metaKey).catch(() => 0),
        this.redis.exists(messagesKey).catch(() => 0),
        this.redis.sismember(this.activeChatsKey, chatId).catch(() => 0),
      ]);

      if (metaExists === 0 && messagesExists === 0 && inActiveChats === 0) {
        this.logger.debug('Chat fully cleaned up from Redis', { chatId });
      } else {
        this.logger.warn('Chat cleanup incomplete', {
          chatId,
          metaExists: metaExists > 0,
          messagesExists: messagesExists > 0,
          inActiveChats: inActiveChats > 0,
        });
      }
    } catch (error) {
      this.logger.error('Failed to handle expired key', {
        channel,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
    }
  }

  async startChatSession(chatId: string, userId: string, aiAgentId: string): Promise<void> {
    this.validateChatId(chatId);
    try {
      const now = Date.now();
      const metaKey = this.getChatMetaKey(chatId);

      const multi = this.redis.multi();
      multi.sadd(this.activeChatsKey, chatId);
      multi.hset(metaKey, {
        userId,
        aiAgentId,
        status: 'active',
        createdAt: now.toString(),
        lastMessageAt: now.toString(),
      });
      this.setChatTTL(chatId, multi);

      const result = await multi.exec();

      if (!result || result.some(([err]) => err)) {
        const errors = result?.filter(([err]) => err).map(([err]) => err) || [];
        throw new Error(`Redis transaction failed: ${errors.join(', ')}`);
      }

      this.logger.debug('Chat session started in Redis', { chatId, userId });
    } catch (error) {
      this.logger.error('Failed to start chat session in Redis', {
        chatId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async appendMessage(chatId: string, sender: 'user' | 'ai', message: string): Promise<void> {
    this.validateChatId(chatId);
    this.validateMessage(message);
    try {
      const timestamp = Date.now();
      const messagesKey = this.getChatMessagesKey(chatId);
      const metaKey = this.getChatMetaKey(chatId);

      const pipeline = this.redis.pipeline();
      pipeline.xadd(
        messagesKey,
        'MAXLEN',
        '~',
        RedisChatIndexService.MAX_STREAM_LENGTH,
        '*',
        'sender',
        sender,
        'message',
        message,
        'timestamp',
        timestamp.toString(),
      );
      pipeline.hset(metaKey, 'lastMessageAt', timestamp.toString());
      this.setChatTTL(chatId, pipeline);

      const results = await pipeline.exec();
      if (!results || results.some(([err]) => err)) {
        const errors = results?.filter(([err]) => err).map(([err]) => err) || [];
        throw new Error(`Failed to append message: ${errors.join(', ')}`);
      }

      this.logger.debug('Message appended to Redis', { chatId, sender });
    } catch (error) {
      this.logger.error('Failed to append message to Redis', {
        chatId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async endChatSession(chatId: string): Promise<void> {
    this.validateChatId(chatId);
    try {
      const metaKey = this.getChatMetaKey(chatId);

      const result = await this.redis
        .multi()
        .hset(metaKey, 'status', 'ended')
        .srem(this.activeChatsKey, chatId)
        .exec();

      if (!result || result.some(([err]) => err)) {
        const errors = result?.filter(([err]) => err).map(([err]) => err) || [];
        throw new Error(`Redis transaction failed: ${errors.join(', ')}`);
      }

      this.logger.debug('Chat session ended in Redis', { chatId });
    } catch (error) {
      this.logger.error('Failed to end chat session in Redis', {
        chatId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getChatTranscript(chatId: string): Promise<ChatMessage[]> {
    this.validateChatId(chatId);
    try {
      const messagesKey = this.getChatMessagesKey(chatId);
      const entries = await this.redis.xrange(messagesKey, '-', '+');

      return entries.map((entry) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const [id, fields] = entry;
        const fieldMap = new Map<string, string>();
        for (let i = 0; i < fields.length; i += 2) {
          fieldMap.set(fields[i] as string, fields[i + 1] as string);
        }

        return {
          sender: (fieldMap.get('sender') || 'user') as 'user' | 'ai',
          message: fieldMap.get('message') || '',
          timestamp: parseInt(fieldMap.get('timestamp') || '0', 10),
        };
      });
    } catch (error) {
      this.logger.error('Failed to get chat transcript from Redis', {
        chatId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getActiveChatMetadata(): Promise<ActiveChatMetadata[]> {
    try {
      const chatIds = await this.redis.smembers(this.activeChatsKey);
      const results: ActiveChatMetadata[] = [];
      const staleChatIds: string[] = [];

      if (chatIds.length === 0) {
        return results;
      }

      const pipeline = this.redis.pipeline();
      chatIds.forEach((chatId) => {
        const metaKey = this.getChatMetaKey(chatId);
        pipeline.hmget(metaKey, 'userId', 'lastMessageAt', 'status');
      });

      const responses = await pipeline.exec();

      if (!responses) {
        return results;
      }

      responses.forEach((response, index) => {
        if (response && response[1]) {
          const [userId, lastMessageAt, status] = response[1] as string[];
          if (userId && lastMessageAt && status) {
            results.push({
              chatId: chatIds[index],
              userId,
              lastMessageAt: parseInt(lastMessageAt, 10),
              status: status as 'active' | 'ended',
            });
          } else {
            staleChatIds.push(chatIds[index]);
          }
        } else {
          staleChatIds.push(chatIds[index]);
        }
      });

      if (staleChatIds.length > 0) {
        await this.cleanupStaleChats(staleChatIds);
      }

      return results;
    } catch (error) {
      this.logger.error('Failed to get active chat metadata from Redis', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getChatVisualization(chatId: string): Promise<{
    chatId: string;
    metadata: ChatMetadata | null;
    messageCount: number;
    messages: ChatMessage[];
    isActive: boolean;
  }> {
    try {
      const metaKey = this.getChatMetaKey(chatId);
      const messagesKey = this.getChatMessagesKey(chatId);

      const [metadata, messageCount, messages, isActive] = await Promise.all([
        this.redis.hgetall(metaKey),
        this.redis.xlen(messagesKey),
        this.getChatTranscript(chatId),
        this.redis.sismember(this.activeChatsKey, chatId),
      ]);

      const formattedMetadata: ChatMetadata | null =
        Object.keys(metadata).length > 0
          ? {
              userId: metadata.userId || '',
              aiAgentId: metadata.aiAgentId || '',
              status: (metadata.status as 'active' | 'ended') || 'active',
              createdAt: parseInt(metadata.createdAt || '0', 10),
              lastMessageAt: parseInt(metadata.lastMessageAt || '0', 10),
            }
          : null;

      return {
        chatId,
        metadata: formattedMetadata,
        messageCount,
        messages,
        isActive: isActive === 1,
      };
    } catch (error) {
      this.logger.error('Failed to get chat visualization', {
        chatId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getAllChatsVisualization(): Promise<{
    activeChats: string[];
    totalActiveChats: number;
    chats: Array<{
      chatId: string;
      metadata: ChatMetadata | null;
      messageCount: number;
      isActive: boolean;
    }>;
  }> {
    try {
      const activeChatIds = await this.redis.smembers(this.activeChatsKey);

      if (activeChatIds.length === 0) {
        return { activeChats: [], totalActiveChats: 0, chats: [] };
      }

      const pipeline = this.redis.pipeline();
      activeChatIds.forEach((chatId) => {
        pipeline.hgetall(this.getChatMetaKey(chatId));
        pipeline.xlen(this.getChatMessagesKey(chatId));
      });

      const results = await pipeline.exec();
      if (!results) {
        return { activeChats: [], totalActiveChats: 0, chats: [] };
      }

      const chats = [];
      const staleChatIds: string[] = [];

      for (let i = 0; i < activeChatIds.length; i++) {
        const metaResult = results[i * 2];
        const countResult = results[i * 2 + 1];

        if (metaResult && metaResult[1] && countResult && countResult[1] !== null) {
          const metadata = metaResult[1] as Record<string, string>;
          const messageCount = countResult[1] as number;

          if (Object.keys(metadata).length > 0) {
            chats.push({
              chatId: activeChatIds[i],
              metadata: {
                userId: metadata.userId || '',
                aiAgentId: metadata.aiAgentId || '',
                status: (metadata.status as 'active' | 'ended') || 'active',
                createdAt: parseInt(metadata.createdAt || '0', 10),
                lastMessageAt: parseInt(metadata.lastMessageAt || '0', 10),
              },
              messageCount,
              isActive: true,
            });
          } else {
            staleChatIds.push(activeChatIds[i]);
          }
        } else {
          staleChatIds.push(activeChatIds[i]);
        }
      }

      if (staleChatIds.length > 0) {
        await this.cleanupStaleChats(staleChatIds);
      }

      const cleanedActiveChatIds = activeChatIds.filter((id) => !staleChatIds.includes(id));

      return {
        activeChats: cleanedActiveChatIds,
        totalActiveChats: cleanedActiveChatIds.length,
        chats,
      };
    } catch (error) {
      this.logger.error('Failed to get all chats visualization', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
