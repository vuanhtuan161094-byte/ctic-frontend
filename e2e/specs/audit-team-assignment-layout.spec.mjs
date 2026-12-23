import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";

import {
  captureVisualBaseline,
  expectNoHorizontalOverflow,
  watchRuntimeIssues,
} from "../helpers/quality.mjs";

const projectId = "project-assignment-layout";
const scope = {
  project_scope_id: "scope-iso-9001",
  management_system: "QMS",
  standard_code: "ISO 9001:2015",
  certification_scope: "Thiết kế, sản xuất và bảo trì thiết bị công nghiệp.",
  isic: { revision: "4", code: "2819", name: "Sản xuất máy móc đa dụng khác" },
  nace: { revision: "2", code: "28.29", name: "Sản xuất máy móc đa dụng khác" },
  iaf: { code: "18", name: "Máy móc và thiết bị" },
};

const experts = Array.from({ length: 18 }, (_, index) => ({
  id: `expert-${index + 1}`,
  full_name: `Chuyên gia đánh giá ${String(index + 1).padStart(2, "0")}`,
  email: `expert-${index + 1}@example.invalid`,
  status: "active",
}));

const suitableExperts = experts.map((expert, index) => ({
  expert_id: expert.id,
  full_name: expert.full_name,
  email: expert.email,
  is_relevant: true,
  can_lead: index < 4,
  covered_scope_ids: [scope.project_scope_id],
  covered_standards: [scope.standard_code],
  covered_scope_labels: ["ISO 9001:2015 · IAF 18 · NACE 28.29"],
  coverage_count: 1,
  required_scope_count: 1,
}));

const application = {
  id: "application-assignment-layout",
  application_code: "DK-2026-0098",
  standard_name: "ISO 9001:2015",
  certification_scope: scope.certification_scope,
  status: "approved",
  employee_count: 180,
  site_count: 2,
  customers: {
    id: "customer-assignment-layout",
    customer_code: "KH-2026-0098",
    company_name: "Công ty Cổ phần Giải pháp Công nghiệp Miền Đông",
  },
};

const project = {
  id: projectId,
  project_code: "HS-2026-0098",
  standard_name: application.standard_name,
  status: "in_progress",
  created_at: "2026-09-28T08:00:00Z",
  updated_at: "2026-10-12T08:00:00Z",
  certification_applications: application,
  audit_plans: [],
};

const dossierGroup = {
  dossier_key: "initial_certification",
  dossier_type: "initial",
  dossier_label: "Hồ sơ chứng nhận lần đầu",
  dossier_description: "Đánh giá giai đoạn 1, giai đoạn 2 và quyết định chứng nhận lần đầu.",
  sequence_no: 1,
  plan_ids: [],
  summary: {
    total_items: 1,
    completed_items: 0,
    pending_items: 1,
    completion_percentage: 0,
    dossier_status: "not_started",
  },
  items: [{
    item_no: 1,
    document_key: "audit_team_assignment",
    document_name: "Chỉ định đoàn đánh giá",
    storage_type: "system_record",
    status: "pending",
  }],
};

const dossier = {
  project: {
    id: projectId,
    project_code: project.project_code,
    status: project.status,
    customer: application.customers,
    standard_name: project.standard_name,
    certification_scope: application.certification_scope,
  },
  summary: dossierGroup.summary,
  items: dossierGroup.items,
  common_items: [],
  dossiers: [dossierGroup],
  current_dossier_key: dossierGroup.dossier_key,
  source_records: { application, application_review: null },
  files: [],
};

const alerts = {
  warning_days: 90,
  generated_at: "2026-10-18T08:00:00Z",
  summary: { total: 0, critical: 0, warning: 0, info: 0 },
  alerts: [],
};

const projectTeamPlan = {
  id: "project-team-plan",
  project_id: projectId,
  plan_code: "F04-2026-0098",
  audit_type: "project_team",
  status: "draft",
  version_no: 1,
  certification_projects: {
    ...project,
    certification_applications: {
      ...application,
      customers: application.customers,
    },
  },
};

const session = {
  access_token: "browser-fixture-not-a-credential",
  user: {
    id: "browser-admin",
    username: "browser.admin",
    full_name: "Browser QA Admin",
    email: "browser.qa@example.invalid",
    roles: ["ADMIN"],
  },
};

async function installF04ProjectFixture(page,allowDraft=false){
  const runtime = watchRuntimeIssues(page);
  const unexpectedWrites = [];
  const submissions = [];
  let savedDraft = null;
  await page.addInitScript((value) => {
    window.sessionStorage.setItem("ctic_cmp_session", JSON.stringify(value));
  }, session);

  await page.route("http://127.0.0.1:3000/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (request.method() === "POST" && path === `/audit-team-appointments/project/${projectId}/ensure-context`) {
      await route.fulfill({ status: 200, contentType: "application/json; charset=utf-8", body: JSON.stringify(projectTeamPlan) });
      return;
    }
    if (allowDraft && request.method() === "POST" && path === "/audit-team-appointments") {
      const payload=request.postDataJSON(); submissions.push(payload);
      savedDraft={...payload,id:"fixture-saved-f04",status:"draft",members:payload.members.map((member,index)=>({...member,id:"fixture-member-"+index,experts:experts.find(e=>e.id===member.expert_id)}))};
      await route.fulfill({status:200,json:savedDraft});return;
    }
    if (request.method() !== "GET") {
      unexpectedWrites.push(`${request.method()} ${path}`);
      await route.fulfill({ status: 405, contentType: "application/json; charset=utf-8", body: JSON.stringify({ message: "Controlled fixture is read-only" }) });
      return;
    }

    let body = [];
    if (path === "/auth/me") {
      body = { user: { ...session.user, permissions: ["projects.read", "experts.read", "audit_plans.read", "audit_teams.read", "documents.read"] } };
    } else if (path === "/platform-branding") {
      body = {};
    } else if (path === "/me/workspace") {
      body = {
        user_context: { personas: ["ADMIN"] },
        work_summary: { open: 0, in_progress: 0, overdue: 0, due_soon: 0, high_priority: 0 },
        priority_work_items: [], calendar_items: [], exceptions: [], recent_records: [], role_kpis: [],
        meta: { due_soon_days: 7, sales_assignment_limitation: null },
      };
    } else if (path.startsWith("/notifications")) {
      body = { items: [], summary: { total: 0, unread: 0, critical: 0, warning: 0 } };
    } else if (path === `/certification-projects/${projectId}`) {
      body = project;
    } else if (path === `/certification-projects/${projectId}/dossier`) {
      body = dossier;
    } else if (path === `/certification-projects/${projectId}/alerts`) {
      body = alerts;
    } else if (path === "/certification-projects") {
      body = [project];
    } else if (path === "/audit-plans") {
      body = [];
    } else if (path === "/audit-team-appointments") {
      body = savedDraft ? [savedDraft] : [];
    } else if (savedDraft && (path === `/audit-team-appointments/project/${projectId}` || path === "/audit-team-appointments/plan/project-team-plan")) {
      body = savedDraft;
    } else if (path === "/experts") {
      body = experts;
    } else if (path === "/audit-team-appointments/plan/project-team-plan/available-scopes") {
      body = [scope];
    } else if (path === `/audit-team-appointments/project/${projectId}/expert-suitability`) {
      body = {
        project_id: projectId,
        project_code: project.project_code,
        required_scope_count: 1,
        required_programs: [],
        experts: suitableExperts,
      };
    } else if (path === `/manday-calculations/project/${projectId}`) {
      body = [{ id: "manday-layout", status: "approved", final_mandays: 16, created_at: "2026-10-12T08:00:00Z" }];
    }

    await route.fulfill({ status: 200, contentType: "application/json; charset=utf-8", body: JSON.stringify(body) });
  });

  return {runtime,unexpectedWrites,submissions};
}

