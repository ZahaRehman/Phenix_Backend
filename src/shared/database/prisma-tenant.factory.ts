import { PrismaClient } from '@prisma/client';

/**
 * Prisma tenant isolation helper using transactional search_path.
 * One global PrismaClient is used; per-request tenant isolation is enforced
 * by setting `SET LOCAL search_path TO tenant_{slug}, public` inside a transaction.
 */
export class PrismaTenantClientFactory {
  private static prisma: PrismaClient | null = null;

  static getClient(): PrismaClient {
    if (!this.prisma) {
      this.prisma = new PrismaClient({
        log: [{ emit: 'event', level: 'query' }, 'warn', 'error'],
      });
    }
    return this.prisma;
  }

  /**
   * Run a function with tenant-isolated transaction context.
   * Example usage:
   *   return PrismaTenantClientFactory.withTenant('demo-insurance', async (tx) => tx.claims.findMany());
   *
   * Note: Tenant slugs with hyphens are converted to underscores in schema names.
   * Example: 'test-tenant' becomes 'tenant_test_tenant'
   */
  static async withTenant<T>(tenantSlug: string, fn: (tx: any) => Promise<T>): Promise<T> {
    const prisma = this.getClient();
    // Convert hyphens to underscores to match schema naming convention
    // Schema names are created as: tenant_{slug} where hyphens become underscores
    const normalizedSlug = tenantSlug.replace(/-/g, '_');
    const schema = `tenant_${normalizedSlug}`;
    return prisma.$transaction(async (tx: any) => {
      // Set search_path for this transaction only
      // Quote schema name to handle any special characters safely
      // Use SET (not SET LOCAL) to ensure it persists for all queries in the transaction
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}", public`);
      // Also set it at the connection level as a fallback
      await tx.$executeRawUnsafe(`SET search_path TO "${schema}", public`);
      return fn(tx);
    });
  }
}
