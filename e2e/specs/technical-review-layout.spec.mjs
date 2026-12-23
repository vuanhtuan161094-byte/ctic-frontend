import { expect, test } from "@playwright/test";

import {
  captureVisualBaseline,
  expectNoHorizontalOverflow,
} from "../helpers/quality.mjs";

test("technical review actions fit the table at desktop widths", async ({ page }, testInfo) => {
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  await page.goto("/__dev/technical-review-workspace?actor=assigned");
  await expect(page.getByRole("heading", { name: "Thẩm xét kỹ thuật" })).toBeVisible();

  const sizes = testInfo.project.name === "desktop-1440x900"
    ? [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]
    : [{ width: 390, height: 844 }];

  for (const size of sizes) {
    await page.setViewportSize(size);
    await expectNoHorizontalOverflow(page);

    if (size.width > 768) {
      const table = page.locator(".cmp-review-page .ant-table-wrapper").first();
      await expect(table).toBeVisible();
      const actionButtons = page.locator(".cmp-review-page .ant-table-row").first().locator("td:last-child .ant-btn");
      await expect(actionButtons).toHaveCount(3);
      const bounds = await actionButtons.evaluateAll((buttons) => {
        const wrapper = document.querySelector(".cmp-review-page .ant-table-wrapper");
        const wrapperBounds = wrapper.getBoundingClientRect();
        return {
          wrapperLeft: wrapperBounds.left,
          wrapperRight: wrapperBounds.right,
          buttons: buttons.map((button) => ({
            label: button.textContent.trim(),
            left: button.getBoundingClientRect().left,
            right: button.getBoundingClientRect().right,
            top: button.getBoundingClientRect().top,
          })),
        };
      });
      expect(
        bounds.buttons.every((button) => button.left >= bounds.wrapperLeft - 1
          && button.right <= bounds.wrapperRight + 1),
        `Action buttons should fit the visible review table: ${JSON.stringify(bounds)}`,
      ).toBe(true);
      expect(
        Math.max(...bounds.buttons.map((button) => button.top))
          - Math.min(...bounds.buttons.map((button) => button.top)),
        `Review row actions should stay on one line: ${JSON.stringify(bounds.buttons)}`,
      ).toBeLessThanOrEqual(1);
    } else {
      await expect(page.locator(".cmp-responsive-card-list").first()).toBeVisible();
    }

    await captureVisualBaseline(page, testInfo, `technical-review-${size.width}`);
  }

  expect(runtimeErrors).toEqual([]);
});


