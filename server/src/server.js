import { openDatabase, migrate } from './db.js';
import { createApp } from './app.js';
import { createModules } from './container.js';
import { env } from './config/env.js';
import { todayInVietnam } from './shared/clock.js';
import { configureProxyKeepAlive } from './http-server.js';

let modules = null;
{
  const db=await openDatabase();
  await migrate(db);
  modules = await createModules({pool:db});
  // PA3 §4.5: the automatic close also runs at API start-up.
  try {
    const closed = await modules.campaignService.closeExpired(todayInVietnam());
    if (closed) console.log(`Closed ${closed} campaign(s) whose deadline has passed.`);
  } catch (error) {
    console.error(`Start-up close of expired campaigns failed: ${error.message}`);
  }
}

const server = createApp(modules).listen(env.port, () => {
  console.log(`ImpactHub API: http://localhost:${env.port}`);
});
configureProxyKeepAlive(server);
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