test("project team assignment form fits desktop and mobile workspaces", async ({ page }, testInfo) => {
  const {runtime,unexpectedWrites}=await installF04ProjectFixture(page);
  await page.goto(`/certification-projects/${projectId}?dossier_key=initial_certification`);
  await expect(page.getByRole("heading", { name: project.project_code })).toBeVisible();
  if (testInfo.project.name === "mobile-390x844") {
    const info = await page.locator(".dossier-next-action").evaluate((alert) => {
      const content = alert.querySelector(".ant-alert-section");
      const action = alert.querySelector(".ant-alert-actions");
      return { contentWidth: content?.getBoundingClientRect().width ?? 0,
        actionRight: action?.getBoundingClientRect().right ?? 0 };
    });
    expect(info.contentWidth, "Next-action explanation must remain readable").toBeGreaterThanOrEqual(200);
    expect(info.actionRight, "Next-action button must remain inside the mobile viewport").toBeLessThanOrEqual(391);
    await captureVisualBaseline(page, testInfo, "dossier-next-action-mobile", { fullPage: false });
  }
  await page.locator(".dossier-next-action-button").click();
  const dialog = page.locator(".appointment-editor-modal");
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog.locator(".p09-f04-context")).toContainText("F.04 · Cấp hồ sơ");
  await expect(dialog.getByText("Thành viên đoàn đánh giá", { exact: true })).toBeVisible();
  await expect(dialog.locator(".appointment-member-form")).toHaveCount(1);
  const modalBody = dialog.locator(".ant-modal-body");

  const sizes = testInfo.project.name === "desktop-1440x900"
    ? [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]
    : [{ width: 390, height: 844 }];

  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectNoHorizontalOverflow(page);
    if (size.width <= 767) {
      const edges = await page.locator(".dossier-workspace-card > .ant-card-head").evaluate((head) => ({
        title: head.querySelector(".dossier-workspace-title")?.getBoundingClientRect().right ?? 0,
        action: head.querySelector(".ant-card-extra")?.getBoundingClientRect().right ?? 0,
      }));
      expect(edges.title, "Mobile dossier title must remain within the viewport").toBeLessThanOrEqual(size.width + 1);
      expect(edges.action, "Mobile dossier actions must remain within the viewport").toBeLessThanOrEqual(size.width + 1);
    }
    await modalBody.evaluate((element) => { element.scrollTop = 0; });
    const layout = await dialog.evaluate((element) => {
      const body = element.querySelector(".ant-modal-body");
      const footer = element.querySelector(".ant-modal-footer");
      const member = element.querySelector(".appointment-member-form");
      const content = element.querySelector(".ant-modal-container");
      const footerRect = footer?.getBoundingClientRect();
      return {
        dialogClassName: element.className,
        containerMaxHeight: content ? getComputedStyle(content).maxHeight : "missing",
        containerHeight: content?.getBoundingClientRect().height ?? 0,
        modalBottom: element.getBoundingClientRect().bottom,
        bodyClientHeight: body?.clientHeight ?? 0,
        bodyScrollHeight: body?.scrollHeight ?? 0,
        bodyOverflowY: body ? getComputedStyle(body).overflowY : "missing",
        footerBottom: footerRect?.bottom ?? 0,
        memberExists: Boolean(member),
      };
    });
    await testInfo.attach(`assignment-layout-${size.width}`, {
      body: Buffer.from(JSON.stringify({ size, ...layout }, null, 2)),
      contentType: "application/json",
    });
    expect(layout.modalBottom).toBeLessThanOrEqual(size.height + 1);
    expect(layout.footerBottom).toBeLessThanOrEqual(size.height + 1);
    expect(layout.bodyOverflowY).toBe("auto");
    expect(layout.bodyScrollHeight).toBeGreaterThan(layout.bodyClientHeight);
    expect(layout.memberExists).toBe(true);
    await captureVisualBaseline(page, testInfo, `audit-team-assignment-${size.width}`);
    const firstMember = dialog.locator(".appointment-member-form").first();
    await firstMember.scrollIntoViewIfNeeded();
    await expect(firstMember).toBeInViewport();
    await captureVisualBaseline(page, testInfo, `audit-team-assignment-member-${size.width}`);
    await modalBody.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(dialog.locator(".ant-modal-footer")).toBeInViewport();
    await expect(dialog.getByRole("button", { name: "Tạo dự thảo chỉ định" })).toBeVisible();
  }

  await modalBody.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  const addMember = dialog.getByRole("button", { name: "Thêm thành viên" });
  await addMember.click();
  await addMember.click();
  await expect(dialog.locator(".appointment-member-form")).toHaveCount(3);
  await expectNoHorizontalOverflow(page);
  await expect(dialog.locator(".ant-modal-footer")).toBeInViewport();
  await captureVisualBaseline(page, testInfo, "audit-team-assignment-three-members");

  expect(unexpectedWrites).toEqual([]);
  const unexpectedRuntimeIssues = runtime.issues.filter((issue) => !issue.includes("Warning: [antd:"));
  expect(unexpectedRuntimeIssues).toEqual([]);
});


