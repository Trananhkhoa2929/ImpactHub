# Manual testing accounts and sample data

Open the running UI at http://127.0.0.1:5173. The API runs on port 3002. The default frontend development launcher uses port 3001 when started again.

All accounts below use the local development password: `ImpactHub@2026`.

| Display name | Email | Roles |
| --- | --- | --- |
| Ethan Carter | ethan.carter@impacthub.test | Admin |
| Olivia Bennett | olivia.bennett@impacthub.test | Organizer, Donor |
| Sophia Turner | sophia.turner@impacthub.test | Donor |
| Liam Parker | liam.parker@impacthub.test | Volunteer |
| Emma Wilson | emma.wilson@impacthub.test | Donor |


These accounts and campaigns are fictional local development data.

## Prepared campaigns

All seven campaigns belong to Olivia. Deadlines are calculated relative to their initial creation date. Fresh fixtures start with no contributions; existing donation history is preserved.

| Campaign | Initial UI status | Goal (VND) | Initially raised (VND) |
| --- | --- | --- | --- |
| A Little Library for Mountain Schools | Approved | 15,000,000 | 0 |
| Warm Meals for Working Families | Approved | 12,000,000 | 0 |
| A Safe Home for Abandoned Dogs | Approved | 20,000,000 | 0 |
| A Greener Corner for Our Neighborhood | Approved | 8,000,000 | 0 |
| Weekend Reading Club for Children | Pending | 10,000,000 | 0 |
| A Community Kitchen for Local Workers | Rejected | 15,000,000 | 0 |
| Warm Coats for the Journey to School | Draft | 6,000,000 | 0 |

Illustrative photographs were downloaded from Unsplash and stored in `demo-ui/public/photos/manual/`. See the [photo credits](../demo-ui/public/photos/manual/CREDITS.md).

## Quick walkthrough

1. Sign in as Ethan and open `/admin/campaigns`. Find **Weekend Reading Club for Children**, then choose Review → Approve campaign → Confirm decision.
2. Sign in as Sophia in a separate browser or profile. Find the approved campaign, choose Donate now, and contribute VND 100,000 using VNPay; choose Simulate success.
3. Open `/donations`. There should be one new successful contribution.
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

The seed adds missing fixture accounts and campaigns. It preserves existing passwords, campaign edits and donation history, and does not create payment records. It refuses to change an existing fixture account with a different password. Use only a local development database.

## VNPay simulator

1. Start the local API and frontend, then run `npm.cmd run sandbox:payments` from `server/`. Default simulator port is 4242; configure return and IPN URLs if needed. Hosted deployment already uses its hosted simulator.
2. Sign in as a donor, open an approved campaign, choose Donate now and enter at least VND 10,000.
3. Choose Pay with VNPay and simulate success, decline or cancellation. Only verified success appears in My donations and increases campaign progress.
4. Reload the result page and verify that successful contributions are not duplicated.

No real money is transferred.

## Forum demo posts

Six English community stories use Olivia Bennett, Liam Parker, Sophia Turner and Emma Wilson as authors. The posts are public at `/community` as soon as they are created. Four downloaded Unsplash photographs illustrate the posts; see [photo credits](../demo-ui/public/photos/forum/CREDITS.md).

With the local API running and the manual accounts already present, run from `server/`:

```powershell
npm.cmd run db:seed:forum
```

This seed uses the running API and its normal image upload flow. It does not open a second connection to persistent PGlite, stop the API, reset accounts or change donation history. Existing posts with the same author and title are skipped, preserving their content and moderation state. To target a different local port, set `FORUM_SEED_API_URL=http://127.0.0.1:<port>/api`. The script accepts only local HTTP API URLs.
