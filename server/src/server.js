import { createApp } from './app.js';
import { env } from './config/env.js';
import { openDatabase, migrate } from './db.js';
import { getSecret } from './auth.js';

const db=await openDatabase();
try {
  await migrate(db);
  const app=createApp(db,await getSecret());
  const server=app.listen(env.port,env.host,()=>console.log(`ImpactHub API: http://${env.host}:${env.port} (${db.kind})`));
  server.on('error',async error=>{console.error(error.message);await db.close();process.exitCode=1;});
  let stopping=false;
  for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{
    if(stopping)return;
    stopping=true;
    server.close(async()=>{await db.close();process.exit(0);});
  });
} catch(error) {
  await db.close();
  throw error;
}
