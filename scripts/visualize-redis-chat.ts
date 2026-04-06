#!/usr/bin/env ts-node

import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MemoryModule } from '../src/modules/memory/memory.module';
import { RedisChatIndexService } from '../src/modules/memory/services/redis-chat-index.service';

async function visualizeRedisChat() {
  console.log('Redis Chat Index Visualization\n');
  console.log('='.repeat(60));

  const module = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        envFilePath: '.env',
      }),
      MemoryModule,
    ],
  }).compile();

  const redisChatIndex = module.get<RedisChatIndexService>(RedisChatIndexService);

  try {
    const allChats = await redisChatIndex.getAllChatsVisualization();

    console.log(`\nActive Chats: ${allChats.totalActiveChats}`);
    console.log('-'.repeat(60));

    if (allChats.totalActiveChats === 0) {
      console.log('No active chats found in Redis.\n');
      console.log('To create test data:');
      console.log('1. Create a conversation via POST /conversations');
      console.log('2. Add messages via POST /conversations/:id/messages');
      return;
    }

    for (const chat of allChats.chats) {
      console.log(`\nChat ID: ${chat.chatId}`);
      console.log(`  Active: ${chat.isActive ? 'Yes' : 'No'}`);
      console.log(`  Messages: ${chat.messageCount}`);

      if (chat.metadata) {
        console.log(`  User ID: ${chat.metadata.userId}`);
        console.log(`  AI Agent ID: ${chat.metadata.aiAgentId}`);
        console.log(`  Status: ${chat.metadata.status}`);
        console.log(
          `  Created: ${new Date(chat.metadata.createdAt).toISOString()}`,
        );
        console.log(
          `  Last Message: ${new Date(chat.metadata.lastMessageAt).toISOString()}`,
        );
      }

      if (chat.messageCount > 0) {
        const visualization = await redisChatIndex.getChatVisualization(
          chat.chatId,
        );
        console.log(`\n  Recent Messages (showing last 5):`);
        const recentMessages = visualization.messages.slice(-5);
        recentMessages.forEach((msg, idx) => {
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
  } catch (error) {
    console.error('Error visualizing Redis chat index:', error);
    if (error instanceof Error) {
      console.error('Message:', error.message);
      console.error('Stack:', error.stack);
    }
  } finally {
    process.exit(0);
  }
}

if (require.main === module) {
  visualizeRedisChat().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

