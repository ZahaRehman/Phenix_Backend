# Tenant Guard Usage Guide

## Overview

The `TenantGuard` extracts tenant information from request headers and validates that the tenant exists and is active. It uses a **header-based approach** with the `X-Tenant-Id` header.

## How It Works

1. **Extracts** tenant identifier from `X-Tenant-Id` or `X-Tenant-Slug` header
2. **Validates** tenant exists in database
3. **Checks** tenant status is 'active'
4. **Attaches** tenant object to `request.tenant` for use in controllers/services

## Usage

### Basic Usage

```typescript
import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { TenantGuard } from '@shared/guards/tenant.guard';

@Controller('claims')
@UseGuards(TenantGuard) // Apply guard to all routes in controller
export class ClaimsController {
  @Get()
  async getClaims(@Request() req) {
    // req.tenant is automatically set by TenantGuard
    const tenantId = req.tenant.id;
    const tenantSlug = req.tenant.slug;
    
    return this.claimsService.getClaims(tenantId);
  }
}
```

### Multiple Guards

```typescript
import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { TenantGuard } from '@shared/guards/tenant.guard';
// import { JwtAuthGuard } from '@shared/guards/jwt-auth.guard'; // When implemented

@Controller('claims')
@UseGuards(TenantGuard, JwtAuthGuard) // TenantGuard should run first
export class ClaimsController {
  @Get(':claimId')
  async getClaim(
    @Param('claimId') claimId: string,
    @Request() req
  ) {
    // Both req.tenant and req.user are available
    return this.claimsService.getClaim(req.tenant.id, claimId);
  }
}
```

### Route-Level Guard

```typescript
@Controller('claims')
export class ClaimsController {
  @Get()
  @UseGuards(TenantGuard) // Apply only to this route
  async getClaims(@Request() req) {
    return this.claimsService.getClaims(req.tenant.id);
  }

  @Get('public')
  // No guard - public endpoint
  async getPublicClaims() {
    return this.publicService.getPublicClaims();
  }
}
```

## Request Header

### Required Header

```http
X-Tenant-Id: abc-insurance
```

### Alternative Header (also supported)

```http
X-Tenant-Slug: abc-insurance
```

### Example cURL Request

```bash
curl -X GET http://localhost:3000/api/claims \
  -H "X-Tenant-Id: abc-insurance" \
  -H "Authorization: Bearer <token>"
```

## Response Types

### Success
- Tenant found and active → Request continues, `req.tenant` is set

### Errors

**401 Unauthorized - Tenant not specified**
```json
{
  "statusCode": 401,
  "message": "Tenant not specified. Please provide X-Tenant-Id header."
}
```

**401 Unauthorized - Tenant not found**
```json
{
  "statusCode": 401,
  "message": "Tenant 'abc-insurance' not found."
}
```

**401 Unauthorized - Inactive tenant**
```json
{
  "statusCode": 401,
  "message": "Tenant 'abc-insurance' is suspended. Only active tenants can access the system."
}
```

## Tenant Object

The `req.tenant` object contains:

```typescript
{
  id: "uuid-1234-5678",
  slug: "abc-insurance",
  name: "ABC Insurance Company",
  config: {
    max_users: 100,
    features: ["voice_ai"],
    branding: { ... }
  },
  status: "active",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-01T00:00:00Z"
}
```

## Testing

### Test with Header

```bash
# Using curl
curl http://localhost:3000/api/claims \
  -H "X-Tenant-Id: abc-insurance"

# Using httpie
http GET http://localhost:3000/api/claims \
  X-Tenant-Id:abc-insurance

# Using Postman
# Add header: X-Tenant-Id = abc-insurance
```

### Integration Test Example

```typescript
import { Test } from '@nestjs/testing';
import { TenantGuard } from '@shared/guards/tenant.guard';

describe('ClaimsController', () => {
  it('should require tenant header', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/claims')
      .expect(401);
    
    expect(response.body.message).toContain('Tenant not specified');
  });

  it('should accept valid tenant header', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/claims')
      .set('X-Tenant-Id', 'abc-insurance')
      .expect(200);
  });
});
```

## Notes

- **Header Priority**: `X-Tenant-Id` is checked first, then `X-Tenant-Slug`
- **Case Insensitive**: Headers work with both lowercase and mixed case
- **Trimming**: Tenant slug is automatically trimmed of whitespace
- **Caching**: Consider adding Redis caching for tenant lookups in production
- **Security**: Always validate tenant in business logic; guard is first line of defense

