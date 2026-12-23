import { zipSync, strToU8 } from "fflate";
export interface DraftPhoto { file:File; blob:Blob; sha:string; width:number; height:number; caption:string; }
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
