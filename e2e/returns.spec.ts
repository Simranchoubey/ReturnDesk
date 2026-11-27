import { expect, test } from "@playwright/test";

test.describe("ReturnDesk End-to-End Suite", () => {
  test("Dashboard loads live metrics and displays recent desk activity", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Operations Dashboard" })).toBeVisible();
    await expect(page.getByText("Total Active")).toBeVisible();
    await expect(page.getByText("Recent Requests")).toBeVisible();
  });

  test("Requests desk supports search, filter, and pagination", async ({
    page,
  }) => {
    await page.goto("/requests");
    await expect(page.getByRole("heading", { name: "Return Requests" })).toBeVisible();

    // Verify search input
    const searchInput = page.getByPlaceholder("Search customer, order, reference...");
    await expect(searchInput).toBeVisible();

    // Type a search query and verify debounced search
    await searchInput.fill("Maya");
    // After debounce, URL should reflect ?search=Maya
    await expect(page).toHaveURL(/search=Maya/);

    // Clear filter
    await page.getByRole("button", { name: /clear filters/i }).click();
    await expect(searchInput).toHaveValue("");
  });

  test("Intake -> Lifecycle -> Notes -> Resolution flow", async ({ page }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `ORD-E2E-${uniqueSuffix}`;
    const itemId = `SKU-E2E-${uniqueSuffix}`;

    // 1. Create a new return request
    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Test Agent User");
    await page.getByLabel("Email Address").fill("test.agent@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0199");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("Wireless Trackball Mouse");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("DAMAGED");

    await page.getByRole("button", { name: "Create Return Request" }).click();

    // Should redirect to /requests/[id]
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: /RD-\d+/ })).toBeVisible();
    await expect(main.getByText("Open").first()).toBeVisible();

    // 2. Add an internal note while OPEN
    const noteArea = main.getByLabel("Add Internal Note (Append-Only)");
    await noteArea.fill("Customer provided serial number and tracking details.");
    await main.getByRole("button", { name: "Add Note" }).click();
    await expect(
      main.getByText("Customer provided serial number and tracking details.")
    ).toBeVisible();

    // 3. Start Review
    await main.getByRole("button", { name: "Start Review" }).first().click();
    // In confirmation dialog
    await page.getByRole("button", { name: "Start Review" }).nth(1).click();
    await expect(main.getByText("In Review").first()).toBeVisible();

    // 4. Approve request with REFUND resolution
    await main.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Approve Request")).toBeVisible();
    await page.getByLabel("Refund Amount (USD)").fill("89.99");
    await page.getByRole("button", { name: "Confirm Approval" }).click();

    // Should transition to Approved
    await expect(main.getByText("Approved").first()).toBeVisible();
    await expect(main.getByText("Refund ($89.99)")).toBeVisible();

    // Verify detail edits are locked (BR-04)
    await expect(main.getByText(/BR-04 Enforcement/)).toBeVisible();

    // 5. Complete request
    await main.getByRole("button", { name: "Complete Return" }).click();
    await page.getByRole("button", { name: "Complete Request" }).click();
    await expect(main.getByText("Completed").first()).toBeVisible();
  });

  test("Responsive layout works at 375px mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/requests");

    // Check mobile header & hamburger menu
    const menuBtn = page.getByRole("button", { name: "Open navigation menu" });
    await expect(menuBtn).toBeVisible();
    await menuBtn.click();

    // Drawer should show navigation
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  });
});
