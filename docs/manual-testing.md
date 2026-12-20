# Manual testing accounts and sample data

Open the running UI at http://127.0.0.1:5173. The API runs on port 3002. The default frontend development launcher uses port 3001 when started again.

All accounts below use the local development password: `ImpactHub@2026`.

| Display name | Email | Roles |
| --- | --- | --- |
| Ethan Carter | ethan.carter@impacthub.test | Admin |
| Olivia Bennett | olivia.bennett@impacthub.test | Organizer, Donor |
| Sophia Turner | sophia.turner@impacthub.test | Donor |
| Liam Parker | liam.parker@impacthub.test | Volunteer |
| Emma Wilson | emma.wilson@impacthub.test | Donor, with sample donation history |

Sophia and Olivia start with a demo wallet balance of VND 2,500,000. Emma made the four sample contributions and initially has VND 1,050,000 remaining. Manual donations will change the relevant balances normally.

These accounts and campaigns are fictional local development data.

## Prepared campaigns

All seven campaigns belong to Olivia. Deadlines are calculated relative to their initial creation date. Statuses and amounts below describe the original fixtures; manual testing can change them.

| Campaign | Initial UI status | Goal (VND) | Initially raised (VND) |
| --- | --- | --- | --- |
| A Little Library for Mountain Schools | Approved | 15,000,000 | 500,000 |
| Warm Meals for Working Families | Approved | 12,000,000 | 350,000 |
| A Safe Home for Abandoned Dogs | Approved | 20,000,000 | 200,000 |
| A Greener Corner for Our Neighborhood | Approved | 8,000,000 | 400,000 |
| Weekend Reading Club for Children | Pending | 10,000,000 | 0 |
| A Community Kitchen for Local Workers | Rejected | 15,000,000 | 0 |
| Warm Coats for the Journey to School | Draft | 6,000,000 | 0 |

Illustrative photographs were downloaded from Unsplash and stored in `demo-ui/public/photos/manual/`. See the [photo credits](../demo-ui/public/photos/manual/CREDITS.md).

## Quick walkthrough

1. Sign in as Ethan and open `/admin/campaigns`. Find **Weekend Reading Club for Children**, then choose Review → Approve campaign → Confirm decision.
2. Sign in as Sophia in a separate browser or profile. Find the approved campaign, choose Donate now, and contribute VND 100,000 using Demo wallet.
3. Open `/donations`. There should be one new successful contribution. Sophia should have VND 2,400,000 remaining if this was her first donation.
4. Sign in as Olivia and open `/my-campaigns`. View the campaign progress to check its raised amount, supporter and message.
5. Use Liam's Volunteer account to check access restrictions. This account has no Admin, Organizer or Donor role.

Reload open pages after changing data. Sign out before switching accounts in the same browser.

## Run the additive seed again

Stop the API before opening persistent PGlite from another process. From the repository root:

```powershell
cd server
npm.cmd run db:seed:manual
npm.cmd run dev
```

The seed adds missing fixture accounts and campaigns. It preserves existing passwords, wallet balances, campaign edits and donation history, and does not repeat the sample contributions. It refuses to change an existing fixture account with a different password. Use only a local development database.
