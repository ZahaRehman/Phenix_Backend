import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Auth Module Event Schemas
 *
 * Defines all event types and payloads for the authentication module.
 */

// ============================================================================
// User Registration Events
// ============================================================================

export interface UserRegisteredPayload {
  userId: string;
  email: string;
  phoneNumber?: string;
  registrationMethod: 'email' | 'phone' | 'oauth';
  isGuest: boolean;
}

export type UserRegisteredEvent = EventEnvelope<UserRegisteredPayload>;

// ============================================================================
// User Authentication Events
// ============================================================================

export interface UserLoggedInPayload {
  userId: string;
  email?: string;
  phoneNumber?: string;
  loginMethod: 'email' | 'phone' | 'oauth';
  ipAddress?: string;
  userAgent?: string;
}

export type UserLoggedInEvent = EventEnvelope<UserLoggedInPayload>;

export interface UserLoggedOutPayload {
  userId: string;
  sessionId: string;
  logoutReason?: string;
}

export type UserLoggedOutEvent = EventEnvelope<UserLoggedOutPayload>;

// ============================================================================
// User Profile Events
// ============================================================================

export interface UserProfileUpdatedPayload {
  userId: string;
  updatedFields: string[];
  previousValues?: Record<string, any>;
}

export type UserProfileUpdatedEvent = EventEnvelope<UserProfileUpdatedPayload>;

// ============================================================================
// Password Events
// ============================================================================

export interface PasswordChangedPayload {
  userId: string;
  passwordChangedAt: string;
}

export type PasswordChangedEvent = EventEnvelope<PasswordChangedPayload>;

export interface PasswordResetRequestedPayload {
  userId: string;
  email: string;
  resetToken: string;
}

export type PasswordResetRequestedEvent = EventEnvelope<PasswordResetRequestedPayload>;

export interface PasswordResetCompletedPayload {
  userId: string;
  email: string;
}

export type PasswordResetCompletedEvent = EventEnvelope<PasswordResetCompletedPayload>;

// ============================================================================
// Session Events
// ============================================================================

export interface SessionCreatedPayload {
  userId: string;
  sessionId: string;
  expiresAt: string;
  ipAddress?: string;
}

export type SessionCreatedEvent = EventEnvelope<SessionCreatedPayload>;

export interface SessionExpiredPayload {
  userId: string;
  sessionId: string;
}

export type SessionExpiredEvent = EventEnvelope<SessionExpiredPayload>;

// ============================================================================
// OAuth Events
// ============================================================================

export interface OAuthLinkedPayload {
  userId: string;
  provider: 'google' | 'apple' | 'facebook';
  providerUserId: string;
}

export type OAuthLinkedEvent = EventEnvelope<OAuthLinkedPayload>;

export interface OAuthUnlinkedPayload {
  userId: string;
  provider: 'google' | 'apple' | 'facebook';
}

export type OAuthUnlinkedEvent = EventEnvelope<OAuthUnlinkedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const AUTH_EVENT_TYPES = {
  USER_REGISTERED: 'auth.user.registered',
  USER_LOGGED_IN: 'auth.user.logged_in',
  USER_LOGGED_OUT: 'auth.user.logged_out',
  USER_PROFILE_UPDATED: 'auth.user.profile.updated',
  PASSWORD_CHANGED: 'auth.password.changed',
  PASSWORD_RESET_REQUESTED: 'auth.password.reset.requested',
  PASSWORD_RESET_COMPLETED: 'auth.password.reset.completed',
  SESSION_CREATED: 'auth.session.created',
  SESSION_EXPIRED: 'auth.session.expired',
  OAUTH_LINKED: 'auth.oauth.linked',
  OAUTH_UNLINKED: 'auth.oauth.unlinked',
} as const;
