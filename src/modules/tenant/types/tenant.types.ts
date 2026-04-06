export interface TenantRecord {
  id: string;
  slug: string;
  name: string;
  status: 'active' | 'suspended' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantSchemaRecord {
  id: number;
  tenantId: string;
  schemaName: string;
  migratedVersion: number;
  createdAt: Date;
  updatedAt?: Date;
}