async function installP09CommercialFixture(page, info) {
  const { DEV_CERTIFICATION_CASE_WORKSPACE: base } = await import("../../app/components/certification-case/dev-certification-case-fixture.ts");
  const runtime = watchRuntimeIssues(page);
  const writes = [];
  const linkedProject = {...project,
    contracts:{id:"fixture-commercial-contract",contract_number:"HD-MAU-2026-0098",sign_date:null},
    certification_agreements:{id:"fixture-commercial-agreement",agreement_number:"F18-MAU-2026-0098",sign_date:null}};
  const programEvents = [
    ["stage1","2027-01",0.5],["stage2","2027-02",3.5],["surveillance1","2028-02",1.5],
    ["surveillance2","2029-02",1.5],["recertification","2030-02",2.5],
  ].map(([event_type,month,planned_mandays],index)=>({
    id:"fixture-program-event-"+index,sequence_no:index+1,event_type,planned_mandays,
    planned_start_date:month+"-01",planned_end_date:month+"-01",status:"planned",
    form_data:{planning_precision:index===1?"DATE":"MONTH",planned_month:month},
  }));
  const program = {id:"fixture-program-001",program_code:"F03-MAU-2027-0098",program_year:2027,version_no:1,status:"draft",events:programEvents};
  const fixtureFile = {id:"fixture-attachment",entity_type:"contract",entity_id:linkedProject.contracts.id,document_type:"signed_contract",file_kind:"attachment",original_name:"Du-thao-hop-dong-chung-nhan-mau-2026.pdf",version_no:2,is_current:true,created_at:"2026-10-12T08:00:00Z",file_size:4096};
  const cycle = {...base.cycles[0],key:dossierGroup.dossier_key,plan_ids:[],plan_codes:[],planned_mandays:4};
  const projection = {...base,identity:{...base.identity,id:projectId,case_reference:project.project_code},cycles:[cycle],current_cycle:{key:cycle.key,label:cycle.label},next_action:null};
  await page.addInitScript(value => window.sessionStorage.setItem("ctic_cmp_session",JSON.stringify(value)),session);
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()!=="GET"){writes.push(req.method()+" "+path);await route.fulfill({status:405,json:{message:"Read-only fixture"}});return;}
    let body=[];
    if(path==="/auth/me") body={user:{...session.user,permissions:["projects.read","documents.read","audit_programs.read","audit_programs.manage","mandays.read","audit_teams.read"]}};
    else if(path==="/platform-branding") body={};
    else if(path==="/me/workspace") body={user_context:{personas:["ADMIN"]},work_summary:{open:0,in_progress:0,overdue:0,due_soon:0,high_priority:0},priority_work_items:[],calendar_items:[],exceptions:[],recent_records:[],role_kpis:[],meta:{due_soon_days:7,sales_assignment_limitation:null}};
    else if(path.startsWith("/notifications")) body={items:[],summary:{total:0,unread:0,critical:0,warning:0}};
    else if(path===`/certification-cases/${projectId}/workspace`) body=projection;
    else if(path===`/certification-projects/${projectId}`) body=linkedProject;
    else if(path===`/certification-projects/${projectId}/dossier`) body=dossier;
    else if(path===`/certification-projects/${projectId}/alerts`) body=alerts;
    else if(path===`/document-files/entity/contract/${linkedProject.contracts.id}`) body=[fixtureFile];
    else if(path===`/document-files/entity/certification_agreement/${linkedProject.certification_agreements.id}`) body=[];
    else if(path===`/certification-agreements/${linkedProject.certification_agreements.id}/evidence-status`) body={agreement_id:linkedProject.certification_agreements.id,signed_file:null,evidence_verified:false,signed_file_integrity:"missing",verified_by:null,verified_at:null,legal_signatures_independently_validated:false};
    else if(path==="/certification-agreements/language-sources") body=["vi","vi_en","vi_cn"].map(language=>({language,template_code:"F18",source_ready:false,source_sha256:null,blocked_reason:"Mẫu giả lập chưa được kiểm soát"}));
    else if(path===`/audit-programs/project/${projectId}`) body=[program];
    else if(path===`/manday-calculations/project/${projectId}`) body=[{id:"fixture-manday",calculation_code:"MD-MAU-0098",version_no:1,status:"draft",final_mandays:4,stage1_mandays:0.5,stage2_mandays:3.5}];
    else if(path===`/audit-team-appointments/project/${projectId}`) body={id:"fixture-team",appointment_number:"F04-MAU-0098",status:"draft",members:[]};
    await route.fulfill({status:200,json:body});
  });
  const sizes=info.project.name==="desktop-1440x900"?[{width:1440,height:900},{width:1366,height:768}]:[{width:390,height:844}];
  const capture=async (surface,name,alignTop=false)=>{
    for(const size of sizes){
      await page.setViewportSize(size);
      await surface.scrollIntoViewIfNeeded();
      if(alignTop) await surface.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
      await expectNoHorizontalOverflow(page);
      await captureVisualBaseline(page,info,name+"-"+size.width+"x"+size.height,{fullPage:false});
    }
  };
  return { capture, fixtureFile, assertClean: () => {
  expect(writes).toEqual([]);
  expect(runtime.issues.filter(issue=>!issue.includes("Warning: [antd:"))).toEqual([]);
  }};
}

const progressPath = `/certifications/${projectId}/progress`;
const focusedPath = area => `/certification-projects/${projectId}?workspace=${area}&dossier_key=${dossierGroup.dossier_key}`;

test("P09 evidence: native case progress links and return", async ({page}, info) => {
  const {capture, assertClean}=await installP09CommercialFixture(page,info);
  await page.goto(progressPath);
  const links=page.locator(".p09-caseflow-links");
  await expect(links).toBeVisible();
  await capture(links,"native-case-progress");
  for(const [name,selector] of [["Hợp đồng và thỏa thuận",".p09-commercial-ledger"],["Chương trình đánh giá",".p09-programme-ledger"]]){
    await page.locator(".p09-caseflow-links").getByRole("button",{name,exact:true}).click();
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(".dossier-workspace-card")).toHaveCount(0);
    await page.getByRole("button",{name:"Về hồ sơ chứng nhận",exact:true}).click();
    await expect(page.locator(".cmp-case-workspace")).toBeVisible();
    await expect(page.locator(selector)).toHaveCount(0);
    await page.getByRole("button",{name:"Tiến trình",exact:true}).click();
  }
  assertClean();
});

test("P09 evidence: contract and F18", async ({page}, info) => {
  const {capture,fixtureFile,assertClean}=await installP09CommercialFixture(page,info);
  await page.goto(focusedPath("commercial"));
  const commercial=page.locator(".p09-commercial-ledger");
  await expect(commercial.getByText("HD-MAU-2026-0098",{exact:true})).toBeVisible();
  await expect(commercial.getByText("F18-MAU-2026-0098",{exact:true})).toBeVisible();
  await expect(commercial.getByRole("button",{name:"Việt–Anh",exact:true})).toBeDisabled();
  const attachment=commercial.locator(".p09-file-reference").filter({hasText:fixtureFile.original_name});
  await expect(attachment).toBeVisible();
  await expect(attachment).toContainText("v2");
  await expect(page.locator(".dossier-workspace-card")).toHaveCount(0);
  await capture(commercial.locator(".ant-card-head").first(),"native-contract-f18");
  assertClean();
});

