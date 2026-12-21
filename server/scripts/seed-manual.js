// Local manual-testing fixtures. Additive: never reset existing users, balances or campaigns.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createConnection } from 'node:net';
import { openDatabase, migrate } from '../src/db.js';
import { PasswordHasher } from '../src/services/PasswordHasher.js';
import { todayInVietnam } from '../src/shared/clock.js';
import { CampaignRepository } from '../src/repositories/CampaignRepository.js';
import { DonationRepository } from '../src/modules/donation/donation.repository.js';
import { SandboxRepository } from '../src/modules/donation/sandbox.repository.js';
import { DonationService } from '../src/modules/donation/donation.service.js';

export const MANUAL_PASSWORD = 'ImpactHub@2026';
export const MANUAL_ACCOUNTS = [
  {
    "email": "ethan.carter@impacthub.test",
    "name": "Ethan Carter",
    "roles": [
      "ADMIN"
    ]
  },
  {
    "email": "olivia.bennett@impacthub.test",
    "name": "Olivia Bennett",
    "roles": [
      "DONOR",
      "ORGANIZER"
    ]
  },
  {
    "email": "sophia.turner@impacthub.test",
    "name": "Sophia Turner",
    "roles": [
      "DONOR"
    ]
  },
  {
    "email": "liam.parker@impacthub.test",
    "name": "Liam Parker",
    "roles": [
      "VOLUNTEER"
    ]
  },
  {
    "email": "emma.wilson@impacthub.test",
    "name": "Emma Wilson",
    "roles": [
      "DONOR"
    ]
  }
];
const ORGANIZER = 'olivia.bennett@impacthub.test';
const COMMUNITY_DONOR = 'emma.wilson@impacthub.test';
export const MANUAL_CAMPAIGNS = [
  {
    "title": "A Little Library for Mountain Schools",
    "category": "Education",
    "cover": "books",
    "status": "ACTIVE",
    "goal": 15000000,
    "days": 35,
    "contribution": 500000,
    "summary": "Help create a welcoming reading corner with books, shelves and school supplies for young children.",
    "story": "A good book can open up a whole new world. Olivia and her friends are setting up a small reading corner where children can borrow books and read together after school.\n\nThe planned budget includes VND 9 million for children's books, VND 4 million for shelves and reading tables, and VND 2 million for transport and school supplies. The team will choose age-appropriate books, record every item before delivery and share updates from the reading sessions.\n\nEven a small contribution can help get the first reading sessions started."
  },
  {
    "title": "Warm Meals for Working Families",
    "category": "Health",
    "cover": "meals",
    "status": "ACTIVE",
    "goal": 12000000,
    "days": 21,
    "contribution": 350000,
    "summary": "Help prepare balanced meals for workers and families facing difficult times.",
    "story": "After a long shift, a nourishing meal can make a real difference. Our volunteers plan to prepare 300 meals and distribute them at a community space near local workers' housing.\n\nEach meal is budgeted at VND 35,000. The remaining funds cover containers, drinking water and transport. Ingredients will be bought on the day and meals prepared in small batches to keep them fresh.\n\nThe team will publish a spending summary and the number of meals delivered after each session."
  },
  {
    "title": "A Safe Home for Abandoned Dogs",
    "category": "Animals",
    "cover": "animals",
    "status": "ACTIVE",
    "goal": 20000000,
    "days": 42,
    "contribution": 200000,
    "summary": "Provide food, health checks and better temporary shelter for dogs waiting to be adopted.",
    "story": "Our small foster shelter welcomes dogs that need time to recover before finding a new family. We want to provide reliable meals and a clean, dry place for every dog in our care.\n\nThe budget includes VND 10 million for food, VND 6 million for veterinary checks and vaccinations, and VND 4 million for shelter repairs and cleaning supplies. Volunteers take turns handling daily care.\n\nEvery contribution gives the team more time to help these dogs recover and find suitable homes."
  },
  {
    "title": "A Greener Corner for Our Neighborhood",
    "category": "Environment",
    "cover": "forest",
    "status": "ACTIVE",
    "goal": 8000000,
    "days": 28,
    "contribution": 400000,
    "summary": "Contribute seedlings and shared tools to restore a small green space in the neighborhood.",
    "story": "A group of neighbors wants to turn an unused patch of land into a welcoming green space. Planting will take place on a weekend, with volunteers assigned to water and care for the plants afterwards.\n\nThe planned budget is VND 5 million for seedlings, VND 2 million for soil and compost, and VND 1 million for shared tools. We will choose plants that suit the available space and the care we can provide.\n\nWe hope this becomes a small place that everyone can enjoy and look after together."
  },
  {
    "title": "Weekend Reading Club for Children",
    "category": "Education",
    "cover": "books",
    "status": "PENDING_APPROVAL",
    "goal": 10000000,
    "days": 40,
    "summary": "Bring picture books and weekend reading activities to a local community space.",
    "story": "Olivia and her friends are planning four reading sessions for children aged six to ten. Each session includes storytelling, small-group reading and a simple craft activity.\n\nThe team has budgeted VND 6 million for picture books, VND 2 million for activity materials and VND 2 million for seating and transport. The books will remain available for children to borrow after the program.\n\nThis campaign is awaiting review before it can accept contributions."
  },
  {
    "title": "A Community Kitchen for Local Workers",
    "category": "Health",
    "cover": "meals",
    "status": "REJECTED",
    "goal": 15000000,
    "days": 30,
    "reason": "Add the meal distribution location, the number of meals per session and a detailed budget before resubmitting.",
    "summary": "Help establish a weekend community kitchen for workers living nearby.",
    "story": "The team would like to run a community kitchen every Sunday morning and invite local workers to share a meal. The plan is being revised to include a clearer distribution schedule and budget.\n\nOlivia will add the location, expected meal count and details of the person responsible for buying ingredients before resubmitting the campaign for review."
  },
  {
    "title": "Warm Coats for the Journey to School",
    "category": "Education",
    "cover": "books",
    "status": "DRAFT",
    "goal": 6000000,
    "days": 50,
    "summary": "Prepare warm coats and socks for children as colder weather approaches.",
    "story": "Our team wants to provide well-fitting coats and warm socks for children. Olivia is gathering the required quantities, clothing sizes and transport details before submitting the campaign for review."
  }
];
const addDays = (today, days) => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export async function seedManualData(db) {
  const hasher = new PasswordHasher(12);
  const hash = await hasher.hash(MANUAL_PASSWORD);
  const today = todayInVietnam();
  return db.transaction(async tx => {
    const ids = {};
    let accountsCreated = 0;
    let campaignsCreated = 0;
    let donationsCreated = 0;
    for (const account of MANUAL_ACCOUNTS) {
      const { rows: [existing] } = await tx.query('SELECT id, password_hash FROM user_account WHERE lower(email)=$1', [account.email]);
      if (existing && !(await hasher.matches(MANUAL_PASSWORD, existing.password_hash))) {
        throw new Error(`${account.email} already exists with a different password; no account was reset.`);
      }
      const { rows: [user] } = existing ? { rows: [existing] } : await tx.query(
        'INSERT INTO user_account(full_name,email,password_hash,bio) VALUES ($1,$2,$3,$4) RETURNING id',
        [account.name, account.email, hash, account.roles.includes('ORGANIZER') ? 'Working together on small projects that make a difference in our community.' : 'Happy to support thoughtful projects and lend a hand in the community.'],
      );
      if (!existing) accountsCreated += 1;
      ids[account.email] = user.id;
      await tx.query('INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name=ANY($2::text[]) ON CONFLICT DO NOTHING', [user.id, account.roles]);
    }
    const donationService = new DonationService({
      donationRepository: new DonationRepository(db), sandboxRepository: new SandboxRepository(db),
      campaignRepository: new CampaignRepository(db), transactionManager: { run: work => work(tx) },
    });
    for (const campaign of MANUAL_CAMPAIGNS) {
      const { rows: [existing] } = await tx.query('SELECT id FROM campaign WHERE organizer_id=$1 AND title=$2', [ids[ORGANIZER], campaign.title]);
      if (existing) continue; // Keep manual edits, status transitions and donation history.
      const { rows: [created] } = await tx.query(
        `INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,rejection_reason,category)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [ids[ORGANIZER], campaign.title, campaign.summary, campaign.story, `/photos/manual/${campaign.cover}.jpg`,
          `seed/manual/${campaign.cover}`, campaign.goal, addDays(today, campaign.days), campaign.status, campaign.reason || null, campaign.category],
      );
      campaignsCreated += 1;
      if (['ACTIVE', 'REJECTED'].includes(campaign.status)) {
        await tx.query('INSERT INTO campaign_review(campaign_id,admin_id,decision,comment) VALUES ($1,$2,$3,$4)',
          [created.id, ids['ethan.carter@impacthub.test'], campaign.status === 'ACTIVE' ? 'APPROVED' : 'REJECTED', campaign.reason || 'The project plan and budget are complete.']);
      }
      if (campaign.contribution) {
        await donationService.makeDonation(ids[COMMUNITY_DONOR], created.id, {
          donationId: randomUUID(), amount: String(campaign.contribution),
          message: 'Happy to help bring this project to life. Wishing the team all the best!', isAnonymous: false,
        });
        donationsCreated += 1;
      }
    }
    return { accountsCreated, campaignsCreated, donationsCreated };
  });
}

async function apiIsRunning(port) {
  return new Promise(resolveProbe => {
    const socket = createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(1000);
    socket.once('connect', () => { socket.destroy(); resolveProbe(true); });
    socket.once('error', () => resolveProbe(false));
    socket.once('timeout', () => { socket.destroy(); resolveProbe(false); });
  });
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Manual fixtures are for local development only.');
  if (process.env.DATABASE_URL) {
    const target = new URL(process.env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(target.protocol)
      || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
      || !target.pathname.slice(1)
      || [...target.searchParams.keys()].some(key => ['host', 'hostaddr'].includes(key.toLowerCase()))) {
      throw new Error('Manual fixtures require an explicit local database.');
    }
  } else if (await apiIsRunning(Number(process.env.PORT || 3002))) {
    throw new Error('Stop the local API before seeding persistent PGlite, then restart it afterwards.');
  }
  const db = await openDatabase();
  try {
    await migrate(db);
    console.log(JSON.stringify(await seedManualData(db)));
    console.log('Manual accounts: ' + MANUAL_ACCOUNTS.map(account => account.email).join(', '));
  } finally { await db.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
