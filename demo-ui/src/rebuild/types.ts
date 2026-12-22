import type {
  Campaign as SampleCampaign,
  Post as SamplePost,
  Donation as SampleDonation,
  Member as SampleMember,
} from "@/lib/data";
export type Campaign = Omit<SampleCampaign, "id"> & {
  id: string;
  ownerId: string;
  summary: string;
  endDate: string;
  reviewReason?: string;
};
export type Reaction = "LIKE" | "LOVE" | "SUPPORT";
export type ForumComment = {
  id: string;
  parentId: string | null;
  author: string;
  body: string;
  reactions: number;
  myReaction: Reaction | null;
};
export type Post = Omit<SamplePost, "id" | "comments"> & {
  comments: ForumComment[];
  id: string;
  ownerId: string;
  status: string;
  campaignId?: string;
  reviewReason?: string;
  reportReason?: string;
  openReport?: boolean;
  myReaction?: "LIKE" | "LOVE" | "SUPPORT" | null;
};
export type Donation = Omit<SampleDonation, "id" | "campaign"> & {
  id: string;
  campaign: string;
  campaignTitle?: string;
  method?: string;
  donorName?: string;
};
export type Member = Omit<SampleMember, "id"> & { id: string; roles: string[] };
export type Account = {
  id: string;
  loggedIn: boolean;
  name: string;
  email: string;
  role: string;
  roles: string[];
  bio: string;
};
export type Bootstrap = {
  account: Account | null;
  campaigns: Campaign[];
  posts: Post[];
  donations: Donation[];
  members: Member[];
  balance: number;
};