test("P09 evidence: document history", async ({page}, info) => {
  const {capture,fixtureFile,assertClean}=await installP09CommercialFixture(page,info);
  await page.goto(focusedPath("commercial"));
  const commercial=page.locator(".p09-commercial-ledger");
  await commercial.getByRole("button",{name:"Lịch sử (1)"}).click();
  const dialog=page.getByRole("dialog",{name:"Lịch sử tệp hợp đồng"});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".p09-history-version")).toContainText("v2");
  await expect(dialog.getByText(fixtureFile.original_name,{exact:true})).toBeVisible();
  await capture(dialog,"native-contract-history");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  assertClean();
});

test("P09 evidence: F03 programme", async ({page}, info) => {
  const {capture,assertClean}=await installP09CommercialFixture(page,info);
  await page.goto(focusedPath("audit-program"));
  const ledger=page.locator(".p09-programme-ledger");
  await expect(ledger.getByText("F03-MAU-2027-0098",{exact:true})).toBeVisible();
  await expect(page.locator(".dossier-workspace-card")).toHaveCount(0);
  await expect(page.locator(".p09-commercial-ledger")).toHaveCount(0);
  await expect(ledger.getByText("Dự kiến theo tháng",{exact:true}).first()).toBeVisible();
  await expect(ledger.getByText("Ngày dự kiến trong chương trình",{exact:true})).toBeVisible();
  await expect(ledger.getByRole("button",{name:"Sửa chương trình",exact:true})).toBeDisabled();
  await expect(ledger.getByRole("button",{name:"Ban hành",exact:true})).toBeDisabled();
  await capture(ledger.locator(".ant-card-head").first(),"native-programme");
  await capture(ledger.locator(".ant-table-thead"),"native-programme-events",true);
  assertClean();
});


// Independent native readbacks: synthetic API data, not a DEV route or approval.
async function installP09AuditFixture(page,info,allowF05Writes=false,paired=false){
  const harness=await installP09CommercialFixture(page,info);
  const { DEV_CERTIFICATION_AUDIT_CASE_WORKSPACE: base, DEV_AUDIT_EXECUTION_WORKSPACE: execution, DEV_AUDIT_DOCUMENTS: documents }=await import("../../app/components/certification-audit/dev-certification-audit-fixture.ts");
  const planId=execution.plan.id;
  const plan={...execution.plan,project_id:projectId,version_no:1};
  const appointment={...execution.appointment,members:execution.appointment.members.map((m,i)=>i===2?{...m,planned_mandays:null}:m)};
  const cycle={...base.cycles[0],key:dossierGroup.dossier_key,plan_ids:[planId],plan_codes:[plan.plan_code]};
  const projection={...base,identity:{...base.identity,id:projectId,case_reference:project.project_code},cycles:[cycle],current_cycle:{key:cycle.key,label:cycle.label},allowed_actions:[],next_action:null};
  const auditNote={clause:"8.5.1",content:"Ghi chép F08 mẫu phải được bảo toàn",finding:""};
  let preview={...documents,plan:{...documents.plan,id:planId},supplemental_data:{...documents.supplemental_data,audit_language:"Tiếng Việt",audit_note_rows:[auditNote],schedule_rows:[
    {time:"08:00–08:30",content:"Họp khai mạc và xác nhận phạm vi đánh giá",auditor:"Trưởng đoàn mẫu",auditee:"Ban lãnh đạo"},
    {time:"08:30–10:30",content:"Đánh giá quá trình sản xuất và kiểm soát chất lượng",auditor:"Đánh giá viên mẫu",auditee:"Phòng sản xuất"},
    {time:"15:30–16:00",content:"Tổng hợp phát hiện và họp kết thúc",auditor:"Trưởng đoàn mẫu",auditee:"Ban lãnh đạo"}]},
    documents:documents.documents.filter(d=>d.document_type==="audit_plan_f05").map(d=>({...d,can_generate:allowF05Writes,missing_fields:allowF05Writes?[]:["Điều kiện phát hành F.05 chưa hoàn tất"],history:d.history.map(h=>({...h,original_name:"F05_Ke_hoach_danh_gia_v2.pdf"}))}))};
  const records=new Map([
    [`/certification-cases/${projectId}/workspace`,projection],
    [`/certification-projects/${projectId}`,{...project,audit_plans:[plan]}],
    [`/certification-projects/${projectId}/dossier`,{...dossier,dossiers:[{...dossierGroup,plan_ids:[planId]}]}],
    [`/audit-plans/${planId}`,plan],
    [`/audit-team-appointments/plan/${planId}`,appointment],
    [`/reports/plan/${planId}`,[]],
    [`/audit-team-appointments/${appointment.id}/readiness`,{ready_to_issue:false,reasons:[{code:"FIXTURE_PENDING",severity:"BLOCK",message:"Chưa xác nhận đủ thành viên"}]}],
    [`/audit-documents/plan/${planId}`,preview]
  ]);
  const mutations=[];
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const req=route.request(),url=new URL(req.url()),value=records.get(url.pathname);
    if(allowF05Writes && req.method()==="PATCH" && url.pathname===`/audit-documents/plan/${planId}/data`){
      const payload=req.postDataJSON();mutations.push({kind:"save",payload});
      preview={...preview,supplemental_data:{...preview.supplemental_data,...payload},documents:preview.documents.map(d=>paired?{...d,snapshot_sha256:"a".repeat(64)}:d)};records.set(`/audit-documents/plan/${planId}`,preview);
      await route.fulfill({status:200,json:preview});return;
    }
    if(allowF05Writes && req.method()==="POST" && url.pathname===`/audit-documents/plan/${planId}/generate`){
      const format=url.searchParams.get("format"),documentType=url.searchParams.get("documentType");mutations.push({kind:"generate",format,documentType});
      if(paired && format==="both"){
        expect(url.searchParams.get("expectedSnapshot")).toBe("a".repeat(64));
        const documents=["docx","pdf"].map(f=>({id:"fixture-f05-"+f,original_name:"F05_TEST_ONLY."+f,file_kind:"generated_"+f,version_no:3,is_current:true,download_url:`/fixture-f05-download/${f}`}));
        preview={...preview,documents:preview.documents.map(d=>({...d,history:[...documents,...d.history]}))};records.set(`/audit-documents/plan/${planId}`,preview);
        await route.fulfill({status:200,json:{format,document_type:documentType,form_code:"F.05",label:"Fixture only",missing_fields:[],document:documents[0],documents}});return;
      }
      const file={id:"fixture-f05-"+format,original_name:"F05_TEST_ONLY."+format,file_kind:format==="pdf"?"generated_pdf":"generated_docx",version_no:3,is_current:true,created_at:"2026-12-22T01:00:00Z",download_url:`/fixture-f05-download/${format}`};
      preview={...preview,documents:preview.documents.map(d=>({...d,history:[file,...d.history.map(h=>({...h,is_current:false}))]}))};records.set(`/audit-documents/plan/${planId}`,preview);
      await route.fulfill({status:200,json:{format,document_type:documentType,form_code:"F.05",label:"Fixture only",missing_fields:[],document:file}});return;
    }
    if(allowF05Writes && req.method()==="GET" && url.pathname.startsWith("/fixture-f05-download/")){
      // Deliberately not an official PDF/DOCX. Verify the browser download contract only.
      await route.fulfill({status:200,contentType:"application/octet-stream",body:"F05 TEST ONLY - NOT A DOCUMENT"});return;
    }
    if(req.method()!=="GET"||value===undefined){await route.fallback();return;}
    await route.fulfill({status:200,json:value});
  });
  return {...harness,planId,mutations,auditNote};
}