// Native route evidence, isolated synthetic server responses; no DEV entry.
async function installReviewDecisionFixture(page,scenario){
  const {DEV_CERTIFICATION_CASE_WORKSPACE: base}=await import("../../app/components/certification-case/dev-certification-case-fixture.ts");
  const caseData=structuredClone(base),caseId=caseData.identity.id,cycle=caseData.cycles[0],planId=cycle.plan_ids[0],reviewId="fixture-review-exact";
  const user={id:"fixture-actor",username:"fixture-actor",roles:scenario==="assign"?["COORDINATOR"]:["review","review-actions"].includes(scenario)?["TECHNICAL_REVIEWER"]:["DECISION_MAKER"],permissions:["projects.read","technical_reviews.read","technical_reviews.perform","technical_review.assign","certification_decisions.read","certification_decisions.issue"]};
  const plan={id:planId,project_id:caseId,plan_code:cycle.plan_codes[0],project_code:caseData.identity.case_reference,organization_name:"Công ty mẫu",standard_name:"ISO 9001:2015",audit_type:"stage2",planned_start_date:"2026-09-01",planned_end_date:"2026-09-04"};
  const report={id:"fixture-report",report_code:"BC-MAU-2026-0042",version_no:2,status:"submitted",audit_start_date:"2026-09-01",audit_end_date:"2026-09-04"};
  const criteria={preliminary:[{key:"p1",label:"Phạm vi phù hợp"}],technical:[{key:"t1",label:"Bằng chứng khách quan đầy đủ"}]};
  const f11={review_date:"2026-09-07",audit_language:"Tiếng Việt",preliminary_criteria:[{...criteria.preliminary[0],result:"yes",comment:"Đã xem"}],technical_criteria:[{...criteria.technical[0],result:scenario==="review"?"pending":"yes",comment:""}],recommendation:"certification_recommended",recommendation_comment:"Kiến nghị mẫu",conditions:"",preliminary_other_comment:"",technical_other_comment:""};
  const history=[{id:"fixture-f11-v2",original_name:"F11-MAU-v2.pdf",file_kind:"generated_pdf",version_no:2,is_current:true,created_at:"2026-09-07"},{id:"fixture-f11-v1",original_name:"F11-MAU-v1.pdf",file_kind:"generated_pdf",version_no:1,is_current:false,created_at:"2026-09-05"}];
  const review={case_id:caseId,plan,report,can_start:scenario!=="review",can_assign:false,can_perform:scenario==="review",assignment_status:"ASSIGNED",current_assignment:{id:"fixture-assignment",due_at:"2026-09-12"},assignment_history:[],eligibility_errors:scenario==="review"?["Còn NC chưa đóng"]:[],criteria,review:{id:reviewId,report_id:report.id,reviewer_id:"fixture-reviewer",status:scenario==="review"?"pending":"completed",reviewer:{id:"fixture-reviewer",full_name:"Người thẩm xét mẫu"},form_data:{f11,review_items:[{item_no:1,document_key:"report",document_name:"Báo cáo đánh giá mẫu",required:true,status:scenario==="review"?"pending":"accepted",files:scenario==="review"?[]:[{id:"fixture-signed",original_name:"Bao-cao-mau.pdf",mime_type:"application/pdf",file_kind:"signed_scan"}]}]}},document_history:history};
  const decision={case_id:caseId,plan,report,technical_review:{id:reviewId,status:"completed",completed_at:"2026-09-07",reviewer_name:"Người thẩm xét mẫu",recommendation:"certification_recommended",recommendation_comment:"Kiến nghị mẫu"},lifecycle_type:"initial",is_surveillance:false,allowed_decision_types:["GRANT","REFUSE"],certificate_series:[],active_certificate:null,current_certificate:null,decision:null,decision_history:[],supporting_documents:history,can_issue_decision:false,can_generate_decision:false,independence:"CONFLICT",eligibility_errors:["Xung đột tính độc lập"],upstream_errors:[],notification:null,notification_history:[],can_issue_notification:false,defaults:{organization_name:"Công ty mẫu",organization_address:"Địa chỉ mẫu",standard_name:"ISO 9001:2015",management_system:"QMS",certification_scope:"Sản xuất thiết bị mẫu",decision_number:"QD-MAU",decision_date:"2026-09-09",effective_date:"2026-09-09",expiry_date:"2029-09-08",surveillance_interval_months:12,signatory_name:"Người ký mẫu",signatory_title:"Giám đốc"}};
  const assignedRecord=structuredClone(review.review);
  if(scenario==="assign"){review.review=null;review.assignment_status="UNASSIGNED";review.current_assignment=null;review.can_assign=true;review.can_perform=false;}
  if(scenario==="review-actions"){review.review.status="pending";review.can_perform=true;}
  if(scenario==="issue"){decision.can_issue_decision=true;decision.independence="CONFIRMED";decision.eligibility_errors=[];}
  const writes=[],reads=[],mutations=[];
  await page.addInitScript(u=>sessionStorage.setItem("ctic_cmp_session",JSON.stringify({access_token:"browser-fixture-not-a-credential",user:u})),user);
  await page.route("http://127.0.0.1:3000/**",async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname;
    const method=req.method();
    if(scenario==="assign" && method==="POST" && path===`/technical-reviews/plan/${planId}/assign`){const payload=req.postDataJSON();mutations.push({kind:"assign",payload});review.review={...assignedRecord,reviewer_id:payload.reviewer_id,status:"pending"};review.assignment_status="ASSIGNED";review.current_assignment={id:"fixture-assignment",due_at:null};review.can_assign=false;await route.fulfill({status:200,json:review});return;}
    if(scenario==="review-actions" && method==="PATCH" && path===`/technical-reviews/${reviewId}/workspace`){const payload=req.postDataJSON();mutations.push({kind:"save",payload});review.review.form_data.f11={...review.review.form_data.f11,...payload};await route.fulfill({status:200,json:review});return;}
    if(scenario==="review-actions" && method==="PATCH" && path===`/technical-reviews/${reviewId}/complete`){mutations.push({kind:"complete"});review.review.status="completed";review.review.completed_at="2026-09-07";review.can_perform=false;await route.fulfill({status:200,json:review});return;}
    if(scenario==="issue" && method==="POST" && path==="/certification-decisions"){const payload=req.postDataJSON();mutations.push({kind:"issue",payload});decision.decision={id:"fixture-decision",...payload,status:"issued",lifecycle:{requires_certificate_version:true,preserves_current_certificate:false}};decision.can_issue_decision=false;await route.fulfill({status:200,json:decision.decision});return;}
    if(method!=="GET"){writes.push(path);await route.fulfill({status:405,json:{message:"Unexpected fixture write"}});return;}
    let json=[];
    if(path==="/auth/me")json={user};
    else if(path.startsWith("/notifications"))json={items:[],summary:{unread:0},unread_count:0};
    else if(path==="/me/workspace")json={work_summary:{open:0,in_progress:0,overdue:0,due_soon:0,high_priority:0},priority_work_items:[],recent_records:[],role_kpis:[],calendar_items:[]};
    else if(path===`/certification-cases/${caseId}/workspace`)json=caseData;
    else if(path===`/technical-reviews/plan/${planId}/candidates`)json=[{id:"fixture-reviewer",username:"reviewer",full_name:"Người thẩm xét mẫu",eligible:true,independent:true}];
    else if(path===`/technical-reviews/plan/${planId}/case-workspace`){reads.push({kind:"review",id:url.searchParams.get("review_id")});json=review;}
    else if(path===`/certification-decisions/plan/${planId}/case-workspace`){reads.push({kind:"decision",id:url.searchParams.get("technical_review_id")});json=decision;}
    await route.fulfill({status:200,json});
  });
  return {caseId,planId,reviewId,cycle:cycle.key,writes,reads,mutations};
}
async function captureReviewDecision(page,info,name,anchor){
  const sizes=info.project.name==="desktop-1440x900"?[{width:1440,height:900},{width:1366,height:768}]:[{width:390,height:844}];
  for(const size of sizes){await page.setViewportSize(size);if(anchor){await anchor.scrollIntoViewIfNeeded();await anchor.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));}await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,name+"-"+size.width+"x"+size.height,{fullPage:false});}
}
test("P09 evidence: F11 native review readiness",async({page},info)=>{
  const x=await installReviewDecisionFixture(page,"review");
  await page.goto(`/certifications/${x.caseId}/technical-review?audit_plan_id=${x.planId}&technical_review_id=${x.reviewId}&cycle=${x.cycle}`);
  const panel=page.locator(".cmp-review-page");
  await expect(panel.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  await expect(panel.locator(".p09-review-decision-ledger")).toContainText("BC-MAU-2026-0042 · v2");
  await expect(panel.getByText("Còn NC chưa đóng",{exact:true})).toBeVisible();
  await expect(panel.locator(".p09-review-checklist")).toContainText("PDF hồ sơ bắt buộc");
  await expect(panel.getByRole("button",{name:"Hoàn thành thẩm xét",exact:false})).toBeDisabled();
  await captureReviewDecision(page,info,"native-f11-readiness");
  await panel.getByRole("tab",{name:"Kiến nghị & F.11 Word/PDF"}).click();
  await expect(panel.getByText("F11-MAU-v1.pdf",{exact:true})).toBeVisible();
  await expect(panel.getByText("F11-MAU-v2.pdf",{exact:true})).toBeVisible();
  expect(new URL(page.url()).searchParams.get("technical_review_id")).toBe(x.reviewId);
  expect(new URL(page.url()).searchParams.get("cycle")).toBe(x.cycle);
  await captureReviewDecision(page,info,"native-f11-recommendation");
  expect(x.writes).toEqual([]);
});
test("P09 evidence: F13 native independence and exact review navigation",async({page},info)=>{
  const x=await installReviewDecisionFixture(page,"decision");
  await page.goto(`/certifications/${x.caseId}/decision?audit_plan_id=${x.planId}&technical_review_id=${x.reviewId}&cycle=${x.cycle}&section=decision`);
  const panel=page.locator(".cmp-decision-page");
  await expect(panel.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  await expect(panel.locator(".p09-review-decision-ledger")).toContainText("Có xung đột");
  await expect(panel.getByRole("button",{name:"Ban hành quyết định",exact:false})).toBeDisabled();
  await captureReviewDecision(page,info,"native-f13-independence");
  await panel.getByRole("button",{name:"Xem thẩm xét kỹ thuật",exact:true}).click();
  const review=page.locator(".cmp-review-page");
  await expect(review.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  await expect(review.locator(".p09-review-decision-ledger")).toHaveAttribute("data-cycle-key",x.cycle);
  expect(new URL(page.url()).searchParams.get("technical_review_id")).toBe(x.reviewId);
  await review.getByRole("button",{name:"Xem quyết định chứng nhận",exact:true}).click();
  await expect(panel.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  expect(new URL(page.url()).searchParams.get("cycle")).toBe(x.cycle);
  expect(x.reads.filter(r=>r.kind==="review").every(r=>r.id===x.reviewId)).toBe(true);
  expect(x.writes).toEqual([]);
});


test("P09 evidence: F11 assignment fixture",async({page},info)=>{
  const x=await installReviewDecisionFixture(page,"assign");
  await page.goto(`/certifications/${x.caseId}/technical-review?audit_plan_id=${x.planId}&cycle=${x.cycle}`);
  const panel=page.locator(".cmp-review-page");
  await panel.getByRole("button",{name:/Phân công người thẩm xét/}).click();
  const dialog=page.getByRole("dialog",{name:"Phân công người thẩm xét"});
  const picker=dialog.getByRole("combobox");
  await picker.click();
  await picker.fill("Người thẩm xét mẫu");
  const option=page.locator(".ant-select-dropdown:visible .ant-select-item-option").filter({hasText:"Người thẩm xét mẫu · Đủ điều kiện · Độc lập"});
  await expect(option).toBeVisible();
  // Normal keyboard selection avoids a transient mobile dropdown position.
  await picker.press("Enter");
  const selected=dialog.locator(".ant-select-content-has-value");
  await expect(selected).toHaveAttribute("title","Người thẩm xét mẫu · Đủ điều kiện · Độc lập");
  await expect(picker).toHaveAttribute("aria-expanded","false");
  await captureReviewDecision(page,info,"native-f11-assignment");
  await expect(selected).toHaveAttribute("title","Người thẩm xét mẫu · Đủ điều kiện · Độc lập");
  await dialog.getByRole("button",{name:"Phân công",exact:true}).click();
  await expect.poll(()=>x.mutations.length).toBe(1);
  expect(x.mutations[0]).toMatchObject({kind:"assign",payload:{reviewer_id:"fixture-reviewer"}});
  await expect(panel.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  await expect(panel.locator(".p09-review-decision-ledger")).toContainText("Đã phân công");
  expect(x.writes).toEqual([]);
});

test("P09 evidence: F11 save and complete fixture",async({page},info)=>{
  const x=await installReviewDecisionFixture(page,"review-actions");
  await page.goto(`/certifications/${x.caseId}/technical-review?audit_plan_id=${x.planId}&technical_review_id=${x.reviewId}&cycle=${x.cycle}&section=recommendation`);
  const panel=page.locator(".cmp-review-page");
  const comment=panel.getByRole("textbox",{name:"Nhận xét/kiến nghị",exact:true});
  await comment.fill("Kiến nghị cập nhật trong fixture");
  await panel.getByRole("button",{name:/Lưu dự thảo F.11/}).click();
  await expect.poll(()=>x.mutations.length).toBe(1);
  expect(x.mutations[0]).toMatchObject({kind:"save",payload:{recommendation_comment:"Kiến nghị cập nhật trong fixture",recommendation:"certification_recommended"}});
  await expect(comment).toHaveValue("Kiến nghị cập nhật trong fixture");
  await panel.getByRole("button",{name:/Hoàn thành thẩm xét/}).click();
  const dialog=page.getByRole("dialog").filter({hasText:"Hoàn thành thẩm xét kỹ thuật?"});
  await dialog.getByRole("button",{name:"Hoàn thành",exact:true}).click();
  await expect.poll(()=>x.mutations.map(m=>m.kind)).toEqual(["save","save","complete"]);
  const completed=panel.getByText("Thẩm xét kỹ thuật đã hoàn thành",{exact:true});
  await expect(completed).toBeVisible();
  await expect(panel.getByRole("button",{name:/Lưu dự thảo F.11/})).toHaveCount(0);
  await expect(panel.locator(".p09-review-decision-ledger")).toHaveAttribute("data-review-id",x.reviewId);
  await captureReviewDecision(page,info,"native-f11-completed-fixture",completed);
  expect(x.writes).toEqual([]);
});

test("P09 evidence: F13 issue exact review fixture",async({page},info)=>{
  const x=await installReviewDecisionFixture(page,"issue");
  await page.goto(`/certifications/${x.caseId}/decision?audit_plan_id=${x.planId}&technical_review_id=${x.reviewId}&cycle=${x.cycle}&section=decision`);
  const panel=page.locator(".cmp-decision-page");
  await expect(panel.locator(".p09-review-decision-ledger")).toContainText("Đã xác nhận");
  await expect(panel.locator(".p09-decision-source")).toContainText("Kiến nghị mẫu");
  const issue=panel.getByRole("button",{name:/Ban hành quyết định/});
  await expect(issue).toBeEnabled();
  await captureReviewDecision(page,info,"native-f13-issue-ready",panel.locator(".p09-decision-source"));
  await issue.click();
  await expect.poll(()=>x.mutations.length).toBe(1);
  expect(x.mutations[0]).toMatchObject({kind:"issue",payload:{technical_review_id:x.reviewId,decision_type:"GRANT",decision_result:"approved",decision_number:"QD-MAU"}});
  const issued=panel.getByText("Quyết định chứng nhận đã được ban hành",{exact:true});
  await expect(issued).toBeVisible();
  await expect(issue).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("technical_review_id")).toBe(x.reviewId);
  expect(new URL(page.url()).searchParams.get("cycle")).toBe(x.cycle);
  await captureReviewDecision(page,info,"native-f13-issued-fixture",issued);
  expect(x.writes).toEqual([]);
});
