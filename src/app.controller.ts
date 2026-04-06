import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader, ApiResponse } from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { AppService } from './app.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check endpoint' })
  getHealth(): { status: string; timestamp: string } {
    return this.appService.getHealth();
  }

  @Get()
  @ApiOperation({ summary: 'Root endpoint' })
  getRoot(): { message: string; version: string } {
    return this.appService.getRoot();
  }

  @Get('schema/status')
  @ApiOperation({
    summary: 'Check database schema status',
    description:
      'Returns the status of database schema initialization including extensions, global tables, functions, and tenant schemas.',
  })
  @ApiResponse({
    status: 200,
    description: 'Schema status retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        initialized: { type: 'boolean' },
        extensions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              version: { type: 'string' },
            },
          },
        },
        globalTables: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              exists: { type: 'boolean' },
            },
          },
        },
        functions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              exists: { type: 'boolean' },
            },
          },
        },
        tenantSchemas: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              tenantId: { type: 'string' },
              tenantSlug: { type: 'string' },
              tenantName: { type: 'string' },
              schemaName: { type: 'string' },
              tableCount: { type: 'number' },
              expectedTables: { type: 'number' },
              status: { type: 'string', enum: ['complete', 'incomplete'] },
            },
          },
        },
        summary: {
          type: 'object',
          properties: {
            totalTenants: { type: 'number' },
            schemasCreated: { type: 'number' },
            schemasComplete: { type: 'number' },
          },
        },
      },
    },
  })
  async getSchemaStatus() {
    return this.appService.getSchemaStatus();
  }

  @Get('test/tenant')
  @UseGuards(TenantGuard)
  @ApiOperation({
    summary: 'Test TenantGuard - requires X-Tenant-Id header',
    description:
      'This endpoint tests the TenantGuard. Include X-Tenant-Id header with a valid tenant slug (e.g., test-tenant). Note: This endpoint only tests TenantGuard, not TenantAuthorizationGuard (which requires Keycloak auth).',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant)',
    required: true,
  })
  testTenant(@Request() req: any): any {
    return {
      success: true,
      message: 'TenantGuard is working!',
      tenant: {
        id: req.tenant.id,
        slug: req.tenant.slug,
        name: req.tenant.name,
        status: req.tenant.status,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
