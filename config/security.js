const isProduction = process.env.NODE_ENV === 'production';
const configuredOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = new Set(configuredOrigins.length ? configuredOrigins : (isProduction ? [] : [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
]));

if (isProduction && allowedOrigins.size === 0) {
  throw new Error('Set FRONTEND_ORIGINS to the comma-separated trusted frontend origins in production.');
}

const cookieSameSite = (process.env.SESSION_COOKIE_SAME_SITE || 'lax').toLowerCase();
if (!['strict', 'lax', 'none'].includes(cookieSameSite)) {
  throw new Error('SESSION_COOKIE_SAME_SITE must be strict, lax, or none.');
}

const cookieOptions = {
  httpOnly: true,
  secure: isProduction || cookieSameSite === 'none',
  sameSite: cookieSameSite,
  path: '/api',
  ...(process.env.SESSION_COOKIE_DOMAIN ? { domain: process.env.SESSION_COOKIE_DOMAIN } : {}),
};

const sessionHours = Number(process.env.ADMIN_SESSION_HOURS || 8);
if (!Number.isFinite(sessionHours) || sessionHours < 1 || sessionHours > 168) {
  throw new Error('ADMIN_SESSION_HOURS must be between 1 and 168.');
}

module.exports = {
  allowedOrigins,
  cookieOptions,
  sessionDurationMs: sessionHours * 60 * 60 * 1000,
};
