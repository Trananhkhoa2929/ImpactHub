import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test.skip(process.env.IMPACTHUB_E2E_HOSTED_SANDBOX !== "1", "Requires the isolated hosted-simulator fixture.");
test("hosted checkout credits only successful demo payments in the browser", async ({ page, request }) => {
  test.setTimeout(120_000);
  const email = "hosted-" + randomUUID() + "@impacthub.test";
  const password = "HostedBrowser2026";
  const registration = await request.post("/api/auth/register", {
    data: { name: "Hosted Sandbox Tester", email, password, confirmPassword: password, terms: true },
  });
  expect(registration.status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  await page.goto("/donations");
  const balance = page.getByText("Available balance:", { exact: false });
  const money = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
  await expect(balance).toContainText(money(2500000));
  for (const [action, result, expectedBalance] of [
    ["Simulate decline", "Sandbox payment failed:", 2500000],
    ["Cancel payment", "Sandbox payment failed:", 2500000],
    ["Simulate success", "Demo wallet top-up credited.", 2600000],
  ] as const) {
    await page.getByRole("spinbutton", { name: /^Top-up amount \(VND\)/ }).fill("100000");
    await page.getByRole("button", { name: "Top up wallet", exact: true }).click();
    await expect(page).toHaveURL(/\/payments\/vnpay\/simulate\?ref=/);
    await expect(page.getByRole("heading", { name: "VNPay sandbox simulation" })).toBeVisible();
    await expect(page.getByText("No real money or banking details are required.", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: action, exact: true }).click();
    await expect(page).toHaveURL(/\/payments\/vnpay\/return/);
    await expect(page.getByRole("status")).toContainText(result);
    await page.reload();
    await expect(page.getByRole("status")).toContainText(result);
    await page.getByRole("link", { name: "Back to demo wallet", exact: true }).click();
    await expect(balance).toContainText(money(expectedBalance));
  }
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("cell", { name: "Credited", exact: true }) }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("row").filter({ has: page.getByRole("cell", { name: "Failed", exact: true }) }),
  ).toHaveCount(2);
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
