const port = Number(process.env.PORT || 3002);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || (isProduction ? '' : 'dev-only-secret-change-me');
if (!jwtSecret) {
  throw new Error('Set JWT_SECRET in production.');
}

export const env = {
  port,
  isProduction,
  // Comma-separated list, e.g. "http://localhost:5173,http://localhost:3001"
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://localhost:3001,http://localhost:3000,http://127.0.0.1:3001')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret,
  // ADR-003 / TokenService.issue: a token is valid for 2 hours.
  jwtExpiresIn: '2h',
  // ImageStorage: Cloudinary when CLOUDINARY_URL is set; otherwise files are kept in server/uploads (local development only).
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  publicApiUrl: process.env.PUBLIC_API_URL || `http://localhost:${port}`,
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || '',
};
