#!/usr/bin/env ts-node

import Redis from 'ioredis';
import * as dotenv from 'dotenv';

dotenv.config();

interface ChatMetadata {
  userId: string;
  aiAgentId: string;
  status: 'active' | 'ended';
  createdAt: number;
  lastMessageAt: number;
}

interface ChatMessage {
  sender: 'user' | 'ai';
  message: string;
  timestamp: number;
}

async function visualizeRedisChat() {
  console.log('Redis Chat Index Visualization\n');
  console.log('='.repeat(60));

  const redisHost = process.env.REDIS_HOST || 'localhost';
  const redisPort = parseInt(process.env.REDIS_PORT || '6380', 10);
  const redisPassword = process.env.REDIS_PASSWORD;
  const redisDb = parseInt(process.env.REDIS_DB || '0', 10);

  const redis = new Redis({
    host: redisHost,
    port: redisPort,
    password: redisPassword || undefined,
    db: redisDb,
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3,
  });

  try {
    await redis.ping();
    console.log(`Connected to Redis at ${redisHost}:${redisPort}\n`);

    const activeChatsKey = 'activeChats';
    const activeChatIds = await redis.smembers(activeChatsKey);

    console.log(`Active Chats: ${activeChatIds.length}`);
    console.log('-'.repeat(60));

    if (activeChatIds.length === 0) {
      console.log('No active chats found in Redis.\n');
      console.log('To create test data:');
      console.log('1. Create a conversation via POST /api/conversations');
      console.log('2. Add messages via POST /api/conversations/:id/messages');
      return;
    }

    for (const chatId of activeChatIds) {
      console.log(`\nChat ID: ${chatId}`);
      
      const metaKey = `chat:${chatId}:meta`;
      const messagesKey = `chat:${chatId}:messages`;

      const [metadata, messageCount, isActive] = await Promise.all([
        redis.hgetall(metaKey),
        redis.xlen(messagesKey),
        redis.sismember(activeChatsKey, chatId),
      ]);

      console.log(`  Active: ${isActive === 1 ? 'Yes' : 'No'}`);
      console.log(`  Messages: ${messageCount}`);

      if (Object.keys(metadata).length > 0) {
        const meta: ChatMetadata = {
          userId: metadata.userId || '',
          aiAgentId: metadata.aiAgentId || '',
          status: (metadata.status as 'active' | 'ended') || 'active',
          createdAt: parseInt(metadata.createdAt || '0', 10),
          lastMessageAt: parseInt(metadata.lastMessageAt || '0', 10),
        };

        console.log(`  User ID: ${meta.userId}`);
        console.log(`  AI Agent ID: ${meta.aiAgentId}`);
        console.log(`  Status: ${meta.status}`);
        console.log(
          `  Created: ${new Date(meta.createdAt).toISOString()}`,
        );
        console.log(
          `  Last Message: ${new Date(meta.lastMessageAt).toISOString()}`,
        );
      }

      if (messageCount > 0) {
        const streamEntries = await redis.xrange(messagesKey, '-', '+', 'COUNT', 10);
        console.log(`\n  Recent Messages (showing last ${Math.min(messageCount, 10)}):`);
        
        const messages: ChatMessage[] = [];
        for (const entry of streamEntries) {
          const [id, fields] = entry;
          const message: ChatMessage = {
            sender: (fields[1] as 'user' | 'ai') || 'user',
            message: (fields[3] as string) || '',
            timestamp: parseInt((fields[5] as string) || '0', 10),
          };
          messages.push(message);
        }

        messages.slice(-5).forEach((msg, idx) => {
          const time = new Date(msg.timestamp).toISOString();
          console.log(
            `    ${idx + 1}. [${msg.sender}] ${time}: ${msg.message.substring(0, 50)}${msg.message.length > 50 ? '...' : ''}`,
          );
        });
      }

      console.log('-'.repeat(60));
    }

    console.log('\nRedis Keys Structure:');
    console.log('  - activeChats (Set): Contains all active chat IDs');
    console.log('  - chat:{chatId}:meta (Hash): Chat metadata');
    console.log('  - chat:{chatId}:messages (Stream): Message stream (MAXLEN ~2000)');
    
    const allChatKeys = await redis.keys('chat:*');
    console.log(`\nTotal chat-related keys in Redis: ${allChatKeys.length}`);
  } catch (error) {
    console.error('Error visualizing Redis chat index:', error);
    if (error instanceof Error) {
      console.error('Message:', error.message);
      console.error('Stack:', error.stack);
    }
  } finally {
    await redis.quit();
    process.exit(0);
  }
}

if (require.main === module) {
  visualizeRedisChat().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

