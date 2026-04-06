/**
 * Password Hasher Provider Interface
 *
 * Abstract class defining the contract for password hashing implementations.
 * Allows different hashing algorithms (bcrypt, argon2, etc.) to be swapped easily.
 *
 * @example
 * ```typescript
 * constructor(@Inject('PasswordHasher') private passwordHasher: PasswordHasher) {}
 * ```
 */
export abstract class PasswordHasher {
  /**
   * Hash a plain text password
   *
   * @param plainPassword - Plain text password to hash
   * @returns Hashed password string
   * @throws Error if hashing fails
   */
  abstract hash(plainPassword: string): Promise<string>;

  /**
   * Compare a plain text password with a hash
   *
   * @param plainPassword - Plain text password to verify
   * @param hash - Hashed password to compare against
   * @returns True if passwords match, false otherwise
   */
  abstract compare(plainPassword: string, hash: string): Promise<boolean>;
}
