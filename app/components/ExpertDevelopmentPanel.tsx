"use client";

import {
  AuditOutlined,
  BookOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  FileSearchOutlined,
  PlusOutlined,
  StopOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { saveRecords } from "../lib/record-workbook";
import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import { documentRequestFromFile, openDocumentFile, downloadDocumentFile } from "../lib/document-file-client";
import { ResponsiveCardList, type ResponsiveCardItem } from "./design-system";

const { Text } = Typography;

type Attachment = {
  id: string;
  original_name: string;
  mime_type?: string | null;
  download_url?: string | null;
};

type CompetencyOption = {
  id: string;
  management_system: string;
  standard_code: string;
  competency_role: string;
  iaf_code: string;
  nace_code?: string | null;
  approval_status: string;
};

type TrainingRecord = {
  id: string;
  training_type: string;
  title: string;
  provider?: string | null;
  delivery_mode?: string | null;
  management_system?: string | null;
  standard_code?: string | null;
  start_date: string;
  end_date?: string | null;
  duration_hours?: number | string | null;
  status: string;
  completion_result?: string | null;
  certificate_number?: string | null;
  note?: string | null;
  effectiveness_method?: string | null;
  effectiveness_score?: number | string | null;
  effectiveness_result?: string | null;
  effectiveness_comment?: string | null;
  evaluated_at?: string | null;
  competency?: CompetencyOption | null;
  evaluator?: { full_name?: string | null; username?: string | null } | null;
  attachments: Attachment[];
};

type WitnessItem = {
  id?: string;
  criterion_code: string;
  criterion_label: string;
  rating: string;
  comment?: string | null;
};

type MonitoringRecord = {
  id: string;
  monitoring_method: string;
  monitoring_content: string;
  plan_type: string;
  planned_date: string;
  due_date?: string | null;
  management_system?: string | null;
  standard_code?: string | null;
  status: string;
  performed_date?: string | null;
  result?: string | null;
  score?: number | string | null;
  summary?: string | null;
  finding?: string | null;
  required_action?: string | null;
  next_monitoring_date?: string | null;
  competency?: CompetencyOption | null;
  audit_plan?: {
    id: string;
    plan_code?: string | null;
    audit_type?: string | null;
    planned_start_date?: string | null;
    planned_end_date?: string | null;
  } | null;
  assessor?: { full_name?: string | null; username?: string | null } | null;
  witness_items: WitnessItem[];
  attachments: Attachment[];
};

type DevelopmentResponse = {
  expert: {
    id: string;
    full_name: string;
    employee_code?: string | null;
    profile_status: string;
  };
  competencies: CompetencyOption[];
  trainings: TrainingRecord[];
  monitoring: MonitoringRecord[];
  audit_plan_options: Array<{
    id: string;
    plan_code?: string | null;
    audit_type?: string | null;
    planned_start_date?: string | null;
    planned_end_date?: string | null;
    team_role?: string | null;
  }>;
  governance: {
    training: {
      planned: number;
      completed: number;
      effectiveness_pending: number;
      unsatisfactory: number;
    };
    monitoring: {
      planned: number;
      overdue: number;
      unsatisfactory: number;
      improvement_required: number;
    };
    witness: {
      applicable: boolean;
      last_witness_date?: string | null;
      due_date?: string | null;
      status: string;
      frequency_years: number;
    };
    current_cycle_coverage: {
      audit_report_review_12m: boolean;
      customer_or_market_feedback_12m: boolean;
      witness_current: boolean;
      documented_follow_up_complete: boolean;
      ems_auditor: boolean;
      ems_required_methods_met: boolean;
    };
    management_action_required: boolean;
  };
};

interface ExpertDevelopmentPanelProps {
  expertId: string;
  canManage: boolean;
}

interface TrainingFormValues {
  training_type: string;
  title: string;
  provider?: string;
  delivery_mode?: string;
  competency_id?: string;
  start_date: Dayjs;
  end_date?: Dayjs;
  duration_hours?: number;
  status: string;
  completion_result?: string;
  certificate_number?: string;
  note?: string;
}

interface TrainingEvaluationValues {
  method: string;
  result: string;
  score?: number;
  comment?: string;
}

interface MonitoringFormValues {
  monitoring_method: string;
  monitoring_content: string;
  plan_type: string;
  planned_date: Dayjs;
  due_date?: Dayjs;
  competency_id?: string;
  audit_plan_id?: string;
}

interface MonitoringCompleteValues {
  performed_date: Dayjs;
  result: string;
  score?: number;
  summary?: string;
  finding?: string;
  required_action?: string;
  next_monitoring_date?: Dayjs;
}

const WITNESS_CRITERIA = [
  { code: "PLANNING", label: "Hoạch định, chuẩn bị đánh giá" },
  { code: "OPENING_MEETING", label: "Họp khai mạc" },
  { code: "INTRODUCTION", label: "Giới thiệu" },
  { code: "SCOPE_OBJECTIVES", label: "Phạm vi, mục tiêu đánh giá" },
  { code: "AUDIT_PLAN", label: "Kế hoạch đánh giá" },
  { code: "METHODOLOGY", label: "Phương pháp đánh giá" },
  { code: "COMMUNICATION", label: "Xác nhận kênh trao đổi thông tin" },
  { code: "CONFIDENTIALITY", label: "Cam kết bảo mật" },
  { code: "SAFETY", label: "Xác nhận yêu cầu an toàn lao động" },
  { code: "RESOURCES", label: "Xác nhận nguồn lực và phương tiện cần thiết" },
  { code: "CLOSING_ARRANGEMENT", label: "Thời gian, địa điểm họp kết thúc" },
  { code: "QUESTIONS", label: "Hỏi và đáp" },
  { code: "PLAN_COMPLIANCE", label: "Tuân thủ kế hoạch đánh giá" },
  { code: "OBJECTIVITY", label: "Khách quan, không áp đặt" },
  { code: "QUESTIONING", label: "Cách hỏi, kiểm tra chéo, độ sâu và kiên trì" },
  { code: "OBJECTIVE_EVIDENCE", label: "Kết luận dựa trên bằng chứng khách quan" },
  { code: "ETHICS", label: "Nguyên tắc nghề nghiệp" },
  { code: "TEAM_COMMENTS", label: "Họp nội bộ: thu thập ý kiến" },
  { code: "FINDINGS", label: "Họp nội bộ: tổng hợp phát hiện" },
  { code: "NCR_CLASSIFICATION", label: "Thống nhất mức độ không phù hợp" },
  { code: "SCOPE_COVERAGE", label: "Đảm bảo đánh giá đầy đủ phạm vi" },
  { code: "CLOSING_FINDINGS", label: "Họp kết thúc: trình bày và giải thích phát hiện" },
  { code: "SYSTEM_EFFECTIVENESS", label: "Đánh giá hiệu lực hệ thống trong đáp ứng mục tiêu" },
  { code: "PROCEDURE_COMPLIANCE", label: "Tuân thủ các thủ tục đánh giá" },
  { code: "ORAL_REPORTING", label: "Báo cáo rõ ràng, chính xác bằng lời" },
  { code: "WRITTEN_REPORTING", label: "Báo cáo rõ ràng, chính xác bằng văn bản" },
  { code: "TEAM_RELATIONSHIP", label: "Quan hệ với thành viên khác trong đoàn" },
  { code: "CLIENT_RELATIONSHIP", label: "Quan hệ với khách hàng" },
  { code: "OPEN_MINDED", label: "Biết lắng nghe" },
  { code: "MATURITY", label: "Chín chắn" },
  { code: "COMPLEX_OPERATIONS", label: "Khả năng nắm bắt các vấn đề phức tạp" },
  { code: "STANDARD_INTERPRETATION", label: "Mức độ bao quát và hiểu các yêu cầu của tiêu chuẩn" },
] as const;

function formatDate(value?: string | null) {
  return value ? dayjs(value).format("DD/MM/YYYY") : "—";
}

export default function ExpertDevelopmentPanel({ expertId, canManage }: ExpertDevelopmentPanelProps) {
  const { message, modal } = App.useApp();
  const { t } = useLanguage();
  const trainingTypeLabels: Record<string, string> = {
    INTERNAL: t("Đào tạo nội bộ"),
    EXTERNAL: t("Đào tạo bên ngoài"),
    AUDITOR_COURSE: t("Khóa chuyên gia đánh giá"),
    SPECIALIZED: t("Đào tạo chuyên môn"),
    WITNESS_PRACTICE: t("Thực tập / chứng kiến"),
    OTHER: t("Khác"),
  };

  const monitoringMethodLabels: Record<string, string> = {
    WITNESS: t("Đánh giá chứng kiến"),
    AUDIT_REPORT_REVIEW: t("Xem xét báo cáo đánh giá"),
    CUSTOMER_FEEDBACK: t("Phản hồi khách hàng"),
    MARKET_FEEDBACK: t("Phản hồi thị trường"),
    INTERVIEW: t("Phỏng vấn trực tiếp"),
    THEORY_TEST: t("Kiểm tra lý thuyết"),
    SITUATION_TEST: t("Xử lý tình huống"),
    OTHER: t("Khác"),
  };

  const resultLabels: Record<string, string> = {
    SATISFACTORY: t("Đạt"),
    IMPROVEMENT_REQUIRED: t("Cần cải tiến"),
    UNSATISFACTORY: t("Không đạt"),
  };

  const effectivenessMethodLabels: Record<string, string> = {
    PRESENTATION: t("Trình bày lại nội dung"),
    INTERVIEW: t("Phỏng vấn trực tiếp"),
    TEST: t("Làm bài kiểm tra"),
    OBSERVATION: t("Quan sát thực hiện đánh giá"),
    OTHER: t("Khác"),
  };

  function statusTag(status?: string | null) {
    const normalized = (status ?? "").toUpperCase();
    if (normalized === "COMPLETED") return <Tag color="green">{t("Hoàn thành")}</Tag>;
    if (normalized === "CANCELLED") return <Tag color="default">{t("Đã hủy")}</Tag>;
    return <Tag color="blue">{t("Kế hoạch")}</Tag>;
  }

  function resultTag(result?: string | null) {
    const normalized = (result ?? "").toUpperCase();
    if (!normalized) return <Tag>{t("Chưa đánh giá")}</Tag>;
    if (normalized === "SATISFACTORY") return <Tag color="green">{t("Đạt")}</Tag>;
    if (normalized === "IMPROVEMENT_REQUIRED") return <Tag color="gold">{t("Cần cải tiến")}</Tag>;
    return <Tag color="red">{t("Không đạt")}</Tag>;
  }

  function witnessStatusTag(status: string) {
    if (status === "NOT_APPLICABLE") return <Tag>{t("Không áp dụng")}</Tag>;
    if (status === "CURRENT") return <Tag color="green">{t("Chu kỳ witness còn hiệu lực")}</Tag>;
    if (status === "DUE_90_DAYS") return <Tag color="gold">{t("Witness đến hạn trong 90 ngày")}</Tag>;
    return <Tag color="red">{t("Witness quá hạn")}</Tag>;
  }


  const queryClient = useQueryClient();
  const [trainingForm] = Form.useForm<TrainingFormValues>();
  const [trainingEvaluationForm] = Form.useForm<TrainingEvaluationValues>();
  const [monitoringForm] = Form.useForm<MonitoringFormValues>();
  const [monitoringCompleteForm] = Form.useForm<MonitoringCompleteValues>();
  const [cancelForm] = Form.useForm<{ reason: string }>();

  const [trainingModalOpen, setTrainingModalOpen] = useState(false);
  const [trainingFile, setTrainingFile] = useState<File | null>(null);
  const [trainingEvaluationId, setTrainingEvaluationId] = useState<string | null>(null);
  const [monitoringModalOpen, setMonitoringModalOpen] = useState(false);
  const [monitoringFile, setMonitoringFile] = useState<File | null>(null);
  const [monitoringCompleteId, setMonitoringCompleteId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ type: "training" | "monitoring"; id: string } | null>(null);
  const [witnessValues, setWitnessValues] = useState<Record<string, { rating?: string; comment?: string }>>({});
  const [mobilePage, setMobilePage] = useState<{ tab: string; page: number }>({ tab: "training", page: 1 });
  const [activeDevelopmentTab, setActiveDevelopmentTab] = useState("training");

  const developmentQuery = useQuery({
    queryKey: ["experts", "development", expertId],
    queryFn: async () => (await api.get<DevelopmentResponse>(`/experts/${expertId}/development`)).data,
    enabled: Boolean(expertId),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["experts", "development", expertId] }),
      queryClient.invalidateQueries({ queryKey: ["experts", "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["experts", "detail", expertId] }),
    ]);
  };

  const uploadAttachment = async (
    entityType: string,
    entityId: string,
    documentType: string,
    file: File | null,
    note: string,
  ) => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("entity_type", entityType);
    formData.append("entity_id", entityId);
    formData.append("document_type", documentType);
    formData.append("file_kind", "attachment");
    formData.append("note", note);
    await api.post("/document-files/upload", formData);
  };

  type PendingEvidence = { type: string; id: string; kind: string; file: File; note: string; expert: string };
  const [pendingFiles, setPendingFiles] = useState<PendingEvidence[]>([]);
  const attachSaved = async (type: string, id: string, kind: string, file: File | null, note: string) => {
    if (!file) return;
    try {
      await uploadAttachment(type, id, kind, file, note);
    } catch {
      // The record exists. Retrying must not post the plan a second time.
      setPendingFiles(prev => [...prev, { type, id, kind, file, note, expert: expertId }]);
    }
  };
  const retryFile = useMutation({
    mutationFn: ({ type, id, kind, file, note }: PendingEvidence) => uploadAttachment(type, id, kind, file, note),
    onSuccess: async (_, item) => {
      setPendingFiles(prev => prev.filter(entry => entry !== item));
      message.success(t("Đã tải minh chứng"));
      await refresh();
    },
    onError: error => message.error(getErrorMessage(error)),
  });
  const completeTraining = useMutation({
    mutationFn: (id: string) => api.post(`/experts/${expertId}/trainings/${id}/complete`),
    onSuccess: async () => {
      message.success(t("Đã hoàn thành, chờ đánh giá hiệu quả"));
      await refresh();
    },
    onError: error => { message.error(getErrorMessage(error)); void refresh(); },
  });

  const createTrainingMutation = useMutation({
    mutationFn: async (values: TrainingFormValues) => {
      const competency = developmentQuery.data?.competencies.find((item) => item.id === values.competency_id);
      const record = (
        await api.post<TrainingRecord>(`/experts/${expertId}/trainings`, {
          training_type: values.training_type,
          title: values.title,
          provider: values.provider,
          delivery_mode: values.delivery_mode,
          competency_id: values.competency_id,
          management_system: competency?.management_system,
          standard_code: competency?.standard_code,
          start_date: values.start_date.format("YYYY-MM-DD"),
          end_date: values.end_date?.format("YYYY-MM-DD"),
          duration_hours: values.duration_hours,
          status: values.status,
          completion_result: values.completion_result,
          certificate_number: values.certificate_number,
          note: values.note,
        })
      ).data;
      await attachSaved(
        "expert_training_record",
        record.id,
        "training_evidence",
        trainingFile,
        values.title,
      );
      return record;
    },
    onSuccess: async () => {
      message.success(t("Đã lưu hồ sơ đào tạo chuyên gia"));
      setTrainingModalOpen(false);
      setTrainingFile(null);
      trainingForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const evaluateTrainingMutation = useMutation({
    mutationFn: async (values: TrainingEvaluationValues) => {
      if (!trainingEvaluationId) throw new Error(t("Chưa chọn hồ sơ đào tạo"));
      return (
        await api.post(`/experts/${expertId}/trainings/${trainingEvaluationId}/evaluate`, values)
      ).data;
    },
    onSuccess: async () => {
      message.success(t("Đã ghi nhận đánh giá hiệu quả sau đào tạo"));
      setTrainingEvaluationId(null);
      trainingEvaluationForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const createMonitoringMutation = useMutation({
    mutationFn: async (values: MonitoringFormValues) => {
      const competency = developmentQuery.data?.competencies.find((item) => item.id === values.competency_id);
      const record = (
        await api.post<MonitoringRecord>(`/experts/${expertId}/monitoring`, {
          monitoring_method: values.monitoring_method,
          monitoring_content: values.monitoring_content,
          plan_type: values.plan_type,
          planned_date: values.planned_date.format("YYYY-MM-DD"),
          due_date: values.due_date?.format("YYYY-MM-DD"),
          competency_id: values.competency_id,
          management_system: competency?.management_system,
          standard_code: competency?.standard_code,
          audit_plan_id: values.audit_plan_id,
        })
      ).data;
      await attachSaved(
        "expert_monitoring_record",
        record.id,
        "monitoring_evidence",
        monitoringFile,
        values.monitoring_content,
      );
      return record;
    },
    onSuccess: async () => {
      message.success(t("Đã lập kế hoạch giám sát năng lực F.12"));
      setMonitoringModalOpen(false);
      setMonitoringFile(null);
      monitoringForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const completeMonitoringMutation = useMutation({
    mutationFn: async (values: MonitoringCompleteValues) => {
      if (!monitoringCompleteId) throw new Error(t("Chưa chọn hồ sơ giám sát"));
      const record = developmentQuery.data?.monitoring.find((item) => item.id === monitoringCompleteId);
      if (!record) throw new Error(t("Không tìm thấy hồ sơ giám sát"));
      let witness_items: Array<{ criterion_code: string; criterion_label: string; rating: string; comment?: string }> | undefined;
      if (record.monitoring_method === "WITNESS") {
        const missing = WITNESS_CRITERIA.filter((item) => !witnessValues[item.code]?.rating);
        if (missing.length > 0) {
          throw new Error(t("Chấm đủ tiêu chí F.09 trước khi hoàn tất"));
        }
        witness_items = WITNESS_CRITERIA.map((item) => ({
          criterion_code: item.code,
          criterion_label: item.label,
          rating: witnessValues[item.code]?.rating || "N",
          comment: witnessValues[item.code]?.comment,
        }));
      }
      return (
        await api.post(`/experts/${expertId}/monitoring/${monitoringCompleteId}/complete`, {
          performed_date: values.performed_date.format("YYYY-MM-DD"),
          result: values.result,
          score: values.score,
          summary: values.summary,
          finding: values.finding,
          required_action: values.required_action,
          next_monitoring_date: values.next_monitoring_date?.format("YYYY-MM-DD"),
          witness_items,
        })
      ).data;
    },
    onSuccess: async () => {
      message.success(t("Đã hoàn tất giám sát năng lực"));
      setMonitoringCompleteId(null);
      setWitnessValues({});
      monitoringCompleteForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: async (values: { reason: string }) => {
      if (!cancelTarget) throw new Error(t("Chưa chọn hồ sơ cần hủy"));
      const suffix = cancelTarget.type === "training"
        ? `trainings/${cancelTarget.id}/cancel`
        : `monitoring/${cancelTarget.id}/cancel`;
      return (await api.post(`/experts/${expertId}/${suffix}`, values)).data;
    },
    onSuccess: async () => {
      message.success(t("Đã hủy kế hoạch và giữ nguyên lịch sử"));
      setCancelTarget(null);
      cancelForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const competencyOptions = useMemo(
    () => (developmentQuery.data?.competencies ?? []).map((item) => ({
      value: item.id,
      label: `${item.management_system} · ${item.standard_code} · ${item.competency_role} · IAF ${item.iaf_code}${item.nace_code ? ` / NACE ${item.nace_code}` : ""}`,
    })),
    [developmentQuery.data?.competencies],
  );

  const auditPlanOptions = useMemo(
    () => (developmentQuery.data?.audit_plan_options ?? []).map((item) => ({
      value: item.id,
      label: `${item.plan_code || item.id} · ${item.audit_type || "Audit"} · ${formatDate(item.planned_start_date)}`,
    })),
    [developmentQuery.data?.audit_plan_options],
  );

  const openAttachment = async (file: Attachment) => {
    try {
      await openDocumentFile({
        ...documentRequestFromFile(file),
        title: file.original_name,
      });
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };

  const attachmentButtons = (attachments: Attachment[]) => attachments.length ? (
    <Space direction="vertical" size={2}>
      {attachments.map((file) => (
        <Button key={file.id} icon={<EyeOutlined />} onClick={() => void openAttachment(file)} size="small" type="link">
          {file.original_name}
        </Button>
      ))}
    </Space>
  ) : <Text type="secondary">—</Text>;

  const [exportingTraining,setExportingTraining]=useState<string|null>(null);
  const exportF05=async(row:TrainingRecord,format:"docx"|"pdf")=>{
    setExportingTraining(row.id);
    try{await downloadDocumentFile({url:`/p08/forms/f05/${expertId}/${row.id}/export?format=${format}`,filename:"F.05-P.08-CHUA-KY."+format,timeoutMs:650000});}
    catch(error){message.error(getErrorMessage(error));}
    finally{setExportingTraining(null);}
  };
  const trainingActionNode = (row: TrainingRecord) => canManage ? (
    <Space wrap>
      {row.status==="COMPLETED"&&row.evaluated_at&&row.effectiveness_result?<><Button size="small" disabled={!!exportingTraining} onClick={()=>void exportF05(row,"docx")}>F.05 Word</Button><Button size="small" disabled={!!exportingTraining} onClick={()=>void exportF05(row,"pdf")}>F.05 PDF</Button></>:null}
      {row.status === "PLANNED" && (
        <Button size="small" onClick={() => modal.confirm({
          title: t("Xác nhận đã hoàn thành khóa học?"), content: row.title,
          okText: t("Ghi nhận hoàn thành"), cancelText: t("Hủy"),
          onOk: () => completeTraining.mutateAsync(row.id),
        })}>{t("Ghi nhận hoàn thành")}</Button>
      )}
      {row.status === "COMPLETED" && !row.evaluated_at && !row.effectiveness_result ? (
        <Button icon={<CheckCircleOutlined />} onClick={() => {
          setTrainingEvaluationId(row.id);
          trainingEvaluationForm.resetFields();
          trainingEvaluationForm.setFieldsValue({ method: "TEST" });
        }} size="small">{t("Đánh giá hiệu quả")}</Button>
      ) : null}
      {row.status === "PLANNED" ? (
        <Button danger icon={<StopOutlined />} onClick={() => setCancelTarget({ type: "training", id: row.id })} size="small">{t("Hủy")}</Button>
      ) : null}
    </Space>
  ) : null;

  const trainingDetails = (row: TrainingRecord) => (
    <div className="cmp-record-details">
      {row.duration_hours != null && <span>{row.duration_hours} {t("giờ")}</span>}
      {row.certificate_number && <span>{t("Số chứng chỉ:")}{row.certificate_number}</span>}
      {row.completion_result && <span>{t("Kết quả:")}{row.completion_result}</span>}
      {row.evaluated_at && <span>{t("Đánh giá:")}{formatDate(row.evaluated_at)} · {row.evaluator?.full_name || "—"}</span>}
      {row.note && <span>{row.note}</span>}
    </div>
  );

  const trainingColumns: TableColumnsType<TrainingRecord> = [
    {
      title: t("Thời gian"),
      width: 110,
      render: (_, row) => <span>{formatDate(row.start_date)}{row.end_date ? ` – ${formatDate(row.end_date)}` : ""}</span>,
    },
    {
      title: t("Đào tạo"),
      width: 225,
      render: (_, row) => (
        <div className="expert-development-main-cell">
          <strong>{row.title}</strong>
          {trainingDetails(row)}
          <small>{trainingTypeLabels[row.training_type] || row.training_type}{row.provider ? ` · ${row.provider}` : ""}</small>
          <small>{row.standard_code || row.competency?.standard_code || t("Không gắn tiêu chuẩn")}</small>
        </div>
      ),
    },
    {
      title: t("Trạng thái"),
      width: 116,
      render: (_, row) => <Space direction="vertical" size={2}>{statusTag(row.status)}{resultTag(row.effectiveness_result)}</Space>,
    },
    {
      title: t("Hiệu quả sau đào tạo"),
      width: 155,
      render: (_, row) => row.effectiveness_result ? (
        <div className="expert-development-main-cell">
          <span>{effectivenessMethodLabels[row.effectiveness_method || ""] || row.effectiveness_method || "—"}</span>
          <small>{row.effectiveness_score != null ? `${t("Điểm:")} ${row.effectiveness_score}` : t("Không chấm điểm")}</small>
          <small>{row.effectiveness_comment || "—"}</small>
        </div>
      ) : <Text type="secondary">{t("Chưa đánh giá hiệu quả")}</Text>,
    },
    { title: t("Minh chứng"), width: 120, render: (_, row) => attachmentButtons(row.attachments) },
    {
      title: t("Thao tác"),
      width: 180,
      fixed: "right",
      render: (_, row) => trainingActionNode(row) ?? "—",
    },
  ];

  const [exportingWitness,setExportingWitness]=useState<string|null>(null);
  const exportF09=async(row:MonitoringRecord,format:"docx"|"pdf")=>{
    setExportingWitness(row.id);
    try{await downloadDocumentFile({url:`/p08/forms/f09/${expertId}/${row.id}/export?format=${format}`,filename:"F.09-P.08-CHUA-KY."+format,timeoutMs:650000});}
    catch(error){message.error(getErrorMessage(error));}
    finally{setExportingWitness(null);}
  };
  const monitoringActionNode = (row: MonitoringRecord) => canManage && row.status==="COMPLETED"&&row.monitoring_method==="WITNESS"&&row.witness_items.length ? (
    <Space wrap><Button size="small" disabled={!!exportingWitness} onClick={()=>void exportF09(row,"docx")}>F.09 Word</Button><Button size="small" disabled={!!exportingWitness} onClick={()=>void exportF09(row,"pdf")}>F.09 PDF</Button></Space>
  ) : canManage && row.status === "PLANNED" ? (
    <Space wrap>
      <Button icon={<FileSearchOutlined />} onClick={() => {
        setMonitoringCompleteId(row.id);
        setWitnessValues({});
        monitoringCompleteForm.resetFields();
        monitoringCompleteForm.setFieldsValue({ performed_date: dayjs() });
      }} size="small">{t("Hoàn tất")}</Button>
      <Button danger icon={<StopOutlined />} onClick={() => setCancelTarget({ type: "monitoring", id: row.id })} size="small">{t("Hủy")}</Button>
    </Space>
  ) : null;

  const monitoringColumns: TableColumnsType<MonitoringRecord> = [
    {
      title: t("Kế hoạch / thực hiện"),
      width: 142,
      render: (_, row) => (
        <div className="expert-development-main-cell">
          <span>{t("Kế hoạch:")}{formatDate(row.planned_date)}</span>
          <small>{t("Hạn:")}{formatDate(row.due_date || row.planned_date)}</small>
          <small>{t("Thực hiện:")}{formatDate(row.performed_date)}</small>
        </div>
      ),
    },
    {
      title: t("Nội dung giám sát"),
      width: 115,
      render: (_, row) => (
        <div className="expert-development-main-cell">
          <strong>{monitoringMethodLabels[row.monitoring_method] || row.monitoring_method}</strong>
          <span>{row.monitoring_content}</span>
          <small>{row.audit_plan?.plan_code ? `${t("Kế hoạch:")} ${row.audit_plan.plan_code}` : t("Không gắn kế hoạch")}</small>
        </div>
      ),
    },
    {
      title: t("Kết quả"),
      width: 120,
      render: (_, row) => <Space direction="vertical" size={2}>{statusTag(row.status)}{resultTag(row.result)}{row.score != null ? <Tag>{row.score}/100</Tag> : null}</Space>,
    },
    {
      title: t("Phát hiện / hành động"),
      width: 150,
      render: (_, row) => (
        <div className="expert-development-main-cell">
          <span>{row.finding || row.summary || "—"}</span>
          {row.required_action ? <small>{t("Hành động:")}{row.required_action}</small> : null}
          {row.next_monitoring_date ? <small>{t("Tiếp theo:")}{formatDate(row.next_monitoring_date)}</small> : null}
        </div>
      ),
    },
    { title: t("Minh chứng"), width: 220, render: (_, row) => attachmentButtons(row.attachments) },
    {
      title: t("Thao tác"),
      width: 130,
      fixed: "right",
      render: (_, row) => monitoringActionNode(row) ?? "—",
    },
  ];


  const [keyword, setKeyword] = useState("");
  const [recordStatus, setRecordStatus] = useState("all");
  const matches = recordMatcher(keyword);
  const inStatus = (status: string) => recordStatus === "all" || status === recordStatus;
  const trainings = (developmentQuery.data?.trainings ?? []).filter((row) =>
    inStatus(row.status) && matches(row.title, row.provider, row.certificate_number, row.standard_code,
      row.competency?.standard_code, row.effectiveness_comment, row.note, row.evaluator?.full_name,
      ...row.attachments.map((file) => file.original_name)));
  const monitoring = (developmentQuery.data?.monitoring ?? []).filter((row) =>
    inStatus(row.status) && matches(monitoringMethodLabels[row.monitoring_method], row.monitoring_content,
      row.standard_code, row.competency?.standard_code, row.audit_plan?.plan_code, row.assessor?.full_name,
      row.finding, row.summary, row.required_action, ...row.attachments.map((file) => file.original_name),
      ...row.witness_items.flatMap((item) => [item.criterion_label, item.comment])));
  const filtering = Boolean(keyword.trim()) || recordStatus !== "all";
  const trainingEmpty = filtering ? t("Không có kết quả phù hợp") : t("Chưa có hồ sơ đào tạo chuyên gia");
  const monitoringEmpty = filtering ? t("Không có kết quả phù hợp") : t("Chưa có kế hoạch giám sát năng lực");
  const resetPage = () => setMobilePage({ tab: activeDevelopmentTab, page: 1 });
  const pageFor = (tab: string, length: number) => Math.min(mobilePage.tab === tab ? mobilePage.page : 1,
    Math.max(1, Math.ceil(length / 8)));

  if (developmentQuery.isError && !developmentQuery.data) return (
    <Alert showIcon type="error" title={t("Không tải được hồ sơ đào tạo và giám sát")}
      description={getErrorMessage(developmentQuery.error)}
      action={<Button onClick={() => void developmentQuery.refetch()}>{t("Thử lại")}</Button>} />
  );
  if (developmentQuery.isLoading) return <Card loading />;

  const trainingCards: ResponsiveCardItem[] = trainings.map((row) => ({
    key: row.id,
    title: row.title,
    status: statusTag(row.status),
    fields: [
      { key: "details", label: t("Hồ sơ"), value: trainingDetails(row) },
      { key: "type", label: t("Loại / đơn vị"), value: `${trainingTypeLabels[row.training_type] || row.training_type}${row.provider ? ` · ${row.provider}` : ""}` },
      { key: "standard", label: t("Tiêu chuẩn"), value: row.standard_code || row.competency?.standard_code || "—" },
      { key: "dates", label: t("Thời gian"), value: `${formatDate(row.start_date)}${row.end_date ? ` – ${formatDate(row.end_date)}` : ""}` },
      { key: "effectiveness", label: t("Hiệu quả"), value: row.effectiveness_result ? <Space orientation="vertical" size={2}>{resultTag(row.effectiveness_result)}<span>{effectivenessMethodLabels[row.effectiveness_method || ""] || row.effectiveness_method || "—"}{row.effectiveness_score != null ? ` · ${t("Điểm:")} ${row.effectiveness_score}` : ""}</span>{row.effectiveness_comment ? <span>{row.effectiveness_comment}</span> : null}</Space> : t("Chưa đánh giá hiệu quả") },
      { key: "attachments", label: t("Minh chứng"), value: attachmentButtons(row.attachments) },
    ],
    actions: trainingActionNode(row),
  }));
  const monitoringCards: ResponsiveCardItem[] = monitoring.map((row) => ({
    key: row.id,
    title: monitoringMethodLabels[row.monitoring_method] || row.monitoring_method,
    status: statusTag(row.status),
    fields: [
      { key: "content", label: t("Nội dung"), value: row.monitoring_content },
      { key: "plan", label: t("Kế hoạch"), value: row.audit_plan?.plan_code || "—" },
      { key: "dates", label: t("Thời gian"), value: `${t("Kế hoạch")} ${formatDate(row.planned_date)} · ${t("Hạn")} ${formatDate(row.due_date || row.planned_date)} · ${t("Thực hiện")} ${formatDate(row.performed_date)}` },
      { key: "result", label: t("Kết quả"), value: <Space wrap>{resultTag(row.result)}{row.score != null ? <Tag>{row.score}/100</Tag> : null}</Space> },
      { key: "finding", label: t("Phát hiện / hành động"), value: <Space orientation="vertical" size={2}><span>{row.finding || row.summary || "—"}</span>{row.required_action ? <span>{t("Hành động:")}{row.required_action}</span> : null}{row.next_monitoring_date ? <span>{t("Tiếp theo:")}{formatDate(row.next_monitoring_date)}</span> : null}</Space> },
      ...(row.monitoring_method === "WITNESS" && row.witness_items.length ? [{ key: "witness", label: t("Tiêu chí F.09"), value: <Space orientation="vertical" size={2}>{row.witness_items.map((item) => <span key={item.id || item.criterion_code}>{item.criterion_label}: {item.rating}{item.comment ? ` · ${item.comment}` : ""}</span>)}</Space> }] : []),
      { key: "attachments", label: t("Minh chứng"), value: attachmentButtons(row.attachments) },
    ],
    actions: monitoringActionNode(row),
  }));
  const renderMobileCards = (tab: string, cards: ResponsiveCardItem[], empty: string) => {
    const pageSize = 8;
    const pageCount = Math.max(1, Math.ceil(cards.length / pageSize));
    const page = Math.min(mobilePage.tab === tab ? mobilePage.page : 1, pageCount);
    return <>
      <ResponsiveCardList empty={<Empty description={empty} />} items={cards.slice((page - 1) * pageSize, page * pageSize)} />
      {cards.length > pageSize ? <Pagination className="expert-development-mobile-pagination" current={page} onChange={(nextPage) => setMobilePage({ tab, page: nextPage })} pageSize={pageSize} showSizeChanger={false} total={cards.length} /> : null}
    </>;
  };

  const exportRows = () => {
    try {
      if (activeDevelopmentTab === "training") {
        saveRecords("P08-training", [t("Đào tạo"), t("Tiêu chuẩn"), t("Ngày bắt đầu"), t("Ngày kết thúc"), t("Trạng thái"), t("Hiệu quả"), t("Điểm"), t("Số chứng chỉ")],
          trainings.map(r => [r.title, r.standard_code, formatDate(r.start_date), formatDate(r.end_date), r.status, resultLabels[r.effectiveness_result || ""] || r.effectiveness_result, r.effectiveness_score, r.certificate_number]));
      } else {
        saveRecords("P08-monitoring", [t("Nội dung"), t("Tiêu chuẩn"), t("Ngày dự kiến"), t("Ngày thực hiện"), t("Trạng thái"), t("Kết quả"), t("Phát hiện"), t("Hành động yêu cầu")],
          monitoring.map(r => [r.monitoring_content, r.standard_code, formatDate(r.planned_date), formatDate(r.performed_date), r.status, resultLabels[r.result || ""] || r.result, r.finding, r.required_action]));
      }
    } catch { message.error(t("Không thể xuất Excel")); }
  };

  const selectedMonitoring = developmentQuery.data?.monitoring.find((item) => item.id === monitoringCompleteId);
  const governance = developmentQuery.data?.governance;

  return (
    <div className="expert-development-stack precision-subworkspace">
      {pendingFiles.filter(item => item.expert === expertId).map(item => (
        <Alert key={item.id} type="warning" showIcon title={t("Đã lưu hồ sơ, chưa tải được minh chứng")}
          description={item.note + " · " + item.file.name}
          action={<Button loading={retryFile.isPending} onClick={() => retryFile.mutate(item)}>{t("Tải lại minh chứng")}</Button>} />
      ))}
      {governance?.management_action_required ? (
        <Alert
          showIcon
          type="warning"
          message={t("Có kết quả giám sát/đào tạo không đạt cần xử lý quản lý")}
          description={t("Hệ thống không tự đình chỉ competency. QMR/Admin cần xem xét đào tạo bổ sung, đánh giá lại hoặc thực hiện quyết định đình chỉ tại hồ sơ quản trị năng lực.")}
        />
      ) : null}

      <section className="precision-suboverview" aria-label={t("Theo dõi năng lực theo P.08")}>
      <div className="expert-development-kpis precision-submetrics">
        <div><Statistic prefix={<BookOutlined />} title={t("Đào tạo đang kế hoạch")} value={governance?.training.planned ?? "—"} /></div>
        <div data-attention={Boolean(governance?.training.effectiveness_pending)}><Statistic prefix={<WarningOutlined />} title={t("Chờ đánh giá hiệu quả")} value={governance?.training.effectiveness_pending ?? "—"} /></div>
        <div><Statistic prefix={<AuditOutlined />} title={t("Giám sát đang kế hoạch")} value={governance?.monitoring.planned ?? "—"} /></div>
        <div data-attention={Boolean(governance?.monitoring.overdue)}><Statistic prefix={<WarningOutlined />} title={t("Giám sát quá hạn")} value={governance?.monitoring.overdue ?? "—"} /></div>
      </div>

      {governance ? <div className="precision-subcontext"><Text strong>{t("Theo dõi năng lực theo P.08")}</Text>
        <Space wrap size={[8, 8]}>
          {governance ? witnessStatusTag(governance.witness.status) : null}
          <Tag color={governance?.current_cycle_coverage.audit_report_review_12m ? "green" : "gold"}>
            {t("Rà soát báo cáo 12 tháng:")}{governance?.current_cycle_coverage.audit_report_review_12m ? t("Có") : t("Chưa có")}
          </Tag>
          <Tag color={governance?.current_cycle_coverage.customer_or_market_feedback_12m ? "green" : "gold"}>
            {t("Phản hồi khách hàng/thị trường 12 tháng:")}{governance?.current_cycle_coverage.customer_or_market_feedback_12m ? t("Có") : t("Chưa có")}
          </Tag>
          {governance?.current_cycle_coverage.ems_auditor ? (
            <Tag color={governance.current_cycle_coverage.ems_required_methods_met ? "green" : "red"}>
              {t("EMS — chứng kiến và phản hồi:")} {governance.current_cycle_coverage.ems_required_methods_met ? t("Đủ") : t("Thiếu")}
            </Tag>
          ) : null}
        </Space>
        {governance?.witness.applicable ? (
          <div className="expert-development-cycle-note">
            {t("Chứng kiến gần nhất:")}<strong>{formatDate(governance.witness.last_witness_date)}</strong> {t("· Hạn chu kỳ 3 năm:")}<strong>{formatDate(governance.witness.due_date)}</strong>
          </div>
        ) : null}
      </div> : <div className="precision-subcontext" role="status">{t("Chưa có dữ liệu tổng hợp năng lực; xem hồ sơ bên dưới.")}</div>}
      </section>

      {developmentQuery.isError && <Alert type="warning" title={t("Không cập nhật được hồ sơ. Đang hiển thị dữ liệu lần tải trước.")}
        action={<Button onClick={() => void developmentQuery.refetch()}>{t("Thử lại")}</Button>} />}
      <div className="cmp-record-filter">
        <Input allowClear aria-label={t("Tìm hồ sơ đào tạo và giám sát")} placeholder={t("Tìm hồ sơ đào tạo và giám sát")}
          value={keyword} onChange={(event) => { setKeyword(event.target.value); resetPage(); }} />
        <Select aria-label={t("Lọc hồ sơ")} value={recordStatus} onChange={(value) => { setRecordStatus(value); resetPage(); }}
          options={[
            { value: "all", label: t("Tất cả trạng thái") }, { value: "PLANNED", label: t("Đã lên kế hoạch") },
            { value: "COMPLETED", label: t("Đã hoàn thành") }, { value: "CANCELLED", label: t("Đã hủy") },
          ]} />
        {canManage && <Button onClick={exportRows} disabled={!(activeDevelopmentTab === "training" ? trainings : monitoring).length}>{t("Xuất Excel")}</Button>}
        <span role="status">{t("{count} kết quả", activeDevelopmentTab === "training" ? trainings.length : monitoring.length)}</span>
        <Button disabled={!filtering} onClick={() => { setKeyword(""); setRecordStatus("all"); resetPage(); }}>{t("Xóa bộ lọc")}</Button>
      </div>
      <Select
        aria-label={t("Mục đào tạo và giám sát")}
        className="expert-development-mobile-select"
        virtual={false}
        showSearch={false}
        onChange={setActiveDevelopmentTab}
        options={[
          { value: "training", label: `${t("Đào tạo (")}${developmentQuery.data?.trainings.length ?? 0})` },
          { value: "monitoring", label: `${t("Giám sát F.12 (")}${developmentQuery.data?.monitoring.length ?? 0})` },
        ]}
        value={activeDevelopmentTab}
      />
      <Tabs activeKey={activeDevelopmentTab} className="expert-development-tabs" onChange={setActiveDevelopmentTab} items={[
        {
          key: "training",
          label: <span><BookOutlined /> {t("Đào tạo (")}{developmentQuery.data?.trainings.length ?? 0})</span>,
          children: (
            <Card
              className="expert-competency-tab-card"
              title={t("Kế hoạch, hồ sơ đào tạo và đánh giá hiệu quả sau đào tạo")}
              extra={canManage ? (
                <Button icon={<PlusOutlined />} onClick={() => {
                  trainingForm.setFieldsValue({
                    training_type: "INTERNAL",
                    delivery_mode: "IN_PERSON",
                    start_date: dayjs(),
                    status: "PLANNED",
                  });
                  setTrainingFile(null);
                  setTrainingModalOpen(true);
                }} type="primary">{t("Thêm đào tạo")}</Button>
              ) : null}
            >
              <div className="expert-development-responsive">
              <div className="cmp-data-table--responsive"><Table
                columns={trainingColumns}
                dataSource={trainings}
                loading={developmentQuery.isLoading}
                locale={{ emptyText: <Empty description={trainingEmpty} /> }}
                pagination={{ pageSize: 8, current: pageFor("training", trainings.length), showSizeChanger: false, onChange: (page) => setMobilePage({ tab: "training", page }) }}
                rowKey="id"
                size="small" scroll={{ x: 906 }}
              /></div>
              {renderMobileCards("training", trainingCards, trainingEmpty)}
              </div>
            </Card>
          ),
        },
        {
          key: "monitoring",
          label: <span><AuditOutlined /> {t("Giám sát F.12 (")}{developmentQuery.data?.monitoring.length ?? 0})</span>,
          children: (
            <Card
              className="expert-competency-tab-card"
              title={t("Giám sát năng lực, chứng kiến F.09, rà soát báo cáo và phản hồi")}
              extra={canManage ? (
                <Button icon={<PlusOutlined />} onClick={() => {
                  monitoringForm.setFieldsValue({
                    monitoring_method: "WITNESS",
                    plan_type: "SCHEDULED",
                    planned_date: dayjs(),
                  });
                  setMonitoringFile(null);
                  setMonitoringModalOpen(true);
                }} type="primary">{t("Lập kế hoạch giám sát")}</Button>
              ) : null}
            >
              <div className="expert-development-responsive">
              <div className="cmp-data-table--responsive"><Table
                columns={monitoringColumns}
                dataSource={monitoring}
                expandable={{
                  expandedRowRender: (row) => row.monitoring_method === "WITNESS" && row.witness_items.length ? (
                    <Table
                      columns={[
                        { title: t("Tiêu chí F.09"), dataIndex: "criterion_label", key: "criterion_label" },
                        { title: t("Điểm"), dataIndex: "rating", key: "rating", width: 90 },
                        { title: t("Nhận xét"), dataIndex: "comment", key: "comment" },
                      ]}
                      dataSource={row.witness_items}
                      pagination={false}
                      rowKey={(item) => item.id || item.criterion_code}
                      size="small"
                    />
                  ) : <Text type="secondary">{t("Không có bảng tiêu chí witness.")}</Text>,
                  rowExpandable: (row) => row.monitoring_method === "WITNESS" && row.status === "COMPLETED",
                }}
                loading={developmentQuery.isLoading}
                locale={{ emptyText: <Empty description={monitoringEmpty} /> }}
                pagination={{ pageSize: 8, current: pageFor("monitoring", monitoring.length), showSizeChanger: false, onChange: (page) => setMobilePage({ tab: "monitoring", page }) }}
                rowKey="id"
                size="small" scroll={{ x: 930 }}
              /></div>
              {renderMobileCards("monitoring", monitoringCards, monitoringEmpty)}
              </div>
            </Card>
          ),
        },
      ]} />

      <Modal
        confirmLoading={createTrainingMutation.isPending}
        okText={t("Lưu hồ sơ đào tạo")}
        onCancel={() => {
          setTrainingModalOpen(false);
          setTrainingFile(null);
          trainingForm.resetFields();
        }}
        onOk={() => void trainingForm.validateFields().then((values) => createTrainingMutation.mutate(values))}
        open={trainingModalOpen}
        title={t("Kế hoạch / hồ sơ đào tạo chuyên gia")}
        width={900}
      >
        <Form form={trainingForm} layout="vertical">
          <div className="competency-form-grid">
            <Form.Item label={t("Loại đào tạo")} name="training_type" rules={[{ required: true }]}>
              <Select options={Object.entries(trainingTypeLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item label={t("Tên/nội dung đào tạo")} name="title" rules={[{ required: true, message: t("Nhập nội dung đào tạo") }]}><Input /></Form.Item>
            <Form.Item label={t("Đơn vị/người đào tạo")} name="provider"><Input /></Form.Item>
            <Form.Item label={t("Hình thức")} name="delivery_mode"><Select options={[
              { value: "IN_PERSON", label: t("Trực tiếp") },
              { value: "ONLINE", label: t("Trực tuyến") },
              { value: "HYBRID", label: t("Kết hợp") },
              { value: "OJT", label: t("Thực hành/OJT") },
              { value: "OTHER", label: t("Khác") },
            ]} /></Form.Item>
            <Form.Item label={t("Liên kết phạm vi năng lực")} name="competency_id"><Select allowClear options={competencyOptions} showSearch optionFilterProp="label" /></Form.Item>
            <Form.Item label={t("Ngày bắt đầu")} name="start_date" rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Ngày kết thúc")} name="end_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Thời lượng (giờ)")} name="duration_hours"><InputNumber min={0} precision={2} style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Trạng thái")} name="status" rules={[{ required: true }]}><Select options={[
              { value: "PLANNED", label: t("Kế hoạch") },
              { value: "COMPLETED", label: t("Đã hoàn thành") },
            ]} /></Form.Item>
            <Form.Item label={t("Kết quả hoàn thành")} name="completion_result"><Input placeholder={t("Hoàn thành / cấp chứng chỉ...")} /></Form.Item>
            <Form.Item label={t("Số chứng chỉ")} name="certificate_number"><Input /></Form.Item>
          </div>
          <Form.Item label={t("Ghi chú")} name="note"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item label={t("Tài liệu / chứng chỉ đào tạo")}>
            <input accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => setTrainingFile(event.target.files?.[0] ?? null)} type="file" />
            {trainingFile ? <div className="competency-upload-note">{trainingFile.name}</div> : null}
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        confirmLoading={evaluateTrainingMutation.isPending}
        okText={t("Lưu đánh giá hiệu quả")}
        onCancel={() => {
          setTrainingEvaluationId(null);
          trainingEvaluationForm.resetFields();
        }}
        onOk={() => void trainingEvaluationForm.validateFields().then((values) => evaluateTrainingMutation.mutate(values))}
        open={Boolean(trainingEvaluationId)}
        title={t("Đánh giá hiệu quả sau đào tạo · F.05-P.08")}
      >
        <Form form={trainingEvaluationForm} layout="vertical">
          <Form.Item label={t("Phương pháp đánh giá")} name="method" rules={[{ required: true }]}>
            <Select options={Object.entries(effectivenessMethodLabels).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item label={t("Kết quả")} name="result" rules={[{ required: true }]}>
            <Select options={Object.entries(resultLabels).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item label={t("Điểm (0-100)")} name="score"><InputNumber min={0} max={100} precision={2} style={{ width: "100%" }} /></Form.Item>
          <Form.Item label={t("Nhận xét")} name="comment"><Input.TextArea rows={4} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        confirmLoading={createMonitoringMutation.isPending}
        okText={t("Lưu kế hoạch F.12")}
        onCancel={() => {
          setMonitoringModalOpen(false);
          setMonitoringFile(null);
          monitoringForm.resetFields();
        }}
        onOk={() => void monitoringForm.validateFields().then((values) => createMonitoringMutation.mutate(values))}
        open={monitoringModalOpen}
        title={t("Kế hoạch giám sát năng lực nhân sự · F.12-P.08")}
        width={900}
      >
        <Form form={monitoringForm} layout="vertical">
          <div className="competency-form-grid">
            <Form.Item label={t("Hình thức giám sát")} name="monitoring_method" rules={[{ required: true }]}>
              <Select options={Object.entries(monitoringMethodLabels).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Form.Item label={t("Loại kế hoạch")} name="plan_type" rules={[{ required: true }]}><Select options={[
              { value: "SCHEDULED", label: t("Theo kế hoạch") },
              { value: "UNSCHEDULED", label: t("Đột xuất") },
            ]} /></Form.Item>
            <Form.Item label={t("Ngày dự kiến")} name="planned_date" rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Hạn hoàn thành")} name="due_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Liên kết phạm vi năng lực")} name="competency_id"><Select allowClear options={competencyOptions} showSearch optionFilterProp="label" /></Form.Item>
            <Form.Item label={t("Liên kết kế hoạch đánh giá")} name="audit_plan_id"><Select allowClear options={auditPlanOptions} showSearch optionFilterProp="label" /></Form.Item>
          </div>
          <Form.Item label={t("Nội dung giám sát")} name="monitoring_content" rules={[{ required: true, message: t("Nhập nội dung giám sát") }]}>
            <Input.TextArea rows={3} placeholder={t("Ví dụ: Đánh giá chứng kiến năng lực thực hiện audit ISO 14001 tại hiện trường")} />
          </Form.Item>
          <Form.Item label={t("Tài liệu kế hoạch / minh chứng ban đầu")}>
            <input accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => setMonitoringFile(event.target.files?.[0] ?? null)} type="file" />
            {monitoringFile ? <div className="competency-upload-note">{monitoringFile.name}</div> : null}
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        confirmLoading={completeMonitoringMutation.isPending}
        okText={t("Hoàn tất giám sát")}
        onCancel={() => {
          setMonitoringCompleteId(null);
          setWitnessValues({});
          monitoringCompleteForm.resetFields();
        }}
        onOk={() => void monitoringCompleteForm.validateFields().then((values) => completeMonitoringMutation.mutate(values))}
        open={Boolean(monitoringCompleteId)}
        title={selectedMonitoring?.monitoring_method === "WITNESS" ? t("Phiếu đánh giá chứng kiến · F.09-P.08") : t("Kết quả giám sát năng lực")}
        width={selectedMonitoring?.monitoring_method === "WITNESS" ? 1180 : 760}
      >
        <Form form={monitoringCompleteForm} layout="vertical">
          <div className="competency-form-grid">
            <Form.Item label={t("Ngày thực hiện")} name="performed_date" rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Kết quả chung")} name="result" rules={[{ required: true }]}><Select options={Object.entries(resultLabels).map(([value, label]) => ({ value, label }))} /></Form.Item>
            <Form.Item label={t("Điểm tổng hợp (0-100)")} name="score"><InputNumber min={0} max={100} precision={2} placeholder={t("Witness có thể để trống để hệ thống tính từ F.09")} style={{ width: "100%" }} /></Form.Item>
            <Form.Item label={t("Ngày giám sát tiếp theo")} name="next_monitoring_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item>
          </div>
          <Form.Item label={t("Nhận xét chung")} name="summary"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item label={t("Phát hiện")} name="finding"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, current) => prev.result !== current.result}>
            {({ getFieldValue }) => getFieldValue("result") !== "SATISFACTORY" ? (
              <Form.Item label={t("Hành động yêu cầu")} name="required_action" rules={[{ required: true, min: 3, message: t("Kết quả chưa đạt phải có hành động yêu cầu") }]}>
                <Input.TextArea rows={3} placeholder={t("Đào tạo bổ sung, đánh giá lại, xem xét đình chỉ...")} />
              </Form.Item>
            ) : <Form.Item label={t("Hành động / khuyến nghị")} name="required_action"><Input.TextArea rows={2} /></Form.Item>}
          </Form.Item>
        </Form>

        {selectedMonitoring?.monitoring_method === "WITNESS" ? (
          <div className="witness-assessment-section">
            <Alert
              showIcon
              type="info"
              message={t("F.09: chấm 4 → 1 tương ứng Rất tốt → Kém; N = không áp dụng")}
              style={{ marginBottom: 12 }}
            />
            <Table
              columns={[
                { title: t("Tiêu chí"), dataIndex: "label", key: "label", width: 500 },
                {
                  title: t("Điểm"),
                  key: "rating",
                  width: 150,
                  render: (_: unknown, row: { code: string; label: string }) => (
                    <Select
                      onChange={(value) => setWitnessValues((current) => ({
                        ...current,
                        [row.code]: { ...current[row.code], rating: value },
                      }))}
                      options={["4", "3", "2", "1", "N"].map((value) => ({ value, label: value }))}
                      placeholder={t("Chọn")}
                      value={witnessValues[row.code]?.rating}
                      style={{ width: 100 }}
                    />
                  ),
                },
                {
                  title: t("Nhận xét"),
                  key: "comment",
                  render: (_: unknown, row: { code: string; label: string }) => (
                    <Input
                      onChange={(event) => setWitnessValues((current) => ({
                        ...current,
                        [row.code]: { ...current[row.code], comment: event.target.value },
                      }))}
                      value={witnessValues[row.code]?.comment}
                    />
                  ),
                },
              ]}
              dataSource={WITNESS_CRITERIA.map(item => ({ ...item, label: t(item.label) }))}
              pagination={false}
              rowKey="code"
              scroll={{ y: 430 }}
              size="small"
            />
          </div>
        ) : null}
      </Modal>

      <Modal
        confirmLoading={cancelMutation.isPending}
        okButtonProps={{ danger: true }}
        okText={t("Hủy kế hoạch")}
        onCancel={() => {
          setCancelTarget(null);
          cancelForm.resetFields();
        }}
        onOk={() => void cancelForm.validateFields().then((values) => cancelMutation.mutate(values))}
        open={Boolean(cancelTarget)}
        title={t("Hủy kế hoạch và giữ lịch sử")}
      >
        <Form form={cancelForm} layout="vertical">
          <Form.Item label={t("Lý do")} name="reason" rules={[{ required: true, min: 3 }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
