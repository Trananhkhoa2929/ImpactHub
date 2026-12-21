// Local development data: demo accounts and sample campaigns in every status of BR-09.
// Do not run against the production database. Run `npm run db:migrate` first.
import { randomUUID } from 'node:crypto';
import {openDatabase,migrate} from '../src/db.js';
import { PasswordHasher } from '../src/services/PasswordHasher.js';
import { todayInVietnam } from '../src/shared/clock.js';

if (process.env.NODE_ENV === 'production') {
  console.error('seed-dev is for local development only.');
  process.exit(1);
}

const DEFAULT_PASSWORD = 'Demo@2026';
const PASSWORD = process.env.SEED_PASSWORD || DEFAULT_PASSWORD;

// A development NODE_ENV alone is not proof that a remote database is safe to seed.
if (process.env.DATABASE_URL) {
  let target;
  try {
    target = new URL(process.env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(target.protocol) || !target.hostname || !target.pathname.slice(1)) {
      throw new Error('Invalid PostgreSQL URL.');
    }
  } catch {
    console.error('Invalid DATABASE_URL; seed aborted before connecting.');
    process.exit(1);
  }
  const hasHostOverride = [...target.searchParams.keys()].some(key => ['host', 'hostaddr'].includes(key.toLowerCase()));
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname.toLowerCase()) && !hasHostOverride;
  if (!local) {
    if (process.env.ALLOW_REMOTE_DEMO_SEED !== 'true' || !process.env.SEED_PASSWORD?.trim() || PASSWORD === DEFAULT_PASSWORD) {
      console.error('Remote demo seed blocked. Only for a dedicated non-production database, explicitly set ALLOW_REMOTE_DEMO_SEED=true and a non-default SEED_PASSWORD.');
      process.exit(1);
    }
    console.warn('Remote demo seed explicitly enabled. Verify this is a dedicated non-production database.');
  }
}
const ROLE = { DONOR: 1, ORGANIZER: 2, VOLUNTEER: 3, ADMIN: 4 };
const USERS = [
  { email: 'admin@impacthub.test', fullName: 'ImpactHub Admin', roles: ['DONOR', 'ORGANIZER', 'ADMIN'] },
  { email: 'organizer@impacthub.test', fullName: 'Olivia Bennett', roles: ['DONOR', 'ORGANIZER'] },
  // Donor only, as after an administrator removes the Organizer role (UC-15): for checking role-based screens.
  { email: 'donor@impacthub.test', fullName: 'Sophia Turner', roles: ['DONOR'] },
  { email: 'greenhope@impacthub.test', fullName: 'Green Hope Foundation', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'readingbridge@impacthub.test', fullName: 'Reading Bridge Club', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'centralrelief@impacthub.test', fullName: 'Central Relief Network', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'pawsrescue@impacthub.test', fullName: 'Paws Rescue Brookfield', roles: ['DONOR', 'ORGANIZER'] },
];

const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// Covers are the illustrative photos of the Web App (demo-ui/public/photos); publicId "seed/…" is never deleted.
const CAMPAIGNS = [
  { owner: 'greenhope@impacthub.test', status: 'ACTIVE', days: 18, goal: 100000000, cover: 'environment',
    title: 'Clean water for Pine Valley schools',
    summary: 'Safe drinking water systems for six primary schools in Pine Valley.',
    story: 'More than 1,200 students at six primary schools in Pine Valley walk to streams for drinking water. This campaign supports safe, clean water systems for their schools.' },
  { owner: 'readingbridge@impacthub.test', status: 'ACTIVE', days: 25, goal: 50000000, cover: 'books',
    title: 'Books for Riverdale kids',
    summary: 'Reading corners and books for children in the Riverdale.',
    story: 'Support reading corners and books for children throughout the Riverdale.' },
  { owner: 'centralrelief@impacthub.test', status: 'ACTIVE', days: 6, goal: 300000000, cover: 'disaster',
    title: 'Flood relief for River County',
    summary: 'Emergency essentials for families affected by severe flooding.',
    story: 'Provide emergency essentials to families affected by severe flooding in River County.' },
  { owner: 'pawsrescue@impacthub.test', status: 'ACTIVE', days: 9, goal: 40000000, cover: 'animals',
    title: 'Stray animal shelter in Brookfield',
    summary: 'Shelter, food and care for abandoned cats and dogs in Brookfield.',
    story: 'Help support shelter, food, and care for abandoned cats and dogs in Brookfield.' },
  { owner: 'organizer@impacthub.test', status: 'ACTIVE', days: 20, goal: 50000000, cover: 'education',
    title: 'School supplies for rural students',
    summary: 'School materials and supplies for rural students.',
    story: 'School materials and supplies for rural students.' },
  { owner: 'organizer@impacthub.test', status: 'PENDING_APPROVAL', days: 30, goal: 120000000, cover: 'disaster',
    title: 'Emergency relief for flood victims',
    summary: 'Urgent flood relief for affected households.',
    story: 'Urgent flood relief for affected households.' },
  { owner: 'organizer@impacthub.test', status: 'REJECTED', days: 24, goal: 80000000, cover: 'meals',
    title: 'Warm meals for children',
    summary: 'Nutritious meals for children in need.',
    story: 'Help provide nutritious meals to children in need.',
    reason: 'Explain where the meals will be served and how many children will receive them.' },
  { owner: 'organizer@impacthub.test', status: 'DRAFT', days: null, goal: null, cover: null,
    title: 'Warm winter for highland children', summary: null, story: null },
];

