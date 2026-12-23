import { migrations } from './migrations.generated.js';

function httpsOrigin(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      value === url.origin
    );
  } catch {
    return false;
  }
}

export function validateDeploymentEnv(e = process.env) {
  const invalid = [];
  try {
    const db = new URL(e.DATABASE_URL);
    if (
      !['postgres:', 'postgresql:'].includes(db.protocol) ||
      !db.hostname ||
      ['localhost', '127.0.0.1', '[::1]'].includes(db.hostname) ||
      !['require', 'verify-ca', 'verify-full'].includes(db.searchParams.get('sslmode'))
    )
      invalid.push('DATABASE_URL');
  } catch {
    invalid.push('DATABASE_URL');
  }
  if (!e.JWT_SECRET || e.JWT_SECRET.length < 32 || e.JWT_SECRET === 'dev-only-secret-change-me')
    invalid.push('JWT_SECRET');
  try {
    const cloud = new URL(e.CLOUDINARY_URL);
    if (cloud.protocol !== 'cloudinary:' || !cloud.hostname || !cloud.username || !cloud.password)
      invalid.push('CLOUDINARY_URL');
  } catch {
    invalid.push('CLOUDINARY_URL');
  }
  if (!e.CLIENT_ORIGIN || !e.CLIENT_ORIGIN.split(',').every((origin) => httpsOrigin(origin.trim())))
    invalid.push('CLIENT_ORIGIN');
  if (!httpsOrigin(e.PUBLIC_API_URL)) invalid.push('PUBLIC_API_URL');
  if (e.GOOGLE_CLIENT_ID || e.GOOGLE_CLIENT_SECRET || e.GOOGLE_REDIRECT_URI) {
    if (
      !e.GOOGLE_CLIENT_ID ||
      !e.GOOGLE_CLIENT_SECRET ||
      !e.CLIENT_ORIGIN?.split(',')
        .map((s) => s.trim() + '/api/auth/google/callback')
        .includes(e.GOOGLE_REDIRECT_URI)
    )
      invalid.push('GOOGLE OAuth configuration');
  }
  if (e.PAY_SANDBOX_HOSTED && !['true', 'false'].includes(e.PAY_SANDBOX_HOSTED)) invalid.push('PAY_SANDBOX_HOSTED');
  if (e.PAY_SANDBOX_HOSTED === 'true' && !/^[a-f0-9]{64,}$/i.test(e.PAY_SANDBOX_VNPAY_HASH_SECRET || '')) {
    invalid.push('PAY_SANDBOX_VNPAY_HASH_SECRET');
  }
  if (invalid.length) throw new Error('Invalid deployment configuration: ' + invalid.join(', '));
}

export async function initializeVercelApp() {
  validateDeploymentEnv();
  // Load production modules only on request, after checking credentials.
  const [{ openDatabase, migrate }, { createModules }, { createApp }, { todayInVietnam }] = await Promise.all([
    import('../db.js'),
    import('../container.js'),
    import('../app.js'),
    import('../shared/clock.js'),
  ]);
  const db = await openDatabase();
  try {
    await migrate(db, { migrations });
    const modules = await createModules({ pool: db });
    try {
      await modules.campaignService.closeExpired(todayInVietnam());
    } catch {
      console.error('Start-up close of expired campaigns failed; will retry during normal campaign requests.');
    }
    return createApp(modules);
  } catch (error) {
    await db.close().catch(() => {});
    throw error;
  }
}
