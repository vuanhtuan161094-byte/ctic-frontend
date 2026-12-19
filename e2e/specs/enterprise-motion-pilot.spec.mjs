import { test, expect } from "@playwright/test";

test.use({video:{mode:"on",size:{width:1440,height:900}}});
test("DEV-only Assurance React motion pilot — five samples, recording and reduced motion",async({page},info)=>{
  test.skip(info.project.name!=="desktop-1440x900","one focused desktop recording; internal responsive in same test");
  test.setTimeout(90000);
  const errors=[];
  const writes=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(!["GET","HEAD","OPTIONS"].includes(r.method()))writes.push(r.method()+" "+r.url());});
  await page.goto("/?design-system&motion");
  const root=page.locator('[data-motion-pilot="react-v2"]');
  await expect(root).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  const nav=root.getByRole("navigation",{name:"Mẫu chuyển động"});
  const select=async i=>{await nav.getByRole("button").nth(i).click();};
  const capture=async(name)=>{await page.screenshot({path:info.outputPath(name+".png"),animations:"allow"});};
  // These short holds are presentation time for the video, not correctness waits.
  await root.getByRole("button",{name:/Công ty Minh họa B/}).click();
  await expect(root.locator(".amp-inspector h2")).toHaveText("Công ty Minh họa B");
  await page.waitForTimeout(350);await capture("GS01-react-1440");await page.waitForTimeout(600);
  await select(1);
  await root.getByRole("button",{name:"Lưu thử nghiệm"}).click();
  await expect(root.getByTestId("amp-feedback")).toContainText("Đang xử lý");
  await expect(root.getByTestId("amp-feedback")).toContainText("Đã lưu ghi chú mẫu");
  await page.waitForTimeout(350);await capture("GS02-react-1440");
  await root.getByRole("button",{name:"Mô phỏng lỗi"}).click();
  await expect(root.getByTestId("amp-feedback")).toContainText("Không lưu được");
  await expect(root.getByRole("textbox",{name:"Nội dung ghi chú"})).toHaveValue("Đã đối chiếu danh mục minh chứng.");
  await page.waitForTimeout(350);await capture("GS02-error-react-1440");
  await select(2);await page.keyboard.press("Control+k");
  const dialog=root.getByRole("dialog",{name:"Tìm hồ sơ mẫu"});
  await expect(dialog).toBeVisible();await expect(dialog.getByRole("textbox")).toBeFocused();
  await dialog.getByRole("textbox").fill("14001");await expect(dialog.getByRole("button",{name:/Công ty Minh họa B/})).toBeVisible();
  await page.waitForTimeout(350);await capture("GS03-react-1440");await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();await expect(root.getByRole("button",{name:/Tìm hồ sơ Ctrl K/})).toBeFocused();
  await select(3);await root.getByRole("button",{name:"Mô phỏng mất kết nối"}).click();
  await expect(root.locator(".amp-table-area")).toHaveAttribute("aria-busy","true");await capture("GS04-loading-react-1440");
  await expect(root.getByText("Không tải được dữ liệu mẫu.")).toBeVisible();await page.waitForTimeout(300);await capture("GS04-error-react-1440");
  await root.getByRole("button",{name:"Thử lại"}).click();await expect(root.locator(".amp-table-row")).toHaveCount(3);
  await expect(root.locator(".amp-table-area")).toHaveAttribute("aria-busy","false");await page.waitForTimeout(350);await capture("GS04-react-1440");
  await select(4);await root.getByRole("button",{name:/Xem mốc tiếp/}).click();await root.getByRole("button",{name:/Xem mốc tiếp/}).click();
  await expect(root.locator(".amp-snapshot h2")).toHaveText("Thẩm xét");await page.waitForTimeout(350);await capture("GS05-react-1440");
  const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.setViewportSize({width:1366,height:768});for(let i=0;i<5;i++){await select(i);await noOverflow();await page.waitForTimeout(250);await capture("GS0"+(i+1)+"-react-1366");}
  for(const width of [820,390]){await page.setViewportSize({width,height:900});for(let i=0;i<5;i++){await select(i);await noOverflow();}}
  await page.setViewportSize({width:1440,height:900});
  const reducedCheck=async()=>{await expect(root).toHaveAttribute("data-reduce","true");for(let i=0;i<5;i++){await select(i);const bad=await root.evaluate(el=>Array.from(el.querySelectorAll("*")).filter(n=>{const s=getComputedStyle(n);return s.animationName!=="none"||s.transitionDuration.split(",").some(x=>parseFloat(x)>0);}).length);expect(bad).toBe(0);}};
  await root.getByRole("checkbox",{name:"Giảm chuyển động"}).check();await reducedCheck();
  await root.getByRole("checkbox",{name:"Giảm chuyển động"}).uncheck();
  await page.emulateMedia({reducedMotion:"reduce"});await reducedCheck();
  expect(errors).toEqual([]);expect(writes).toEqual([]);
});
