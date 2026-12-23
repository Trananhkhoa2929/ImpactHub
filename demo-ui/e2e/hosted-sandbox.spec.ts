import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { bootstrapAdmin } from "./support/accounts";

test.skip(process.env.IMPACTHUB_E2E_HOSTED_SANDBOX !== "1", "Requires the isolated hosted-simulator fixture.");
test("hosted checkout credits only successful demo payments in the browser", async ({ page, request }) => {
  test.setTimeout(120_000);
  const email = "hosted-" + randomUUID() + "@impacthub.test";
  const password = "HostedBrowser2026";
  const registration = await request.post("/api/auth/register", {
    data: { name: "Hosted Sandbox Tester", email, password, confirmPassword: password, terms: true },
  });
  expect(registration.status()).toBe(201);
  const end = new Date(); end.setUTCDate(end.getUTCDate() + 30);
  const title = "Hosted VNPay " + randomUUID();
  const created = await request.post("/api/web/campaigns", { data: {
    title, summary: "Test campaign", story: "Hosted gateway browser test.", goal: 10000000,
    endDate: end.toISOString().slice(0, 10), category: "Education", status: "Pending",
    image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  } });
  expect(created.status()).toBe(201);
  const campaign = await created.json();
  expect((await request.post("/api/auth/login", { data: { email: bootstrapAdmin.email, password: bootstrapAdmin.password } })).ok()).toBeTruthy();
  expect((await request.post("/api/web/campaigns/" + campaign.id + "/review", { data: { decision: "Approved" } })).ok()).toBeTruthy();
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  await page.goto("/profile");
  await expect(page.getByText("Demo wallet", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Top up wallet", { exact: true })).toHaveCount(0);
  for (const [action, result, count] of [
    ["Simulate decline", "Payment declined", 0],
    ["Cancel payment", "Payment cancelled", 0],
    ["Simulate success", "Thank you for giving!", 1],
  ] as const) {
    await page.goto("/campaigns/" + campaign.id);
    await page.getByRole("button", { name: "Donate now", exact: true }).click();
    await page.getByLabel(/^Other amount/).fill("100000");
    await expect(page.getByText("Wallet balance", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("button", { name: "Pay with VNPay", exact: true }).click();
    await expect(page).toHaveURL(/\/payments\/vnpay\/simulate\?ref=/);
    await expect(page.getByRole("heading", { name: "VNPay sandbox simulation" })).toBeVisible();
    await page.getByRole("button", { name: action, exact: true }).click();
    await expect(page).toHaveURL(/\/payments\/vnpay\/return/);
    await expect(page.getByRole("status")).toContainText(result);
    await page.reload();
    await expect(page.getByRole("status")).toContainText(result);
    await page.getByRole("link", { name: "Donation history", exact: true }).click();
    await expect(page.getByRole("row").filter({ hasText: title })).toHaveCount(count);
    await expect(page.getByText("Demo wallet", { exact: true })).toHaveCount(0);
  }
  const state = await (await page.request.get("/api/web/bootstrap")).json();
  expect(state).not.toHaveProperty("balance");
  expect(state.campaigns.find((item: {id: string}) => item.id === campaign.id).raised).toBe(100000);
});

test("a payment that expires on the open page loses its buttons; a signed-out visitor can log in", async ({ page }) => {
  const id = randomUUID(),
    main = page.getByRole("main"),
    pay = main.getByRole("button", { name: "Simulate success", exact: true });
  await page.goto("/payments/vnpay/simulate?ref=" + id);
  await expect(main.getByRole("alert")).toHaveText("Your session has ended. Log in again.");
  await expect(main.getByRole("link", { name: "Log in", exact: true })).toHaveAttribute(
    "href",
    "/login?next=%2Fdonations",
  );
  const password = "HostedBrowser2026";
  const registration = await page.request.post("/api/auth/register", {
    data: {
      name: "Hosted Sandbox Tester",
      email: "expired-" + id + "@impacthub.test",
      password,
      confirmPassword: password,
      terms: true,
    },
  });
  expect(registration.status()).toBe(201);
  // The API answers of an expired session are simulated: a real one takes 15 minutes to expire.
  let expired = false;
  await page.route("**/api/donations/sandbox/" + id, (route) =>
    route.fulfill({
      json: {
        id,
        amount: "100000",
        purpose: "WALLET_TOP_UP",
        status: "PENDING",
        checkoutUrl: expired ? null : page.url(),
      },
    }),
  );
  await page.route("**/api/donations/sandbox/" + id + "/simulate", (route) => {
    expired = true;
    return route.fulfill({ status: 409, json: { message: "This payment session has expired." } });
  });
  await page.reload();
  await expect(main.getByRole("link", { name: "Log in", exact: true })).toHaveCount(0);
  await pay.click();
  await expect(main.getByRole("alert")).toHaveText("This payment session has expired.");
  await expect(main.getByRole("status")).toHaveText("This payment session has expired.");
  await expect(pay).toHaveCount(0);
});
