// Read-only checks on E2 (TC-F01-32 and the reading part of TC-F01-12): no account, no data is created.
import { createHmac } from 'node:crypto';
const W='https://impacthub-khoa-web.vercel.app', A='https://impacthub-khoa-api.vercel.app';
const b=(o)=>Buffer.from(JSON.stringify(o)).toString('base64url'); const now=Math.floor(Date.now()/1000);
const h=b({alg:'HS256',typ:'JWT'}), p=b({sub:'00000000-0000-4000-8000-000000000001',roles:['ADMIN'],iat:now,exp:now+7200});
const forged=`${h}.${p}.${createHmac('sha256','not-the-secret').update(h+'.'+p).digest('base64url')}`, none=`${b({alg:'none',typ:'JWT'})}.${p}.`;
const tokens={'no token':null,'malformed token':'abc.def','token with a forged signature':forged,'token with alg none':none};
const paths=['/api/users','/api/my/campaigns','/api/donations','/api/admin/campaigns/pending','/api/admin/reports'];
console.log(new Date().toISOString()); let bad=0;
await Promise.all([W,A].flatMap(o=>Object.entries(tokens).map(async([n,t])=>{ const r=await Promise.all(paths.map(async x=>(await fetch(o+x,{redirect:'manual',headers:t?{Authorization:'Bearer '+t}:{}})).status)); if(r.some(s=>s!==401))bad++; console.log(o.includes('web')?'web':'api',n,paths.map((x,i)=>x+' '+r[i]).join(', ')); })));
const cookie=await fetch(W+'/api/auth/me',{headers:{Cookie:'impacthub_session='+forged}}); console.log('me with a forged cookie',cookie.status,(await cookie.text()).slice(0,80));
for(const o of [W,A]){const r=await fetch(o.replace('https','http')+'/',{redirect:'manual'}); const s=await fetch(o+'/api/health'); console.log(o,'http ->',r.status,r.headers.get('location'),'HSTS',s.headers.get('strict-transport-security'));}
console.log(bad?'NOT all 401':'all 401');
