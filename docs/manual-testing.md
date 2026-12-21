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

## Top up the demo wallet

1. Start the API and frontend as usual, and run `npm.cmd run sandbox:payments` from `server/` in another terminal. By default the simulator uses port 4242, returns to the frontend on port 3001 and sends IPN to the API on port 3002. Configure `PAY_SANDBOX_RETURN_URL` and `PAY_SANDBOX_IPN_URL` if your ports differ.
2. Sign in as Sophia. Open **My donations**, or choose **Top up wallet** from your profile.
3. Enter an amount (minimum VND 10,000) and choose **Top up with VNPay sandbox**. On the simulator page, choose the successful outcome.
4. The return page waits for backend confirmation. Choose **Back to demo wallet**: the balance increases by the amount and Top-up history shows **Credited**. Refreshing the result never credits twice.
5. Repeat with a cancelled/declined outcome. The entry shows **Failed** and the balance stays unchanged. Closing checkout leaves a pending entry that can be resumed using **Continue payment** until checkout expires.

This is a local demo extension. Initial credit remains VND 2,500,000. Only DONOR accounts can top up; ADMIN-only accounts cannot access wallet APIs. Top-ups do not increase any campaign's total and do not count as donations. No real money is transferred.

## Forum demo posts

Six English community stories use Olivia Bennett, Liam Parker, Sophia Turner and Emma Wilson as authors. Ethan Carter approves newly created posts so they appear immediately at `/community`. Four downloaded Unsplash photographs illustrate the posts; see [photo credits](../demo-ui/public/photos/forum/CREDITS.md).

With the local API running and the manual accounts already present, run from `server/`:

```powershell
npm.cmd run db:seed:forum
```

This seed uses the running API and its normal image upload/review flow. It does not open a second connection to persistent PGlite, stop the API, reset accounts or change wallet balances. Existing posts with the same author and title are skipped, preserving their content and moderation state. To target a different local port, set `FORUM_SEED_API_URL=http://127.0.0.1:<port>/api`. The script accepts only local HTTP API URLs.
