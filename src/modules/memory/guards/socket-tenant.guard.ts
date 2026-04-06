import { Injectable, CanActivate, ExecutionContext, Logger } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';

interface SocketWithTenant extends Socket {
  data: {
    tenant?: TenantRecord;
    userId?: string;
  };
}

@Injectable()
export class SocketTenantGuard implements CanActivate {
  private readonly logger = new Logger(SocketTenantGuard.name);

  constructor(private readonly tenantsRepository: TenantsRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient<SocketWithTenant>();
    const handshake = client.handshake;

    const tenantSlug = this.extractTenantFromHandshake(handshake);

    if (!tenantSlug) {
      this.logger.warn('Tenant not specified in Socket.IO handshake', {
        query: handshake.query,
        headers: Object.keys(handshake.headers),
      });
      throw new WsException(
        'Tenant not specified. Please provide tenantId or tenantSlug in query params.',
      );
    }

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);

    if (!tenant) {
      this.logger.warn('Tenant not found for Socket.IO connection', {
        tenantSlug,
      });
      throw new WsException(`Tenant '${tenantSlug}' not found.`);
    }

    if (tenant.status !== 'active') {
      this.logger.warn('Inactive tenant Socket.IO connection attempt', {
        tenantSlug,
        status: tenant.status,
      });
      throw new WsException(
        `Tenant '${tenantSlug}' is ${tenant.status}. Only active tenants can access the system.`,
      );
    }

    client.data.tenant = tenant;

    const authHeader = handshake.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const payload = this.decodeJwtToken(token);
        if (payload && payload.sub) {
          client.data.userId = payload.sub;
        }
      } catch (error) {
        this.logger.debug('Failed to decode JWT token in Socket.IO handshake', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    this.logger.debug('Socket.IO connection authenticated', {
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      userId: client.data.userId,
    });

    return true;
  }

  private extractTenantFromHandshake(handshake: any): string | null {
    const query = handshake.query || {};

    let tenantId = query.tenantId || query.tenant_id;
    if (Array.isArray(tenantId)) {
      tenantId = tenantId[0];
    }
    if (tenantId) {
      return tenantId.toString().trim();
    }

    let tenantSlug = query.tenantSlug || query.tenant_slug;
    if (Array.isArray(tenantSlug)) {
      tenantSlug = tenantSlug[0];
    }
    if (tenantSlug) {
      return tenantSlug.toString().trim();
    }

    this.logger.debug('No tenant found in handshake', {
      queryKeys: Object.keys(query),
      queryValues: query,
    });

    return null;
  }

  private decodeJwtToken(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        Buffer.from(base64, 'base64')
          .toString()
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join(''),
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      return null;
    }
  }
}
