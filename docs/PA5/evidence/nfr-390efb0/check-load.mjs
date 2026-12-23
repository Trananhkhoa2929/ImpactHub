import {createRequire} from 'node:module';const pg=createRequire(process.argv[2]+'/server/package.json')('pg');
const c=new pg.Client(process.env.DATABASE_URL);await c.connect();
const q=async s=>(await c.query(s)).rows;
console.log('counts',JSON.stringify((await q(`select (select count(*) from campaign) campaigns,(select count(*) from post) posts,(select count(*) from donation) donations,(select count(*) from user_account) users`))[0]));
console.log('campaign status',JSON.stringify(await q(`select status,count(*) from campaign group by 1 order by 1`)));
console.log('invariant violations (amount_raised <> sum of donations):',(await q(`select count(*) n from campaign c where amount_raised<>coalesce((select sum(amount) from donation d where d.campaign_id=c.id),0)`))[0].n);
console.log('totals',JSON.stringify((await q(`select (select sum(amount_raised) from campaign) raised,(select sum(amount) from donation) donated`))[0]));
await c.end();
