"use client";
import {useState} from "react";
import {Alert,App,Button,DatePicker,Modal,Select,Space,Table,Typography} from "antd";
import type {Dayjs} from "dayjs";
import dayjs from "dayjs";
import {useMutation} from "@tanstack/react-query";
import {api,getErrorMessage} from "../lib/api";
import {downloadDocumentFile} from "../lib/document-file-client";
type Row={row_no:number;topic?:string;training_time?:string;provider?:string;full_name:string;job_title?:string;monitoring_content?:string;monitoring_time?:string;monitoring_method?:string};
type Plan={form_code:string;from:string;to:string;unsigned:boolean;rows:Row[]};
export default function P08PlanFormsModal(){
 const {message}=App.useApp();const [open,setOpen]=useState(false);const [form,setForm]=useState<"f03"|"f12">("f03");
 const [from,setFrom]=useState<Dayjs|null>(dayjs().startOf("year"));const [to,setTo]=useState<Dayjs|null>(dayjs().endOf("year"));
 const [exporting,setExporting]=useState(false);
 const preview=useMutation({mutationFn:async()=>{if(!from||!to)throw Error("Chọn kỳ kế hoạch");return (await api.get<Plan>(`/p08/forms/plan/${form}`,{params:{from:from.format("YYYY-MM-DD"),to:to.format("YYYY-MM-DD")}})).data;},
 onError:e=>message.error(getErrorMessage(e))});
 const exportForm=async(format:"docx"|"pdf")=>{
   if(!preview.data||!from||!to)return;
   setExporting(true);
   try{await downloadDocumentFile({url:`/p08/forms/plan/${form}/export?format=${format}&from=${from.format("YYYY-MM-DD")}&to=${to.format("YYYY-MM-DD")}`,filename:preview.data.form_code+"-CHUA-KY."+format,timeoutMs:650000});}
   catch(e){message.error(getErrorMessage(e));}finally{setExporting(false);}
 };
 const columns=form==="f03"?[{title:"TT",dataIndex:"row_no"},{title:"Nội dung đào tạo",dataIndex:"topic"},{title:"Thời gian",dataIndex:"training_time"},{title:"Nơi đào tạo",dataIndex:"provider"},{title:"Người tham dự",dataIndex:"full_name"},{title:"Vị trí",dataIndex:"job_title"}]:
 [{title:"TT",dataIndex:"row_no"},{title:"Nội dung",dataIndex:"monitoring_content"},{title:"Thời gian",dataIndex:"monitoring_time"},{title:"Hình thức",dataIndex:"monitoring_method"},{title:"Nhân sự",dataIndex:"full_name"}];
 return <><Button onClick={()=>setOpen(true)}>Kế hoạch F.03 / F.12</Button><Modal open={open} title="Kế hoạch nhân sự P.08" width="min(1050px,96vw)" onCancel={()=>setOpen(false)}
 footer={<Space wrap><Button onClick={()=>setOpen(false)}>Đóng</Button><Button disabled={!preview.data||preview.isPending||exporting} onClick={()=>void exportForm("docx")}>Word chưa ký</Button><Button type="primary" disabled={!preview.data||preview.isPending||exporting} onClick={()=>void exportForm("pdf")}>PDF chưa ký</Button></Space>}>
 <Alert type="info" showIcon title="Kế hoạch dự thảo" description="Chỉ gồm hồ sơ đang ở trạng thái kế hoạch trong kỳ được chọn; chữ ký người lập và duyệt để trống. Tải lại dữ liệu khi xuất."/>
 <Space wrap style={{marginBlock:12}}>
 <Select aria-label="Biểu mẫu kế hoạch" value={form} disabled={preview.isPending||exporting} onChange={v=>{setForm(v);preview.reset();}} options={[{value:"f03",label:"F.03 — Đào tạo"},{value:"f12",label:"F.12 — Giám sát"}]}/>
 <DatePicker aria-label="Từ ngày" value={from} disabled={preview.isPending||exporting} onChange={v=>{setFrom(v);preview.reset();}} format="DD/MM/YYYY"/>
 <DatePicker aria-label="Đến ngày" value={to} disabled={preview.isPending||exporting} onChange={v=>{setTo(v);preview.reset();}} format="DD/MM/YYYY"/>
 <Button type="primary" loading={preview.isPending} disabled={!from||!to||exporting} onClick={()=>preview.mutate()}>Lấy dữ liệu</Button>
 </Space>
 {preview.data?<><Typography.Paragraph>{preview.data.rows.length} dòng kế hoạch</Typography.Paragraph><Table size="small" rowKey="row_no" columns={columns} dataSource={preview.data.rows} pagination={{pageSize:10}} scroll={{x:800}}/></>:null}
 </Modal></>;
}
