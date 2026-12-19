import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";

test("CAP review rejects a replaced attachment and reloads without carrying the decision forward", async ({
  page: p,
}, info) => {
  const user = {
    id: "qa-user",
    username: "qa",
    full_name: "Chuyên gia thử nghiệm",
    roles: ["AUDITOR"],
    permissions: ["projects.read", "findings.manage", "documents.manage"],
  };
  await p.addInitScript(
    (u) =>
      sessionStorage.setItem(
        "ctic_cmp_session",
        JSON.stringify({
          access_token: "browser-fixture-not-a-credential",
          user: u,
        }),
      ),
    user,
  );
  const file = (n) => ({
    id: "00000000-0000-4000-8000-00000000000" + n,
    original_name: "Bang-chung-" + n + ".pdf",
    is_current: true,
    file_kind: "attachment",
    version_no: n,
    download_url: "/document-files/test/download",
  });
  let n = 1,
    received = [],
    calls = 0;
  await p.route("http://127.0.0.1:3000/**", async (r) => {
    let path = new URL(r.request().url()).pathname,
      json = [],
      status = 200;
    if (path === "/auth/me") json = { user };
    if (path.includes("notifications"))
      json = { items: [], summary: { unread: 0 }, unread_count: 0 };
    if (path === "/me/workspace")
      json = {
        work_summary: {
          open: 0,
          in_progress: 0,
          overdue: 0,
          due_soon: 0,
          high_priority: 0,
        },
        priority_work_items: [],
        recent_records: [],
        role_kpis: [],
        calendar_items: [],
      };
    if (path === "/audit-findings/dev-finding-001/workspace") {
      calls++;
      json = {
        contract_version: "1.0",
        audience: "internal",
        context: {
          case_id: "dev-case-001",
          audit_id: "dev-plan-001",
          plan_code: "KHĐG-MAU-2026",
          audit_type: "Giám sát",
          project_code: "HS-2026-MAU",
          customer_name: "Công ty mẫu R2",
        },
        finding: {
          id: "dev-finding-001",
          finding_code: "NC-MAU-001",
          finding_type: "minor_nc",
          status: "response_submitted",
          description: "Thiếu hồ sơ xác nhận hiệu lực hành động khắc phục.",
          objective_evidence: "Biên bản kiểm tra",
          clause: "10.2",
          due_date: "2026-12-18",
          corrective_actions: [
            {
              id: "dev-v2",
              version_no: 2,
              status: "submitted",
              root_cause: "Thiếu hướng dẫn",
              correction: "Bổ sung hồ sơ",
              corrective_action_plan: "Đào tạo lại",
              evidence_files: [{ ...file(0), is_current: false }, file(n)],
            },
          ],
        },
        allowed_actions: {
          respond: false,
          review: true,
          close: false,
          upload_evidence: true,
        },
      };
    }
    if (r.request().method() === "PATCH") {
      received.push(r.request().postDataJSON());
      n = 2;
      status = 409;
      json = { message: "Conflict" };
    }
    await r.fulfill({ json, status });
  });
  await p.goto("/certifications/dev-case-001/findings/dev-finding-001");
  let open = p
    .getByRole("button", { name: "Thẩm xét CAP", exact: true })
    .first();
  await open.click();
  const dlg = p.getByRole("dialog");
  await expect(dlg).toContainText("Bang-chung-1.pdf");
  await dlg.locator(".ant-select").click();
  await p
    .locator(".ant-select-item-option")
    .filter({ hasText: "Chấp nhận hành động khắc phục" })
    .first()
    .click();
  await dlg
    .locator("textarea")
    .fill("Đã kiểm tra tài liệu của phiên bản thứ nhất.");
  await p.screenshot({
    path: info.outputPath("cap-review.png"),
    animations: "disabled",
  });
  await dlg.getByRole("button", { name: "Ghi nhận kết quả" }).click();
  await expect(dlg).toBeHidden();
  assert.equal(received.length, 1);
  assert.equal(received[0].expected_evidence_id, file(1).id);
  await expect.poll(() => calls).toBeGreaterThanOrEqual(2);
  await open.click();
  await expect(dlg).toContainText("Bang-chung-2.pdf");
  assert.equal(await dlg.locator("textarea").inputValue(), "");
});
