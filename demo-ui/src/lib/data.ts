export type Campaign = {
  id: number;
  title: string;
  organizer: string;
  category: string;
  raised: number;
  goal: number;
  donors: number;
  days: number;
  status: string;
  story: string;
  image?: string;
};
export type Post = {
  id: number;
  title: string;
  body: string;
  author: string;
  date: string;
  reactions: number;
  comments: { author: string; body: string }[];
  image?: string;
  mine?: boolean;
  reported?: boolean;
  hidden?: boolean;
  moderationOnly?: boolean;
};
export type Donation = {
  id: number;
  campaign: number;
  amount: number;
  date: string;
  message: string;
  anonymous: boolean;
};
export type Member = { id: number; name: string; email: string; role: string };
export const money = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + " ₫";
export const categories = ["All", "Education", "Health", "Environment", "Disaster relief", "Animals"];
export const initialCampaigns: Campaign[] = [
  {
    id: 1,
    title: "Clean water for Pine Valley schools",
    organizer: "Green Hope Foundation",
    category: "Environment",
    raised: 68500000,
    goal: 100000000,
    donors: 412,
    days: 18,
    status: "Approved",
    story:
      "More than 1,200 students at six primary schools in Pine Valley walk to streams for drinking water. This campaign supports safe, clean water systems for their schools.",
  },
  {
    id: 2,
    title: "Books for Riverdale kids",
    organizer: "Reading Bridge Club",
    category: "Education",
    raised: 21000000,
    goal: 50000000,
    donors: 158,
    days: 25,
    status: "Approved",
    story: "Support reading corners and books for children throughout the Riverdale.",
  },
  {
    id: 3,
    title: "Flood relief for River County",
    organizer: "Central Relief Network",
    category: "Disaster relief",
    raised: 255000000,
    goal: 300000000,
    donors: 1204,
    days: 6,
    status: "Approved",
    story: "Provide emergency essentials to families affected by severe flooding in River County.",
  },
  {
    id: 4,
    title: "Heart surgery for young Oliver",
    organizer: "Riverton Kind Hearts",
    category: "Health",
    raised: 96000000,
    goal: 150000000,
    donors: 530,
    days: 12,
    status: "Approved",
    story: "Help provide essential medical treatment and recovery care for young Oliver.",
  },
  {
    id: 5,
    title: "Warm winter for highland children",
    organizer: "Warm Hands Volunteers",
    category: "Education",
    raised: 11500000,
    goal: 50000000,
    donors: 87,
    days: 40,
    status: "Approved",
    story: "Bring winter clothes, blankets and school supplies to children in highland communities.",
  },
  {
    id: 6,
    title: "Stray animal shelter in Brookfield",
    organizer: "Paws Rescue Brookfield",
    category: "Animals",
    raised: 30400000,
    goal: 40000000,
    donors: 266,
    days: 9,
    status: "Approved",
    story: "Help support shelter, food, and care for abandoned cats and dogs in Brookfield.",
  },
  {
    id: 7,
    title: "Emergency relief for flood victims",
    organizer: "Olivia Bennett",
    category: "Disaster relief",
    raised: 0,
    goal: 120000000,
    donors: 0,
    days: 30,
    status: "Pending",
    story: "Urgent flood relief for affected households.",
  },
  {
    id: 8,
    title: "School supplies for rural students",
    organizer: "Olivia Bennett",
    category: "Education",
    raised: 28500000,
    goal: 50000000,
    donors: 140,
    days: 20,
    status: "Approved",
    story: "School materials and supplies for rural students.",
  },
  {
    id: 9,
    title: "Warm meals for children",
    organizer: "Olivia Bennett",
    category: "Health",
    raised: 58000000,
    goal: 80000000,
    donors: 310,
    days: 24,
    status: "Approved",
    story: "Help provide nutritious meals to children in need.",
  },
];
export const initialPosts: Post[] = [
  {
    id: 1,
    title: "What we learned from our first community reading day",
    body:
      "Last Sunday, our Reading Bridge volunteers hosted a reading day for children in Riverdale. Here are three small things that helped everyone feel welcome.\n\n" +
      "We set up a quiet corner with picture books and a larger table for reading aloud. Children could choose where to start, and nobody had to read in front of the group. Some stayed with one favourite book; others moved between the two spaces.\n\n" +
      "First, start with a choice. Offering two or three books helped children find a story they were curious about. We asked what they noticed in the pictures before asking them to read any words.\n\n" +
      "Second, give volunteers a simple role. One person welcomed families, another helped with books, and a third kept an eye on the quiet corner. A short conversation before the session made the morning much easier.\n\n" +
      "Finally, leave time to listen. At the end, we asked each child which story they would like to hear next time. Their answers will help us plan our next reading day with the local library.\n\n" +
      "Thank you to the library staff, families and volunteers who spent the morning with us. If you’ve helped at a community reading day, what made children feel comfortable joining in?",
    author: "Sophia Turner",
    date: "6 November 2026 · 09:30",
    reactions: 12,
    comments: [
      {
        author: "Emma Wilson",
        body: "The quiet corner is a lovely idea. In our group, letting children look through the books before the session helped them settle in.",
      },
      {
        author: "Sophia Turner",
        body: "Thank you, Emma! We’ll try leaving more time for that at the next reading day.",
      },
    ],
  },
  {
    id: 2,
    title: "Small habits that made our neighbourhood clean-up easier",
    body: "Our Brookfield group tried reusable collection bags and a simple safety briefing. We’re sharing what worked for a calmer, more organised morning together.",
    author: "Daniel Brooks",
    date: "5 November 2026 · 14:15",
    reactions: 8,
    comments: [
      { author: "Olivia Bennett", body: "Thank you for sharing!" },
      { author: "Emma", body: "Very useful tips." },
      { author: "Sophia", body: "Looking forward to the next event!" },
    ],
  },
  {
    id: 3,
    title: "Helping new volunteers feel part of the team",
    body: "A friendly introduction can make a big difference. Our Riverton team pairs first-time volunteers with a buddy and leaves time for questions.",
    author: "Liam Parker",
    date: "4 November 2026 · 10:00",
    reactions: 15,
    comments: [
      { author: "Olivia Bennett", body: "Great idea!" },
      { author: "Anna", body: "Love this." },
      { author: "Daniel", body: "Thank you." },
      { author: "Emma", body: "We will try it." },
    ],
  },
];
export const demoReports: Post[] = [
  {
    id: 101,
    title: "Discount offers for every volunteer",
    body: "Suspicious promotional content was posted to the community forum. Review this report for potential spam or advertising.",
    author: "Alex Morgan",
    date: "8 Nov 2026 · 08:40",
    reactions: 0,
    comments: [],
    reported: true,
    moderationOnly: true,
  },
  {
    id: 102,
    title: "A disagreement at the clean-up meeting",
    body: "A community disagreement was reported as harassment. An administrator should review the conversation before taking action.",
    author: "David Miller",
    date: "8 Nov 2026 · 09:05",
    reactions: 1,
    comments: [],
    reported: true,
    moderationOnly: true,
  },
  {
    id: 103,
    title: "Questions about our book collection",
    body: "This post was reported for potentially misleading information about donated book collections.",
    author: "Liam Parker",
    date: "8 Nov 2026 · 09:20",
    reactions: 2,
    comments: [],
    reported: true,
    moderationOnly: true,
  },
];
export const initialMembers: Member[] = [
  { id: 1, name: "James Walker", email: "james.walker@impacthub.org", role: "Admin" },
  { id: 2, name: "Sarah Johnson", email: "sarah.johnson@impacthub.org", role: "Organizer" },
  { id: 3, name: "Michael Turner", email: "michael.turner@impacthub.org", role: "Donor" },
  { id: 4, name: "Grace Anderson", email: "grace.anderson@impacthub.org", role: "Donor" },
  { id: 5, name: "David Martinez", email: "david.martinez@impacthub.org", role: "Organizer" },
  { id: 6, name: "Emily Wilson", email: "emily.wilson@impacthub.org", role: "Donor" },
];
export const initialDonations: Donation[] = [
  { id: 1, campaign: 1, amount: 100000, date: "25/10/2026 · 14:32", message: "", anonymous: false },
  { id: 2, campaign: 3, amount: 500000, date: "18/10/2026 · 09:05", message: "", anonymous: false },
  { id: 3, campaign: 4, amount: 1000000, date: "02/10/2026 · 20:41", message: "", anonymous: false },
  { id: 4, campaign: 6, amount: 100000, date: "03/08/2026 · 16:55", message: "", anonymous: false },
];
