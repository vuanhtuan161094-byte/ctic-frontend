"use client";
import {useState} from "react";
import {Alert,App,Button,Card,Descriptions,Empty,Form,Input,InputNumber,Modal,Select,Space,Tag,Typography} from "antd";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {api,getErrorMessage} from "../lib/api";
import {downloadDocumentFile,openDocumentFile} from "../lib/document-file-client";
import dayjs from "dayjs";
type Role="VERIFIER"|"TEAM_LEADER"|"INDEPENDENT_REVIEWER";
type Criterion={key:string;reference:string;finding:string};
type Project={kind:"INVENTORY"|"VERIFICATION";reference:string;organization:string;performed_date:string;criteria:string;sector:string;team_role:string;mandays?:number};
type Values={sector:string;standard_code:string;qualification_role:Role;criteria:Criterion[];projects:Project[]};
type CaseFile={id:string;document_type:string;original_name:string;integrity:boolean;uploaded_by:string|null};
type GhgCase={id:string;sector:string;standard_code:string;qualification_role:Role;status:string;effective:boolean;created_at:string;approval_date:string|null;payload:{criteria:Criterion[];projects:Project[]};files:CaseFile[]};
type Decision="APPROVE"|"REJECT"|"SUSPEND";
const roles:Record<Role,string>={VERIFIER:"Thẩm tra viên",TEAM_LEADER:"Trưởng đoàn",INDEPENDENT_REVIEWER:"Người thẩm xét độc lập"};
const labels:Record<string,string>={degree:"Trình độ đại học",work_experience_2y:"Kinh nghiệm làm việc tối thiểu 2 năm",inventory_training:"Đào tạo kiểm kê ISO 14064-1",verification_training:"Đào tạo thẩm tra ISO 14064-3",standards_knowledge:"Kiến thức ISO/IEC 17029, ISO 14065, ISO 14064-3",legal_knowledge:"Kiến thức pháp lý",project_experience:"Kinh nghiệm dự án kiểm kê và thẩm tra",sector_ssr_quantification:"SSR và phương pháp định lượng lĩnh vực",strategic_risk:"Phân tích chiến lược và rủi ro",evidence_plan:"Kế hoạch thu thập bằng chứng",team_management:"Quản lý đoàn",prior_team_leader:"Phê duyệt trưởng đoàn"};
const required={required:true,message:"Bắt buộc"};
export default function P08GhgWorkspace({expertId,active}:{expertId:string;active:boolean}){
 const {message}=App.useApp();const qc=useQueryClient();const key=["p08","ghg",expertId];
 const [form]=Form.useForm<Values>();const [draft,setDraft]=useState(false);const [role,setRole]=useState<Role>("VERIFIER");
 const [upload,setUpload]=useState<{id:string;type:"p08_ghg_evidence"|"p08_ghg_f10_signed"}|null>(null);
 const [file,setFile]=useState<File|null>(null);
 const [decision,setDecision]=useState<{id:string;action:Decision}|null>(null);const [note,setNote]=useState("");const [exporting,setExporting]=useState(false);
 const criteria=useQuery({queryKey:["p08","ghg-criteria"],enabled:active,queryFn:async()=>(await api.get<Record<Role,string[]>>("/p08/ghg/criteria")).data});
 const authority=useQuery({queryKey:["p08","f10-authority"],enabled:active,queryFn:async()=>(await api.get<{certification_approver:boolean}>("/p08/personnel/f10-authority")).data});
 const query=useQuery({queryKey:key,enabled:active,queryFn:async()=>(await api.get<GhgCase[]>(`/p08/ghg/${expertId}`)).data});
 const refresh=()=>qc.invalidateQueries({queryKey:key});
 const create=useMutation({mutationFn:(v:Values)=>api.post(`/p08/ghg/${expertId}`,v),onSuccess:async()=>{setDraft(false);form.resetFields();await refresh();message.success("Đã lưu dự thảo hồ sơ GHG.");},onError:e=>message.error(getErrorMessage(e))});
 const send=useMutation({mutationFn:async()=>{if(!upload||!file)throw Error("Chưa chọn PDF");const data=new FormData();data.append("file",file);data.append("entity_type","p08_ghg_case");data.append("entity_id",upload.id);data.append("document_type",upload.type);data.append("file_kind",upload.type==="p08_ghg_evidence"?"attachment":"signed_scan");return api.post("/document-files/upload",data);},onSuccess:async()=>{setUpload(null);setFile(null);await refresh();message.success("Đã lưu phiên bản hồ sơ.");},onError:e=>message.error(getErrorMessage(e))});
 const decide=useMutation({mutationFn:async()=>{if(!decision||note.trim().length<20)throw Error("Thiếu căn cứ");return api.post(`/p08/ghg/${expertId}/${decision.id}/decision`,{action:decision.action,note:note.trim()});},onSuccess:async()=>{setDecision(null);setNote("");await refresh();message.success("Đã ghi nhận quyết định GHG.");},onError:e=>message.error(getErrorMessage(e))});
 const chooseRole=(value:Role)=>{setRole(value);form.setFieldValue("qualification_role",value);form.setFieldValue("criteria",(criteria.data?.[value]??[]).map(key=>({key,reference:"",finding:""})));};
 const openDraft=()=>{form.resetFields();chooseRole("VERIFIER");form.setFieldsValue({standard_code:"ISO 14064-3",projects:[{kind:"INVENTORY",performed_date:dayjs().format("YYYY-MM-DD")},{kind:"VERIFICATION",performed_date:dayjs().format("YYYY-MM-DD")}]});setDraft(true);};
 const exportForm=async(caseId:string|null,format:"docx"|"pdf")=>{setExporting(true);try{await downloadDocumentFile({url:caseId?`/p08/forms/f10-ghg/${expertId}/${caseId}/export?format=${format}`:`/p08/forms/f08-ghg/${expertId}/export?format=${format}`,filename:(caseId?"F.10.03":"F.08.02")+"-P.08-CHUA-KY."+format,timeoutMs:650000});}catch(e){message.error(getErrorMessage(e));}finally{setExporting(false);}};
 return <Space orientation="vertical" style={{width:"100%"}}>
  <Alert showIcon type="info" title="Năng lực GHG theo lĩnh vực" description="Lập hồ sơ riêng, đối chiếu P.08 mục 4.3.1, tải bằng chứng PDF và F.10.03 đã ký. Phê duyệt độc lập theo thẩm quyền; không sử dụng IAF/NACE."/>
  <Space wrap><Button type="primary" disabled={!criteria.data||criteria.isError} onClick={openDraft}>Lập hồ sơ GHG</Button><Button disabled={exporting} onClick={()=>void exportForm(null,"docx")}>F.08.02 Word</Button><Button disabled={exporting} onClick={()=>void exportForm(null,"pdf")}>F.08.02 PDF</Button></Space>
  {query.isError?<Alert type="error" title="Không tải được hồ sơ" description={getErrorMessage(query.error)} action={<Button onClick={()=>void query.refetch()}>Thử lại</Button>}/>:null}
  {query.isFetching?<Typography.Text type="secondary">Đang tải hồ sơ…</Typography.Text>:null}
  {query.data?.length?query.data.map(r=><Card key={r.id} size="small" title={roles[r.qualification_role]+" — "+r.sector} extra={<Tag color={r.effective?"green":r.status==="APPROVED"?"red":"default"}>{r.effective?"Có hiệu lực":r.status==="APPROVED"?"Không đủ điều kiện hiện hành":r.status==="DRAFT"?"Dự thảo":r.status==="SUSPENDED"?"Đình chỉ":"Không duyệt"}</Tag>}>
   <Descriptions size="small" column={1}><Descriptions.Item label="Chuẩn mực">{r.standard_code}</Descriptions.Item><Descriptions.Item label="Mã hồ sơ">{r.id}</Descriptions.Item><Descriptions.Item label="Ngày quyết định">{r.approval_date?.slice(0,10)??"—"}</Descriptions.Item></Descriptions>
   {(r.payload.criteria??[]).map(c=><p key={c.key}><strong>{labels[c.key]??c.key}</strong> — {c.finding} ({c.reference})</p>)}
   {(r.payload.projects??[]).map((p,i)=><p key={i}>{p.kind==="INVENTORY"?"Kiểm kê":"Thẩm tra"}: {p.reference} — {p.organization}, {p.performed_date}, {p.sector}</p>)}
   {r.files.map(f=><Space key={f.id} wrap><Tag color={f.integrity?"green":"red"}>{f.integrity?"Toàn vẹn":"Không toàn vẹn"}</Tag><Button size="small" disabled={!f.integrity} onClick={()=>void openDocumentFile({url:`/document-files/${f.id}/download`,filename:f.original_name,mimeType:"application/pdf"}).catch(e=>message.error(getErrorMessage(e)))}>{f.original_name}</Button></Space>)}
   <Space wrap style={{marginTop:8}}>
    <Button disabled={exporting} onClick={()=>void exportForm(r.id,"docx")}>F.10.03 Word</Button><Button disabled={exporting} onClick={()=>void exportForm(r.id,"pdf")}>F.10.03 PDF</Button>
    {r.status==="DRAFT"?<><Button onClick={()=>{setFile(null);setUpload({id:r.id,type:"p08_ghg_evidence"});}}>Tải bằng chứng PDF</Button><Button onClick={()=>{setFile(null);setUpload({id:r.id,type:"p08_ghg_f10_signed"});}}>Tải F.10.03 đã ký</Button></>:null}
    {authority.data?.certification_approver&&r.status==="DRAFT"?<><Button type="primary" disabled={r.files.length!==2||!r.files.every(f=>f.integrity)} onClick={()=>{setNote("");setDecision({id:r.id,action:"APPROVE"});}}>Phê duyệt</Button><Button danger onClick={()=>{setNote("");setDecision({id:r.id,action:"REJECT"});}}>Không duyệt</Button></>:null}
    {authority.data?.certification_approver&&r.status==="APPROVED"?<Button danger onClick={()=>{setNote("");setDecision({id:r.id,action:"SUSPEND"});}}>Đình chỉ</Button>:null}
   </Space>
  </Card>):!query.isFetching&&!query.isError?<Empty description="Chưa có hồ sơ năng lực GHG"/>:null}
  <Modal title="Lập hồ sơ năng lực GHG" open={draft} width="min(960px,96vw)" onCancel={()=>{if(!create.isPending)setDraft(false);}} onOk={()=>form.submit()} confirmLoading={create.isPending} okText="Lưu dự thảo">
   <Form form={form} layout="vertical" onFinish={v=>create.mutate(v)}>
    <Form.Item name="sector" label="Lĩnh vực thẩm tra do CTIC xác định" rules={[required]}><Input maxLength={200}/></Form.Item>
    <Form.Item name="standard_code" label="Chuẩn mực" rules={[required]}><Input maxLength={100}/></Form.Item>
    <Form.Item name="qualification_role" label="Vai trò đề nghị" rules={[required]}><Select value={role} onChange={chooseRole} options={Object.entries(roles).map(([value,label])=>({value,label}))}/></Form.Item>
    <Alert type="warning" title="Chỉ ghi căn cứ có thể kiểm tra; dự thảo không cấp thẩm quyền."/>
    {(criteria.data?.[role]??[]).map((k,i)=><Card size="small" key={k} title={labels[k]??k} style={{marginBlock:8}}>
     <Form.Item hidden name={["criteria",i,"key"]}><Input/></Form.Item>
     <Form.Item name={["criteria",i,"reference"]} label="Tham chiếu bằng chứng" rules={[required,{min:5}]}><Input maxLength={1000}/></Form.Item>
     <Form.Item name={["criteria",i,"finding"]} label="Kết quả đối chiếu" rules={[required,{min:10}]}><Input.TextArea rows={2} maxLength={4000}/></Form.Item>
    </Card>)}
    <Form.List name="projects">{(fields,{add,remove})=><><Typography.Title level={5}>Dự án thực tế</Typography.Title>{fields.map(({key,name})=><Card key={key} size="small" title={"Dự án "+(name+1)} extra={<Button size="small" danger onClick={()=>remove(name)}>Xóa</Button>}>
     <Form.Item name={[name,"kind"]} label="Loại dự án" rules={[required]}><Select options={[{value:"INVENTORY",label:"Kiểm kê"},{value:"VERIFICATION",label:"Thẩm tra"}]}/></Form.Item>
     <Form.Item name={[name,"reference"]} label="Mã / tham chiếu" rules={[required]}><Input maxLength={100}/></Form.Item>
     <Form.Item name={[name,"organization"]} label="Tổ chức" rules={[required]}><Input maxLength={200}/></Form.Item>
     <Form.Item name={[name,"performed_date"]} label="Ngày thực hiện" rules={[required]}><Input type="date"/></Form.Item>
     <Form.Item name={[name,"criteria"]} label="Chuẩn mực dự án" rules={[required]}><Input maxLength={100}/></Form.Item>
     <Form.Item name={[name,"sector"]} label="Lĩnh vực" rules={[required]}><Input maxLength={200}/></Form.Item>
     <Form.Item name={[name,"team_role"]} label="Vai trò thực tế" rules={[required]}><Input maxLength={100}/></Form.Item>
     <Form.Item name={[name,"mandays"]} label="Ngày công thực tế (nếu có)"><InputNumber min={0.01} max={1000} step={0.5}/></Form.Item>
    </Card>)}<Button onClick={()=>add({kind:"VERIFICATION",performed_date:dayjs().format("YYYY-MM-DD")})}>Thêm dự án</Button></>}</Form.List>
   </Form>
  </Modal>
  <Modal title={upload?.type==="p08_ghg_evidence"?"Tải bộ bằng chứng":"Tải F.10.03 đã ký"} open={!!upload} onCancel={()=>{if(!send.isPending)setUpload(null);}} onOk={()=>send.mutate()} confirmLoading={send.isPending} okButtonProps={{disabled:!file}}>
   <Input type="file" accept=".pdf,application/pdf" key={upload?.id+String(upload?.type)} onChange={e=>{const f=e.target.files?.[0];if(f&&(!f.name.toLowerCase().endsWith(".pdf")||f.size>20*1024*1024)){message.error("Chọn PDF tối đa 20 MB");setFile(null);}else setFile(f??null);}}/>
  </Modal>
  <Modal title="Quyết định hồ sơ GHG" open={!!decision} onCancel={()=>{if(!decide.isPending)setDecision(null);}} onOk={()=>decide.mutate()} confirmLoading={decide.isPending} okButtonProps={{disabled:note.trim().length<20}}>
   <Alert type="warning" title="Đối chiếu đầy đủ bằng chứng, chữ ký và phạm vi đề nghị trước khi quyết định."/>
   <Input.TextArea rows={4} value={note} onChange={e=>setNote(e.target.value)} maxLength={4000} placeholder="Căn cứ và nội dung quyết định" aria-label="Căn cứ quyết định GHG"/>
  </Modal>
 </Space>;
}
