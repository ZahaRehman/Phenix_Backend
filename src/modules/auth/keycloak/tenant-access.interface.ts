export interface ITenantAccessService {
  grantTenantAccess(keycloakUserId: string, tenantSlug: string): Promise<void>;
}
