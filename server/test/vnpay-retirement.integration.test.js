import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { openDatabase, migrate } from '../src/db.js';
import { SandboxRepository } from '../src/modules/donation/sandbox.repository.js';

test('retirement preserves historical donations and disables legacy funding', async t => {
  const db = await openDatabase({ memory: true });
  t.after(() => db.close());
  const names = (await readdir(new URL('../../database/migrations/', import.meta.url))).filter(n => n.endsWith('.sql')).sort();
  await migrate(db, { migrations: names.filter(n => n < '0011').map(name => ({ name })) });
  const { rows: [user] } = await db.query("INSERT INTO user_account(email,password_hash,full_name) VALUES ('old@example.test','test','Old donor') RETURNING id");
  const { rows: [campaign] } = await db.query("INSERT INTO campaign(organizer_id,title,summary,story,goal_amount,amount_raised,deadline,status,cover_image_url,cover_public_id) VALUES ($1,'Old campaign','Summary','Story',1000000,10000,'2099-01-01','ACTIVE','https://example.test/cover.jpg','fixture') RETURNING id", [user.id]);
  const donation = randomUUID(), topup = randomUUID();
  await db.query("INSERT INTO donation(id,donor_id,campaign_id,amount) VALUES ($1,$2,$3,10000)", [donation,user.id,campaign.id]);
  await db.query("INSERT INTO sandbox_payment_session(id,donor_id,campaign_id,purpose,amount,checkout_url,expires_at) VALUES ($1,$2,NULL,'WALLET_TOP_UP',10000,'https://example.test',now()+interval '1 hour')", [topup,user.id]);
  await migrate(db);
  await migrate(db);
  assert.equal((await db.query('SELECT method FROM donation WHERE id=$1',[donation])).rows[0].method,'DEMO_WALLET');
  assert.equal((await db.query('SELECT amount_raised::text AS n FROM campaign WHERE id=$1',[campaign.id])).rows[0].n,'10000');
  assert.equal((await db.query('SELECT balance::text AS n FROM retired_demo_wallet WHERE user_id=$1',[user.id])).rows[0].n,'2500000');
  assert.equal(await new SandboxRepository(db).findById(topup),null);
  assert.equal((await new SandboxRepository(db).findById(topup,db,false,true)).purpose,'WALLET_TOP_UP');
  await db.query("INSERT INTO user_account(email,password_hash,full_name) VALUES ('new@example.test','test','New donor')");
  assert.equal((await db.query('SELECT count(*)::int AS n FROM retired_demo_wallet')).rows[0].n,1);
  await assert.rejects(db.query("INSERT INTO donation(id,donor_id,campaign_id,amount,method) VALUES ($1,$2,$3,10000,'DEMO_WALLET')",[randomUUID(),user.id,campaign.id]),{code:'23514'});
  await assert.rejects(db.query("INSERT INTO sandbox_payment_session(id,donor_id,campaign_id,purpose,amount,checkout_url,expires_at) VALUES ($1,$2,NULL,'WALLET_TOP_UP',10000,'https://example.test',now()+interval '1 hour')",[randomUUID(),user.id]),{code:'23514'});
});
