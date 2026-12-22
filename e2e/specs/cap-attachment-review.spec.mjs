import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";
import {captureVisualBaseline,expectNoHorizontalOverflow} from "../helpers/quality.mjs";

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
  await captureVisualBaseline(p,info,"native-f10-review-evidence-conflict",{fullPage:false});
  await dlg.getByRole("button", { name: "Ghi nhận kết quả" }).click();
  await expect(dlg).toBeHidden();
  assert.equal(received.length, 1);
  assert.equal(received[0].expected_evidence_id, file(1).id);
  await expect.poll(() => calls).toBeGreaterThanOrEqual(2);
  await open.click();
  await expect(dlg).toContainText("Bang-chung-2.pdf");
  assert.equal(await dlg.locator("textarea").inputValue(), "");
});


test("P09 evidence: F10 CAP unavailable version recovery",async({page},info)=>{
  const user={id:"qa-user",username:"qa",full_name:"Chuyên gia mẫu",roles:["AUDITOR"],permissions:["projects.read","findings.manage","documents.manage"]};
  const writes=[];
  const findingId="dev-finding-001",caseId="dev-case-001";
  const version={id:"fixture-current-v2",version_no:2,status:"submitted",root_cause:"Nguyên nhân phiên bản hiện hành",correction:"Bổ sung hồ sơ mẫu",corrective_action_plan:"Xác minh hiệu lực",evidence_files:[]};
  const old={...version,id:"fixture-history-v1",version_no:1,status:"revision_required",root_cause:"Nguyên nhân lịch sử",evidence_files:[{id:"fixture-old-file",original_name:"Bang-chung-cu.pdf",version_no:1,download_url:"/fixture-only/old"}]};
  const data={contract_version:"1.0",audience:"internal",context:{case_id:caseId,audit_id:"dev-plan-001",plan_code:"KHĐG-MAU-2026",audit_type:"Giám sát",project_code:"HS-MAU-001",customer_name:"Công ty mẫu"},finding:{id:findingId,finding_code:"NC-MAU-001",finding_type:"minor_nc",status:"response_submitted",description:"Thiếu xác minh hiệu lực",objective_evidence:"Biên bản mẫu",clause:"10.2",due_date:"2026-12-30",corrective_actions:[version,old]},allowed_actions:{respond:false,review:true,close:false,upload_evidence:true}};
  await page.addInitScript(u=>sessionStorage.setItem("ctic_cmp_session",JSON.stringify({access_token:"browser-fixture-not-a-credential",user:u})),user);
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()!=="GET"){writes.push(path);await route.fulfill({status:405,json:{message:"Read-only fixture"}});return;}
    let json=[];
    if(path==="/auth/me")json={user};
    else if(path.startsWith("/notifications"))json={items:[],summary:{unread:0},unread_count:0};
    else if(path==="/me/workspace")json={work_summary:{open:0,in_progress:0,overdue:0,due_soon:0,high_priority:0},priority_work_items:[],recent_records:[],role_kpis:[],calendar_items:[]};
    else if(path===`/audit-findings/${findingId}/workspace`)json=data;
    await route.fulfill({status:200,json});
  });
  await page.goto(`/certifications/${caseId}/findings/${findingId}?section=versions&version=missing-fixture-version`);
  const panel=page.locator(".cmp-cap-page");
  const notice=panel.locator(".p09-cap-version-notice");
  await expect(notice).toBeVisible();
  await expect(panel.locator(".cmp-cap-version")).toHaveAttribute("data-version-context","unavailable");
  await expect(panel.getByRole("button",{name:"Thẩm xét CAP",exact:true}).and(panel.locator(".cmp-page-header button"))).toHaveCount(0);
  const sizes=info.project.name==="desktop-1440x900"?[{width:1440,height:900},{width:1366,height:768}]:[{width:390,height:844}];
  for(const size of sizes){await page.setViewportSize(size);await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,"native-f10-cap-unavailable-"+size.width+"x"+size.height,{fullPage:false});}
  await notice.getByRole("button",{name:"Về bản hiện hành",exact:true}).click();
  await expect(panel.locator(".cmp-cap-version")).toHaveAttribute("data-version-context","current");
  await expect(panel.getByText(version.root_cause,{exact:true})).toBeVisible();
  await expect(panel.locator(".cmp-page-header").getByRole("button",{name:"Thẩm xét CAP",exact:true})).toBeVisible();
  for(const size of sizes){await page.setViewportSize(size);await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,"native-f10-cap-current-"+size.width+"x"+size.height,{fullPage:false});}
  await page.goto(`/certifications/${caseId}/findings/${findingId}?section=versions&version=${old.id}`);
  await expect(panel.locator(".cmp-cap-version")).toHaveAttribute("data-version-context","historical");
  await expect(panel.getByText(old.root_cause,{exact:true})).toBeVisible();
  await expect(panel.getByText("Bang-chung-cu.pdf",{exact:true})).toBeVisible();
  await expect(panel.getByText(version.root_cause,{exact:true})).toHaveCount(0);
  await expect(panel.locator(".cmp-page-header").getByRole("button",{name:"Thẩm xét CAP",exact:true})).toHaveCount(0);
  await expect(panel.getByRole("button",{name:"Tải bằng chứng",exact:true})).toHaveCount(0);
  for(const size of sizes){await page.setViewportSize(size);await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,"native-f10-cap-historical-"+size.width+"x"+size.height,{fullPage:false});}
  expect(writes).toEqual([]);
});


