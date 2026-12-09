import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * End-to-end flows against a fresh SEED_DEMO store:
 *  1. fresh signup → onboarding → own business → add + import reviews → derived dashboard
 *  2. demo account → populated dashboard, empty contact book
 *  3. axe accessibility audit of the key pages (no critical/serious violations)
 */

const HERE = join(fileURLToPath(new URL(".", import.meta.url)));

/** Login page: first input = email, second = password (labels aren't associated). */
async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  const form = page.locator("form");
  await form.locator("input").first().fill(email);
  await form.locator("input").nth(1).fill(password);
  await form.getByRole("button", { name: /log in/i }).click();
}

/** Existing account → land on home (via the business picker when needed). */
async function loginToApp(page: Page, email: string, password: string) {
  await login(page, email, password);
  await page.waitForURL(/\/(home|choose-business)/);
  if (page.url().includes("choose-business")) {
    await page.getByText(/sunny caf/i).first().click();
    await page.waitForURL("**/home");
  }
  await expect(page.getByRole("banner")).toBeVisible();
}

test.describe("fresh signup", () => {
  test("onboards a new account, creates a business, adds and imports reviews", async ({ page }) => {
    const email = `e2e-${Date.now()}@example.com`;

    // 1. sign up (password login auto-creates the account)
    await login(page, email, "secret123");
    await expect(page.getByRole("heading", { name: "Set your Password" })).toBeVisible();
    const pw = page.locator("form input");
    await pw.nth(0).fill("secret123");
    await pw.nth(1).fill("secret123");
    await page.getByRole("button", { name: /continue/i }).click();

    // 2. business name — no demo content anywhere
    await expect(page.getByRole("heading", { name: "Add your first business" })).toBeVisible();
    await page.locator("form input").first().fill("E2E Bakery");
    await page.getByRole("button", { name: /continue/i }).click();

    // 3. simulated Google connect: account = your login email, locations typed by you
    await expect(page.getByRole("heading", { name: "Connect Google" })).toBeVisible();
    await page.getByRole("button", { name: /sign in with google/i }).click();
    await expect(page.getByText(email, { exact: true })).toBeVisible(); // your own account, not a mock one
    await page.locator('input[placeholder="e.g. Downtown"]').fill("Midtown");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: /finish setup/i }).click();

    // 4. dashboard greets the new business; full stats only appear with reviews
    await page.waitForURL("**/home");
    await expect(page.getByText("Welcome back, E2E Bakery")).toBeVisible();
    await page.goto("/reviews");
    await expect(page.getByText("No reviews yet")).toBeVisible();

    // 5. manual add
    await page.getByRole("button", { name: "Add review" }).first().click();
    await page.locator(".rev__form input").first().fill("Playwright User");
    await page.locator(".rev__form textarea").fill("Automated end-to-end test review.");
    await page.getByRole("button", { name: "Save review" }).click();
    await expect(page.getByText("Playwright User")).toBeVisible();

    // 6. CSV import through the real file picker
    await page.getByRole("button", { name: "Import CSV" }).first().click();
    await page.setInputFiles('input[type="file"]', join(HERE, "fixtures", "reviews.csv"));
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(page.locator(".rev")).toHaveCount(3); // 1 manual + 2 imported

    // 7. the dashboard derives real numbers from those reviews
    await page.goto("/home");
    await expect(page.getByText(/your results/i)).toBeVisible();
    await expect(page.getByText("AGGREGATED REVIEWS")).toBeVisible();
  });
});

test.describe("demo account", () => {
  test("renders the populated dashboard with an empty contact book", async ({ page }) => {
    await loginToApp(page, "demo@megaboa.com", "demo1234");
    await page.goto("/home");
    await expect(page.getByText("AGGREGATED REVIEWS")).toBeVisible();

    await page.goto("/reviews");
    await expect(page.locator(".rev").first()).toBeVisible();

    await page.goto("/reputation/contacts");
    await expect(page.getByText("No contacts yet")).toBeVisible(); // contacts are never seeded
  });
});

test.describe("accessibility", () => {
  test("key pages have no critical or serious axe violations", async ({ page }) => {
    await loginToApp(page, "demo@megaboa.com", "demo1234");

    const pages = ["/home", "/reviews", "/reputation/contacts", "/reputation/send", "/settings/limits"];
    const problems: string[] = [];

    for (const path of pages) {
      await page.goto(path);
      await page.getByRole("banner").waitFor();
      // Wait for main content to render AND settle: the header alone clears the
      // 80-char bar, but dashboard KPIs/cards arrive with the data queries — an
      // early scan would audit an incomplete page (axe also can't judge lone
      // numbers, so late-rendered labels/badges are exactly what we must catch).
      await expect
        .poll(
          async () => {
            const text = await page.locator("main").innerText();
            if (text.length <= 80) return 0;
            await page.waitForTimeout(400);
            return (await page.locator("main").innerText()) === text ? text.length : 0; // 0 = unstable, keep polling
          },
          { timeout: 20_000 },
        )
        .toBeGreaterThan(80);
      await page.waitForTimeout(800); // let entrance animations settle before auditing colors

      const results = await new AxeBuilder({ page }).analyze();
      for (const v of results.violations) {
        if (v.impact === "critical" || v.impact === "serious") {
          problems.push(`${path} → ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.help}`);
        }
      }
    }

    expect(problems, "critical/serious accessibility violations").toEqual([]);
  });
});