test("P09 evidence: F04 native team readback",async({page},info)=>{
  const {capture,assertClean,planId}=await installP09AuditFixture(page,info);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=team`);
  const panel=page.locator(".p09-f04-readback");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".p09-planning-context")).toContainText("8.5 MD");
  await expect(panel.locator(".cmp-audit-team-list")).toContainText("Chưa ghi nhận");
  await expect(panel).toContainText("Chưa xác nhận đủ thành viên");
  await capture(panel.locator(".p09-planning-context"),"native-f04-team-readback",true);
  assertClean();
});

test("P09 evidence: F05 native plan and editor",async({page},info)=>{
  const {capture,assertClean,planId}=await installP09AuditFixture(page,info);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=plan`);
  const panel=page.locator(".p09-f05-readback");
  await expect(panel).toBeVisible();
  await capture(panel.locator(".p09-planning-context"),"native-f05-plan-readback",true);
  await panel.getByRole("button",{name:"Mở workspace kế hoạch tương thích",exact:true}).click();
  const editor=page.locator(".p09-f05-editor");
  await expect(editor).toBeVisible();
  await expect(editor.locator(".p09-f05-schedule-row")).toHaveCount(3);
  await expect(editor.getByText("F.08 — Ghi chép đánh giá",{exact:true})).toHaveCount(0);
  await expect(editor.getByRole("button",{name:"Lưu dữ liệu",exact:true})).toBeVisible();
  await expect(editor.getByRole("button",{name:/Xuất Word/})).toBeDisabled();
  await expect(editor.getByRole("button",{name:/Xuất PDF/})).toBeDisabled();
  await expect(editor.getByText("F05_Ke_hoach_danh_gia_v2.pdf",{exact:false})).toBeVisible();
  await capture(editor.locator(".p09-f05-schedule-row").first(),"native-f05-editor-schedule");
  await capture(editor.getByText("F05_Ke_hoach_danh_gia_v2.pdf",{exact:false}),"native-f05-editor-document");
  assertClean();
});


test("P09 evidence: F04 draft submission fixture",async({page},info)=>{
  const {runtime,unexpectedWrites,submissions}=await installF04ProjectFixture(page,true);
  await page.goto(`/certification-projects/${projectId}?dossier_key=initial_certification`);
  await expect(page.getByRole("heading",{name:project.project_code})).toBeVisible();
  const nextAction=page.locator(".dossier-next-action-button");
  await expect(nextAction).toHaveText("Chỉ định đoàn đánh giá");
  await expect(nextAction).toBeEnabled();
  await nextAction.click();
  const dialog=page.locator(".appointment-editor-modal");
  await expect(dialog).toBeVisible({timeout:15000});
  await expect(dialog.locator(".p09-f04-context")).toContainText("F.04 · Cấp hồ sơ");
  const member=dialog.locator(".appointment-member-form").first();
  const expert=member.getByRole("combobox").first();
  await expert.click();
  await expert.fill("Chuyên gia đánh giá 01");
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content").filter({hasText:/Chuyên gia đánh giá 01/}).click();
  await expect(member).toContainText("Có thể làm trưởng đoàn");
  const save=dialog.getByRole("button",{name:/Tạo dự thảo chỉ định/});
  await expect(save).toBeEnabled();
  await captureVisualBaseline(page,info,"native-f04-ready-draft",{fullPage:false});
  await save.click();
  await expect.poll(()=>submissions.length).toBe(1);
  expect(submissions[0].audit_plan_id).toBe(projectTeamPlan.id);
  expect(submissions[0].members).toHaveLength(1);
  expect(submissions[0].members[0]).toMatchObject({expert_id:"expert-1",team_role:"TEAM_LEADER",scopes:[{project_scope_id:scope.project_scope_id,coverage_type:"full"}]});
  expect(submissions[0].members[0]).not.toHaveProperty("planned_mandays");
  await expect(dialog).toHaveCount(0);
  expect(unexpectedWrites).toEqual([]);
  expect(runtime.issues.filter(issue=>!issue.includes("Warning: [antd:"))).toEqual([]);
});

