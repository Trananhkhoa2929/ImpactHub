// Add local forum fixtures through the running API; never open persistent PGlite twice.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANUAL_PASSWORD } from './seed-manual.js';

export const FORUM_POSTS = [
  {
    author: 'olivia.bennett@impacthub.test',
    title: 'A Little Library, a Lot of New Stories',
    image: 'reading.jpg',
    body: "Our first box of donated books is ready for the reading corner! We spent the afternoon sorting picture books, short stories and activity books into small groups so children can find something they enjoy.\n\nThe nicest surprise was finding handwritten recommendations tucked between the pages. We are keeping those little notes and making a recommendation board beside the shelves.\n\nWhat was the book that made you love reading? I would love to add a few community favorites to our next collection.",
  },
  {
    author: 'liam.parker@impacthub.test',
    title: 'Small Seedlings, Big Plans for Our Green Corner',
    image: 'garden.jpg',
    body: "A few neighbors joined us to prepare the soil for our shared green corner. We started small: cleared the planting beds, mixed in compost and worked out which spots get the most sunlight.\n\nThe next step is planting herbs and easy-to-care-for flowers. We are also putting together a watering rota so the garden gets attention after the planting day, too.\n\nIf you have grown plants in a small space, what would you recommend for beginners? Advice from experienced gardeners is very welcome.",
  },
  {
    author: 'emma.wilson@impacthub.test',
    title: 'What Goes Into a Community Meal?',
    image: 'fresh-food.jpg',
    body: "There is a lot of teamwork behind a simple warm meal. Our preparation starts with a shopping list, a head count and a small team checking fresh ingredients before the cooking begins.\n\nOne group washes and chops vegetables, another prepares meal boxes, and someone keeps track of portions and receipts. Clear tasks make the kitchen calmer and help us use what we buy without unnecessary waste.\n\nFor our next session, we are collecting ideas for simple vegetable dishes that travel well. Share a favorite recipe or a practical packing tip below!",
  },
  {
    author: 'sophia.turner@impacthub.test',
    title: 'A Quiet Morning at the Foster Shelter',
    image: 'shelter-dog.jpg',
    body: "I joined a morning care shift at the foster shelter and came away with a new appreciation for the everyday work volunteers do. Refilling water bowls, washing bedding and making sure each dog has a clean resting space takes patience and consistency.\n\nThe team showed me how they record each animal's meals and daily routine. New volunteers are paired with someone experienced, so there is always a person to ask before trying an unfamiliar task.\n\nA small reminder for anyone thinking about helping: ask the shelter what it needs first. A reliable hour of your time can be just as useful as a bag of supplies.",
  },
  {
    author: 'liam.parker@impacthub.test',
    title: 'Five Things I Wish I Knew Before My First Volunteer Shift',
    image: 'garden.jpg',
    body: "My first volunteer shift felt a little awkward until someone handed me a pair of gloves and a clear task. If you are joining a community project for the first time, here are the things that helped me.\n\nConfirm the meeting point. Wear comfortable clothes. Bring a refillable water bottle. Ask where your help is needed. Let the coordinator know when you need to leave.\n\nYou do not need to arrive knowing everything. Showing up, listening and following through on a small task is a good start. What would you add to this list for a first-time volunteer?",
  },
  {
    author: 'olivia.bennett@impacthub.test',
    title: 'Bring a Book, Take a Story Home',
    image: 'reading.jpg',
    body: "We are putting together a small book swap alongside our reading sessions. The idea is simple: bring a book you have enjoyed and give someone else a chance to discover it.\n\nBooks do not have to be new. Clean copies with complete pages are perfect, and a short note about why you liked the story makes the exchange more personal. We will keep separate sections for children's books, fiction and practical guides.\n\nThere is no pressure to bring anything to join the conversation. Come browse, recommend a title or help us arrange the shelves. Which book would you put on the community recommendation table?",
  },
];

export async function seedForumPosts(baseUrl) {
  const base = new URL(baseUrl);
  if (process.env.NODE_ENV === 'production' || base.protocol !== 'http:'
      || !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
      || base.username || base.password || base.search || base.hash || base.pathname !== '/api') {
    throw new Error('Forum fixtures require a local development API URL ending in /api.');
  }
  const sessions = new Map();
  async function call(path, { method = 'GET', body, session } = {}) {
    const response = await fetch(base.href + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { ...(session ? { Cookie: session.cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(method + ' ' + path + ': ' + (data.message || response.status));
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const results = [];
  try {
    await call('/health');
    const emails = new Set(['ethan.carter@impacthub.test', ...FORUM_POSTS.map(post => post.author)]);
    // Authenticate all fixture accounts before creating anything. Never reset passwords or roles.
    for (const email of emails) {
      const login = await call('/auth/login', { method: 'POST', body: { email, password: MANUAL_PASSWORD } });
      if (!login.cookie || !login.data.account) throw new Error('Could not authenticate fixture account: ' + email);
      sessions.set(email, { cookie: login.cookie, account: login.data.account });
    }
    const administrator = sessions.get('ethan.carter@impacthub.test');
    if (!administrator.account.roles.includes('ADMIN')) throw new Error('The fixture reviewer must have the ADMIN role.');
    for (const post of FORUM_POSTS) {
      const author = sessions.get(post.author);
      const { data: state } = await call('/web/bootstrap', { session: author });
      const existing = state.posts.find(item => item.ownerId === author.account.id && item.title === post.title);
      if (existing) {
        results.push({ title: post.title, id: existing.id, action: 'skipped', status: existing.status });
        continue; // Preserve existing content, images, comments and moderation decisions.
      }
      const image = await readFile(new URL('../../demo-ui/public/photos/forum/' + post.image, import.meta.url));
      const { data: created } = await call('/web/posts', {
        method: 'POST', session: author,
        body: { title: post.title, body: post.body, image: 'data:image/jpeg;base64,' + image.toString('base64') },
      });
      await call('/web/posts/' + created.id + '/review', {
        method: 'POST', session: administrator,
        body: { decision: 'Approved', reason: 'Illustrative community story for local forum demonstrations.' },
      });
      results.push({ title: post.title, id: created.id, action: 'created', status: 'Approved' });
    }
    const { data: publicState } = await call('/web/bootstrap');
    for (const post of results.filter(item => item.action === 'created')) {
      if (!publicState.posts.some(item => item.id === post.id && item.status === 'Approved' && item.image)) {
        throw new Error('New post was not published with its image: ' + post.title);
      }
    }
    return { created: results.filter(item => item.action === 'created').length, skipped: results.filter(item => item.action === 'skipped').length, posts: results };
  } finally {
    for (const session of sessions.values()) {
      await call('/auth/logout', { method: 'POST', session }).catch(() => {});
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedForumPosts(process.env.FORUM_SEED_API_URL || 'http://127.0.0.1:' + (process.env.PORT || '3002') + '/api')
    .then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
