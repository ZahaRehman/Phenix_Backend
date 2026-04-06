import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ConfigService } from '@nestjs/config';
import { SocketChatService } from '../services/socket-chat.service';
import { ConversationsPrismaRepository } from '../repositories/conversations.prisma.repository';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import { JoinConversationDto, SocketErrorEventDto } from '../dto/socket-events.dto';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';

interface SocketWithTenant extends Socket {
  data: {
    tenant?: TenantRecord;
    userId?: string;
  };
}

@WebSocketGateway({
  namespace: '/conversations',
  path: '/socket.io/', // Explicit Socket.IO path for GCP compatibility
  cors: {
    origin: process.env.SOCKET_IO_CORS_ORIGIN || true,
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class ConversationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ConversationsGateway.name);

  constructor(
    private readonly socketChatService: SocketChatService,
    private readonly conversationsRepository: ConversationsPrismaRepository,
    private readonly configService: ConfigService,
    private readonly tenantsRepository: TenantsRepository,
  ) {}

  afterInit(_server: Server) {
    this.logger.log('Socket.IO gateway initialized', {
      namespace: '/conversations',
    });
  }

  async handleConnection(client: SocketWithTenant) {
    try {
      const handshake = client.handshake;
      const query = handshake.query || {};

      let tenantSlug = query.tenantId || query.tenant_id;
      if (Array.isArray(tenantSlug)) {
        tenantSlug = tenantSlug[0];
      }
      if (!tenantSlug) {
        tenantSlug = query.tenantSlug || query.tenant_slug;
        if (Array.isArray(tenantSlug)) {
          tenantSlug = tenantSlug[0];
        }
      }

      if (!tenantSlug) {
        this.logger.warn('Tenant not specified in Socket.IO handshake', {
          socketId: client.id,
          query: query,
        });
        client.emit('error', {
          code: 'TENANT_REQUIRED',
          message: 'Tenant not specified. Please provide tenantId or tenantSlug in query params.',
        });
        setTimeout(() => client.disconnect(), 100);
        return;
      }

      tenantSlug = tenantSlug.toString().trim();
      const tenant = await this.tenantsRepository.findBySlug(tenantSlug);

      if (!tenant) {
        this.logger.warn('Tenant not found for Socket.IO connection', {
          socketId: client.id,
          tenantSlug,
        });
        client.emit('error', {
          code: 'TENANT_NOT_FOUND',
          message: `Tenant '${tenantSlug}' not found.`,
        });
        setTimeout(() => client.disconnect(), 100);
        return;
      }

      if (tenant.status !== 'active') {
        this.logger.warn('Inactive tenant Socket.IO connection attempt', {
          socketId: client.id,
          tenantSlug,
          status: tenant.status,
        });
        client.emit('error', {
          code: 'TENANT_INACTIVE',
          message: `Tenant '${tenantSlug}' is ${tenant.status}. Only active tenants can access the system.`,
        });
        setTimeout(() => client.disconnect(), 100);
        return;
      }

      client.data.tenant = tenant;

      const authHeader = handshake.headers.authorization;
      if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        try {
          const base64Url = token.split('.')[1];
          if (base64Url) {
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(
              Buffer.from(base64, 'base64')
                .toString()
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join(''),
            );
            const payload = JSON.parse(jsonPayload);
            if (payload && payload.sub) {
              client.data.userId = payload.sub;
            }
          }
        } catch (error) {
          this.logger.debug('Failed to decode JWT token in Socket.IO handshake', {
            socketId: client.id,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      this.logger.log('Socket.IO client connected', {
        socketId: client.id,
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        userId: client.data.userId,
      });
    } catch (error) {
      this.logger.error('Socket.IO connection authentication failed', {
        socketId: client.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      client.emit('error', {
        code: 'CONNECTION_ERROR',
        message: error instanceof Error ? error.message : 'Connection authentication failed',
      });

      setTimeout(() => client.disconnect(), 100);
    }
  }

  async handleDisconnect(client: SocketWithTenant) {
    this.logger.log('Socket.IO client disconnected', {
      socketId: client.id,
      tenantId: client.data.tenant?.id,
      userId: client.data.userId,
    });
  }

  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: SocketWithTenant,
    @MessageBody() data: JoinConversationDto,
  ) {
    try {
      if (!client.data.tenant) {
        throw new WsException('Tenant not found in socket data');
      }

      if (!this.socketChatService.validateConversationId(data.conversationId)) {
        throw new WsException('Invalid conversation ID format');
      }

      const conversation = await this.conversationsRepository.findById(
        client.data.tenant.slug,
        data.conversationId,
      );

      if (!conversation) {
        const errorPayload: SocketErrorEventDto = {
          code: 'CONVERSATION_NOT_FOUND',
          message: `Conversation with ID '${data.conversationId}' not found`,
        };
        client.emit('error', errorPayload);
        return;
      }

      await this.socketChatService.joinRoom(client, data.conversationId);

      const roomName = this.socketChatService.getRoomName(data.conversationId);
      let clientCount = 0;
      try {
        if (this.server?.sockets?.adapter) {
          const room = this.server.sockets.adapter.rooms.get(roomName);
          clientCount = room ? room.size : 0;
        }
      } catch (error) {
        this.logger.warn('Failed to get room client count', {
          error: error instanceof Error ? error.message : String(error),
        });
      }

      client.emit('joined_conversation', {
        conversationId: data.conversationId,
      });

      this.logger.log('Client joined conversation', {
        socketId: client.id,
        conversationId: data.conversationId,
        tenantId: client.data.tenant.id,
        roomName,
        clientCount,
      });
    } catch (error) {
      this.logger.error('Failed to join conversation', {
        socketId: client.id,
        conversationId: data.conversationId,
        error: error instanceof Error ? error.message : String(error),
      });

      if (error instanceof WsException) {
        throw error;
      }

      const errorPayload: SocketErrorEventDto = {
        code: 'JOIN_CONVERSATION_ERROR',
        message: error instanceof Error ? error.message : 'Failed to join conversation',
      };
      client.emit('error', errorPayload);
    }
  }

  @SubscribeMessage('leave_conversation')
  async handleLeaveConversation(
    @ConnectedSocket() client: SocketWithTenant,
    @MessageBody() data: JoinConversationDto,
  ) {
    try {
      if (!this.socketChatService.validateConversationId(data.conversationId)) {
        throw new WsException('Invalid conversation ID format');
      }

      await this.socketChatService.leaveRoom(client, data.conversationId);

      client.emit('left_conversation', {
        conversationId: data.conversationId,
      });

      this.logger.debug('Client left conversation', {
        socketId: client.id,
        conversationId: data.conversationId,
      });
    } catch (error) {
      this.logger.error('Failed to leave conversation', {
        socketId: client.id,
        conversationId: data.conversationId,
        error: error instanceof Error ? error.message : String(error),
      });

      if (error instanceof WsException) {
        throw error;
      }

      const errorPayload: SocketErrorEventDto = {
        code: 'LEAVE_CONVERSATION_ERROR',
        message: error instanceof Error ? error.message : 'Failed to leave conversation',
      };
      client.emit('error', errorPayload);
    }
  }
}