test("P09 evidence: F05 save and download fixture",async({page},info)=>{
  const {capture,assertClean,planId,mutations,auditNote}=await installP09AuditFixture(page,info,true);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=plan`);
  const panel=page.locator(".p09-f05-readback");
  await panel.getByRole("button",{name:"Mở workspace kế hoạch tương thích",exact:true}).click();
  const editor=page.locator(".p09-f05-editor");
  await expect(editor.locator(".p09-f05-schedule-row")).toHaveCount(3);
  await expect(editor.getByText("F.08 — Ghi chép đánh giá",{exact:true})).toHaveCount(0);
  const field=editor.locator(".p09-f05-schedule-row").first().getByRole("textbox",{name:/Nội dung$/});
  await field.fill("Lịch trình đã cập nhật trong fixture");
  await editor.getByRole("button",{name:"Lưu dữ liệu",exact:true}).click();
  await expect.poll(()=>mutations.filter(m=>m.kind==="save").length).toBe(1);
  expect(mutations[0].payload.schedule_rows[0].content).toBe("Lịch trình đã cập nhật trong fixture");
  expect(mutations[0].payload.audit_note_rows).toEqual([auditNote]);
  await expect(field).toHaveValue("Lịch trình đã cập nhật trong fixture");
  for(const [name,format] of [["Xuất Word","docx"],["Xuất PDF","pdf"]]){
    const download=page.waitForEvent("download");
    await editor.getByRole("button",{name:new RegExp(name)}).click();
    const file=await download;
    expect(file.suggestedFilename()).toBe("F05_TEST_ONLY."+format);
    expect(mutations.at(-1)).toEqual({kind:"generate",format,documentType:"audit_plan_f05"});
  }
  expect(mutations.filter(m=>m.kind==="save")).toHaveLength(3);
  for(const item of mutations.filter(m=>m.kind==="save"))expect(item.payload.audit_note_rows).toEqual([auditNote]);
  await expect(editor.getByText("F05_TEST_ONLY.pdf",{exact:false})).toBeVisible();
  await capture(editor.getByText("F05_TEST_ONLY.pdf",{exact:false}),"native-f05-download-fixture");
  assertClean();
});


// UX05 evidence uses the native route with the existing synthetic audit fixture.
async function installP09ExecutionReadback(page,info,scenario="readback"){
  const harness=await installP09AuditFixture(page,info);
  const {DEV_AUDIT_EXECUTION_WORKSPACE: execution,DEV_CERTIFICATION_AUDIT_CASE_WORKSPACE: base}=await import("../../app/components/certification-audit/dev-certification-audit-fixture.ts");
  const writable=scenario!=="readback";
  let report={...execution.reports[0],...(scenario==="complete"?{status:"corrective_action_required"}:{}),...(writable?{form_data:{recommendation:{result:"certification_recommended"},stage2_report:{audit_team_recommendation:"Kiến nghị mẫu",client_recommendation:""}}}:{})};
  let plan={...execution.plan,project_id:projectId};
  const mutations=[];
  let photoSets=[],photoZip=null;
  const cycle={...base.cycles[0],key:dossierGroup.dossier_key,plan_ids:[harness.planId],plan_codes:[plan.plan_code]};
  const projection={...base,identity:{...base.identity,id:projectId,case_reference:project.project_code},cycles:[cycle],current_cycle:{key:cycle.key,label:cycle.label},next_action:null,allowed_actions:writable?base.allowed_actions:[]};
  const findings=[
    {id:"fixture-nc-001",report_id:report.id,finding_code:"NC-MAU-001",finding_type:"minor_nc",clause:"10.2",description:"Thiếu bằng chứng xác minh hiệu lực hành động khắc phục.",objective_evidence:"Biên bản mẫu",status:"response_submitted",due_date:"2026-12-30"},
    {id:"fixture-ofi-001",report_id:report.id,finding_code:"OFI-MAU-001",finding_type:"ofi",clause:"8.5",description:"Cải tiến truy xuất hồ sơ sản xuất.",status:"open"}
  ];
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
    if(writable && method==="GET" && path===`/certification-cases/${projectId}/workspace`){await route.fulfill({status:200,json:projection});return;}
    if(writable && method==="GET" && path===`/audit-plans/${harness.planId}`){await route.fulfill({status:200,json:plan});return;}
    if(writable && method==="GET" && path===`/audit-team-appointments/plan/${harness.planId}`){await route.fulfill({status:200,json:execution.appointment});return;}
    if(scenario==="submit" && method==="PATCH" && path===`/reports/${report.id}`){const payload=request.postDataJSON();mutations.push({kind:"save",payload});report={...report,...payload};await route.fulfill({status:200,json:report});return;}
    if(scenario==="submit" && method==="POST" && path===`/reports/${report.id}/submit`){mutations.push({kind:"submit",payload:request.postDataJSON()});report={...report,status:"corrective_action_required",form_data:{...report.form_data,workflow:{submitted_at:"2026-12-22T00:00:00Z"}}};await route.fulfill({status:200,json:report});return;}
    if(scenario==="finding" && method==="POST" && path==="/audit-findings"){const payload=request.postDataJSON();mutations.push({kind:"finding",payload});const item={...payload,id:"fixture-created-finding",finding_code:"OFI-MAU-002",status:"open"};findings.push(item);await route.fulfill({status:201,json:item});return;}
    if(scenario==="complete" && method==="POST" && path===`/audit-plans/${harness.planId}/complete`){const payload=request.postDataJSON();mutations.push({kind:"complete",payload});plan={...plan,status:"completed",audit_event:{...plan.audit_event,actual_mandays:payload.member_actuals.reduce((n,m)=>n+m.actual_mandays,0)}};await route.fulfill({status:200,json:plan});return;}
    if(scenario==="photo-set"&&method==="POST"&&path===`/reports/${report.id}/photo-set`){
      const u=new URL(request.url());expect(u.searchParams.get("expectedCurrent")).toBe(photoSets.find(s=>s.is_current)?.id??"none");
      const raw=request.postDataBuffer();const start=raw.indexOf(Buffer.from([0x50,0x4b,0x03,0x04]));
      const end=raw.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));expect(start).toBeGreaterThanOrEqual(0);expect(end).toBeGreaterThan(start);
      photoZip=raw.subarray(start,end+22);
      const entries=unzipSync(photoZip),m=JSON.parse(strFromU8(entries["manifest.json"]));expect(m.report_id).toBe(report.id);
      for(const p of m.photos){for(const k of ["original","report"])expect(createHash("sha256").update(entries[p[k]]).digest("hex")).toBe(p[k+"_sha256"]);}
      const record={id:"fixture-photo-set-"+(photoSets.length+1),document_type:"f09_photo_set_draft",file_kind:"attachment",version_no:photoSets.length+1,is_current:true,sha256:createHash("sha256").update(photoZip).digest("hex"),file_size:photoZip.length,original_name:"F09-tap-anh-nhap.zip",download_url:"/fixture-photo-set-download"};
      photoSets=[record,...photoSets.map(s=>({...s,is_current:false}))];mutations.push({kind:"photo-set",count:m.photos.length,sha256:record.sha256});
      await route.fulfill({status:201,json:record});return;
    }
    if(method==="GET"&&path==="/fixture-photo-set-download"&&photoZip){await route.fulfill({status:200,contentType:"application/zip",body:photoZip});return;}
    if(method!=="GET"){await route.fallback();return;}
    if(path===`/reports/plan/${harness.planId}`){await route.fulfill({status:200,json:[report]});return;}
    if(path===`/audit-findings/report/${report.id}`){await route.fulfill({status:200,json:findings});return;}
    if(path===`/document-files/entity/report/${report.id}`){await route.fulfill({status:200,json:photoSets});return;}
    await route.fallback();
  });
  return {...harness,report,mutations};
}

test("P09 evidence: F09 native report readback",async({page},info)=>{
  const {capture,assertClean,planId,report}=await installP09ExecutionReadback(page,info);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=execution&view=report`);
  const panel=page.locator(".p09-execution-report");
  await expect(panel.locator(".p09-execution-context")).toContainText("F.09-02");
  await expect(panel.locator(".p09-execution-context")).toContainText(report.report_code);
  await expect(panel.locator(".p09-execution-context")).toContainText("Chỉ xem");
  await expect(panel.getByText("2 phát hiện đã ghi nhận",{exact:true})).toBeVisible();
  await expect(panel.getByRole("button",{name:"Lưu dự thảo",exact:true})).toHaveCount(0);
  await capture(panel.locator(".p09-execution-context"),"native-f09-report-readback",true);
  assertClean();
});

