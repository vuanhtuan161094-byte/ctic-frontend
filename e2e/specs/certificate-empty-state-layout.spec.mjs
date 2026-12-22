import { expect, test } from "@playwright/test";

import {
  captureVisualBaseline,
  expectNoHorizontalOverflow,
} from "../helpers/quality.mjs";

const workspaces = [
  {
    name: "decision",
    path: "/__dev/decision-workspace?actor=assigned",
    readyText: "Quyết định chứng nhận",
  },
  {
    name: "issuance",
    path: "/__dev/certificate-workspace?actor=pending",
    readyText: "Căn cứ phát hành",
  },
];

for (const workspace of workspaces) {
  test(`${workspace.name} empty current-certificate state is compact`, async ({ page }, testInfo) => {
    const runtimeErrors = [];
    page.on("pageerror", (error) => runtimeErrors.push(error.message));
    await page.goto(workspace.path);
    await expect(page.getByText(workspace.readyText, { exact: true }).first()).toBeVisible();
    await expect(page.locator(".cmp-compact-empty-card")).toBeVisible();

    const sizes = testInfo.project.name === "desktop-1440x900"
      ? [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]
      : [{ width: 390, height: 844 }];

    for (const size of sizes) {
      await page.setViewportSize(size);
      await expectNoHorizontalOverflow(page);
      const body = page.locator(".cmp-compact-empty-card > .ant-card-body");
      const box = await body.boundingBox();
      expect(box?.height, `Empty-state card body should stay compact at ${size.width}px`).toBeLessThanOrEqual(90);
      await captureVisualBaseline(page, testInfo, `${workspace.name}-empty-${size.width}`);
    }

    expect(runtimeErrors).toEqual([]);
  });
}


async function captureCertificateScope(page,info,name,anchor){
  const sizes=info.project.name==="desktop-1440x900"?[{width:1440,height:900},{width:1366,height:768}]:[{width:390,height:844}];
  for(const size of sizes){await page.setViewportSize(size);if(anchor){await anchor.scrollIntoViewIfNeeded();await anchor.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));}await expectNoHorizontalOverflow(page);await captureVisualBaseline(page,info,name+"-"+size.width+"x"+size.height,{fullPage:false});}
}

test("P09 evidence: certificate exact version and public validity",async({page},info)=>{
  await page.goto("/__dev/certificate-workspace?actor=historical");
  const panel=page.locator(".cmp-certificate-page");
  const ledger=panel.locator(".p09-certificate-ledger");
  await expect(ledger).toHaveAttribute("data-certificate-id","qa-cert-1");
  await expect(ledger).toHaveAttribute("data-version-context","historical");
  await expect(ledger).toContainText("Không xác nhận hiệu lực");
  await expect(ledger).toContainText("Chung-chi-V1.pdf");
  await expect(panel.getByRole("link",{name:"Mở PDF công khai",exact:true})).toHaveCount(0);
  await panel.getByRole("button",{name:"Tài liệu & tải PDF",exact:true}).click();
  const drawer=page.locator(".cmp-certificate-drawer");
  await expect(drawer.getByText(/Chung-chi-V1.pdf/)).toBeVisible();
  await expect(drawer.getByText(/Chung-chi-V2.pdf/)).toHaveCount(0);
  await expect(drawer.locator('input[type=file]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await captureCertificateScope(page,info,"native-certificate-historical",ledger);
  await panel.getByRole("button",{name:"Mở bản hiện hành",exact:true}).click();
  await expect(ledger).toHaveAttribute("data-certificate-id","qa-cert-2");
  await expect(ledger).toHaveAttribute("data-version-context","current");
  await expect(ledger).toContainText("Chung-chi-V2.pdf");
  await expect(panel.getByRole("link",{name:"Mở PDF công khai",exact:true})).toBeVisible();
  await captureCertificateScope(page,info,"native-certificate-current",ledger);
});

test("P09 evidence: certificate maintain without reissue",async({page},info)=>{
  await page.goto("/__dev/certificate-workspace?actor=maintain");
  const modal=page.locator(".certificate-issuance-workspace-modal");
  await expect(modal.locator(".p09-issuance-ledger")).toContainText("Duy trì bản hiện hành");
  await expect(modal.getByRole("button",{name:/^Phát hành chứng chỉ/})).toHaveCount(0);
  await captureCertificateScope(page,info,"certificate-maintain",modal.locator(".p09-issuance-ledger"));
});

test("P09 evidence: certificate recertification issuance fixture",async({page},info)=>{
  await page.goto("/__dev/certificate-workspace?actor=recertify");
  const modal=page.locator(".certificate-issuance-workspace-modal");
  await expect(modal.locator(".p09-issuance-ledger")).toContainText("Tái chứng nhận");
  await expect(modal.locator(".p09-issuance-ledger")).toContainText("Dự kiến v3");
  const submit=modal.getByRole("button",{name:"Phát hành chứng chỉ tái chứng nhận",exact:true});
  await expect(submit).toBeEnabled();
  await expect(modal.getByLabel("Số chứng chỉ",{exact:false})).toHaveValue("CTIC-SERVER-PROPOSAL");
  await captureCertificateScope(page,info,"certificate-recertification-ready",modal.locator(".p09-issuance-ledger"));
  await submit.click();
  await expect(modal.getByText("Phiên bản chứng chỉ mới đã phát hành",{exact:true})).toBeVisible();
  await expect(modal.locator(".p09-issuance-ledger")).toContainText("Đã phát hành");
  await expect(submit).toHaveCount(0);
  await captureCertificateScope(page,info,"certificate-recertification-issued",modal.locator(".p09-issuance-ledger"));
});


test("P09 evidence: certificate first issuance and exact PDF upload fixture",async({page},info)=>{
  await page.goto("/__dev/certificate-workspace?actor=pending");
  const modal=page.locator(".certificate-issuance-workspace-modal");
  const ledger=modal.locator(".p09-issuance-ledger");
  await expect(ledger).toContainText("Dự kiến v1");
  await expect(modal.getByLabel("Số chứng chỉ",{exact:false})).toHaveValue("CTIC-SERVER-PROPOSAL");
  const submit=modal.getByRole("button",{name:"Phát hành chứng chỉ",exact:true});
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(modal.getByText("Giấy chứng nhận đã cấp",{exact:true})).toBeVisible();
  await expect(ledger).toContainText("Đã phát hành");
  await expect(submit).toHaveCount(0);
  await expect(modal.getByText("Chưa có PDF chứng chỉ chính thức",{exact:true})).toBeVisible();
  await expect(modal.getByRole("link",{name:"Mở PDF công khai",exact:true})).toHaveCount(0);
  const pdf=modal.locator(".certificate-pdf-upload-row");
  await pdf.locator('input[type=file]').setInputFiles({name:"CERT_TEST_ONLY.pdf",mimeType:"application/pdf",buffer:Buffer.from("CERTIFICATE TEST ONLY — NOT AN OFFICIAL PDF")});
  await pdf.getByRole("button",{name:"Tải PDF lên",exact:true}).click();
  await expect(modal.getByText("PDF hiện hành: CERT_TEST_ONLY.pdf",{exact:true})).toBeVisible();
  const publicPdf=modal.getByRole("link",{name:"Mở PDF công khai",exact:true});
  await expect(publicPdf).toBeVisible();
  await expect(publicPdf).toHaveAttribute("href",/\/public\/certificates\/qa-verification-1\/pdf$/);
  await captureCertificateScope(page,info,"certificate-first-issue-pdf-fixture",modal.locator(".certificate-pdf-upload-row"));
});
