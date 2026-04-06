/* eslint-disable @typescript-eslint/no-unused-vars */
type UserRepresentation = any;
type GroupRepresentation = any;

export interface IKeycloakService {
  createUser(userData: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    emailVerified?: boolean;
  }): Promise<string>;

  findUserByEmail(email: string): Promise<UserRepresentation | null>;

  findUserById(userId: string): Promise<UserRepresentation | null>;

  updateUser(userId: string, userData: Partial<UserRepresentation>): Promise<void>;

  resetPassword(userId: string, password: string, temporary?: boolean): Promise<void>;

  getUserGroups(userId: string): Promise<GroupRepresentation[]>;

  addUserToGroup(userId: string, groupId: string): Promise<void>;

  removeUserFromGroup(userId: string, groupId: string): Promise<void>;

  findOrCreateGroup(groupName: string): Promise<GroupRepresentation>;

  getGroupByName(groupName: string): Promise<GroupRepresentation | null>;

  assignRealmRole(userId: string, roleName: string): Promise<void>;

  getUserRealmRoles(userId: string): Promise<string[]>;
}
