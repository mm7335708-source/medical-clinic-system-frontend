import { expect, test, type Page } from "@playwright/test";

async function loginAsDemoUser(page: Page) {
  await page.goto("/login");
  await page.locator('input[autocomplete="username"]').fill("demo.user");
  await page.locator('input[autocomplete="current-password"]').fill("P@ssword123");
  await page.getByRole("button", { name: /دخول|تسجيل الدخول/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("Core smoke flows", () => {
  test("Login flow opens app shell", async ({ page }) => {
    await loginAsDemoUser(page);
    await expect(page.locator(".appShell")).toBeVisible();
    await expect(page.locator(".sidebar")).toBeVisible();
  });

  test("Patient creation flow shows success path", async ({ page }) => {
    await loginAsDemoUser(page);
    await page.goto("/patients");

    const initialRows = await page.locator(".patientsTableRow").count();
    await page.getByRole("button", { name: /\+ إضافة مريض/i }).first().click();

    const form = page.locator("form.patientFormGrid");
    await expect(form).toBeVisible();

    await form.locator('input[type="text"]').first().fill("مريض تجريبي من اختبار E2E");
    await form.locator('input[type="text"]').nth(1).fill("07700000000");
    await form.locator("select").first().selectOption("1");
    await form.locator('input[type="date"]').fill("1998-04-10");
    await form.locator("textarea").fill("عنوان تجريبي لاختبار إضافة مريض");
    await form.locator('button[type="submit"]').click();

    await expect(page.locator(".modalCard.patientFormModal")).toBeHidden();
    await expect(page.locator(".patientsTableRow")).toHaveCount(initialRows + 1);
  });

  test("Patient details opens attachment section", async ({ page }) => {
    await loginAsDemoUser(page);
    await page.goto("/patients/preview");
    await expect(page.locator(".patientDetailsPage")).toBeVisible();
    await expect(page.getByText(/المرفقات|مرفقات/i).first()).toBeVisible();
  });

  test("Patient visits page renders details and attachment area", async ({ page }) => {
    await loginAsDemoUser(page);
    await page.goto("/patient-visits");
    await expect(page.locator(".patientVisitsPage")).toBeVisible();

    await page.getByRole("button", { name: /عرض/i }).first().click();
    await expect(page.locator(".patientVisitDetailsModal")).toBeVisible();
    await expect(page.getByRole("button", { name: /طباعة/i })).toBeVisible();
    await expect(page.getByText(/مرفقات الزيارة/i).first()).toBeVisible();
  });

  test("Navigation smoke for critical routes", async ({ page }) => {
    await loginAsDemoUser(page);

    const criticalRoutes = ["/dashboard", "/patients", "/appointments", "/reports", "/profile"];
    for (const route of criticalRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(route.replace("/", "\\/")));
      await expect(page.locator(".page")).toBeVisible();
    }
  });
});
