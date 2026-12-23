// Deterministic load data for TC-NFR-01/04: totals 200 campaigns, 1,000 posts, 5,000 donations.
import {createRequire} from 'node:module';const pg=createRequire(process.argv[2]+'/server/package.json')('pg');
const c=new pg.Client(process.env.DATABASE_URL);await c.connect();
if(!c.database.endsWith('impacthub_load'))throw new Error('wrong database');
await c.query('BEGIN');
const n=async t=>Number((await c.query('select count(*) from '+t)).rows[0].count);
if(await n('donation')>10){throw new Error('already generated');}
const hash=(await c.query("select password_hash from user_account limit 1")).rows[0].password_hash;
await c.query(`insert into user_account(email,password_hash,full_name) select 'load'||g||'@impacthub.test',$1,'Load Donor '||g from generate_series(1,100) g`,[hash]);
await c.query(`insert into user_role(user_id,role_id) select id,r from user_account,(values(1),(2)) v(r) where email like 'load%' on conflict do nothing`);
const haveC=await n('campaign');
await c.query(`with o as (select id,row_number() over(order by email)-1 rn from user_account where email like 'load%')
 insert into campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,closed_at,category,created_at)
 select o.id,'Load campaign '||g,'Summary of load campaign '||g||' for community support.',repeat('This load-test campaign supports a local community project. ',8),
 '/photos/books.webp','seed/books',100000000+g*1000000,current_date+30+(g%60),case when g%10=0 then 'CLOSED' else 'ACTIVE' end,case when g%10=0 then now() end,
 (array['Education','Health','Environment','Disaster relief','Animals'])[1+g%5],now()-(g||' minutes')::interval
 from generate_series(1,200-$1::int) g join o on o.rn=g%100`,[haveC]);
const haveP=await n('post');
await c.query(`with a as (select id,row_number() over(order by email)-1 rn from user_account where email like 'load%')
 insert into post(author_id,title,content,status,created_at) select a.id,'Load post '||g,repeat('Community update for load testing. ',6)||g,'PUBLISHED',now()-(g||' seconds')::interval
 from generate_series(1,1000-$1::int) g join a on a.rn=g%100`,[haveP]);
const haveD=await n('donation');
await c.query(`with d as (select id,row_number() over(order by email)-1 rn from user_account where email like 'load%'),
 k as (select id,row_number() over(order by created_at,id)-1 rn,count(*) over() total from campaign where status in ('ACTIVE','CLOSED'))
 insert into donation(id,donor_id,campaign_id,amount,message,is_anonymous,created_at)
 select gen_random_uuid(),d.id,k.id,10000+(g%50)*1000,case when g%3=0 then 'Good luck' end,g%7=0,now()-(g||' seconds')::interval
 from generate_series(1,5000-$1::int) g join d on d.rn=g%100 join k on k.rn=g%k.total`,[haveD]);
await c.query(`update campaign c set amount_raised=coalesce((select sum(amount) from donation d where d.campaign_id=c.id),0)`);
await c.query('COMMIT');await c.query('ANALYZE');
await c.end();
