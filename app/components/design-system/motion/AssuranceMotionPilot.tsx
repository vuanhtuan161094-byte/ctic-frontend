"use client";

import { ArrowRightOutlined, AuditOutlined, CheckCircleFilled, CheckOutlined, ClockCircleOutlined, CloseOutlined, ExclamationCircleOutlined, FileSearchOutlined, FileTextOutlined, ReloadOutlined, SearchOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, Input } from "antd";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import "./assurance-motion-pilot.css";

const samples = [
  {id:"GS01", title:"Định vị hồ sơ", label:"Contextual transition", icon:FileSearchOutlined, purpose:"Chuyển trọng tâm mà không mất ngữ cảnh danh sách."},
  {id:"GS02", title:"Phản hồi giao dịch", label:"Transaction feedback", icon:CheckCircleFilled, purpose:"Phân biệt đang xử lý, thành công và lỗi; bảo toàn nội dung nhập."},
  {id:"GS03", title:"Tìm kiếm nhanh", label:"Command palette", icon:SearchOutlined, purpose:"Một hộp tìm kiếm; bàn phím, focus và kết quả rõ ràng."},
  {id:"GS04", title:"Tải & phục hồi", label:"Async recovery", icon:ReloadOutlined, purpose:"Giữ bố cục ổn định và cho phép phục hồi khi tải lỗi."},
  {id:"GS05", title:"Tiến trình hồ sơ", label:"Workflow snapshots", icon:AuditOutlined, purpose:"Hiển thị mốc đang xem, không suy diễn quyết định chứng nhận."},
] as const;
const records = [
  {id:"HS-MAU-001", name:"Công ty Minh họa A", standard:"ISO 9001:2015", stage:"Đánh giá giai đoạn 1", initials:"A", owner:"Chuyên gia đánh giá"},
  {id:"HS-MAU-002", name:"Công ty Minh họa B", standard:"ISO 14001:2015", stage:"Thẩm xét kỹ thuật", initials:"B", owner:"Chuyên gia thẩm xét"},
  {id:"HS-MAU-003", name:"Công ty Minh họa C", standard:"ISO 45001:2018", stage:"Tiếp nhận", initials:"C", owner:"Điều phối viên"},
] as const;
const stages = ["Tiếp nhận","Đánh giá","Thẩm xét","Quyết định"] as const;
type Status = "idle" | "pending" | "success" | "error";
const subscribeReduced = (notify: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const readReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function AssuranceMotionPilot() {
  const [active,setActive] = useState(0);
  const [record,setRecord] = useState(0);
  const [note,setNote] = useState("Đã đối chiếu danh mục minh chứng.");
  const [save,setSave] = useState<Status>("idle");
  const [load,setLoad] = useState<Status>("success");
  const [query,setQuery] = useState("");
  const [step,setStep] = useState(0);
  const [manualReduce,setManualReduce] = useState(false);
  const osReduced = useSyncExternalStore(subscribeReduced,readReduced,()=>false);
  const reduced = osReduced || manualReduce;
  const timer = useRef<number | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>window.clearTimeout(timer.current),[]);
  const openSearch = useCallback(()=>{
    if (!dialogRef.current || dialogRef.current.open) return;
    setQuery("");
    dialogRef.current.showModal();
    searchRef.current?.focus();
  },[]);
  useEffect(()=>{
    if(active!==2)return;
    const listener=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
        event.preventDefault();openSearch();
      }
    };
    window.addEventListener("keydown",listener);
    return ()=>window.removeEventListener("keydown",listener);
  },[active,openSearch]);
  const selectSample=(index:number)=>{
    window.clearTimeout(timer.current);
    setSave("idle");setLoad("success");setActive(index);
  };
  const simulate=(kind:"save"|"load",ok:boolean)=>{
    window.clearTimeout(timer.current);
    const update=kind==="save"?setSave:setLoad;
    update("pending");
    timer.current=window.setTimeout(()=>update(ok?"success":"error"),kind==="save"?550:850);
  };
  const current=records[record];
  const sample=samples[active];
  const result=records.map((row,index)=>({row,index})).filter(({row})=>[row.id,row.name,row.standard].join(" ").toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi").trim()));
  const statusText=save==="pending"?"Đang xử lý yêu cầu mô phỏng…":save==="success"?"Đã lưu ghi chú mẫu":save==="error"?"Không lưu được. Nội dung ghi chú vẫn được giữ.":"Chưa thực hiện thao tác.";
  return <ConfigProvider theme={{token:{colorPrimary:"#086c69",fontFamily:'"Be Vietnam Pro", "Segoe UI", sans-serif',borderRadius:7,motion:!reduced}}}>
    <main className="assurance-motion-pilot" data-reduce={reduced} data-motion-pilot="react-v2">
      <aside className="amp-sidebar">
        <div className="amp-brand"><span className="amp-brand-mark"><SafetyCertificateOutlined aria-hidden="true"/></span><div><strong>Assurance</strong><small>Motion experience</small></div></div>
        <div className="amp-section-label">GOLDEN SAMPLES</div>
        <nav aria-label="Mẫu chuyển động">{samples.map((item,index)=>{const Icon=item.icon;return <button type="button" key={item.id} onClick={()=>selectSample(index)} aria-current={active===index?"page":undefined}><Icon aria-hidden="true"/><span><strong>{item.title}</strong><small>{item.id} · {item.label}</small></span>{active===index&&<span className="amp-active-dot" aria-hidden="true"/>}</button>;})}</nav>
        <div className="amp-sidebar-foot"><span className="amp-live-dot" aria-hidden="true"/> <strong>React pilot V2</strong><small>Dữ liệu minh họa · Không kết nối API</small><a href="?design-system">Quay lại Design System</a></div>
      </aside>
      <div className="amp-workspace">
        <header className="amp-top"><div className="amp-breadcrumb">Design System <span>/</span> Assurance Motion</div><div className="amp-top-tools"><span className="amp-fixture">CHỈ THỬ NGHIỆM</span><label><input type="checkbox" checked={manualReduce} onChange={e=>setManualReduce(e.target.checked)}/> Giảm chuyển động</label>{osReduced&&<span className="amp-muted">OS: giảm chuyển động</span>}</div></header>
        <div className="amp-intro"><div><div className="amp-section-label">{sample.id} <span className="amp-separator"/> {sample.label}</div><h1>{sample.title}</h1><p>{sample.purpose}</p></div><span className="amp-counter">{String(active+1).padStart(2,"0")} <span>/ 05</span></span></div>
        <section className="amp-stage" aria-label={sample.title}>
          {active===0&&<>
            <div className="amp-stage-head"><div><strong>Hàng đợi công việc mẫu</strong><small>3 hồ sơ · Chỉ đọc</small></div><span className="amp-badge"><FileTextOutlined aria-hidden="true"/> Hồ sơ chứng nhận</span></div>
            <div className="amp-split">
              <div className="amp-queue" aria-label="Danh sách hồ sơ">{records.map((r,i)=><button key={r.id} type="button" aria-pressed={record===i} onClick={()=>setRecord(i)} className="amp-record"><span className="amp-avatar">{r.initials}</span><span className="amp-record-copy"><strong>{r.name}</strong><small>{r.id} · {r.standard}</small><span className="amp-record-stage">{r.stage}</span></span><ArrowRightOutlined aria-hidden="true"/></button>)}</div>
              <article className="amp-inspector" aria-live="polite"><div key={current.id} className="amp-reveal">
                <div className="amp-eyebrow"><FileTextOutlined aria-hidden="true"/> {current.id}<span className="amp-badge">Chỉ đọc</span></div>
                <h2>{current.name}</h2><span className="amp-stage-tag"><span className="amp-live-dot" aria-hidden="true"/>{current.stage}</span>
                <div className="amp-facts"><div><small>Chương trình</small><strong>{current.standard}</strong></div><div><small>Phụ trách</small><strong>{current.owner}</strong></div><div><small>Loại hồ sơ</small><strong>Chứng nhận hệ thống</strong></div><div><small>Nguồn dữ liệu</small><strong>Fixture kiểm thử</strong></div></div>
                <div className="amp-inspector-note"><SafetyCertificateOutlined aria-hidden="true"/> Không có thao tác thay đổi trạng thái trong mẫu này.</div>
              </div></article>
            </div>
          </>}
          {active===1&&<>
            <div className="amp-stage-head"><div><strong>Ghi chú thẩm xét mẫu</strong><small>HS-MAU-001 · Phản hồi giao dịch</small></div><span className="amp-badge"><FileTextOutlined aria-hidden="true"/> Bản nháp</span></div>
            <div className="amp-transaction"><div><label htmlFor="amp-note">Nội dung ghi chú</label><Input.TextArea id="amp-note" value={note} onChange={e=>setNote(e.target.value)} rows={4}/><p className="amp-muted">Mô phỏng kết quả sau 550ms, không gọi API hoặc ghi hồ sơ.</p><div className="amp-actions"><Button type="primary" icon={<CheckOutlined aria-hidden="true"/>} disabled={save==="pending"} onClick={()=>simulate("save",true)}>Lưu thử nghiệm</Button><Button disabled={save==="pending"} onClick={()=>simulate("save",false)}>Mô phỏng lỗi</Button></div></div>
            <div className="amp-feedback-column"><div className="amp-section-label">PHẢN HỒI TRẠNG THÁI</div><div role="status" data-testid="amp-feedback" className={"amp-feedback "+save}><div className="amp-feedback-icon" key={save}>{save==="success"?<CheckCircleFilled aria-hidden="true"/>:save==="error"?<ExclamationCircleOutlined aria-hidden="true"/>:<ClockCircleOutlined aria-hidden="true"/>}</div><strong>{statusText}</strong><small>{save==="success"?"Kết quả thử nghiệm, không phải phê duyệt.":save==="error"?"Có thể thử lại sau khi sửa lỗi.":"Không thay đổi dữ liệu thật."}</small>{save==="pending"&&<div className="amp-pending-track" aria-hidden="true"><i/></div>}</div></div></div>
          </>}
          {active===2&&<>
            <div className="amp-stage-head"><div><strong>Điều hướng theo ngữ cảnh</strong><small>Chọn một hồ sơ mẫu</small></div><button ref={triggerRef} className="amp-search-trigger" type="button" onClick={openSearch}><SearchOutlined aria-hidden="true"/> Tìm hồ sơ <kbd>Ctrl K</kbd></button></div>
            <div className="amp-search-context"><span className="amp-context-icon"><FileSearchOutlined aria-hidden="true"/></span><div className="amp-reveal" key={current.id}><div className="amp-section-label">{current.id}</div><h2>{current.name}</h2><p>{current.standard} · {current.stage}</p><span className="amp-badge">Bản ghi đang xem</span></div></div>
            <dialog ref={dialogRef} className="amp-dialog" aria-labelledby="amp-dialog-title" onClose={()=>triggerRef.current?.focus()}>
              <div className="amp-dialog-head"><strong id="amp-dialog-title">Tìm hồ sơ mẫu</strong><button type="button" className="amp-icon-button" aria-label="Đóng tìm kiếm" onClick={()=>dialogRef.current?.close()}><CloseOutlined aria-hidden="true"/></button></div>
              <div className="amp-search-field"><SearchOutlined aria-hidden="true"/><input ref={searchRef} aria-label="Từ khóa tìm hồ sơ" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tên khách hàng hoặc mã hồ sơ"/></div>
              <div className="amp-dialog-results">{result.map(({row,index})=><button type="button" key={row.id} onClick={()=>{setRecord(index);dialogRef.current?.close();}}><span className="amp-avatar">{row.initials}</span><span><strong>{row.name}</strong><small>{row.id} · {row.standard}</small></span><ArrowRightOutlined aria-hidden="true"/></button>)}{result.length===0&&<p role="status">Không có kết quả phù hợp.</p>}</div>
              <div className="amp-dialog-foot"><kbd>Esc</kbd> Đóng <span>Chỉ tìm trong 3 bản ghi minh họa</span></div>
            </dialog>
          </>}
          {active===3&&<>
            <div className="amp-stage-head"><div><strong>Danh mục hồ sơ mẫu</strong><small>Tải dữ liệu và phục hồi lỗi</small></div><div className="amp-actions"><Button icon={<ReloadOutlined aria-hidden="true"/>} onClick={()=>simulate("load",true)} disabled={load==="pending"}>Tải lại mẫu</Button><Button onClick={()=>simulate("load",false)} disabled={load==="pending"}>Mô phỏng mất kết nối</Button></div></div>
            <div className="amp-table-area" aria-busy={load==="pending"}><div className="amp-table-head"><span>HỒ SƠ</span><span>CHƯƠNG TRÌNH</span><span>TRẠNG THÁI</span></div>
              {load==="pending"?<><span className="amp-sr" role="status">Đang tải dữ liệu mẫu</span>{records.map(r=><div className="amp-table-row" key={r.id} aria-hidden="true"><span className="amp-skeleton"/><span className="amp-skeleton"/><span className="amp-skeleton"/></div>)}</>:load==="error"?<div className="amp-recovery amp-reveal" role="status"><ExclamationCircleOutlined aria-hidden="true"/><strong>Không tải được dữ liệu mẫu.</strong><Button onClick={()=>simulate("load",true)} icon={<ReloadOutlined aria-hidden="true"/>}>Thử lại</Button></div>:records.map(r=><div className="amp-table-row amp-reveal" key={r.id}><div><strong>{r.name}</strong><small>{r.id}</small></div><span>{r.standard}</span><span className="amp-table-stage">{r.stage}</span></div>)}
            </div>
          </>}
          {active===4&&<>
            <div className="amp-stage-head"><div><strong>Vòng đời chứng nhận</strong><small>Ảnh chụp trạng thái mẫu · Chỉ xem</small></div><span className="amp-badge">Mốc {step+1}/4</span></div>
            <div className="amp-workflow"><div className="amp-progress" aria-hidden="true"><i style={{transform:"scaleX("+step/3+")"}}/></div><div className="amp-steps">{stages.map((stage,i)=><div key={stage} className={"amp-step "+(i===step?"current":i<step?"past":"")} aria-current={i===step?"step":undefined}><span>{i<step?<CheckOutlined aria-hidden="true"/>:String(i+1).padStart(2,"0")}</span><strong>{stage}</strong><small>{i===step?"Đang xem":i<step?"Mốc trước":"Mốc tiếp theo"}</small></div>)}</div><div className="amp-snapshot" aria-live="polite"><div className="amp-reveal" key={step}><div className="amp-section-label">SNAPSHOT MẪU {step+1}/4</div><h2>{stages[step]}</h2><p>Minh họa vị trí trong hành trình. Không xác nhận hoàn thành, phê duyệt hay cấp chứng nhận.</p></div></div><div className="amp-actions amp-workflow-actions"><Button disabled={step===0} onClick={()=>setStep(v=>Math.max(0,v-1))}>Mốc trước</Button><Button type="primary" disabled={step===3} onClick={()=>setStep(v=>Math.min(3,v+1))}>Xem mốc tiếp <ArrowRightOutlined aria-hidden="true"/></Button></div></div>
          </>}
        </section>
        <footer className="amp-notes"><div><strong>01 · Motion</strong><span>120ms phản hồi · 180ms chuyển tiếp · 240ms xuất hiện</span></div><div><strong>02 · Accessibility</strong><span>Focus rõ ràng, trạng thái có chữ, Reduced Motion</span></div><div><strong>03 · Assurance</strong><span>Không thao tác nghiệp vụ. Không rollout.</span></div></footer>
      </div>
    </main>
  </ConfigProvider>;
}
