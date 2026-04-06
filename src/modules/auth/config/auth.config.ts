import { registerAs } from '@nestjs/config';

export default registerAs('auth', () => ({
  secret: process.env.JWT_SECRET,
  accessTokenExpiry: process.env.JWT_ACCESS_TOKEN_EXPIRY,
  refreshTokenExpiry: process.env.JWT_REFRESH_TOKEN_EXPIRY,
}));
