// Local development data: demo accounts and sample campaigns in every status of BR-09.
// Do not run against the production database. Run `npm run db:migrate` first.
import {openDatabase,migrate} from '../src/db.js';
import { PasswordHasher } from '../src/services/PasswordHasher.js';
import { todayInVietnam } from '../src/shared/clock.js';

if (process.env.NODE_ENV === 'production') {
  console.error('seed-dev is for local development only.');
  process.exit(1);
}

const PASSWORD = process.env.SEED_PASSWORD || 'Demo@2026';
const ROLE = { DONOR: 1, ORGANIZER: 2, VOLUNTEER: 3, ADMIN: 4 };
const USERS = [
  { email: 'admin@impacthub.test', fullName: 'ImpactHub Admin', roles: ['DONOR', 'ORGANIZER', 'ADMIN'] },
  { email: 'organizer@impacthub.test', fullName: 'Minh Anh', roles: ['DONOR', 'ORGANIZER'] },
  // Donor only, as after an administrator removes the Organizer role (UC-15): for checking role-based screens.
  { email: 'donor@impacthub.test', fullName: 'Lan Pham', roles: ['DONOR'] },
  { email: 'greenhope@impacthub.test', fullName: 'Green Hope Foundation', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'readingbridge@impacthub.test', fullName: 'Reading Bridge Club', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'centralrelief@impacthub.test', fullName: 'Central Relief Network', roles: ['DONOR', 'ORGANIZER'] },
  { email: 'pawsrescue@impacthub.test', fullName: 'Paws Rescue Da Nang', roles: ['DONOR', 'ORGANIZER'] },
];

const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// Covers are the illustrative photos of the Web App (demo-ui/public/photos); publicId "seed/…" is never deleted.
const CAMPAIGNS = [
  { owner: 'greenhope@impacthub.test', status: 'ACTIVE', days: 18, goal: 100000000, cover: 'environment',
    title: 'Clean water for Ha Giang schools',
    summary: 'Safe drinking water systems for six primary schools in Ha Giang.',
    story: 'More than 1,200 students at six primary schools in Ha Giang walk to streams for drinking water. This campaign supports safe, clean water systems for their schools.' },
  { owner: 'readingbridge@impacthub.test', status: 'ACTIVE', days: 25, goal: 50000000, cover: 'books',
    title: 'Books for Mekong Delta kids',
    summary: 'Reading corners and books for children in the Mekong Delta.',
    story: 'Support reading corners and books for children throughout the Mekong Delta.' },
  { owner: 'centralrelief@impacthub.test', status: 'ACTIVE', days: 6, goal: 300000000, cover: 'disaster',
    title: 'Flood relief for Central Vietnam',
    summary: 'Emergency essentials for families affected by severe flooding.',
    story: 'Provide emergency essentials to families affected by severe flooding in Central Vietnam.' },
  { owner: 'pawsrescue@impacthub.test', status: 'ACTIVE', days: 9, goal: 40000000, cover: 'animals',
    title: 'Stray animal shelter in Da Nang',
    summary: 'Shelter, food and care for abandoned cats and dogs in Da Nang.',
    story: 'Help support shelter, food, and care for abandoned cats and dogs in Da Nang.' },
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
await migrate(pool);
try {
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
  console.log(`Demo accounts (password "${PASSWORD}"): ${USERS.map((u) => u.email).join(', ')}`);
} catch (error) {

  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.close();
}
