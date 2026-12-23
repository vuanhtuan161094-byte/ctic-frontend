import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "../helpers/quality.mjs";

const actor = { id: "admin", roles: ["ADMIN"], username: "synthetic", full_name: "SYN Admin" };
const rows = Array.from({ length: 13 }, (_, index) => ({
  id: String(index), delegator: actor, delegate: { full_name: "SYN · Điều phối viên " + index },
  status: index ? "EXPIRED" : "ACTIVE", scope_type: "PROJECT_ACTION",
  effective_from: "2026-01-01", effective_to: index ? "2026-02-01" : "2027-01-01",
  project: { project_code: "SYN-P-" + index }, action_codes: ["cap.review"], reason: "Thay thế tạm thời",
}));

test("reports keep the selected section across breakpoints and delegations retain scope and revoke confirmation", async ({ page }, info) => {
  const writes = [];
  await page.addInitScript(user => sessionStorage.setItem("ctic_cmp_session", JSON.stringify({ user, access_token: "fixture-only" })), actor);
  const data = {
    "/auth/me": { user: actor },
    "/platform-branding": {},
    "/notifications/me": { items: [], summary: { unread: 0 } },
    "/me/workspace": { calendar_items: [], priority_work_items: [], recent_records: [], role_kpis: [], work_summary: {} },
    "/delegations": rows,
    "/commercial-management-reporting/cockpit": {
      executive: [], operations: { open_nc: 2, overdue_nc: 1, pending_technical_reviews: 3 },
      commercial: { by_currency: [] }, governance: { open_changes: 3, open_complaints: 1, open_appeals: 0 },
      resource: { workload: [], utilization_note: "SYN" },
      filter_context: { from: "2026-01-01", to_exclusive: "2026-02-01", timezone: "Asia/Ho_Chi_Minh" },
    },
    "/commercial-management-reporting/quotations": { items: [], total: 0 },
    "/commercial-management-reporting/billing-milestones": {
      items: [{ id: "1", milestone_name: "SYN-M1", contract: { contract_number: "SYN-C1" },
        planned_amount: "1000", paid_amount: "400", currency: "VND", status: "PARTIALLY_PAID" }], total: 1,
    },
  };
  await page.route("http://127.0.0.1:3000/**", route => {
    if (route.request().method() !== "GET") writes.push(route.request().method());
    return route.fulfill({ json: data[new URL(route.request().url()).pathname] ?? [] });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/analytics");
  const billing = page.getByRole("button", { name: "Thanh toán", exact: true });
  if (info.project.use.hasTouch) await billing.tap();
  else await billing.click();
  await expect(page.getByText("SYN-M1").filter({ visible: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ animations: "disabled", path: info.outputPath("billing-390.png") });
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.getByRole("tab", { name: "Thanh toán" })).toHaveAttribute("aria-selected", "true");
  await page.goto("/delegations");
  await page.setViewportSize({ width: 390, height: 844 });
  const cards = page.locator(".delegation-screen .cmp-responsive-card");
  await expect(cards).toHaveCount(10);
  await expect(cards.first()).toContainText("SYN-P-0");
  await expect(cards.getByRole("button", { name: "Thu hồi ủy quyền" })).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ animations: "disabled", path: info.outputPath("delegations-390.png") });
  await cards.first().getByRole("button", { name: "Thu hồi ủy quyền" }).click();
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  await page.locator(".management-mobile-pagination .ant-pagination-item-2").click();
  await expect(cards).toHaveCount(3);
  await expect(cards.last()).toContainText("SYN-P-12");
  expect(writes).toEqual([]);
});
