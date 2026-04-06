import { JwtPayload } from 'jsonwebtoken';

export interface DemoAccessTokenPayload extends JwtPayload {
  claimId: string;
  email: string;
  tenantSlug: string;
  keycloakUserId: string;
  type: 'demo_access';
}

export interface DemoAccessNotes {
  keycloakUserId?: string;
  passwordHash?: string;
  used?: boolean;
  usedAt?: string;
}

export interface DemoAccessResponse {
  accessToken: string;
  refreshToken: string;
  claimId: string;
  preview?: boolean;
  user: {
    id: string;
    email: string;
    keycloakId: string | null;
    firstName?: string | null;
    lastName?: string | null;
  };
}

export interface KeycloakUserRepresentation {
  id: string;
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  emailVerified?: boolean;
}

export interface CreateUserForClaimResult {
  keycloakUserId: string;
}

export interface ClaimData {
  claimantName: string | null;
  claimantEmail: string | null;
}
