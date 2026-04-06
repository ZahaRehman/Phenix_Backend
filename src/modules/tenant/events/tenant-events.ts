import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Tenant Module Event Schemas
 *
 * Defines all event types and payloads for the tenant module.
 * Critical for multi-tenancy operations and audit trails.
 */

// ============================================================================
// Tenant Lifecycle Events
// ============================================================================

export interface TenantCreatedPayload {
  tenantId: string;
  slug: string;
  name: string;
  createdBy?: string;
  initialConfig?: Record<string, any>;
}

export type TenantCreatedEvent = EventEnvelope<TenantCreatedPayload>;

export interface TenantUpdatedPayload {
  tenantId: string;
  updatedFields: string[];
  previousValues?: Record<string, any>;
  updatedBy?: string;
}

export type TenantUpdatedEvent = EventEnvelope<TenantUpdatedPayload>;

export interface TenantDeletedPayload {
  tenantId: string;
  slug: string;
  deletedBy: string;
  deletionReason?: string;
}

export type TenantDeletedEvent = EventEnvelope<TenantDeletedPayload>;

// ============================================================================
// Tenant Schema Events
// ============================================================================

export interface TenantSchemaCreatedPayload {
  tenantId: string;
  schemaName: string;
  migratedVersion: number;
  createdBy?: string;
}

export type TenantSchemaCreatedEvent = EventEnvelope<TenantSchemaCreatedPayload>;

export interface TenantSchemaMigratedPayload {
  tenantId: string;
  schemaName: string;
  fromVersion: number;
  toVersion: number;
  migrationName?: string;
  executedBy?: string;
}

export type TenantSchemaMigratedEvent = EventEnvelope<TenantSchemaMigratedPayload>;

export interface TenantSchemaDeletedPayload {
  tenantId: string;
  schemaName: string;
  deletedBy: string;
}

export type TenantSchemaDeletedEvent = EventEnvelope<TenantSchemaDeletedPayload>;

// ============================================================================
// Tenant Status Events
// ============================================================================

export interface TenantActivatedPayload {
  tenantId: string;
  activatedBy?: string;
  activationReason?: string;
}

export type TenantActivatedEvent = EventEnvelope<TenantActivatedPayload>;

export interface TenantSuspendedPayload {
  tenantId: string;
  suspendedBy: string;
  suspensionReason: string;
}

export type TenantSuspendedEvent = EventEnvelope<TenantSuspendedPayload>;

export interface TenantReactivatedPayload {
  tenantId: string;
  reactivatedBy: string;
  reactivationReason?: string;
}

export type TenantReactivatedEvent = EventEnvelope<TenantReactivatedPayload>;

// ============================================================================
// Tenant Configuration Events
// ============================================================================

export interface TenantConfigUpdatedPayload {
  tenantId: string;
  configPath: string[];
  previousValue?: any;
  newValue?: any;
  updatedBy?: string;
}

export type TenantConfigUpdatedEvent = EventEnvelope<TenantConfigUpdatedPayload>;

export interface TenantFeatureToggledPayload {
  tenantId: string;
  feature: string;
  enabled: boolean;
  toggledBy?: string;
}

export type TenantFeatureToggledEvent = EventEnvelope<TenantFeatureToggledPayload>;

// ============================================================================
// Tenant Access Events
// ============================================================================

export interface TenantAccessedPayload {
  tenantId: string;
  accessedBy?: string;
  accessType?: 'api' | 'web' | 'admin';
  resource?: string;
}

export type TenantAccessedEvent = EventEnvelope<TenantAccessedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const TENANT_EVENT_TYPES = {
  CREATED: 'tenant.created',
  UPDATED: 'tenant.updated',
  DELETED: 'tenant.deleted',
  SCHEMA_CREATED: 'tenant.schema.created',
  SCHEMA_MIGRATED: 'tenant.schema.migrated',
  SCHEMA_DELETED: 'tenant.schema.deleted',
  ACTIVATED: 'tenant.activated',
  SUSPENDED: 'tenant.suspended',
  REACTIVATED: 'tenant.reactivated',
  CONFIG_UPDATED: 'tenant.config.updated',
  FEATURE_TOGGLED: 'tenant.feature.toggled',
  ACCESSED: 'tenant.accessed',
} as const;
