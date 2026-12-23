"use client";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Input, Select, Space, Typography } from "antd";
import { buildDraftPhotoAppendix, buildOriginalPhotoBundle, downloadLocalBytes, type DraftPhoto } from "../lib/draft-photo-appendix";
type Profile="photo"|"detail"|"text";
type Photo=DraftPhoto & {id:number;thumbUrl:string;optimized:boolean};
const MiB=1024*1024;
export function ReportPhotoDraftPanel({reportCode}:{reportCode:string}){
  const [open,setOpen]=useState(false),[profile,setProfile]=useState<Profile>("photo"),[items,setItems]=useState<Photo[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const input=useRef<HTMLInputElement>(null),workerRef=useRef<Worker|null>(null),urls=useRef<string[]>([]),seq=useRef(0),running=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;workerRef.current?.terminate();for(const url of urls.current)URL.revokeObjectURL(url);};},[]);
  async function add(files:File[]){
    if(running.current)return;
    if(!files.length)return;
    if(items.length+files.length>12||items.reduce((n,item)=>n+item.file.size,0)+files.reduce((n,f)=>n+f.size,0)>48*MiB){setNotice("Tối đa 12 ảnh, tổng 48 MiB trong bản nháp.");return;}
    if(files.some(f=>!["image/jpeg","image/png"].includes(f.type)||f.size>20*MiB)){setNotice("Chỉ nhận JPG/PNG không quá 20 MiB mỗi ảnh.");return;}
    if(!window.Worker||!window.OffscreenCanvas){setNotice("Trình duyệt không hỗ trợ tối ưu ảnh cục bộ. Bản gốc chưa bị thay đổi.");return;}
    running.current=true;setBusy(true);setNotice("");
    const newItems:Photo[]=[];const failures:string[]=[];
    try{
      for(const file of files){
        if(!alive.current)break;
        const id=++seq.current;
        try{
          const result=await new Promise<{sha:string;blob:Blob;thumb:Blob;width:number;height:number;optimized:boolean}>((resolve,reject)=>{
            const worker=new Worker(new URL("../lib/report-photo.worker.ts",import.meta.url),{type:"module"});workerRef.current=worker;
            const finish=()=>{window.clearTimeout(timer);worker.terminate();workerRef.current=null;};
            const timer=window.setTimeout(()=>{finish();reject(new Error("Quá thời gian xử lý ảnh"));},15000);
            worker.onmessage=e=>{finish();if(e.data.error)reject(new Error(String(e.data.error)));else resolve(e.data);};
            worker.onerror=()=>{finish();reject(new Error("Không chạy được bộ xử lý ảnh"));};
            worker.postMessage({id,file,profile});
          });
          if(!alive.current)break;
          if([...items,...newItems].some(i=>i.sha===result.sha)){failures.push(file.name+": trùng SHA-256");continue;}
          const thumbUrl=URL.createObjectURL(result.thumb);urls.current.push(thumbUrl);
          newItems.push({id,file,blob:result.blob,sha:result.sha,width:result.width,height:result.height,caption:"",thumbUrl,optimized:result.optimized});
        }catch(error){failures.push(file.name+": "+(error instanceof Error?error.message:"Lỗi xử lý"));}
      }
      if(alive.current){setItems(prev=>[...prev,...newItems]);setNotice(failures.join("; "));}
    }finally{running.current=false;if(alive.current)setBusy(false);}
  }
  async function exportFiles(kind:"appendix"|"original"){
    if(running.current||!items.length)return;running.current=true;setBusy(true);setNotice("");
    try{
      const bytes=kind==="appendix"?await buildDraftPhotoAppendix(reportCode,items):await buildOriginalPhotoBundle(items);
      downloadLocalBytes(bytes,kind==="appendix"?"F09-Phu-luc-anh-CHUA-PHE-DUYET.docx":"F09-Anh-goc.zip",kind==="appendix"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"application/zip");
    }catch(error){setNotice(error instanceof Error?error.message:"Không xuất được ảnh");}finally{running.current=false;if(alive.current)setBusy(false);}
  }
  const before=items.reduce((n,i)=>n+i.file.size,0),after=items.reduce((n,i)=>n+i.blob.size,0);
  return <Card size="small" title="Phụ lục ảnh — bản nháp cục bộ" extra={<Button size="small" onClick={()=>setOpen(!open)}>{open?"Thu gọn":"Mở công cụ ảnh"}</Button>}>
    {open?<Space direction="vertical" size={12} style={{width:"100%"}}>
      <Alert type="info" showIcon message="Chưa lưu lên hồ sơ" description="Ảnh giữ trong phiên này, không thay đổi biểu F.09 hoặc bằng chứng gốc. Tải ZIP ảnh gốc trước khi rời trang. Phụ lục Word là bản nháp chưa phê duyệt."/>
      <Space wrap><Select aria-label="Loại ảnh" value={profile} disabled={busy} onChange={setProfile} options={[{value:"photo",label:"Ảnh hiện trường · 2048 px"},{value:"detail",label:"Chi tiết/nhãn máy · 3200 px"},{value:"text",label:"Chữ/scan · giữ kích thước"}]}/>
        <Button disabled={busy} onClick={()=>input.current?.click()}>Thêm ảnh</Button>
        <input ref={input} type="file" aria-label="Chọn ảnh phụ lục" accept="image/jpeg,image/png" multiple hidden onChange={e=>{void add(Array.from(e.target.files??[]));e.target.value="";}}/>
      </Space>
      <div tabIndex={0} role="group" aria-label="Vùng dán hoặc kéo thả ảnh" style={{border:"1px dashed #8ca7ad",borderRadius:8,padding:16,textAlign:"center"}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(Array.from(e.dataTransfer.files));}} onPaste={e=>{const files=Array.from(e.clipboardData.files);if(files.length){e.preventDefault();void add(files);}}}>Kéo thả hoặc chọn vùng này rồi Ctrl+V</div>
      {busy?<Typography.Text>Đang xử lý cục bộ…</Typography.Text>:null}
      {notice?<Alert type="warning" message={notice}/>:null}
      {items.length?<Typography.Text strong aria-live="polite">{items.length} ảnh · Gốc {(before/1024).toFixed(1)} KiB → Phụ lục {(after/1024).toFixed(1)} KiB · Giảm {before?Math.round((1-after/before)*100):0}%</Typography.Text>:null}
      {items.map(item=><div key={item.id} style={{display:"flex",gap:12,alignItems:"flex-start",minWidth:0,borderBottom:"1px solid #dce5e8",paddingBottom:10}}>
        {/* Preview is a local thumbnail, not a remote document URL. */}
        <img src={item.thumbUrl} alt={item.file.name} style={{width:108,height:80,objectFit:"contain",background:"#f4f6f7",borderRadius:4}}/>
        <div style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><Typography.Text strong>{item.file.name}</Typography.Text><div>{item.width}×{item.height} · {(item.blob.size/1024).toFixed(1)} KiB · {item.optimized?"Bản dẫn xuất":"Dùng bản gốc"}</div><Input aria-label={"Chú thích "+item.file.name} maxLength={300} disabled={busy} value={item.caption} placeholder="Chú thích / vị trí bằng chứng" onChange={e=>setItems(prev=>prev.map(x=>x.id===item.id?{...x,caption:e.target.value}:x))}/></div>
        <Button disabled={busy} onClick={()=>{URL.revokeObjectURL(item.thumbUrl);urls.current=urls.current.filter(url=>url!==item.thumbUrl);setItems(prev=>prev.filter(x=>x.id!==item.id));}}>Bỏ khỏi nháp</Button>
      </div>)}
      <Space wrap><Button disabled={busy||!items.length} type="primary" onClick={()=>void exportFiles("appendix")}>Tải phụ lục Word nháp</Button><Button disabled={busy||!items.length} onClick={()=>void exportFiles("original")}>Tải ZIP ảnh gốc + SHA-256</Button></Space>
    </Space>:<Typography.Text type="secondary">Chuẩn bị ảnh bằng chứng và phụ lục Word nháp, không tự cập nhật báo cáo.</Typography.Text>}
  </Card>;
}
