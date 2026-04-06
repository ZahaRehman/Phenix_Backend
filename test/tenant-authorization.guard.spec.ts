import { TenantAuthorizationGuard } from '../src/shared/guards/tenant-authorization.guard';

function makeCtx(headers: Record<string, string>, user?: any): any {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers, user }),
    }),
  } as any;
}

describe('TenantAuthorizationGuard', () => {
  it('allows when group matches tenant slug', () => {
    const guard = new TenantAuthorizationGuard();
    const ctx = makeCtx(
      { 'x-tenant-slug': 'demo-insurance' },
      { token: { groups: ['/tenant:demo-insurance'] } },
    );
    expect(guard.canActivate(ctx as any)).toBe(true);
  });

  it('allows when tenants claim includes slug', () => {
    const guard = new TenantAuthorizationGuard();
    const ctx = makeCtx(
      { 'x-tenant-slug': 'demo-insurance' },
      { token: { tenants: ['demo-insurance'] } },
    );
    expect(guard.canActivate(ctx as any)).toBe(true);
  });

  it('denies when neither group nor claim present', () => {
    const guard = new TenantAuthorizationGuard();
    const ctx = makeCtx(
      { 'x-tenant-slug': 'demo-insurance' },
      { token: { groups: [], tenants: [] } },
    );
    expect(() => guard.canActivate(ctx as any)).toThrow();
  });
});
