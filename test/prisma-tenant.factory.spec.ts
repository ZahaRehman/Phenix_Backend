import { PrismaTenantClientFactory } from '../src/shared/database/prisma-tenant.factory';

describe('PrismaTenantClientFactory.withTenant', () => {
  it('sets search_path to tenant schema and public', async () => {
    const execCalls: string[] = [];
    const fakeTx: any = {
      $executeRawUnsafe: async (sql: string) => {
        execCalls.push(sql);
      },
    };
    const fakePrisma: any = {
      $transaction: async (fn: (tx: any) => Promise<any>) => fn(fakeTx),
    };

    // Monkey patch getClient for this test
    const origGetClient = (PrismaTenantClientFactory as any).getClient;
    (PrismaTenantClientFactory as any).getClient = () => fakePrisma;

    try {
      await PrismaTenantClientFactory.withTenant('demo_insurance', async () => undefined);
      expect(execCalls.length).toBe(1);
      expect(execCalls[0]).toBe('SET LOCAL search_path TO tenant_demo_insurance, public');
    } finally {
      (PrismaTenantClientFactory as any).getClient = origGetClient;
    }
  });
});
