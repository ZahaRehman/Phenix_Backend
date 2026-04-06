/**
 * Tenant Guard Usage Examples
 *
 * This file demonstrates how to use TenantGuard in controllers.
 */

import { Controller, Get, UseGuards, Request, Param } from '@nestjs/common';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { Request as ExpressRequest } from 'express';
import type { TenantRecord } from '../types/tenant.types';

// Extend Express Request type to include tenant
interface RequestWithTenant extends ExpressRequest {
  tenant: TenantRecord;
}

/**
 * Example 1: Basic Controller with TenantGuard
 */
@Controller('claims')
@UseGuards(TenantGuard) // Applied to all routes
export class ClaimsControllerExample {
  @Get()
  async getClaims(@Request() req: RequestWithTenant) {
    // req.tenant is automatically available
    const tenantId = req.tenant.id;
    const tenantSlug = req.tenant.slug;

    console.log(`Fetching claims for tenant: ${tenantSlug} (${tenantId})`);

    // Use tenantId in your service call
    // return this.claimsService.getClaims(tenantId);

    return {
      tenantId,
      tenantSlug,
      message: 'Claims endpoint - tenant resolved',
    };
  }

  @Get(':claimId')
  async getClaim(@Param('claimId') claimId: string, @Request() req: RequestWithTenant) {
    // Access both tenant and claim ID
    return {
      tenantId: req.tenant.id,
      tenantSlug: req.tenant.slug,
      claimId,
      message: 'Claim retrieved with tenant context',
    };
  }
}

/**
 * Example 2: Route-Level Guard (selective)
 */
@Controller('public')
export class PublicControllerExample {
  @Get('info')
  // No guard - public endpoint
  async getPublicInfo() {
    return { message: 'Public information - no tenant required' };
  }

  @Get('claims')
  @UseGuards(TenantGuard) // Guard only on this route
  async getPublicClaims(@Request() req: RequestWithTenant) {
    return {
      tenantId: req.tenant.id,
      message: 'Public claims - tenant required',
    };
  }
}

/**
 * Example 3: Multiple Guards (TenantGuard + AuthGuard)
 */
// import { JwtAuthGuard } from '@shared/guards/jwt-auth.guard';

@Controller('protected')
@UseGuards(TenantGuard /*, JwtAuthGuard */) // TenantGuard should be first
export class ProtectedControllerExample {
  @Get()
  async getProtected(@Request() req: RequestWithTenant) {
    // Both req.tenant and req.user are available (when JwtAuthGuard is added)
    return {
      tenantId: req.tenant.id,
      tenantSlug: req.tenant.slug,
      // userId: req.user?.id, // When JwtAuthGuard is implemented
      message: 'Protected endpoint with tenant and user context',
    };
  }
}

/**
 * Example 4: Making HTTP Requests with Header
 *
 * cURL:
 * curl http://localhost:3000/api/claims \
 *   -H "X-Tenant-Id: abc-insurance"
 *
 * JavaScript (fetch):
 * fetch('http://localhost:3000/api/claims', {
 *   headers: {
 *     'X-Tenant-Id': 'abc-insurance',
 *     'Authorization': 'Bearer <token>'
 *   }
 * })
 *
 * Postman:
 * - Add header: X-Tenant-Id = abc-insurance
 */
