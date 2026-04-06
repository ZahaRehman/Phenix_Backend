import { Injectable, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ConversationMessageRecord } from '../repositories/conversations.prisma.repository';
import { SocketMessageDto, MessageReceivedEventDto } from '../dto/socket-events.dto';

interface SocketWithTenant extends Socket {
  data: {
    tenant?: any;
    userId?: string;
  };
}

@Injectable()
export class SocketChatService {
  private readonly logger = new Logger(SocketChatService.name);

  getRoomName(conversationId: string): string {
    return `conversation:${conversationId}`;
  }

  formatMessageForSocket(message: ConversationMessageRecord): SocketMessageDto {
    return {
      id: message.id,
      messageType: message.messageType as 'user' | 'assistant' | 'admin_guidance' | 'system',
      content: message.content,
      timestampMs: message.timestampMs,
      createdAt: message.createdAt,
    };
  }

  createMessageReceivedEvent(
    conversationId: string,
    message: ConversationMessageRecord,
  ): MessageReceivedEventDto {
    return {
      conversationId,
      message: this.formatMessageForSocket(message),
    };
  }

  async broadcastToRoom(
    server: Server,
    conversationId: string,
    event: string,
    payload: any,
  ): Promise<void> {
    try {
      if (!server) {
        this.logger.warn('Socket.IO server not available', {
          conversationId,
          event,
        });
        return;
      }

      const roomName = this.getRoomName(conversationId);

      if (!server.sockets) {
        this.logger.warn('Socket.IO sockets not available', {
          conversationId,
          event,
          roomName,
        });
        server.to(roomName).emit(event, payload);
        return;
      }

      const adapter = server.sockets.adapter;
      if (!adapter) {
        this.logger.warn('Socket.IO adapter not available, broadcasting anyway', {
          conversationId,
          event,
          roomName,
        });
        server.to(roomName).emit(event, payload);
        return;
      }

      const room = adapter.rooms.get(roomName);

      if (!room || room.size === 0) {
        this.logger.debug('No clients in room for broadcast', {
          roomName,
          conversationId,
          event,
        });
        return;
      }

      server.to(roomName).emit(event, payload);

      this.logger.debug('Message broadcasted to room', {
        roomName,
        conversationId,
        event,
        clientCount: room.size,
      });
    } catch (error) {
      this.logger.error('Failed to broadcast to room', {
        conversationId,
        event,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async joinRoom(client: SocketWithTenant, conversationId: string): Promise<void> {
    try {
      const roomName = this.getRoomName(conversationId);
      await client.join(roomName);

      this.logger.debug('Client joined conversation room', {
        socketId: client.id,
        roomName,
        conversationId,
        tenantId: client.data.tenant?.id,
        userId: client.data.userId,
      });
    } catch (error) {
      this.logger.error('Failed to join room', {
        socketId: client.id,
        conversationId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async leaveRoom(client: SocketWithTenant, conversationId: string): Promise<void> {
    try {
      const roomName = this.getRoomName(conversationId);
      await client.leave(roomName);

      this.logger.debug('Client left conversation room', {
        socketId: client.id,
        roomName,
        conversationId,
      });
    } catch (error) {
      this.logger.error('Failed to leave room', {
        socketId: client.id,
        conversationId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  getRoomClientCount(server: Server, conversationId: string): number {
    if (!server || !server.sockets || !server.sockets.adapter) {
      return 0;
    }
    const roomName = this.getRoomName(conversationId);
    const room = server.sockets.adapter.rooms.get(roomName);
    return room ? room.size : 0;
  }

  validateConversationId(conversationId: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId);
  }
}
