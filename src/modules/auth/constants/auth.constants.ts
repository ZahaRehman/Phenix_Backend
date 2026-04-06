/**
 * Auth Module Constants
 *
 * Centralized configuration for authentication module.
 */

export const AUTH_CONSTANTS = {
  /**
   * Password hashing configuration
   */
  PASSWORD: {
    SALT_ROUNDS: 10,
    MIN_LENGTH: 8,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBER: true,
    REQUIRE_SPECIAL_CHAR: true,
    PATTERN: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
  },

  /**
   * JWT configuration (for future implementation)
   */
  JWT: {
    ACCESS_TOKEN_EXPIRY: '15m',
    REFRESH_TOKEN_EXPIRY: '7d',
  },

  /**
   * Session configuration (for future implementation)
   */
  SESSION: {
    MAX_AGE: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  },
} as const;