// Independent success-path CAP evidence. The fixture only exercises UI/API
// contracts; SQL/RBAC and official decisions remain backend/UAT gates.
async function installCapActionFixture(page,scenario){
  const user={id:"qa-user",username:"qa",full_name:"Chuyên gia mẫu",roles:["AUDITOR"],permissions:["projects.read","findings.manage","documents.manage"]};
  const findingId="dev-finding-001",caseId="dev-case-001";
  const evidence={id:"fixture-cap-evidence",original_name:"CAP_TEST_ONLY.pdf",file_kind:"attachment",version_no:1,is_current:true,download_url:"/fixture-only/cap"};
  const version={id:"fixture-cap-v1",version_no:1,status:"submitted",root_cause:"Nguyên nhân mẫu",correction:"Sửa chữa mẫu",corrective_action_plan:"Xác minh mẫu",evidence_files:[evidence]};
  const finding={id:findingId,finding_code:"NC-MAU-001",finding_type:"minor_nc",status:scenario==="response"?"open":"response_submitted",description:"Thiếu xác minh hiệu lực",objective_evidence:"Biên bản mẫu",clause:"10.2",due_date:"2026-12-30",corrective_actions:scenario==="response"?[]:[version]};
  const actions={respond:scenario==="response",review:scenario==="review",close:false,upload_evidence:false};
  const mutations=[];
  await page.addInitScript(u=>sessionStorage.setItem("ctic_cmp_session",JSON.stringify({access_token:"browser-fixture-not-a-credential",user:u})),user);
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname,method=req.method();
    let json=[];
    if(method==="GET"){
      if(path==="/auth/me")json={user};
      else if(path.startsWith("/notifications"))json={items:[],summary:{unread:0},unread_count:0};
      else if(path==="/me/workspace")json={work_summary:{open:0,in_progress:0,overdue:0,due_soon:0,high_priority:0},priority_work_items:[],recent_records:[],role_kpis:[],calendar_items:[]};
      else if(path===`/audit-findings/${findingId}/workspace`)json={contract_version:"1.0",audience:"internal",context:{case_id:caseId,audit_id:"dev-plan-001",plan_code:"KHĐG-MAU-2026",audit_type:"Giám sát",project_code:"HS-MAU-001",customer_name:"Công ty mẫu"},finding,allowed_actions:actions};
    }else if(scenario==="response" && method==="POST" && path===`/audit-findings/${findingId}/corrective-actions/internal`){
      const payload=req.postDataJSON();mutations.push({kind:"respond",payload});
      Object.assign(version,payload,{evidence_files:[]});finding.corrective_actions=[version];finding.status="response_submitted";actions.respond=false;actions.upload_evidence=true;json=version;
    }else if(scenario==="response" && method==="POST" && path==="/document-files/upload"){
      const body=req.postData()??"";mutations.push({kind:"upload",body});version.evidence_files=[evidence];json=evidence;
    }else if(scenario==="review" && method==="PATCH" && path===`/audit-findings/${findingId}/corrective-actions/${version.id}/review`){
      const payload=req.postDataJSON();mutations.push({kind:"review",payload});version.status="accepted";version.review_comment=payload.review_comment;finding.status="action_accepted";actions.review=false;actions.close=true;json=version;
    }else if(scenario==="review" && method==="PATCH" && path===`/audit-findings/${findingId}/close`){
      const payload=req.postDataJSON();mutations.push({kind:"close",payload});finding.status="closed";finding.close_comment=payload.close_comment;actions.close=false;json=finding;
    }else{mutations.push({kind:"unexpected",path,method});await route.fulfill({status:405,json:{message:"Fixture only"}});return;}
    await route.fulfill({status:200,json});
  });
  return {path:`/certifications/${caseId}/findings/${findingId}`,version,evidence,mutations};
}
async function captureCapDesktop(page,info,name){
  const sizes=info.project.name==="desktop-1440x900"?[{width:1440,height:900},{width:1366,height:768}]:[{width:390,height:844}];
  for(const size of sizes){await page.setViewportSize(size);await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,name+"-"+size.width+"x"+size.height,{fullPage:false});}
}