const pool=await openDatabase();
try {
  await migrate(pool);
  await pool.transaction(async client=>{
  const hash = await new PasswordHasher(12).hash(PASSWORD);
  const ids = {};
  for (const user of USERS) {
    const { rows } = await client.query(
      `INSERT INTO user_account (email, password_hash, full_name) VALUES ($1, $2, $3)
       ON CONFLICT ((lower(email))) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [user.email, hash, user.fullName],
    );
    ids[user.email] = rows[0].id;
    for (const role of user.roles) {
      await client.query('INSERT INTO user_role (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [rows[0].id, ROLE[role]]);
    }
  }

  const { rows: [{ count }] } = await client.query('SELECT count(*)::int AS count FROM campaign');
  if (count === 0) {
    const today = todayInVietnam();
    const adminId = ids['admin@impacthub.test'];
    for (const c of CAMPAIGNS) {
      const { rows } = await client.query(
        `INSERT INTO campaign (organizer_id, title, summary, story, cover_image_url, cover_public_id, goal_amount, deadline, status, rejection_reason, category)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
        [ids[c.owner], c.title, c.summary, c.story, c.cover && `/photos/${c.cover}.webp`, c.cover && `seed/${c.cover}`,
          c.goal, c.days === null ? null : addDays(today, c.days), c.status, c.reason ?? null, ({environment:'Environment',disaster:'Disaster relief',animals:'Animals',meals:'Health'})[c.cover]||'Education'],
      );
      // Seed real demo-wallet records only for campaigns created in this transaction.
      // Debit, insert and progress update are atomic; a repeated seed cannot debit again.
      const demo = ({
        'School supplies for rural students': { donor: 'admin@impacthub.test', amount: 500000, anonymous: false },
        'Clean water for Pine Valley schools': { donor: 'donor@impacthub.test', amount: 100000, anonymous: true },
      })[c.title];
      if (c.status === 'ACTIVE' && demo) {
        const donorId = ids[demo.donor];
        const campaignId = rows[0].id;
        const { rowCount } = await client.query(
          'UPDATE wallet SET balance = balance - $2, updated_at = now() WHERE user_id = $1 AND balance >= $2',
          [donorId, demo.amount],
        );
        if (rowCount === 1) {
          await client.query(
            'INSERT INTO donation (id, donor_id, campaign_id, amount, message, is_anonymous) VALUES ($1, $2, $3, $4, $5, $6)',
            [randomUUID(), donorId, campaignId, demo.amount, 'Sample demo donation', demo.anonymous],
          );
          await client.query('UPDATE campaign SET amount_raised = amount_raised + $2 WHERE id = $1', [campaignId, demo.amount]);
        } else {
          console.log('Skipped a sample donation because its demo wallet has insufficient funds.');
        }
      }
      if (c.status === 'ACTIVE' || c.status === 'REJECTED') {
        await client.query(
          'INSERT INTO campaign_review (campaign_id, admin_id, decision, comment) VALUES ($1, $2, $3, $4)',
          [rows[0].id, adminId, c.status === 'ACTIVE' ? 'APPROVED' : 'REJECTED', c.reason ?? null],
        );
      }
    }
    console.log(`Inserted ${CAMPAIGNS.length} sample campaigns.`);
  } else {
    console.log('Campaigns already exist; sample campaigns were not inserted.');
  }
  const {rows:[postCount]}=await client.query('SELECT count(*)::int AS count FROM post');
  if(!postCount.count){await client.query("INSERT INTO post(author_id,title,content,status) VALUES ($1,'Small acts, big impact','Share your ideas for supporting local communities.','PUBLISHED')",[ids['donor@impacthub.test']]);}
  });
  console.log(`Demo accounts: ${USERS.map((u) => u.email).join(', ')}`);
} catch (error) {

  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.close();
}
