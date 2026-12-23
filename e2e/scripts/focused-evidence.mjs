// Index only actual Playwright screenshot attachments. No PASS inferred from file presence.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const root=path.resolve("e2e"), out=path.join(root,"focused-review");
fs.mkdirSync(out,{recursive:true});
const reportPath=path.join(root,"test-results","focused-results.json");
const manifest={schema:1,head_sha:process.env.GITHUB_SHA??null,run_id:process.env.GITHUB_RUN_ID??null,run_attempt:process.env.GITHUB_RUN_ATTEMPT??null,scope:process.env.EVIDENCE_SCOPE??"all",evidence_kind:"browser-fixture",report_available:fs.existsSync(reportPath),cases:[]};
const digest=b=>crypto.createHash("sha256").update(b).digest("hex");
const slug=s=>String(s??"unknown").replace(/[^a-zA-Z0-9_-]/g,"-").slice(0,100);
if(manifest.report_available){
  const report=JSON.parse(fs.readFileSync(reportPath,"utf8"));
  const visit=(suite,parents=[])=>{
    const chain=[...parents,suite.title].filter(Boolean);
    for(const spec of suite.specs??[]) for(const test of spec.tests??[]){
      const last=test.results?.at(-1);
      const entry={id:spec.id,title:[...chain,spec.title].join(" / "),project:test.projectName,expected_status:test.expectedStatus,result:last?.status??"missing",outcome:test.status??"unknown",images:[]};
      const folder=path.join(slug(spec.id),slug(test.projectName));
      for(const a of last?.attachments??[]){
        if(!a.name?.startsWith("visual-baseline-")||a.contentType!=="image/png"||!a.path)continue;
        const src=path.resolve(root,a.path);
        const rel=path.relative(root,src);
        if(rel.startsWith("..")||path.isAbsolute(rel)||!fs.existsSync(src))continue;
        const bytes=fs.readFileSync(src), name=slug(a.name)+".png";
        const dest=path.join(out,folder,name);
        fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
        entry.images.push({file:path.relative(out,dest),sha256:digest(bytes),bytes:bytes.length});
      }
      manifest.cases.push(entry);
    }
    for(const child of suite.suites??[])visit(child,chain);
  };
  for(const suite of report.suites??[])visit(suite);
  manifest.stats=report.stats??null;
}
fs.writeFileSync(path.join(out,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");
console.log("Focused evidence cases:",manifest.cases.length,"images:",manifest.cases.reduce((n,c)=>n+c.images.length,0));
if(!manifest.report_available)process.exitCode=1;
