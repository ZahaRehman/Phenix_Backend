# Tenant Module

## Overview

The Tenant Module provides tenant resolution and multi-tenancy support for the Phenix backend. It uses a **header-based approach** where tenants are identified via the `X-Tenant-Id` HTTP header.

## Architecture

```
Request with X-Tenant-Id header
    ↓
TenantGuard (src/shared/guards/tenant.guard.ts)
    ↓
TenantsRepository (looks up tenant by slug)
    ↓
Tenant entity (public.tenants table)
    ↓
Request.tenant attached for controllers/services
```

## Components

### 1. Tenant Entity (`entities/tenant.entity.ts`)

Represents a tenant organization stored in the `public.tenants` table.

```typescript
{
  id: UUID,
  slug: string,        // e.g., 'abc-insurance'
  name: string,        // e.g., 'ABC Insurance Company'
  config: JSONB,       // Tenant-specific configuration
  status: 'active' | 'suspended' | 'deleted',
  createdAt: Date,
  updatedAt: Date
}
```

### 2. TenantsRepository (`repositories/tenants.repository.ts`)

Provides methods to query tenants:

- `findBySlug(slug: string)` - Find tenant by slug
- `findById(id: string)` - Find tenant by UUID
- `findAllActive()` - Get all active tenants
- `isActive(slug: string)` - Check if tenant is active

### 3. TenantGuard (`src/shared/guards/tenant.guard.ts`)

NestJS guard that:
- Extracts `X-Tenant-Id` or `X-Tenant-Slug` from request headers
- Validates tenant exists and is active
- Attaches tenant to `request.tenant`

### 4. TenantModule (`tenant.module.ts`)

Wires everything together and exports:
- `TenantsRepository`
- `TenantGuard`
- `Tenant` entity (via TypeOrmModule)

## Usage

### In Controllers

```typescript
import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { TenantGuard } from '@shared/guards/tenant.guard';

@Controller('claims')
@UseGuards(TenantGuard)
export class ClaimsController {
  @Get()
  async getClaims(@Request() req) {
    // req.tenant is automatically available
    const tenantId = req.tenant.id;
    const tenantSlug = req.tenant.slug;
    
    return this.claimsService.getClaims(tenantId);
  }
}
```

### Making API Requests

```bash
# Include X-Tenant-Id header
curl http://localhost:3000/api/claims \
  -H "X-Tenant-Id: abc-insurance"
```

### Database Schema

Tenants are stored in the `public` schema:

```sql
CREATE TABLE public.tenants (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  config JSONB DEFAULT '{}',
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

## Header Approach

### Why Headers?

1. **Simple for API clients** - Easy to set headers in HTTP requests
2. **Mobile-friendly** - Mobile apps can easily set headers
3. **No DNS setup** - No need for subdomain routing
4. **Flexible** - Works for all client types (web, mobile, API)

### Supported Headers

- `X-Tenant-Id` (primary) - Can be slug or UUID
- `X-Tenant-Slug` (alternative) - Tenant slug only

### Example Requests

```bash
# Using X-Tenant-Id (recommended)
curl -H "X-Tenant-Id: abc-insurance" http://localhost:3000/api/claims

# Using X-Tenant-Slug (alternative)
curl -H "X-Tenant-Slug: abc-insurance" http://localhost:3000/api/claims
```

## Security Considerations

1. **Validation**: TenantGuard validates tenant exists and is active
2. **No Cross-Tenant Access**: Always use `req.tenant.id` in services
3. **Repository Pattern**: Use tenant-scoped repositories (future implementation)
4. **Audit Logging**: All tenant access should be logged (future implementation)

## Future Enhancements

- [ ] Redis caching for tenant lookups
- [ ] Tenant-scoped repositories (TenantRepository base class)
- [ ] Audit logging for tenant access
- [ ] Rate limiting per tenant
- [ ] Tenant feature flags from config