test("P09 evidence: F10 CAP response and evidence fixture",async({page},info)=>{
  const {path,mutations,version,evidence}=await installCapActionFixture(page,"response");
  await page.goto(path);
  const panel=page.locator(".cmp-cap-page");
  await panel.getByRole("button",{name:"Gửi HĐKP",exact:true}).click();
  const form=page.locator(".cmp-cap-response");
  await expect(form).toBeVisible();
  await form.getByRole("textbox",{name:"Nguyên nhân gốc rễ",exact:true}).fill("Nguyên nhân cập nhật fixture");
  await form.getByRole("textbox",{name:"Hành động sửa chữa tức thời",exact:true}).fill("Sửa chữa cập nhật fixture");
  await form.getByRole("textbox",{name:"Kế hoạch hành động khắc phục",exact:true}).fill("Xác minh cập nhật fixture");
  await form.getByRole("button",{name:"Lưu và gửi phản hồi",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0]).toMatchObject({kind:"respond",payload:{root_cause:"Nguyên nhân cập nhật fixture",correction:"Sửa chữa cập nhật fixture",corrective_action_plan:"Xác minh cập nhật fixture"}});
  await expect(form).toHaveCount(0);
  await panel.locator(".cmp-cap-nav").getByRole("button",{name:"Bằng chứng",exact:true}).click();
  await panel.getByRole("button",{name:"Tải bằng chứng",exact:true}).click();
  const dialog=page.getByRole("dialog").filter({hasText:"Bằng chứng CAP"});
  await dialog.locator('input[type=file]').setInputFiles({name:"CAP_TEST_ONLY.pdf",mimeType:"application/pdf",buffer:Buffer.from("CAP FIXTURE ONLY - NOT AN OFFICIAL DOCUMENT")});
  await dialog.getByRole("button",{name:"Tải bằng chứng",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(2);
  expect(mutations[1].kind).toBe("upload");
  expect(mutations[1].body).toContain(version.id);
  expect(mutations[1].body).toContain("corrective_action_evidence");
  expect(mutations[1].body).toContain(evidence.original_name);
  await expect(panel.getByText(evidence.original_name,{exact:true})).toBeVisible();
  await captureCapDesktop(page,info,"native-f10-cap-upload-fixture");
});

test("P09 evidence: F10 CAP review and close fixture",async({page},info)=>{
  const {path,mutations,evidence}=await installCapActionFixture(page,"review");
  await page.goto(path);
  const panel=page.locator(".cmp-cap-page");
  await panel.locator(".cmp-page-header").getByRole("button",{name:"Thẩm xét CAP",exact:true}).click();
  const review=page.getByRole("dialog").filter({hasText:"Xem xét CAP"});
  await expect(review).toContainText(evidence.original_name);
  await review.locator(".ant-select").click();
  await page.locator(".ant-select-item-option").filter({hasText:"Chấp nhận hành động khắc phục"}).first().click();
  await review.locator("textarea").fill("Đã kiểm tra bằng chứng fixture");
  await review.getByRole("button",{name:"Ghi nhận kết quả",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0]).toMatchObject({kind:"review",payload:{review_result:"accepted",expected_evidence_id:evidence.id,review_comment:"Đã kiểm tra bằng chứng fixture"}});
  await expect(review).toBeHidden();
  await panel.locator(".cmp-page-header").getByRole("button",{name:"Đóng NC",exact:true}).click();
  const close=page.getByRole("dialog").filter({hasText:"Đóng điểm không phù hợp"});
  await close.locator("textarea").fill("Đóng NC trong fixture");
  await close.getByRole("button",{name:"Đóng NC",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(2);
  expect(mutations[1]).toMatchObject({kind:"close",payload:{close_comment:"Đóng NC trong fixture"}});
  await expect(close).toBeHidden();
  await expect(panel.locator(".cmp-page-header").getByRole("button",{name:"Đóng NC",exact:true})).toHaveCount(0);
  await expect(panel.locator(".cmp-cap-summary")).toContainText("Đã hoàn tất");
  await captureCapDesktop(page,info,"native-f10-cap-closed-fixture");
});
