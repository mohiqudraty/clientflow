import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function register(page: Page, name: string, email: string) {
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByLabel("Confirm password").fill("Password123!");
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("ClientFlow E2E — Auth, Workspace & Tenant Isolation", () => {
  test("renders landing page and healthy /api/health endpoint", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Revenue operations built for isolated teams/i })
    ).toBeVisible();

    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const body = await health.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("clientflow");
    expect(body.database).toBe("connected");
  });

  test("redirects unauthenticated visitors from /onboarding to /login", async ({
    page,
  }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login/);
  });

  test("signs in as Acme Owner, navigates core modules, and blocks Northstar tenant URL", async ({
    page,
  }) => {
    await signIn(page, "admin@clientflow.dev");

    await expect(page).toHaveURL(/\/w\/acme-revenue/);
    await expect(
      page.getByRole("heading", { name: /Acme Revenue Overview/i })
    ).toBeVisible();

    // Navigate core modules
    await page.getByRole("link", { name: "Customers" }).click();
    await expect(page).toHaveURL(/\/w\/acme-revenue\/customers/);
    await expect(page.getByText("Clara Jensen")).toBeVisible();

    await page.getByRole("link", { name: "Sales Pipeline", exact: true }).click();
    await expect(page).toHaveURL(/\/w\/acme-revenue\/pipeline/);
    await expect(page.getByText("Standard B2B Sales")).toBeVisible();

    await page.getByRole("link", { name: "Workflows" }).click();
    await expect(page).toHaveURL(/\/w\/acme-revenue\/workflows/);
    await expect(page.getByRole("heading", { name: "Auto-route Website Leads" })).toBeVisible();
    await page.getByRole("link", { name: "Platform Admin" }).click();
    await expect(page.getByText("ClientFlow Platform Administration", { exact: true })).toBeVisible();

    // Next.js can stream a 200 shell before rendering the not-found UI.
    await page.goto("/w/northstar-labs");
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    const denied = await page.request.get("/api/w/northstar-labs/search?q=Clara");
    expect(denied.status()).toBe(404);
    expect(await denied.json()).toEqual({ error: "Not found" });
  });

  test("onboards a workspace, saves data, and invites a new teammate", async ({ page, browser }) => {
    const id = randomUUID().slice(0, 8);
    const workspaceName = `QA Workspace ${id}`;
    const workspacePath = `/w/qa-workspace-${id}`;
    const teammateEmail = `teammate-${id}@example.test`;
    await page.goto("/register");
    await register(page, "Local QA Owner", `owner-${id}@example.test`);
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByLabel("Organization name").fill(workspaceName);
    await page.getByRole("button", { name: "Create workspace" }).click();
    await expect(page).toHaveURL(new RegExp(`${workspacePath}$`));
    await page.getByRole("link", { name: "Customers" }).click();
    await page.getByRole("button", { name: "New Customer" }).click();
    await page.getByLabel("Contact Name *").fill("QA First Customer");
    await page.getByRole("button", { name: "Create Customer" }).click();
    await expect(page.getByRole("link", { name: "QA First Customer" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("link", { name: "QA First Customer" })).toBeVisible();

    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByLabel("Organization Name").fill(`${workspaceName} Updated`);
    await page.getByRole("button", { name: "Save Changes" }).click();
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByRole("heading", { name: `${workspaceName} Updated Overview` })).toBeVisible();

    await page.getByRole("link", { name: "Billing" }).click();
    await expect(page.getByText("Current Plan: FREE")).toBeVisible();
    await page.getByRole("link", { name: "Team" }).click();
    await page.getByLabel("Email address").fill(teammateEmail);
    await page.getByLabel("Role", { exact: true }).selectOption("MEMBER");
    await page.getByRole("button", { name: "Send invite" }).click();
    const inviteCode = page.getByRole("alert").locator("code");
    await expect(inviteCode).toBeVisible();
    const inviteUrl = await inviteCode.innerText();

    const teammate = await browser.newPage();
    try {
      await teammate.goto(inviteUrl);
      await teammate.getByRole("link", { name: "Create account" }).click();
      await register(teammate, "Local QA Teammate", teammateEmail);
      await teammate.getByRole("button", { name: "Accept invitation & join workspace" }).click();
      await expect(teammate).toHaveURL(new RegExp(`${workspacePath}$`));
      await teammate.goto(inviteUrl);
      await expect(teammate.getByText("This invitation has already been accepted.")).toBeVisible();
    } finally {
      await teammate.close();
    }

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto(`${workspacePath}/customers`);
    await expect(page).toHaveURL(/\/login/);
  });

  test("routes a website lead, converts it, closes the deal, and completes a follow-up", async ({ page }) => {
    const id = randomUUID().slice(0, 8);
    const lastName = `Website-${id}`;
    const dealTitle = `QA Deal ${id}`;
    const taskTitle = `QA Follow-up ${id}`;
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));

    await signIn(page, "admin@clientflow.dev");
    await expect(page).toHaveURL(/\/w\/acme-revenue/);
    await page.getByRole("link", { name: "Leads", exact: true }).click();
    await page.getByRole("button", { name: "New Lead" }).click();
    await page.getByLabel("First Name *").fill("QA");
    await page.getByLabel("Last Name *").fill(lastName);
    await page.getByLabel("Email *").fill(`lead-${id}@example.test`);
    await page.getByLabel("Source", { exact: true }).selectOption("WEBSITE");
    await page.getByRole("button", { name: "Create Lead" }).click();
    const leadRow = page.getByRole("row").filter({ hasText: lastName });
    await expect(leadRow).toContainText("Jordan Brooks");
    await leadRow.getByRole("link", { name: `QA ${lastName}` }).click();
    await page.getByLabel("Deal Title").fill(dealTitle);
    await page.getByLabel("Deal Value ($)").fill("1500");
    await page.getByRole("button", { name: "Convert to Customer" }).click();
    await expect(page.getByRole("heading", { name: `QA ${lastName}` })).toBeVisible();
    await expect(page.getByRole("link", { name: dealTitle })).toBeVisible();

    await page.getByRole("link", { name: "Sales Pipeline", exact: true }).click();
    const dealStage = page.getByRole("combobox", { name: `Move ${dealTitle} to stage` });
    await dealStage.selectOption({ label: "Move to: Discovery" }, { timeout: 8000 });
    await expect(page.getByText(`Moved "${dealTitle}" to Discovery.`, { exact: true })).toBeVisible();
    await expect(dealStage.locator("option:checked")).toHaveText("Move to: Discovery");
    await page.reload();
    await expect(dealStage.locator("option:checked")).toHaveText("Move to: Discovery");
    await page.getByRole("link", { name: dealTitle, exact: true }).click({ timeout: 8000 });
    await page.getByRole("button", { name: "Closed Won" }).click();
    await expect(page.getByText("WON", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("WON", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Sales Pipeline", exact: true }).click();
    await page.getByRole("button", { name: "New Deal" }).click();
    const directDealTitle = `QA Direct Deal ${id}`;
    await page.getByLabel("Deal Title *").fill(directDealTitle);
    await page.getByLabel("Value (USD) *").fill("800");
    await page.getByRole("button", { name: "Create Deal" }).click();
    await expect(page.getByRole("link", { name: directDealTitle, exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Tasks" }).click();
    await expect(page.getByText("Follow up with new website lead", { exact: true }).first()).toBeVisible();
    await page.getByRole("button", { name: "New Task" }).click();
    await page.getByLabel("Task Title *").fill(taskTitle);
    await page.getByRole("button", { name: "Create Task" }).click();
    await page.getByRole("button", { name: `Mark ${taskTitle} as complete` }).click();
    await page.getByRole("button", { name: "Completed" }).click();
    await expect(page.getByText(taskTitle, { exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Analytics" }).click();
    await expect(page.getByRole("heading", { name: "Sales Analytics & Forecasting" })).toBeVisible();
    await expect(page.getByText("Closed Won Revenue")).toBeVisible();
    expect(browserErrors).toEqual([]);
  });

  test("enforces sales rep permissions and supports mobile workspace navigation", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "rep@acme.dev");
    await expect(page.getByRole("heading", { name: "Acme Revenue Overview" })).toBeVisible();
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByRole("link", { name: "Customers" }).click();
    await expect(page.getByText("Clara Jensen")).toBeVisible();
    await page.goto("/w/acme-revenue/billing");
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  });
});
