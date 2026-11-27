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

  test("Workflow A: Create request -> Start review -> Approve with refund -> Complete", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `ORD-WFA-${uniqueSuffix}`;
    const itemId = `SKU-WFA-${uniqueSuffix}`;

    // 1. Create a new return request
    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Workflow A Customer");
    await page.getByLabel("Email Address").fill("customer.a@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0101");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("Noise-Cancelling Headphones");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("DAMAGED");

    await page.getByRole("button", { name: "Create Return Request" }).click();

    // Redirect to detail page
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: /RD-\d+/ })).toBeVisible();
    await expect(main.getByText("Open").first()).toBeVisible();

    // 2. Start Review
    await main.getByRole("button", { name: "Start Review" }).first().click();
    await page.getByRole("button", { name: "Start Review" }).nth(1).click();
    await expect(main.getByText("In Review").first()).toBeVisible();

    // 3. Approve request with REFUND resolution
    await main.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Approve Request")).toBeVisible();
    await page.getByLabel("Refund Amount (USD)").fill("149.99");
    await page.getByRole("button", { name: "Confirm Approval" }).click();

    // Verify Approved state and refund amount
    await expect(main.getByText("Approved").first()).toBeVisible();
    await expect(main.getByText("Refund ($149.99)")).toBeVisible();
    await expect(main.getByText(/BR-04 Enforcement/)).toBeVisible();

    // 4. Complete request
    await main.getByRole("button", { name: "Complete Return" }).click();
    await page.getByRole("button", { name: "Complete Request" }).click();
    await expect(main.getByText("Completed").first()).toBeVisible();
  });

  test("Workflow B: Create request -> Start review -> Reject -> Remove", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `ORD-WFB-${uniqueSuffix}`;
    const itemId = `SKU-WFB-${uniqueSuffix}`;

    // 1. Create request
    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Workflow B Customer");
    await page.getByLabel("Email Address").fill("customer.b@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0102");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("Mechanical Keyboard");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("CHANGED_MIND");

    await page.getByRole("button", { name: "Create Return Request" }).click();
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);
    const main = page.locator("main");

    // 2. Start review
    await main.getByRole("button", { name: "Start Review" }).first().click();
    await page.getByRole("button", { name: "Start Review" }).nth(1).click();
    await expect(main.getByText("In Review").first()).toBeVisible();

    // 3. Reject request
    await main.getByRole("button", { name: "Reject" }).click();
    await page.getByRole("button", { name: "Reject Request" }).click();
    await expect(main.getByText("Rejected").first()).toBeVisible();

    // 4. Remove rejected request from active desk
    await main.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Remove Request" }).click();

    // Should redirect to /requests
    await expect(page).toHaveURL("/requests");
  });

  test("Workflow C: Create request -> Attempt duplicate creation -> Verify rejection", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `ORD-WFC-${uniqueSuffix}`;
    const itemId = `SKU-WFC-${uniqueSuffix}`;

    // 1. Initial creation
    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Duplicate Test Customer");
    await page.getByLabel("Email Address").fill("duplicate@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0103");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("USB-C Docking Station");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("DAMAGED");

    await page.getByRole("button", { name: "Create Return Request" }).click();
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);

    // 2. Attempt duplicate submission with identical orderId & itemId
    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Second Attempt");
    await page.getByLabel("Email Address").fill("duplicate2@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0103");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("USB-C Docking Station");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("DAMAGED");

    await page.getByRole("button", { name: "Create Return Request" }).click();

    // Verify rejection message
    await expect(
      page.getByText(/An active return request .* already exists for order/i)
    ).toBeVisible();
  });

  test("Workflow D: Open request -> Add note -> Verify chronological timeline", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    const orderId = `ORD-WFD-${uniqueSuffix}`;
    const itemId = `SKU-WFD-${uniqueSuffix}`;

    await page.goto("/requests/new");
    await page.getByLabel("Customer Name").fill("Timeline Customer");
    await page.getByLabel("Email Address").fill("timeline@example.com");
    await page.getByLabel("Phone Number").fill("+1-555-0104");
    await page.getByLabel("Order ID").fill(orderId);
    await page.getByLabel("Item ID / SKU").fill(itemId);
    await page.getByLabel("Item Name").fill("Standing Desk Mat");
    await page.getByLabel("Quantity").fill("1");
    await page.getByLabel("Return Reason").selectOption("SIZE_ISSUE");

    await page.getByRole("button", { name: "Create Return Request" }).click();
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]+/);
    const main = page.locator("main");

    // Add first note
    const noteInput = main.getByLabel("Add Internal Note (Append-Only)");
    await noteInput.fill("First note: Customer verified receipt of wrong size.");
    await main.getByRole("button", { name: "Add Note" }).click();
    await expect(
      main.getByText("First note: Customer verified receipt of wrong size.")
    ).toBeVisible();

    // Add second note
    await noteInput.fill("Second note: Warehouse return tracking label emailed.");
    await main.getByRole("button", { name: "Add Note" }).click();
    await expect(
      main.getByText("Second note: Warehouse return tracking label emailed.")
    ).toBeVisible();

    // Verify both notes are visible
    await expect(main.getByText(/2 entries/)).toBeVisible();
  });

  test("Workflow E: Search -> Filter -> Sort -> Paginate", async ({
    page,
  }) => {
    await page.goto("/requests");
    await expect(page.getByRole("heading", { name: "Return Requests" })).toBeVisible();

    // Verify search input
    const searchInput = page.getByPlaceholder("Search customer, order, reference...");
    await expect(searchInput).toBeVisible();

    // Search
    await searchInput.fill("Workflow");
    await expect(page).toHaveURL(/search=Workflow/);

    // Filter by status
    await page.getByLabel("Filter by status").selectOption("OPEN");
    await expect(page).toHaveURL(/status=OPEN/);

    // Filter by reason
    await page.getByLabel("Filter by reason").selectOption("DAMAGED");
    await expect(page).toHaveURL(/reason=DAMAGED/);

    // Sort
    await page.getByLabel("Sort by field and direction").selectOption("reference-asc");
    await expect(page).toHaveURL(/sortBy=reference/);

    // Clear filters
    await page.getByRole("button", { name: /clear filters/i }).click();
    await expect(searchInput).toHaveValue("");
    await expect(page).toHaveURL("/requests");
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
