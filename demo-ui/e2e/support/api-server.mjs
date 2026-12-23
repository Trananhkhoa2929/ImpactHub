// Dedicated, disposable API for Playwright. No development .env or persistent DB.
process.env.NODE_ENV = 'test';
process.env.PORT = '34102';
process.env.CLIENT_ORIGIN = 'http://127.0.0.1:34101';
process.env.PUBLIC_API_URL = 'http://127.0.0.1:34102';
process.env.JWT_SECRET = 'e2e-only-secret-not-for-deployment';
process.env.CLOUDINARY_URL = '';
process.env.PAY_SANDBOX_URL = 'http://127.0.0.1:34103';
process.env.PAY_SANDBOX_RETURN_URL = 'http://127.0.0.1:34101/payments/vnpay/return';
process.env.PAY_SANDBOX_IPN_URL = 'http://127.0.0.1:34102/api/donations/sandbox/ipn';
process.env.PAY_SANDBOX_VNPAY_TMN_CODE = 'E2EVNPAY';
const hosted = process.env.IMPACTHUB_E2E_HOSTED_SANDBOX === '1';
process.env.PAY_SANDBOX_HOSTED = hosted ? 'true' : 'false';
process.env.PAY_SANDBOX_VNPAY_HASH_SECRET = hosted ? 'ab'.repeat(32) : 'e2e-local-simulator-only';
delete process.env.DATABASE_URL;
const { openDatabase, migrate } = await import('../../../server/src/db.js');
const { createModules } = await import('../../../server/src/container.js');
const { createApp } = await import('../../../server/src/app.js');
const { configureProxyKeepAlive } = await import('../../../server/src/http-server.js');
const { buildServer } = await import('../../../server/node_modules/pay-sandbox/dist/index.js');
const sandbox = await buildServer({ config: { host: '127.0.0.1', port: 34103, providers: { vnpay: {
  tmnCode: process.env.PAY_SANDBOX_VNPAY_TMN_CODE,
  hashSecret: process.env.PAY_SANDBOX_VNPAY_HASH_SECRET,
  ipnUrl: process.env.PAY_SANDBOX_IPN_URL,
  ipnMethod: 'GET', defaultReturnUrl: process.env.PAY_SANDBOX_RETURN_URL,
} } } });
const db = await openDatabase({ memory: true });
try {
  await sandbox.app.listen({ host: '127.0.0.1', port: 34103 });
  await migrate(db);
  // Initial authority exists only in this in-memory test database. The scenario
  // grants ADMIN to a different, newly registered account through the real UI.
  const { default: bcrypt } = await import('../../../server/node_modules/bcryptjs/index.js');
  const { bootstrapAdmin } = await import('./accounts.ts');
  const { rows: [admin] } = await db.query(
    'INSERT INTO user_account(full_name,email,password_hash) VALUES ($1,$2,$3) RETURNING id',
    [bootstrapAdmin.name, bootstrapAdmin.email, await bcrypt.hash(bootstrapAdmin.password, 12)],
  );
  await db.query("INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name='ADMIN'", [admin.id]);
  const modules = await createModules({
    pool: db,
    imageStorage: {
      upload: async () => ({ url: '/photos/education.webp', publicId: 'e2e-cover' }),
      delete: async () => {},
    },
  });
  // Stands in for Google: approves at once and returns to the callback of the Web App.
  modules.googleClient = {
    isEnabled: () => true,
    resolveRedirectUri: () => 'http://127.0.0.1:34101/api/auth/google/callback',
    getAuthorizationUrl: ({ state, redirectUri }) => redirectUri + '?code=e2e-google-code&state=' + encodeURIComponent(state),
    verifyCode: async () => ({ sub: 'e2e-google-sub', email: 'e2e-google@impacthub.test', emailVerified: true, name: 'E2E Google User' }),
  };
  // All scenarios log in from one address; together they exceed the limit of 30 attempts in 15 minutes.
  const server = configureProxyKeepAlive(createApp(modules, { authRateLimitEnabled: false }).listen(34102, '127.0.0.1'));
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    await new Promise(resolve => server.close(resolve));
    await sandbox.app.close();
    await db.close();
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  console.log('Playwright API ready with a fresh in-memory database.');
} catch (error) {
  await db.close();
  throw error;
}
