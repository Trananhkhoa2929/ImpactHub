// Dedicated, disposable API for Playwright. No development .env or persistent DB.
process.env.NODE_ENV = 'test';
process.env.PORT = '34102';
process.env.CLIENT_ORIGIN = 'http://127.0.0.1:34101';
process.env.PUBLIC_API_URL = 'http://127.0.0.1:34102';
process.env.JWT_SECRET = 'e2e-only-secret-not-for-deployment';
process.env.CLOUDINARY_URL = '';
delete process.env.DATABASE_URL;
const { openDatabase, migrate } = await import('../../../server/src/db.js');
const { createModules } = await import('../../../server/src/container.js');
const { createApp } = await import('../../../server/src/app.js');
const db = await openDatabase({ memory: true });
try {
  await migrate(db);
  const modules = await createModules({
    pool: db,
    imageStorage: {
      upload: async () => ({ url: '/photos/education.webp', publicId: 'e2e-cover' }),
      delete: async () => {},
    },
  });
  const server = createApp(modules).listen(34102, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    await new Promise(resolve => server.close(resolve));
    await db.close();
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  console.log('Playwright API ready with a fresh in-memory database.');
} catch (error) {
  await db.close();
  throw error;
}
