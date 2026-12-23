import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
export interface DraftPhoto { file:File; blob:Blob; sha:string; width:number; height:number; caption:string; profile?:"photo"|"detail"|"text"; }
const esc=(s:string)=>Array.from(s).filter(ch=>{const n=ch.charCodeAt(0);return n>=32||n===9||n===10||n===13;}).join("").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
export function downloadLocalBytes(bytes:Uint8Array,name:string,type:string){
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export async function buildDraftPhotoAppendix(reportCode:string,photos:DraftPhoto[]){
  const entries:Record<string,Uint8Array>={};
  const rels:string[]=[];const paras:string[]=[];
  const p=(s:string)=>`<w:p><w:r><w:t xml:space="preserve">${esc(s)}</w:t></w:r></w:p>`;
  paras.push(p("PHỤ LỤC ẢNH — BẢN NHÁP, CHƯA PHÊ DUYỆT"),p("Báo cáo: "+reportCode),p("Ảnh dẫn xuất phục vụ soạn thảo. Đối chiếu bản gốc trước khi đưa vào biểu mẫu kiểm soát."));
  for(const [i,item] of photos.entries()){
    const n=i+1,ext=item.blob.type==="image/png"?"png":"jpg",name=`image${n}.${ext}`;
    entries["word/media/"+name]=new Uint8Array(await item.blob.arrayBuffer());
    rels.push(`<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`);
    const factor=Math.min(1,5486400/item.width/9525,5486400/item.height/9525),cx=Math.max(1,Math.round(item.width*9525*factor)),cy=Math.max(1,Math.round(item.height*9525*factor));
    paras.push(p(`Ảnh ${n} — ${item.caption||item.file.name}`),`<w:p><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Photo ${n}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,p("SHA-256 bản gốc: "+item.sha));
  }
  entries["[Content_Types].xml"]=strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  entries["_rels/.rels"]=strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  entries["word/_rels/document.xml.rels"]=strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.join("")+'</Relationships>');
  entries["word/document.xml"]=strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+paras.join("")+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>');
  return zipSync(entries,{level:0});
}
export async function buildOriginalPhotoBundle(photos:DraftPhoto[]){
  const entries:Record<string,Uint8Array>={};
  const manifest=[];
  for(const [i,item] of photos.entries()){
    const name=`originals/${i+1}-${item.file.name.replace(/[\\/:*?"<>|]/g,"_")}`;
    entries[name]=new Uint8Array(await item.file.arrayBuffer());
    manifest.push({file:name,sha256:item.sha,bytes:item.file.size,caption:item.caption});
  }
  entries["manifest.json"]=strToU8(JSON.stringify({scope:"local draft originals",photos:manifest},null,2));
  return zipSync(entries,{level:0});
}

const shaBytes=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new Uint8Array(bytes))),x=>x.toString(16).padStart(2,"0")).join("");
const fileExt=(mime:string)=>mime==="image/png"?"png":"jpg";
const mimeOf=(name:string)=>name.endsWith(".png")?"image/png":"image/jpeg";
export async function buildPersistedPhotoSet(reportId:string,photos:DraftPhoto[]){
  const entries:Record<string,Uint8Array>={};
  const manifest=[];
  let total=0;
  if(!photos.length||photos.length>12)throw new Error("Chọn từ 1 đến 12 ảnh.");
  for(const [i,item] of photos.entries()){
    const original=`original/${i+1}.${fileExt(item.file.type)}`,report=`report/${i+1}.${fileExt(item.blob.type)}`;
    const o=new Uint8Array(await item.file.arrayBuffer()),d=new Uint8Array(await item.blob.arrayBuffer());
    total+=o.length+d.length;
    if(total>20*1024*1024)throw new Error("Tập ảnh vượt giới hạn lưu 20 MiB; giảm số ảnh hoặc lưu ZIP gốc cục bộ.");
    const originalHash=await shaBytes(o);if(originalHash!==item.sha)throw new Error("SHA-256 ảnh nguồn đã thay đổi.");
    entries[original]=o;entries[report]=d;
    manifest.push({original,report,original_sha256:originalHash,report_sha256:await shaBytes(d),original_bytes:o.length,report_bytes:d.length,source_name:item.file.name,caption:item.caption,width:item.width,height:item.height,profile:item.profile??"photo"});
  }
  entries["manifest.json"]=strToU8(JSON.stringify({schema:1,report_id:reportId,scope:"F09 draft evidence set; not approval",photos:manifest}));
  const result=zipSync(entries,{level:0});
  if(result.length>20*1024*1024)throw new Error("ZIP vượt giới hạn lưu 20 MiB.");
  return result;
}
/** Server accepts only bounded stored ZIPs; verify whole-file digest and every entry on readback. */
export async function readPersistedPhotoSet(reportId:string,blob:Blob,expectedSha:string):Promise<DraftPhoto[]>{
  if(blob.size>20*1024*1024||!expectedSha)throw new Error("Thiếu checksum hoặc tập ảnh vượt giới hạn.");
  const bytes=new Uint8Array(await blob.arrayBuffer());if(await shaBytes(bytes)!==expectedSha)throw new Error("Checksum tập ảnh không khớp.");
  const entries=unzipSync(bytes);
  const m=JSON.parse(strFromU8(entries["manifest.json"]));
  if(m.schema!==1||m.report_id!==reportId||!Array.isArray(m.photos)||m.photos.length<1||m.photos.length>12)throw new Error("Tập ảnh không thuộc báo cáo.");
  const out:DraftPhoto[]=[];
  for(const item of m.photos){
    const o=entries[item.original],d=entries[item.report];
    if(!o||!d||o.length!==item.original_bytes||d.length!==item.report_bytes||await shaBytes(o)!==item.original_sha256||await shaBytes(d)!==item.report_sha256)throw new Error("Checksum ảnh không khớp.");
    out.push({file:new File([new Uint8Array(o)],item.source_name,{type:mimeOf(item.original)}),blob:new Blob([new Uint8Array(d)],{type:mimeOf(item.report)}),sha:item.original_sha256,caption:item.caption,width:item.width,height:item.height,profile:item.profile});
  }
  return out;
}