test("P09 evidence: F10 native findings readback",async({page},info)=>{
  const {capture,assertClean,planId}=await installP09ExecutionReadback(page,info);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=findings`);
  const panel=page.locator(".p09-execution-findings");
  await expect(panel.locator(".p09-execution-context")).toContainText("NC chưa đóng");
  await expect(panel.locator(".p09-execution-context > div").last()).toContainText("1");
  const nc=panel.locator(".cmp-audit-finding-row").filter({hasText:"NC-MAU-001"});
  const ofi=panel.locator(".cmp-audit-finding-row").filter({hasText:"OFI-MAU-001"});
  await expect(nc.getByRole("button",{name:"Mở HĐKP"})).toBeVisible();
  await expect(ofi.getByText(/Hạn:/)).toHaveCount(0);
  await expect(ofi.getByRole("button",{name:"Mở HĐKP"})).toHaveCount(0);
  await expect(panel.getByRole("button",{name:/Thêm phát hiện/})).toBeDisabled();
  await capture(panel.locator(".p09-execution-context"),"native-f10-findings-readback",true);
  assertClean();
});


test("P09 evidence: F09 save and submit fixture",async({page},info)=>{
  const {capture,assertClean,planId,mutations}=await installP09ExecutionReadback(page,info,"submit");
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=execution&view=report`);
  const panel=page.locator(".p09-execution-report");
  await expect(panel.locator(".p09-execution-context")).toContainText("Cập nhật dự thảo");
  const recommendation=panel.getByRole("textbox",{name:/Nội dung kiến nghị ghi trên F.09-02/});
  await recommendation.fill("Kiến nghị cập nhật trong fixture");
  await panel.getByRole("button",{name:/Lưu dự thảo/}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0].payload.form_data.stage2_report.audit_team_recommendation).toBe("Kiến nghị cập nhật trong fixture");
  await expect(recommendation).toHaveValue("Kiến nghị cập nhật trong fixture");
  const submit=panel.getByRole("button",{name:/Nộp báo cáo/});
  // Ant Button loading suppresses clicks without the disabled attribute.
  await expect(submit).not.toHaveClass(/ant-btn-loading/);
  await expect(submit).toBeEnabled();
  await submit.click();
  const confirm=page.getByRole("dialog").filter({hasText:"Nộp báo cáo Giai đoạn 2?"});
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button",{name:"Nộp báo cáo",exact:true}).click();
  await expect.poll(()=>mutations.map(m=>m.kind)).toEqual(["save","save","submit"]);
  await expect(panel.locator(".p09-execution-context")).toContainText("Đã khóa nội dung");
  await expect(panel.getByRole("button",{name:/Lưu dự thảo/})).toHaveCount(0);
  await capture(panel.locator(".p09-execution-context"),"native-f09-submitted-fixture",true);
  assertClean();
});

test("P09 evidence: F10 create finding fixture",async({page},info)=>{
  const {capture,assertClean,planId,mutations,report}=await installP09ExecutionReadback(page,info,"finding");
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=findings`);
  const panel=page.locator(".p09-execution-findings");
  await panel.getByRole("button",{name:/Thêm phát hiện/}).click();
  const dialog=page.getByRole("dialog").filter({hasText:"Thêm phát hiện đánh giá"});
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox",{name:/Mô tả phát hiện/}).fill("OFI mới trong fixture");
  await dialog.getByRole("textbox",{name:/Bằng chứng khách quan/}).fill("Bằng chứng thử nghiệm");
  await dialog.getByRole("button",{name:"Ghi nhận phát hiện",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0].payload).toMatchObject({report_id:report.id,finding_type:"ofi",description:"OFI mới trong fixture",objective_evidence:"Bằng chứng thử nghiệm"});
  expect(mutations[0].payload).not.toHaveProperty("due_date");
  await expect(panel.locator(".cmp-audit-finding-row").filter({hasText:"OFI-MAU-002"})).toBeVisible();
  await capture(panel.locator(".cmp-audit-finding-row").filter({hasText:"OFI-MAU-002"}),"native-f10-created-fixture");
  assertClean();
});

test("P09 evidence: F09 complete audit fixture",async({page},info)=>{
  const {capture,assertClean,planId,mutations}=await installP09ExecutionReadback(page,info,"complete");
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=execution&view=complete`);
  await page.getByRole("button",{name:/Xác nhận ngày công và hoàn thành/}).click();
  const dialog=page.getByRole("dialog").filter({hasText:"Xác nhận ngày công thực tế"});
  await expect(dialog).toBeVisible();
  const mandays=dialog.getByRole("spinbutton");
  await expect(mandays).toHaveCount(3);
  for(const [index,value] of ["4","3","0"].entries())await expect(mandays.nth(index)).toHaveAttribute("aria-valuenow",value);
  const dates=dialog.locator(".ant-picker-range input");
  await expect(dates).toHaveCount(6);
  for(const field of await dates.all())await expect(field).not.toHaveValue("");
  await dialog.getByRole("button",{name:"Hoàn thành cuộc đánh giá",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0].payload.member_actuals.map(m=>m.actual_mandays)).toEqual([4,3,0]);
  await expect(page.getByText("Cuộc đánh giá đã hoàn thành",{exact:true}).last()).toBeVisible();
  await capture(page.getByText("Cuộc đánh giá đã hoàn thành",{exact:true}).last(),"native-f09-completed-fixture");
  assertClean();
});


