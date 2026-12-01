"use client";

import {useState} from "react";
import {Alert,App,Button,Card,Descriptions,Empty,Form,Input,InputNumber,Modal,Select,Space,Table,Tabs,Tag,Typography} from "antd";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {api,getErrorMessage} from "../lib/api";
import {openDocumentFile,downloadDocumentFile} from "../lib/document-file-client";
import dayjs from "dayjs";
import P08GhgWorkspace from "./P08GhgWorkspace";

const criteria=["Hiểu biết công việc được giao","Khối lượng công việc hoàn thành","Chất lượng công việc hoàn thành","Xét đoán và xử lý công việc","Thái độ làm việc","Làm việc nhóm","Giao tiếp","Chịu đựng áp lực","Tự tìm hiểu công việc","Đặc tính cá nhân (cẩn thận, chịu khó...)"];
interface Source {qmr_attested:boolean;ready:boolean;revision:string|null;template_id:string|null;sha256:string|null;file_id:string|null;filename:string|null;note:string;}
interface Scope {id:string;standard_code:string;iaf_code:string;competency_role:string;}
interface Rating {criterion:number;score?:number;required_action:string;criterion_label?:string;}
interface PersonnelRecord {effectiveness_closed?:boolean;effectiveness_verification?:{verification_date:string;closed:boolean;results:EffectivenessResult[]}|null;qmr_approved:boolean;acknowledged:boolean;follow_up_confirmed:boolean;id:string;form_code:string;status:string;reference_date:string;next_review_date:string|null;payload:{job_title?:string;department?:string;competence_basis?:string;main_jobs?:string;supporting_jobs?:string;authority?:string;conclusion?:string;management_action_required?:boolean;ratings?:Rating[]};}
interface EffectivenessResult {criterion:number;result:"EFFECTIVE"|"INEFFECTIVE";evidence_reference:string;verification_note:string}
interface EffectivenessValues {verification_date:string;results:EffectivenessResult[]}
interface F10Criterion {criterion:number;result:"SATISFIED"|"NOT_SATISFIED"|"NOT_APPLICABLE";evidence_ids:string[];finding:string}
interface F10Details {technical:{finding:string;evidence_ids:string[]}[];practice:{kind:"PRACTICE"|"WITNESS";evidence_id:string;reference:string;performed_date:string;mandays:number;auditee:string;criteria:string;nace_code:string;team_role:string;review_comment:string}[]}
interface F10Values {criteria:F10Criterion[];details:F10Details}
interface F10Assessment {valid:boolean;criteria:F10Criterion[];details:F10Details;assessment_id:string|null;signed_file:{id:string;original_name:string;integrity:boolean}|null}
interface F10Evidence {assessment?:F10Assessment;criterion_labels?:string[];reviewed:boolean;enforced:boolean;manual_review_required:boolean;approval_granted:boolean;requirements:string[];checks:{label:string;evidence_ids:string[]}[];evidence:{id:string;evidence_type:string;title:string;reference_no:string|null;mandays:string|number|null;score:string|number|null;result:string|null}[];}
interface F06Values {assignment_date:string;job_title:string;department:string;competence_basis:string;main_jobs:string;supporting_jobs:string;authority:string;}
interface F07Values {assessment_date:string;job_title:string;department:string;conclusion:string;ratings:Rating[];}
export default function P08PersonnelGovernanceModal({expertId,jobTitle,scopes,open,onClose}:{expertId:string;jobTitle?:string|null;scopes:Scope[];open:boolean;onClose:()=>void}) {
  const {message}=App.useApp();
  const qc=useQueryClient();
  const [tab,setTab]=useState("f01");
  const [scopeId,setScopeId]=useState<string>();
  const [f10AssessmentOpen,setF10AssessmentOpen]=useState(false);
  const [f10AssessmentForm]=Form.useForm<F10Values>();
  const [f10UploadOpen,setF10UploadOpen]=useState(false);
  const [f10File,setF10File]=useState<File|null>(null);
  const [effectiveness,setEffectiveness]=useState<PersonnelRecord|null>(null);
  const [effectivenessForm]=Form.useForm<EffectivenessValues>();
  const [decision,setDecision]=useState<{path:string;title:string}|null>(null);
  const [note,setNote]=useState("");
  const [exporting,setExporting]=useState<string|null>(null);
  const exportApprovalDraft=async(variant:"f08-ghg"|"f10-ghg"|"f10",format:"docx"|"pdf")=>{
    if(variant==="f10"&&!scopeId)return;
    setExporting(variant);
    const code=variant==="f10"?"F.10.02-P.08":variant==="f10-ghg"?"F.10.03-P.08":"F.08.02-P.08";
    try{await downloadDocumentFile({url:`/p08/forms/${variant}/${expertId}${variant==="f10"?"/"+scopeId:""}/export?format=${format}`,filename:code+"-CHUA-KY."+format,timeoutMs:650000});}
    catch(e){message.error(getErrorMessage(e,"Không xuất được biểu mẫu"));}
    finally{setExporting(null);}
  };
  const exportF08=async(format:"docx"|"pdf")=>{
    setExporting("f08");
    try{await downloadDocumentFile({url:`/p08/forms/f08/${expertId}/export?format=${format}`,filename:"F.08-P.08-CHUA-KY."+format,timeoutMs:650000});}
    catch(e){message.error(getErrorMessage(e,"Không xuất được F.08"));}
    finally{setExporting(null);}
  };
  const authority=useQuery({queryKey:["p08","authority"],enabled:open,queryFn:async()=>(await api.get<{qmr:boolean}>("/p08/personnel/authority")).data});
  const f10Authority=useQuery({queryKey:["p08","f10-authority"],enabled:open&&tab==="f10",queryFn:async()=>(await api.get<{certification_approver:boolean;enforced:boolean}>("/p08/personnel/f10-authority")).data});
  const openDecision=(path:string,title:string)=>{setNote("");setDecision({path,title});};
  const exportRecord=async(record:PersonnelRecord,format:"docx"|"pdf")=>{
    setExporting(record.id);
    try{await downloadDocumentFile({url:`/p08/personnel/${expertId}/records/${record.id}/export?format=${format}`,filename:record.form_code+"-CHUA-KY."+format,timeoutMs:650000});}
    catch(e){message.error(getErrorMessage(e,"Không xuất được biểu mẫu. Kiểm tra nguồn mẫu hiệu lực."));}
    finally{setExporting(null);}
  };
  const [f06]=Form.useForm<F06Values>();
  const [f07]=Form.useForm<F07Values>();
  const key=["p08",expertId,"records"];
  const source=useQuery({queryKey:["p08","f01-source"],enabled:open,queryFn:async()=>(await api.get<Source>("/p08/personnel/f01-source")).data});
  const history=useQuery({queryKey:key,enabled:open,queryFn:async()=>(await api.get<PersonnelRecord[]>(`/p08/personnel/${expertId}/records`)).data});
  const decide=useMutation({mutationFn:async()=>{if(!decision||note.trim().length<20)throw new Error("Cần ghi rõ căn cứ quyết định");return api.post(decision.path,{note:note.trim()});},
    onSuccess:async()=>{setDecision(null);setNote("");await Promise.all([qc.invalidateQueries({queryKey:key}),qc.invalidateQueries({queryKey:["p08","f01-source"]}),qc.invalidateQueries({queryKey:["p08",expertId,"f10"]})]);message.success("Đã ghi nhận quyết định trên đúng hồ sơ.");},
    onError:e=>message.error(getErrorMessage(e))});
  const verifyEffectiveness=useMutation({mutationFn:async(values:EffectivenessValues)=>{
      if(!effectiveness)throw new Error("Chưa chọn hồ sơ F.07");
      return (await api.post<{effectiveness_closed:boolean}>(`/p08/personnel/${expertId}/records/${effectiveness.id}/f07-effectiveness`,values)).data;
    },onSuccess:async(data)=>{setEffectiveness(null);effectivenessForm.resetFields();await qc.invalidateQueries({queryKey:key});
      message.success(data.effectiveness_closed?"Đã xác minh tất cả biện pháp có hiệu lực.":"Đã ghi nhận; vẫn còn biện pháp chưa hiệu lực.");},onError:e=>message.error(getErrorMessage(e))});
  const openEffectiveness=(record:PersonnelRecord)=>{
    effectivenessForm.resetFields();effectivenessForm.setFieldsValue({verification_date:dayjs().format("YYYY-MM-DD"),
      results:(record.payload.ratings??[]).filter(r=>r.score!==undefined&&r.score<=2).map(r=>({criterion:r.criterion,evidence_reference:"",verification_note:""}))});
    setEffectiveness(record);
  };
  const f10=useQuery({queryKey:["p08",expertId,"f10",scopeId],enabled:open&&!!scopeId&&tab==="f10",
    queryFn:async()=>(await api.get<F10Evidence>(`/p08/personnel/${expertId}/f10-evidence/${scopeId}`)).data});
  const refreshF10=()=>qc.invalidateQueries({queryKey:["p08",expertId,"f10",scopeId]});
  const saveF10=useMutation({mutationFn:(values:F10Values)=>api.post(`/p08/personnel/${expertId}/f10-assessment/${scopeId}`,values),
    onSuccess:async()=>{setF10AssessmentOpen(false);await refreshF10();message.success("Đã lưu đối chiếu F.10.02; chưa cấp phê duyệt.");},onError:e=>message.error(getErrorMessage(e))});
  const uploadF10=useMutation({mutationFn:async()=>{if(!scopeId||!f10File)throw Error("Chưa chọn PDF");const body=new FormData();body.append("file",f10File);body.append("entity_type","p08_f10_scope");body.append("entity_id",scopeId);body.append("document_type","p08_f10_signed");body.append("file_kind","signed_scan");return api.post("/document-files/upload",body);},
    onSuccess:async()=>{setF10UploadOpen(false);setF10File(null);await refreshF10();message.success("Đã lưu bản ký F.10.02.");},onError:e=>message.error(getErrorMessage(e))});
  const openF10Assessment=()=>{const data=f10.data;if(!data?.criterion_labels)return;f10AssessmentForm.resetFields();f10AssessmentForm.setFieldsValue({criteria:data.assessment?.valid?data.assessment.criteria:data.criterion_labels.map((_,i)=>({criterion:i+1,evidence_ids:[],finding:""})),details:data.assessment?.valid?data.assessment.details:{technical:[{finding:"",evidence_ids:[]}],practice:[]}});setF10AssessmentOpen(true);};
  const save06=useMutation({mutationFn:(values:F06Values)=>api.post(`/p08/personnel/${expertId}/f06-draft`,values),
    onSuccess:async()=>{f06.resetFields();await qc.invalidateQueries({queryKey:key});message.success("Đã lưu dự thảo F.06, chưa phân công chính thức.");setTab("history");}});
  const save07=useMutation({mutationFn:(values:F07Values)=>api.post(`/p08/personnel/${expertId}/f07-assessment`,values),
    onSuccess:async()=>{f07.resetFields();await qc.invalidateQueries({queryKey:key});message.success("Đã ghi nhận F.07.");setTab("history");}});
  const openSource=()=>{const file=source.data;if(file?.ready&&file.file_id) void openDocumentFile({url:`/document-files/${file.file_id}/download`,filename:file.filename}).catch(e=>message.error(getErrorMessage(e)));};
  const required={required:true,message:"Bắt buộc"};
  return <Modal title="P.08 — Quản lý năng lực và phân công nhân sự" open={open} onCancel={onClose} footer={<Button onClick={onClose}>Đóng</Button>} width="min(1050px, 96vw)">
    <Tabs activeKey={tab} onChange={setTab} items={[
      {key:"f01",label:"F.01 — Tiêu chí",children:<Space orientation="vertical" style={{width:"100%"}}>
        <Alert type={source.data?.ready?"success":"warning"} showIcon title={source.data?.ready?"Có nguồn F.01 hiệu lực, toàn vẹn":"Cần nguồn F.01 đã kiểm soát"} description={source.data?.note??"Nhập biểu mẫu được QMR duyệt tại Tài liệu & Mẫu biểu."}/>
        {source.isError?<Alert type="error" title="Không tải được nguồn F.01" description={getErrorMessage(source.error)}/>:null}
        <Descriptions column={1} size="small"><Descriptions.Item label="Phiên bản">{source.data?.revision??"—"}</Descriptions.Item>
          <Descriptions.Item label="SHA-256"><Typography.Text style={{overflowWrap:"anywhere"}}>{source.data?.sha256??"—"}</Typography.Text></Descriptions.Item></Descriptions>
        <Tag color={source.data?.qmr_attested?"green":"orange"}>{source.data?.qmr_attested?"Đã xác nhận QMR":"Chưa xác nhận QMR"}</Tag>
        <Space wrap><Button disabled={!source.data?.ready||source.isFetching} onClick={openSource}>Tải ma trận F.01</Button><Button loading={source.isFetching} onClick={()=>void source.refetch()}>Kiểm tra lại</Button>
          {authority.data?.qmr&&!source.data?.qmr_attested?<Button type="primary" disabled={!source.data?.ready||source.isFetching||source.isError} onClick={()=>openDecision("/p08/personnel/f01-attest","Xác nhận F.01 theo thẩm quyền QMR")}>Xác nhận QMR</Button>:null}</Space>
      </Space>},
      {key:"f06",label:"F.06 — Phân công",children:<>
        <Alert type="info" showIcon title="Dự thảo phân công" description="QMR phải phê duyệt sau khi đối chiếu năng lực F.01. Nhân sự phải đọc và xác nhận nhiệm vụ, quyền hạn; lưu dự thảo không cấp quyền hệ thống."/>
        <Form layout="vertical" form={f06} initialValues={{assignment_date:dayjs().format("YYYY-MM-DD"),job_title:jobTitle??""}} onFinish={v=>save06.mutate(v)} style={{marginTop:12}}>
          <Form.Item name="assignment_date" label="Ngày phân công dự kiến" rules={[required]}><Input type="date"/></Form.Item>
          <Form.Item name="job_title" label="Vị trí công việc" rules={[required]}><Input maxLength={100}/></Form.Item>
          <Form.Item name="department" label="Bộ phận" rules={[required]}><Input maxLength={100}/></Form.Item>
          <Form.Item name="competence_basis" label="Căn cứ đối chiếu F.01" rules={[required,{min:10}]}><Input.TextArea maxLength={4000} rows={3}/></Form.Item>
          <Form.Item name="main_jobs" label="Công việc chính" rules={[required]}><Input.TextArea maxLength={4000} rows={3}/></Form.Item>
          <Form.Item name="supporting_jobs" label="Công việc hỗ trợ (ghi Không có nếu không áp dụng)" rules={[required]}><Input.TextArea maxLength={4000} rows={2}/></Form.Item>
          <Form.Item name="authority" label="Quyền hạn" rules={[required]}><Input.TextArea maxLength={4000} rows={2}/></Form.Item>
          {save06.isError?<Alert type="error" title="Không lưu được F.06" description={getErrorMessage(save06.error)}/>:null}
          <Button htmlType="submit" type="primary" loading={save06.isPending} disabled={!source.data?.ready||source.isFetching}>Lưu dự thảo F.06</Button>
        </Form></>},
      {key:"f07",label:"F.07 — Đánh giá",children:<>
        <Alert type="info" title="Đánh giá 10 tiêu chí, thang 1–5" description="Mỗi tiêu chí từ 1–2 điểm bắt buộc có biện pháp. Kết quả ghi nhận không thay thế chữ ký của người đánh giá hoặc chỉ đạo QMR." showIcon/>
        <Form form={f07} layout="vertical" initialValues={{assessment_date:dayjs().format("YYYY-MM-DD"),job_title:jobTitle??"",ratings:criteria.map((_,i)=>({criterion:i+1,required_action:""}))}} onFinish={v=>save07.mutate(v)} style={{marginTop:12}}>
          <Form.Item name="assessment_date" label="Ngày đánh giá" rules={[required]}><Input type="date"/></Form.Item>
          <Form.Item name="job_title" label="Vị trí công việc" rules={[required]}><Input maxLength={100}/></Form.Item>
          <Form.Item name="department" label="Bộ phận" rules={[required]}><Input maxLength={100}/></Form.Item>
          {criteria.map((label,i)=><Card key={i} size="small" style={{marginBottom:8}} title={`${i+1}. ${label}`}>
            <Form.Item hidden name={["ratings",i,"criterion"]}><InputNumber/></Form.Item>
            <Form.Item name={["ratings",i,"score"]} label="Điểm" rules={[required]}>
              <Select options={[5,4,3,2,1].map(value=>({value,label:String(value)}))} placeholder="Chọn điểm"/>
            </Form.Item>
            <Form.Item noStyle shouldUpdate={(prev,current)=>prev.ratings?.[i]?.score!==current.ratings?.[i]?.score}>
              {()=>{const score=f07.getFieldValue(["ratings",i,"score"]) as number|undefined;
                return <Form.Item name={["ratings",i,"required_action"]} label="Biện pháp kiểm soát" rules={score!==undefined&&score<=2?[required]:[]}><Input.TextArea rows={2} maxLength={2000}/></Form.Item>;}}
            </Form.Item>
          </Card>)}
          <Form.Item name="conclusion" label="Kết luận" rules={[required]}><Input.TextArea maxLength={4000} rows={3}/></Form.Item>
          {save07.isError?<Alert type="error" title="Không ghi nhận được F.07" description={getErrorMessage(save07.error)}/>:null}
          <Button type="primary" htmlType="submit" loading={save07.isPending}>Ghi nhận F.07</Button>
        </Form></>},
      {key:"f10",label:"F.10 — Bằng chứng",children:<Space orientation="vertical" style={{width:"100%"}}>
        <Alert type="warning" showIcon title="Đối chiếu trước phê duyệt" description="Không tự quyết định phê duyệt. Số tệp không tương đương số cuộc đánh giá; người thẩm xét phải xác minh nội dung bằng chứng."/>
        <Select aria-label="Phạm vi năng lực F.10" style={{width:"100%"}} value={scopeId} onChange={v=>{setScopeId(v);setF10AssessmentOpen(false);setF10UploadOpen(false);}} placeholder="Chọn phạm vi năng lực" options={scopes.map(s=>({value:s.id,label:`${s.standard_code} — IAF ${s.iaf_code} — ${s.competency_role}`}))}/>
        {f10.isError?<Alert type="error" title="Không tải được bằng chứng F.10" description={getErrorMessage(f10.error)}/>:null}
        {f10.data?<><Space wrap>
          <Button disabled={!!exporting||f10.isFetching||!scopeId} onClick={()=>void exportApprovalDraft("f10","docx")}>F.10.02 Word dự thảo</Button>
          <Button disabled={!!exporting||f10.isFetching||!scopeId} onClick={()=>void exportApprovalDraft("f10","pdf")}>F.10.02 PDF dự thảo</Button>
        </Space><Alert type={f10.data.enforced?"info":"warning"} title={f10.data.enforced?"Cổng F.10 đang áp dụng":"Cổng F.10 chưa bật — đang dùng luồng phê duyệt hiện hành"} description={f10.data.reviewed?"Đã thẩm xét phiên bản hồ sơ hiện tại; chưa thay thế quyết định phê duyệt năng lực.":"Cần thẩm xét đúng phiên bản hồ sơ."}/>
          {f10.data.assessment?<Card size="small" title="Đối chiếu 7 nhóm tiêu chí và bản ký">
            <Tag color={f10.data.assessment.valid?"green":"orange"}>{f10.data.assessment.valid?"Đã ghi nhận đối chiếu hiện hành":"Chưa có đối chiếu hợp lệ"}</Tag>
            {f10.data.assessment.criteria.map(c=><p key={c.criterion}>{f10.data?.criterion_labels?.[c.criterion-1]}: <Tag color={c.result==="SATISFIED"?"green":c.result==="NOT_SATISFIED"?"red":"default"}>{c.result==="SATISFIED"?"Đạt":c.result==="NOT_SATISFIED"?"Không đạt":"Không áp dụng"}</Tag> {c.finding}</p>)}
            <Space wrap>
              <Button disabled={!source.data?.qmr_attested||f10.isFetching} onClick={openF10Assessment}>Ghi nhận đối chiếu</Button>
              <Button disabled={!f10.data.assessment.valid||f10.isFetching} onClick={()=>{setF10File(null);setF10UploadOpen(true);}}>Tải F.10.02 đã ký</Button>
              {f10.data.assessment.signed_file?<Button disabled={!f10.data.assessment.signed_file.integrity} onClick={()=>{const file=f10.data?.assessment?.signed_file;if(file)void openDocumentFile({url:`/document-files/${file.id}/download`,filename:file.original_name,mimeType:"application/pdf"}).catch(e=>message.error(getErrorMessage(e)));}}>Xem bản ký</Button>:null}
            </Space>
          </Card>:null}
          {f10Authority.data?.certification_approver&&scopeId&&!f10.data.reviewed?<Button type="primary" disabled={!source.data?.qmr_attested||f10.isFetching||f10.isError||!f10.data.assessment?.valid||!f10.data.assessment.signed_file?.integrity||f10.data.assessment.criteria.some(c=>c.result==="NOT_SATISFIED")} onClick={()=>openDecision(`/p08/personnel/${expertId}/f10-review/${scopeId}`,"Thẩm xét F.10.02 — Phòng Chứng nhận")}>Ghi nhận thẩm xét F.10</Button>:null}
          <Card size="small" title="Điều kiện cần đối chiếu">{f10.data.requirements.map((v,i)=><p key={i}>{v}</p>)}</Card>
          <Card size="small" title="Nhóm hồ sơ">{f10.data.checks.map((check,i)=><p key={i}><Tag color={check.evidence_ids.length?"blue":"orange"}>{check.evidence_ids.length} hồ sơ</Tag> {check.label}</p>)}</Card>
          <Table size="small" rowKey="id" dataSource={f10.data.evidence} pagination={{pageSize:8}} scroll={{x:760}} columns={[
            {title:"Loại",dataIndex:"evidence_type"},{title:"Tên bằng chứng",dataIndex:"title"},{title:"Tham chiếu",dataIndex:"reference_no"},
            {title:"Ngày công",dataIndex:"mandays"},{title:"Điểm",dataIndex:"score"},{title:"Kết quả",dataIndex:"result"}]}/></>:null}
      </Space>},
      {key:"f08",label:"F.08 — Cập nhật năng lực",children:<Space orientation="vertical" style={{width:"100%"}}>
        <Alert type="info" showIcon title="Phiếu cập nhật năng lực nhân sự" description="Trích xuất hồ sơ học vấn, đào tạo đã hoàn thành, kinh nghiệm, phạm vi phê duyệt và ngày công thực tế. Trường chưa có dữ liệu để trống. Bản GHG F.08.02 cần mẫu riêng."/>
        <Space wrap><Button disabled={!!exporting} onClick={()=>void exportF08("docx")}>Word chưa ký</Button><Button type="primary" disabled={!!exporting} onClick={()=>void exportF08("pdf")}>PDF chưa ký</Button></Space>
      </Space>},
      {key:"ghg",label:"Hồ sơ GHG",children:<P08GhgWorkspace expertId={expertId} active={open&&tab==="ghg"}/>},
      {key:"history",label:"Lịch sử",children:<Space orientation="vertical" style={{width:"100%"}}>
        {history.isError?<Alert type="error" title="Không tải được lịch sử P.08" description={getErrorMessage(history.error)}/>:null}
        {history.data?.length?history.data.map(r=><Card key={r.id} size="small" title={r.form_code+" — "+r.reference_date.slice(0,10)} extra={<Tag color={r.acknowledged||r.follow_up_confirmed?"green":"default"}>{r.acknowledged?"Đã xác nhận phân công":r.qmr_approved?"QMR đã duyệt, chờ xác nhận":r.effectiveness_closed?"Đã xác minh hiệu lực":r.follow_up_confirmed?"Đã chỉ đạo, chờ xác minh hiệu lực":r.status==="DRAFT"?"Dự thảo":"Đã ghi nhận"}</Tag>}>
          <Descriptions column={1} size="small"><Descriptions.Item label="Vị trí">{r.payload.job_title}</Descriptions.Item><Descriptions.Item label="Bộ phận">{r.payload.department}</Descriptions.Item>
            {r.payload.main_jobs?<><Descriptions.Item label="Căn cứ">{r.payload.competence_basis}</Descriptions.Item><Descriptions.Item label="Công việc chính">{r.payload.main_jobs}</Descriptions.Item><Descriptions.Item label="Hỗ trợ">{r.payload.supporting_jobs}</Descriptions.Item><Descriptions.Item label="Quyền hạn">{r.payload.authority}</Descriptions.Item></>:null}
            {r.payload.conclusion?<Descriptions.Item label="Kết luận">{r.payload.conclusion}</Descriptions.Item>:null}
            {r.next_review_date?<Descriptions.Item label="Đánh giá lại">{r.next_review_date.slice(0,10)}</Descriptions.Item>:null}</Descriptions>
          {r.payload.management_action_required&&!r.effectiveness_closed?<Alert type="warning" title={r.follow_up_confirmed?"Còn mở: cần xác minh hiệu lực từng biện pháp":"Cần biện pháp và chỉ đạo QMR"}/>:null}
          {r.effectiveness_verification?<Card size="small" title={"Xác minh gần nhất — "+r.effectiveness_verification.verification_date}>
            {r.effectiveness_verification.results.map(x=><p key={x.criterion}><Tag color={x.result==="EFFECTIVE"?"green":"red"}>{x.result==="EFFECTIVE"?"Có hiệu lực":"Chưa hiệu lực"}</Tag> Tiêu chí {x.criterion}: {x.evidence_reference} — {x.verification_note}</p>)}
          </Card>:null}
          <Space wrap style={{marginBlock:8}}>
            <Button disabled={!!exporting} loading={exporting===r.id} onClick={()=>void exportRecord(r,"docx")}>Word chưa ký</Button>
            <Button disabled={!!exporting} onClick={()=>void exportRecord(r,"pdf")}>PDF chưa ký</Button>
            {authority.data?.qmr&&r.form_code==="F.06-P.08"&&!r.qmr_approved?<Button type="primary" disabled={!source.data?.qmr_attested||source.isFetching||source.isError} onClick={()=>openDecision(`/p08/personnel/${expertId}/records/${r.id}/f06-approve`,"Phê duyệt F.06 theo thẩm quyền QMR")}>Duyệt F.06</Button>:null}
            {authority.data?.qmr&&r.form_code==="F.07-P.08"&&r.payload.management_action_required&&!r.follow_up_confirmed?<Button onClick={()=>openDecision(`/p08/personnel/${expertId}/records/${r.id}/f07-follow-up`,"Xác nhận kết quả theo dõi F.07")}>Xác nhận theo dõi</Button>:null}
            {authority.data?.qmr&&r.form_code==="F.07-P.08"&&r.follow_up_confirmed&&!r.effectiveness_closed?<Button type="primary" onClick={()=>openEffectiveness(r)}>Xác minh hiệu lực</Button>:null}
          </Space>
          {r.payload.ratings?<Table rowKey="criterion" size="small" dataSource={r.payload.ratings} pagination={false} scroll={{x:480}}
            columns={[{title:"Tiêu chí",dataIndex:"criterion_label"},{title:"Điểm",dataIndex:"score"},{title:"Biện pháp",dataIndex:"required_action"}]}/>:null}
        </Card>):<Empty description={history.isFetching?"Đang tải":"Chưa có hồ sơ F.06/F.07"}/>}
      </Space>},
    ]}/>
    <Modal open={!!effectiveness} title="Xác minh hiệu lực biện pháp F.07" onCancel={()=>{if(!verifyEffectiveness.isPending)setEffectiveness(null);}}
      onOk={()=>effectivenessForm.submit()} confirmLoading={verifyEffectiveness.isPending} okText="Ghi nhận kết quả">
      <Alert type="info" title="Chỉ đóng khi tất cả tiêu chí điểm 1–2 được xác minh có hiệu lực" description="Nhập tham chiếu bằng chứng thực tế và căn cứ kiểm tra cho từng tiêu chí."/>
      <Form form={effectivenessForm} layout="vertical" onFinish={v=>verifyEffectiveness.mutate(v)} style={{marginTop:12}}>
        <Form.Item name="verification_date" label="Ngày xác minh" rules={[required]}><Input type="date"/></Form.Item>
        {(effectiveness?.payload.ratings??[]).filter(r=>r.score!==undefined&&r.score<=2).map((r,i)=><Card key={r.criterion} size="small" title={r.criterion+". "+(r.criterion_label??"Tiêu chí")} style={{marginBottom:8}}>
          <Typography.Paragraph>{r.required_action}</Typography.Paragraph>
          <Form.Item hidden name={["results",i,"criterion"]}><InputNumber/></Form.Item>
          <Form.Item name={["results",i,"result"]} label="Kết quả" rules={[required]}><Select options={[{value:"EFFECTIVE",label:"Có hiệu lực"},{value:"INEFFECTIVE",label:"Chưa hiệu lực"}]}/></Form.Item>
          <Form.Item name={["results",i,"evidence_reference"]} label="Tham chiếu bằng chứng" rules={[required,{min:5}]}><Input maxLength={1000}/></Form.Item>
          <Form.Item name={["results",i,"verification_note"]} label="Căn cứ xác minh" rules={[required,{min:20}]}><Input.TextArea rows={3} maxLength={4000}/></Form.Item>
        </Card>)}
      </Form>
    </Modal>
    <Modal open={f10AssessmentOpen} title="Đối chiếu năng lực F.10.02" width="min(900px,96vw)" onCancel={()=>{if(!saveF10.isPending)setF10AssessmentOpen(false);}} onOk={()=>f10AssessmentForm.submit()} confirmLoading={saveF10.isPending} okText="Lưu đối chiếu">
      <Alert type="info" title="Không áp dụng phải có căn cứ; mỗi kết luận đạt phải gắn bằng chứng thuộc phạm vi."/>
      <Form form={f10AssessmentForm} layout="vertical" onFinish={v=>saveF10.mutate(v)}>
      {(f10.data?.criterion_labels??[]).map((label,i)=><Card key={i} size="small" title={`${i+1}. ${label}`} style={{marginBlock:8}}>
        <Form.Item hidden name={["criteria",i,"criterion"]}><InputNumber/></Form.Item>
        <Form.Item name={["criteria",i,"result"]} label="Kết quả" rules={[required]}><Select options={[{value:"SATISFIED",label:"Đạt"},{value:"NOT_SATISFIED",label:"Không đạt"},{value:"NOT_APPLICABLE",label:"Không áp dụng"}]}/></Form.Item>
        <Form.Item name={["criteria",i,"evidence_ids"]} label="Bằng chứng"><Select mode="multiple" options={(f10.data?.evidence??[]).map(e=>({value:e.id,label:e.title+(e.reference_no?" — "+e.reference_no:"")}))}/></Form.Item>
        <Form.Item name={["criteria",i,"finding"]} label="Căn cứ đối chiếu" rules={[required,{min:10}]}><Input.TextArea rows={3} maxLength={4000}/></Form.Item>
      </Card>)}
      <Form.List name={["details","technical"]}>{(fields,{add,remove})=><><Typography.Title level={5}>Năng lực kỹ thuật theo phạm vi đề nghị</Typography.Title>{fields.map(({key,name})=><Card key={key} size="small" style={{marginBlock:8}} title={"Năng lực kỹ thuật "+(name+1)} extra={<Button size="small" danger onClick={()=>remove(name)}>Xóa</Button>}>
        <Form.Item name={[name,"finding"]} label="Năng lực thực tế" rules={[required,{min:10}]}><Input.TextArea rows={3} maxLength={4000}/></Form.Item>
        <Form.Item name={[name,"evidence_ids"]} label="Bằng chứng kỹ thuật" rules={[required]}><Select mode="multiple" options={(f10.data?.evidence??[]).map(e=>({value:e.id,label:e.title}))}/></Form.Item>
      </Card>)}<Button onClick={()=>add({finding:"",evidence_ids:[]})}>Thêm năng lực kỹ thuật</Button></>}</Form.List>
      <Form.List name={["details","practice"]}>{(fields,{add,remove})=><><Typography.Title level={5}>Thực tập và chứng kiến</Typography.Title>{fields.map(({key,name})=><Card key={key} size="small" style={{marginBlock:8}} title={"Cuộc đánh giá "+(name+1)} extra={<Button size="small" danger onClick={()=>remove(name)}>Xóa</Button>}>
        <Form.Item name={[name,"kind"]} label="Loại" rules={[required]}><Select options={[{value:"PRACTICE",label:"Thực tập"},{value:"WITNESS",label:"Chứng kiến"}]}/></Form.Item>
        <Form.Item name={[name,"evidence_id"]} label="Bằng chứng (đúng loại)" rules={[required]}><Select options={(f10.data?.evidence??[]).filter(e=>["AUDIT_LOG","WITNESS_ASSESSMENT"].includes(e.evidence_type)).map(e=>({value:e.id,label:e.evidence_type+" — "+e.title}))}/></Form.Item>
        <Form.Item name={[name,"reference"]} label="Mã cuộc đánh giá" rules={[required]}><Input maxLength={150}/></Form.Item>
        <Form.Item name={[name,"performed_date"]} label="Ngày thực hiện" rules={[required]}><Input type="date"/></Form.Item>
        <Form.Item name={[name,"mandays"]} label="Ngày công thực tế" rules={[required]}><InputNumber min={0.01} max={1000} step={0.5}/></Form.Item>
        <Form.Item name={[name,"auditee"]} label="Tổ chức được đánh giá" rules={[required]}><Input maxLength={255}/></Form.Item>
        <Form.Item name={[name,"criteria"]} label="Chuẩn mực" rules={[required]}><Input maxLength={100}/></Form.Item>
        <Form.Item name={[name,"nace_code"]} label="Mã NACE thực tế" rules={[required]}><Input maxLength={30}/></Form.Item>
        <Form.Item name={[name,"team_role"]} label="Vai trò" rules={[required]}><Input maxLength={100}/></Form.Item>
        <Form.Item name={[name,"review_comment"]} label="Nhận xét của người hướng dẫn/chứng kiến" rules={[required]}><Input.TextArea rows={3} maxLength={4000}/></Form.Item>
      </Card>)}<Button onClick={()=>add({kind:"PRACTICE",performed_date:dayjs().format("YYYY-MM-DD")})}>Thêm cuộc đánh giá</Button></>}</Form.List>
      </Form>
    </Modal>
    <Modal open={f10UploadOpen} title="Tải F.10.02 đã ký" onCancel={()=>{if(!uploadF10.isPending)setF10UploadOpen(false);}} onOk={()=>uploadF10.mutate()} confirmLoading={uploadF10.isPending} okButtonProps={{disabled:!f10File}}>
      <Input key={String(f10UploadOpen)} type="file" accept=".pdf,application/pdf" onChange={e=>{const f=e.target.files?.[0];if(f&&(!f.name.toLowerCase().endsWith(".pdf")||f.size>20*1024*1024)){message.error("Chọn PDF tối đa 20 MB.");setF10File(null);}else setF10File(f??null);}}/>
    </Modal>
    <Modal open={!!decision} title={decision?.title} onCancel={()=>{if(!decide.isPending)setDecision(null);}} onOk={()=>decide.mutate()} confirmLoading={decide.isPending} okButtonProps={{disabled:note.trim().length<20}} okText="Ghi nhận">
      <Alert type="warning" title="Chỉ xác nhận sau khi đã đối chiếu hồ sơ thực tế. Không thay chữ ký pháp lý."/>
      <Input.TextArea aria-label="Căn cứ quyết định QMR" value={note} onChange={e=>setNote(e.target.value)} rows={4} maxLength={4000} placeholder="Ghi rõ căn cứ, số hồ sơ, kết quả đối chiếu"/>
    </Modal>
  </Modal>;
}