test("P09 evidence: F05 PP02 saved snapshot and paired export",async({page},info)=>{
  const {capture,assertClean,planId,mutations,auditNote}=await installP09AuditFixture(page,info,true,true);
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=plan`);
  await page.locator(".p09-f05-readback").getByRole("button",{name:"Mở workspace kế hoạch tương thích",exact:true}).click();
  const editor=page.locator(".p09-f05-editor");
  await editor.locator(".p09-f05-schedule-row").first().getByRole("textbox",{name:/Nội dung$/}).fill("Lịch trình pilot");
  await editor.getByRole("button",{name:"Lưu dữ liệu",exact:true}).click();
  await expect.poll(()=>mutations.length).toBe(1);
  const both=editor.getByRole("button",{name:"Xuất bộ Word/PDF (ZIP)",exact:true});
  await expect(both).toBeEnabled();
  await capture(editor,"native-f05-paired-export",true);
  const download=page.waitForEvent("download");
  await both.click();
  expect((await download).suggestedFilename()).toBe("F05-Word-PDF.zip");
  expect(mutations.map(m=>m.kind)).toEqual(["save","generate"]);
  expect(mutations[0].payload.audit_note_rows).toEqual([auditNote]);
  expect(mutations[1]).toMatchObject({format:"both",documentType:"audit_plan_f05"});
  await assertClean();
});

test("P09 evidence: F09 PP03 local image draft",async({page},info)=>{
  const {capture,assertClean,planId,mutations}=await installP09ExecutionReadback(page,info,"photo-set");
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=execution&view=report`);
  const panel=page.locator(".p09-execution-report");
  await panel.getByRole("button",{name:"Mở công cụ ảnh"}).click();
  const png=await page.evaluate(async()=>{const c=document.createElement("canvas");c.width=2400;c.height=1600;const x=c.getContext("2d");x.fillStyle="#e2eced";x.fillRect(0,0,c.width,c.height);x.fillStyle="#112f40";x.font="100px sans-serif";x.fillText("FIXTURE ONLY",100,220);const b=await new Promise(resolve=>c.toBlob(resolve,"image/png"));return Array.from(new Uint8Array(await b.arrayBuffer()));});
  const workerStart=Date.now();
  await panel.getByLabel("Chọn ảnh phụ lục").setInputFiles({name:"TEST-ONLY.png",mimeType:"image/png",buffer:Buffer.from(png)});
  await expect(panel.getByLabel("Chú thích TEST-ONLY.png")).toBeVisible({timeout:20000});
  const workerMs=Date.now()-workerStart;
  await panel.getByLabel("Chú thích TEST-ONLY.png").fill("Bằng chứng mẫu — chưa phê duyệt");
  await capture(panel.getByText("Phụ lục ảnh — bản nháp cục bộ",{exact:true}),"native-f09-photo-draft",true);
  const download=page.waitForEvent("download");
  await panel.getByRole("button",{name:"Tải phụ lục Word nháp"}).click();
  const file=await download;
  expect(file.suggestedFilename()).toBe("F09-Phu-luc-anh-CHUA-PHE-DUYET.docx");
  const docPath=info.outputPath("F09-appendix-TEST-ONLY.docx");await file.saveAs(docPath);
  const docBytes=await readFile(docPath),parts=unzipSync(docBytes);
  expect(strFromU8(parts["word/document.xml"])).toContain("Bằng chứng mẫu");
  expect(parts["word/media/image1.png"].length).toBeGreaterThan(0);
  expect(strFromU8(parts["word/document.xml"])).toContain(createHash("sha256").update(Buffer.from(png)).digest("hex"));
  await info.attach("F09-draft-docx",{path:docPath,contentType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
  await info.attach("photo-metrics",{body:JSON.stringify({originalBytes:png.length,derivativeBytes:parts["word/media/image1.png"].length,docxBytes:docBytes.length,workerAndUIObservedMs:workerMs}),contentType:"application/json"});
  expect(mutations).toHaveLength(0);
  await panel.getByRole("button",{name:"Lưu tập ảnh vào hồ sơ"}).click();
  await expect(panel.getByText("Đã lưu tập ảnh nháp",{exact:true})).toBeVisible();
  expect(mutations).toHaveLength(1);expect(mutations[0]).toMatchObject({kind:"photo-set",count:1});
  await page.reload();
  await panel.getByRole("button",{name:"Mở công cụ ảnh"}).click();
  await panel.getByRole("button",{name:"Nạp tập ảnh hiện hành"}).click();
  await expect(panel.getByLabel("Chú thích TEST-ONLY.png")).toHaveValue("Bằng chứng mẫu — chưa phê duyệt");
  await expect(panel.getByRole("button",{name:"Lưu tập ảnh vào hồ sơ"})).toBeDisabled();
  await capture(panel.getByText("Phụ lục ảnh — bản nháp cục bộ",{exact:true}),"native-f09-photo-set-saved",true);
  await assertClean();
});


test("P09 evidence: F09 shared office modes",async({page},info)=>{
  const {capture,assertClean,planId,mutations}=await installP09ExecutionReadback(page,info,"submit");
  await page.goto(`/certifications/${projectId}/audits/${planId}?section=execution&view=report`);
  const panel=page.locator(".p09-execution-report");
  const field=panel.getByRole("textbox",{name:/Nội dung kiến nghị ghi trên F.09-02/});
  await field.fill("Nội dung pilot dùng chung giữa các chế độ");
  await panel.getByRole("button",{name:"Soạn hồ sơ",exact:true}).click();
  await expect(field).toHaveValue("Nội dung pilot dùng chung giữa các chế độ");
  await expect(panel.locator(".cmp-office-paper")).toBeVisible();
  await expect(panel.getByRole("table",{name:"Phát hiện đánh giá"})).toContainText("NC-MAU-001");
  await expect(panel.locator(".cmp-office-guide")).not.toHaveAttribute("open", "");
  await capture(panel.locator(".cmp-office-modebar"),"native-f09-office-document",true);
  if(info.project.name==="desktop-1440x900"){
    const buttons=await panel.locator(".cmp-office-ribbon .ant-btn").evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
    expect(Math.max(...buttons)-Math.min(...buttons)).toBeLessThanOrEqual(4);
  }
  await panel.getByRole("button",{name:"Ảnh và tài liệu",exact:true}).first().click();
  await expect(panel.locator(".cmp-office-inspector")).toBeVisible();
  await capture(panel.locator(".cmp-office-modebar"),"native-f09-office-inspector",true);
  if(info.project.name==="desktop-1440x900"){
    const paper=await panel.locator(".cmp-office-paper").boundingBox();
    expect(paper?.width??0).toBeGreaterThanOrEqual(680);
  }
  await panel.locator(".cmp-office-inspector-head").getByRole("button",{name:"Đóng",exact:true}).click();
  await expect(panel.locator(".cmp-office-inspector")).toBeHidden();
  await panel.getByRole("button",{name:"Kiểm tra nội dung",exact:true}).click();
  await expect(panel.locator(".cmp-office-review")).toBeVisible();
  await expect(panel.getByRole("button",{name:"Nộp báo cáo",exact:true})).toHaveCount(0);
  await expect(panel.locator(".cmp-office-check").filter({hasText:"Kết quả đề nghị và nội dung kiến nghị"})).toContainText("Đã có dữ liệu");
  await capture(panel.locator(".cmp-office-modebar"),"native-f09-office-review",true);
  await panel.getByRole("button",{name:"Nhập nhanh",exact:true}).click();
  await expect(field).toHaveValue("Nội dung pilot dùng chung giữa các chế độ");
  expect(mutations).toHaveLength(0);
  await capture(panel.locator(".cmp-office-modebar"),"native-f09-office-quick",true);
  await panel.getByRole("button",{name:"Soạn hồ sơ",exact:true}).click();
  await field.focus();
  await field.press("Control+s");
  await expect.poll(()=>mutations.length).toBe(1);
  expect(mutations[0].payload.form_data.stage2_report.audit_team_recommendation).toBe("Nội dung pilot dùng chung giữa các chế độ");
  assertClean();
});
