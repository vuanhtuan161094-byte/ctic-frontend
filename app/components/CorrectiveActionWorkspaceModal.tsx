"use client";

import { isAxiosError } from "axios";
import { useLanguage } from "../lib/ui-language";
import {
  CheckCircleOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FormOutlined,
  HistoryOutlined,
  InboxOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UploadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Card,
  Collapse,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Grid,
  Input,
  Modal,
  Progress,
  Segmented,
  Select,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Timeline,
  Typography,
  Upload,
} from "antd";
import type { ModalProps, UploadFile } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useMemo, useState } from "react";

import { api, getErrorMessage } from "../lib/api";
import { downloadDocumentFile } from "../lib/document-file-client";
import { CapWorkspaceView } from "./certification-cap/CapWorkspaceView";
import type { CapSection, CapWorkspaceProjection } from "./certification-cap/cap-model";
import type {
  AuditDocumentCard,
  AuditDocumentPreview,
} from "./AuditDocumentCenterModal";

const { Text, Title } = Typography;

interface CorrectiveActionWorkspaceModalProps {
  open: boolean;
  planId: string | null;
  initialFindingId?: string | null;
  roles: string[];
  onClose: () => void;
  onChanged?: () => void | Promise<void>;
  onOpenFinding?: (findingId: string) => void;
  page?: {
    data: CapWorkspaceProjection;
    section: CapSection;
    versionId: string | null;
    onSection: (section: CapSection) => void;
    onVersion: (id: string | null) => void;
    onOpenPath: (path: string) => void;
  };
}

interface UserSummary {
  full_name?: string | null;
}

interface EvidenceFile {
  id: string;
  original_name: string;
  file_kind?: string | null;
  version_no?: number | null;
  is_current?: boolean | null;
  created_at?: string | null;
  download_url: string;
}

interface CorrectiveActionVersion {
  id: string;
  version_no: number;
  root_cause: string;
  correction: string;
  corrective_action_plan: string;
  responsible_person?: string | null;
  target_date?: string | null;
  status: string;
  submitted_by?: string | null;
  submitted_at?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_comment?: string | null;
  submitted_by_user?: UserSummary | null;
  reviewed_by_user?: UserSummary | null;
  evidence_files?: EvidenceFile[];
  form_data?: Record<string, unknown> | null;
}

interface AuditFindingDetail {
  id: string;
  finding_code: string;
  finding_type: string;
  clause?: string | null;
  requirement?: string | null;
  description: string;
  objective_evidence: string;
  detected_date?: string | null;
  due_date?: string | null;
  status: string;
  is_overdue?: boolean;
  corrective_actions: CorrectiveActionVersion[];
}

interface AuditPlanSummary {
  id: string;
  plan_code?: string | null;
  audit_type?: string | null;
  planned_start_date?: string | null;
  planned_end_date?: string | null;
  certification_projects?: {
    project_code?: string | null;
    standard_name?: string | null;
    certification_applications?: {
      customers?: {
        company_name?: string | null;
      } | null;
    } | null;
  } | null;
}

interface CustomerCorrectiveActionWorkspace {
  plan: AuditPlanSummary;
  findings: AuditFindingDetail[];
}

interface CorrectiveActionFormValues {
  root_cause: string;
  correction: string;
  corrective_action_plan: string;
  responsible_person?: string;
  target_date?: Dayjs;
  customer_comment?: string;
}

interface ReviewFormValues {
  review_result: "accepted" | "revision_required";
  review_comment?: string;
}

interface CloseFormValues {
  close_comment?: string;
}

interface GeneratedDocumentResponse {
  document: EvidenceFile;
  form_code: string;
  format: "docx" | "pdf";
}

type FilterKey = "open" | "closed" | "all";

const ncTypeLabels: Record<string, string> = {
  minor_nc: "NC nhẹ",
  major_nc: "NC nặng",
};

const statusLabels: Record<string, string> = {
  open: "Chờ phản hồi",
  response_submitted: "Đã gửi phản hồi",
  revision_required: "Yêu cầu bổ sung",
  action_accepted: "Hành động được chấp nhận",
  accepted: "Đã chấp nhận",
  submitted: "Chờ xem xét",
  closed: "Đã đóng",
};

function normalize(value?: string | null) {
  return (value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function statusLabel(value?: string | null) {
  const key = normalize(value);
  return statusLabels[key] ?? (value || "Chưa cập nhật").replaceAll("_", " ");
}

function statusColor(value?: string | null) {
  const key = normalize(value);
  if (["closed", "accepted", "action_accepted"].includes(key)) return "green";
  if (["revision_required"].includes(key)) return "red";
  if (["response_submitted", "submitted"].includes(key)) return "blue";
  return "orange";
}

function formatDate(value?: string | null, withTime = false) {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "—";
  return parsed.format(withTime ? "DD/MM/YYYY HH:mm" : "DD/MM/YYYY");
}

function displayUser(user?: UserSummary | null) {
  return user?.full_name || "—";
}

function isNc(finding: AuditFindingDetail) {
  return ["minor_nc", "major_nc"].includes(normalize(finding.finding_type));
}

function ResponseContainer({ page, ...props }: Omit<ModalProps, "onCancel"> & { page: boolean; onCancel?: () => void }) {
  const { t } = useLanguage();
  if (!page) return <Modal {...props} />;
  if (!props.open) return null;
  return <section className="cmp-cap-response" aria-label={t("Soạn phản hồi HĐKP")}>
    <Title level={4}>{props.title}</Title>{props.children}
    <Space wrap><Button onClick={props.onCancel}>{t("Hủy")}</Button><Button type="primary" loading={props.okButtonProps?.loading} onClick={props.onOk}>{t("Lưu và gửi phản hồi")}</Button></Space>
  </section>;
}

export default function CorrectiveActionWorkspaceModal({
  open,
  planId,
  initialFindingId = null,
  roles,
  onClose,
  onChanged,
  onOpenFinding,
  page,
}: CorrectiveActionWorkspaceModalProps) {
  const { t, displayLabel } = useLanguage();
  const { message } = App.useApp();
  const breakpoints = Grid.useBreakpoint();
  const [responseForm] = Form.useForm<CorrectiveActionFormValues>();
  const [reviewForm] = Form.useForm<ReviewFormValues>();
  const [closeForm] = Form.useForm<CloseFormValues>();
  const [filter, setFilter] = useState<FilterKey>("open");
  const [responseFinding, setResponseFinding] = useState<AuditFindingDetail | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    finding: AuditFindingDetail;
    action: CorrectiveActionVersion;
  } | null>(null);
  const reviewEvidence = reviewTarget?.action.evidence_files?.find(file => file.is_current && file.file_kind === "attachment");
  const [closeFinding, setCloseFinding] = useState<AuditFindingDetail | null>(null);
  const [evidenceTarget, setEvidenceTarget] = useState<{
    finding: AuditFindingDetail;
    action: CorrectiveActionVersion;
  } | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<UploadFile[]>([]);

  const normalizedRoles = useMemo(() => roles.map(normalize), [roles]);
  const isCustomer = normalizedRoles.includes("customer");
  const legacyOpen = open && !page;
  const canEnterResponse = normalizedRoles.some((role) =>
    ["admin", "staff", "coordinator", "auditor", "lead_auditor", "customer"].includes(role),
  );
  const canUploadEvidence = normalizedRoles.some((role) =>
    ["admin", "staff", "coordinator", "auditor", "lead_auditor", "customer"].includes(role),
  );
  const canReview = normalizedRoles.some((role) =>
    ["admin", "auditor", "lead_auditor"].includes(role),
  );

  const customerWorkspaceQuery = useQuery<CustomerCorrectiveActionWorkspace>({
    enabled: legacyOpen && Boolean(planId) && isCustomer,
    queryKey: ["corrective-action-workspace", "customer", planId],
    queryFn: async () => {
      if (!planId) throw new Error(t("Chưa chọn kế hoạch đánh giá"));
      return (
        await api.get<CustomerCorrectiveActionWorkspace>(
          `/audit-findings/customer/plan/${planId}`,
        )
      ).data;
    },
  });

  const planQuery = useQuery<AuditPlanSummary>({
    enabled: legacyOpen && Boolean(planId) && !isCustomer,
    queryKey: ["corrective-action-workspace", "plan", planId],
    queryFn: async () => {
      if (!planId) throw new Error(t("Chưa chọn kế hoạch đánh giá"));
      return (await api.get<AuditPlanSummary>(`/audit-plans/${planId}`)).data;
    },
  });

  const findingsQuery = useQuery<AuditFindingDetail[]>({
    enabled: legacyOpen && Boolean(planId) && !isCustomer,
    queryKey: ["corrective-action-workspace", "findings", planId],
    queryFn: async () => {
      if (!planId) throw new Error(t("Chưa chọn kế hoạch đánh giá"));
      return (await api.get<AuditFindingDetail[]>(`/audit-findings/plan/${planId}`)).data;
    },
  });

  const documentsQuery = useQuery<AuditDocumentPreview>({
    enabled: legacyOpen && Boolean(planId) && !isCustomer,
    queryKey: ["corrective-action-workspace", "documents", planId],
    queryFn: async () => {
      if (!planId) throw new Error(t("Chưa chọn kế hoạch đánh giá"));
      return (await api.get<AuditDocumentPreview>(`/audit-documents/plan/${planId}`)).data;
    },
  });

  const planData = isCustomer
    ? customerWorkspaceQuery.data?.plan
    : planQuery.data;

  const findingsData = useMemo(
    () => isCustomer
      ? customerWorkspaceQuery.data?.findings ?? []
      : findingsQuery.data ?? [],
    [customerWorkspaceQuery.data?.findings, findingsQuery.data, isCustomer],
  );

  const workspaceLoading = isCustomer
    ? customerWorkspaceQuery.isLoading
    : findingsQuery.isLoading || planQuery.isLoading;

  const workspaceError = isCustomer
    ? customerWorkspaceQuery.error
    : findingsQuery.error ?? planQuery.error;

  const refresh = async () => {
    if (page) { await onChanged?.(); return; }
    if (isCustomer) {
      await Promise.all([
        customerWorkspaceQuery.refetch(),
        onChanged?.(),
      ]);
      return;
    }

    await Promise.all([
      planQuery.refetch(),
      findingsQuery.refetch(),
      documentsQuery.refetch(),
      onChanged?.(),
    ]);
  };

  const allNc = useMemo(
    () => findingsData.filter(isNc),
    [findingsData],
  );

  useEffect(() => {
    if (!open || !initialFindingId) return;
    const focused = allNc.find((item) => item.id === initialFindingId);
    if (!focused) return;
    const timer = window.setTimeout(() => {
      setFilter(normalize(focused.status) === "closed" ? "all" : "open");
    }, 0);

    return () => window.clearTimeout(timer);
  }, [allNc, initialFindingId, open]);

  const summary = useMemo(() => {
    const closed = allNc.filter((item) => normalize(item.status) === "closed").length;
    const waitingReview = allNc.filter((item) =>
      ["response_submitted"].includes(normalize(item.status)),
    ).length;
    const revision = allNc.filter((item) => normalize(item.status) === "revision_required").length;
    const overdue = allNc.filter((item) => item.is_overdue && normalize(item.status) !== "closed").length;
    return {
      total: allNc.length,
      closed,
      open: allNc.length - closed,
      waitingReview,
      revision,
      overdue,
      progress: allNc.length ? Math.round((closed / allNc.length) * 100) : 100,
    };
  }, [allNc]);

  const filteredNc = useMemo(() => {
    const visible = filter === "closed"
      ? allNc.filter((item) => normalize(item.status) === "closed")
      : filter === "open"
        ? allNc.filter((item) => normalize(item.status) !== "closed")
        : [...allNc];

    if (!initialFindingId) return visible;
    return [...visible].sort((left, right) => {
      if (left.id === initialFindingId) return -1;
      if (right.id === initialFindingId) return 1;
      return 0;
    });
  }, [allNc, filter, initialFindingId]);

  const f10CardByFinding = useMemo(() => {
    const map = new Map<string, AuditDocumentCard>();
    for (const document of documentsQuery.data?.documents ?? []) {
      if (document.document_type === "corrective_action_request_f10" && document.finding_id) {
        map.set(document.finding_id, document);
      }
    }
    return map;
  }, [documentsQuery.data]);

  const createResponseMutation = useMutation({
    mutationFn: async (values: CorrectiveActionFormValues) => {
      if (page && !page.data.allowed_actions.respond) throw new Error(t("Thao tác không còn khả dụng. Vui lòng tải lại."));
      if (!responseFinding) throw new Error(t("Chưa chọn điểm không phù hợp"));
      const customerRole = normalizedRoles.includes("customer");
      const endpoint = customerRole
        ? `/audit-findings/${responseFinding.id}/corrective-actions`
        : `/audit-findings/${responseFinding.id}/corrective-actions/internal`;
      return (
        await api.post<CorrectiveActionVersion>(endpoint, {
          root_cause: values.root_cause.trim(),
          correction: values.correction.trim(),
          corrective_action_plan: values.corrective_action_plan.trim(),
          responsible_person: values.responsible_person?.trim() || undefined,
          target_date: values.target_date?.format("YYYY-MM-DD"),
          custom_content: {
            customer_comment: values.customer_comment?.trim() || "",
          },
        })
      ).data;
    },
    onSuccess: async (action) => {
      message.success(`${t("Đã lưu phản hồi CAP phiên bản")} ${action.version_no}.`);
      setResponseFinding(null);
      responseForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const uploadEvidenceMutation = useMutation({
    mutationFn: async () => {
      if (page && !page.data.allowed_actions.upload_evidence) throw new Error(t("Không có quyền tải bằng chứng."));
      const rawFile = evidenceFiles[0]?.originFileObj;
      if (!evidenceTarget || !rawFile) throw new Error(t("Chưa chọn tệp bằng chứng"));
      const formData = new FormData();
      formData.append("file", rawFile);
      formData.append(
        "note",
        `Bằng chứng CAP ${evidenceTarget.finding.finding_code} · phiên bản ${evidenceTarget.action.version_no}`,
      );

      const endpoint = isCustomer
        ? `/document-files/customer/corrective-actions/${evidenceTarget.action.id}/evidence`
        : "/document-files/upload";

      if (!isCustomer) {
        formData.append("entity_type", "corrective_action");
        formData.append("entity_id", evidenceTarget.action.id);
        formData.append("document_type", "corrective_action_evidence");
        formData.append("file_kind", "attachment");
      }

      return (
        await api.post<EvidenceFile>(endpoint, formData, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 120_000,
        })
      ).data;
    },
    onSuccess: async () => {
      message.success(t("Đã tải bằng chứng hành động khắc phục."));
      setEvidenceTarget(null);
      setEvidenceFiles([]);
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const reviewMutation = useMutation({
    mutationFn: async (values: ReviewFormValues) => {
      if (page && !page.data.allowed_actions.review) throw new Error(t("Không có quyền thẩm xét CAP."));
      if (!reviewTarget) throw new Error(t("Chưa chọn phản hồi để xem xét"));
      return (
        await api.patch(
          `/audit-findings/${reviewTarget.finding.id}/corrective-actions/${reviewTarget.action.id}/review`,
          {
            review_result: values.review_result,
            expected_evidence_id: reviewEvidence?.id,
            review_comment: values.review_comment?.trim() || undefined,
          },
        )
      ).data;
    },
    onSuccess: async () => {
      message.success(t("Đã ghi nhận kết quả xem xét CAP."));
      setReviewTarget(null);
      reviewForm.resetFields();
      await refresh();
    },
    onError: async (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        setReviewTarget(null);
        reviewForm.resetFields();
        message.warning(t("CAP hoặc tệp đã thay đổi. Hãy mở lại và kiểm tra bằng chứng hiện hành."));
        await refresh();
        return;
      }
      message.error(getErrorMessage(error));
    },
  });

  const closeMutation = useMutation({
    mutationFn: async (values: CloseFormValues) => {
      if (page && !page.data.allowed_actions.close) throw new Error(t("Không có quyền đóng NC."));
      if (!closeFinding) throw new Error(t("Chưa chọn NC cần đóng"));
      return (
        await api.patch(`/audit-findings/${closeFinding.id}/close`, {
          close_comment: values.close_comment?.trim() || undefined,
        })
      ).data;
    },
    onSuccess: async () => {
      message.success(t("Đã đóng điểm không phù hợp."));
      setCloseFinding(null);
      closeForm.resetFields();
      await refresh();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const generateF10Mutation = useMutation({
    mutationFn: async ({
      findingId,
      format,
    }: {
      findingId: string;
      format: "docx" | "pdf";
    }) => {
      if (!planId) throw new Error(t("Chưa chọn kế hoạch đánh giá"));
      return (
        await api.post<GeneratedDocumentResponse>(
          `/audit-documents/plan/${planId}/generate`,
          {},
          {
            params: {
              documentType: "corrective_action_request_f10",
              findingId,
              format,
            },
            timeout: 180_000,
          },
        )
      ).data;
    },
    onSuccess: async (result) => {
      message.success(`${t("Đã sinh")} ${result.form_code} ${result.format === "pdf" ? "PDF" : "Word"}.`);
      await refresh();
      await downloadFile(result.document);
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const downloadFile = async (file: EvidenceFile) => {
    try {
      await downloadDocumentFile({
        url: file.download_url,
        filename: file.original_name,
      });
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };

  const openResponse = (finding: AuditFindingDetail) => {
    const latest = finding.corrective_actions[0];
    responseForm.setFieldsValue({
      root_cause: latest?.root_cause ?? "",
      correction: latest?.correction ?? "",
      corrective_action_plan: latest?.corrective_action_plan ?? "",
      responsible_person: latest?.responsible_person ?? "",
      target_date: latest?.target_date ? dayjs(latest.target_date) : undefined,
      customer_comment: typeof latest?.form_data?.custom_content === "object"
        ? String((latest.form_data?.custom_content as Record<string, unknown>)?.customer_comment ?? "")
        : "",
    });
    setResponseFinding(finding);
  };

  const openReview = (finding: AuditFindingDetail, action: CorrectiveActionVersion) => {
    reviewForm.setFieldsValue({
      review_result: undefined,
      review_comment: action.review_comment ?? "",
    });
    setReviewTarget({ finding, action });
  };

  const renderActionTimeline = (finding: AuditFindingDetail) => {
    const actions = [...finding.corrective_actions].sort((left, right) => left.version_no - right.version_no);
    const latestActionId = finding.corrective_actions[0]?.id;
    if (!actions.length) {
      return <Empty description={t("Khách hàng chưa gửi phản hồi hành động khắc phục")} image={Empty.PRESENTED_IMAGE_SIMPLE} />;
    }
    return (
      <Timeline
        items={actions.map((action) => ({
          color: statusColor(action.status),
          content: (
            <Card
              size="small"
              title={(
                <Space wrap>
                  <strong>{t("CAP phiên bản")}{action.version_no}</strong>
                  <Tag color={statusColor(action.status)}>{displayLabel(statusLabel(action.status))}</Tag>
                </Space>
              )}
            >
              <Descriptions column={1} size="small">
                <Descriptions.Item label={t("Nguyên nhân gốc rễ")}>{action.root_cause}</Descriptions.Item>
                <Descriptions.Item label={t("Sửa chữa tức thời")}>{action.correction}</Descriptions.Item>
                <Descriptions.Item label={t("Hành động khắc phục")}>{action.corrective_action_plan}</Descriptions.Item>
                <Descriptions.Item label={t("Người phụ trách")}>{action.responsible_person || "—"}</Descriptions.Item>
                <Descriptions.Item label={t("Ngày dự kiến hoàn thành")}>{formatDate(action.target_date)}</Descriptions.Item>
                <Descriptions.Item label={t("Người gửi")}>{displayUser(action.submitted_by_user)}</Descriptions.Item>
                <Descriptions.Item label={t("Thời điểm gửi")}>{formatDate(action.submitted_at, true)}</Descriptions.Item>
                {action.reviewed_at ? (
                  <Descriptions.Item label={t("Kết quả xem xét")}>
                    <Space wrap>
                      <Tag color={statusColor(action.status)}>{displayLabel(statusLabel(action.status))}</Tag>
                      <span>{action.review_comment || t("Không có nhận xét")}</span>
                      <Text type="secondary">· {displayUser(action.reviewed_by_user)} · {formatDate(action.reviewed_at, true)}</Text>
                    </Space>
                  </Descriptions.Item>
                ) : null}
              </Descriptions>

              <div style={{ marginTop: 12 }}>
                <Text strong>{t("Bằng chứng thực hiện")}</Text>
                {action.evidence_files?.length ? (
                  <div className="cmp-cap-evidence-list">
                    {action.evidence_files.map((file) => (
                      <div className="cmp-cap-evidence-row" key={file.id}>
                        <div className="cmp-cap-evidence-copy">
                          <Text strong>{file.original_name}</Text>
                          <Text type="secondary">{t(file.is_current ? "Bằng chứng hiện hành" : "Bản cũ")} · {t("Phiên bản")} {file.version_no ?? 1} · {formatDate(file.created_at, true)}</Text>
                        </div>
                        <Button
                          aria-label={`${t("Tải xuống")} ${file.original_name}`}
                          icon={<DownloadOutlined />}
                          onClick={() => void downloadFile(file)}
                          size="small"
                          title={t("Tải xuống")}
                          type="text"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <Alert title={t("Chưa có tệp bằng chứng")} showIcon type="warning" />
                )}
              </div>

              <Space style={{ marginTop: 12 }} wrap>
                {canUploadEvidence && (
                  isCustomer
                    ? action.id === latestActionId
                      && normalize(action.status) === "submitted"
                      && normalize(finding.status) === "response_submitted"
                    : normalize(finding.status) !== "closed"
                ) ? (
                  <Button
                    icon={<UploadOutlined />}
                    onClick={() => {
                      setEvidenceFiles([]);
                      setEvidenceTarget({ finding, action });
                    }}
                    size="small"
                  >
                    {t("Tải bằng chứng")}</Button>
                ) : null}
                {canReview && normalize(finding.status) === "response_submitted" && actions.at(-1)?.id === action.id && normalize(action.status) === "submitted" ? (
                  <Button
                    icon={<SafetyCertificateOutlined />}
                    onClick={() => openReview(finding, action)}
                    size="small"
                    type="primary"
                  >
                    {t("Xem xét CAP")}</Button>
                ) : null}
              </Space>
            </Card>
          ),
        }))}
      />
    );
  };

  const content = workspaceLoading ? (
    <Skeleton active paragraph={{ rows: 14 }} />
  ) : workspaceError ? (
    <Alert
      action={<Button icon={<ReloadOutlined />} onClick={() => void refresh()}>{t("Thử lại")}</Button>}
      description={getErrorMessage(workspaceError)}
      showIcon
      title={t("Không tải được không gian NC/CAP")}
      type="error"
    />
  ) : !allNc.length ? (
    <Empty description={t("Cuộc đánh giá không có NC nhẹ hoặc NC nặng")}>
      <Alert
        description={t("Điểm phù hợp, quan sát và OFI không yêu cầu hành động khắc phục nên không hiển thị tại đây.")}
        showIcon
        title={t("Không áp dụng F.10")}
        type="success"
      />
    </Empty>
  ) : (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <div className="cmp-cap-summary-grid">
        <Card size="small"><Statistic title={t("Tổng NC")} value={summary.total} /></Card>
        <Card size="small"><Statistic title={t("Đang xử lý")} value={summary.open} /></Card>
        <Card size="small"><Statistic title={t("Chờ xem xét")} value={summary.waitingReview} /></Card>
        <Card size="small"><Statistic title={t("Quá hạn")} value={summary.overdue} styles={{ content: summary.overdue ? { color: "#cf1322" } : undefined }} /></Card>
        <Card size="small"><Statistic title={t("Đã đóng")} value={summary.closed} /></Card>
      </div>

      <Card size="small">
        <Space orientation="vertical" size={8} style={{ width: "100%" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <Title level={5} style={{ margin: 0 }}>{t("Tiến độ xử lý NC/CAP")}</Title>
              <Text type="secondary">
                {isCustomer
                  ? t("Khách hàng nhập CAP và tải bằng chứng cho từng NC. Việc xem xét/đóng NC do đoàn đánh giá thực hiện.")
                  : t("Chỉ chuyển thẩm xét kỹ thuật khi báo cáo đã nộp và toàn bộ NC bắt buộc đã đóng.")}
              </Text>
            </div>
            <Segmented<FilterKey>
              onChange={setFilter}
              options={[
                { label: `${t("Đang xử lý")} (${summary.open})`, value: "open" },
                { label: `${t("Đã đóng")} (${summary.closed})`, value: "closed" },
                { label: `${t("Tất cả")} (${summary.total})`, value: "all" },
              ]}
              value={filter}
            />
          </div>
          <Progress percent={summary.progress} status={summary.progress === 100 ? "success" : "active"} />
        </Space>
      </Card>

      <Collapse
        items={filteredNc.map((finding) => {
          const latest = finding.corrective_actions[0] ?? null;
          const f10 = f10CardByFinding.get(finding.id);
          const currentF10 = f10?.history.filter((file) => file.is_current) ?? [];
          const canClose = canReview
            && normalize(finding.status) === "action_accepted"
            && Boolean(latest);
          const canSubmitResponse = canEnterResponse && (
            isCustomer
              ? ["open", "revision_required"].includes(normalize(finding.status))
              : normalize(finding.status) !== "closed"
                && normalize(finding.status) !== "action_accepted"
          );
          return {
            key: finding.id,
            label: (
              <div className="cmp-cap-finding-heading">
                <Space wrap>
                  <strong>{finding.finding_code}</strong>
                  {finding.id === initialFindingId ? <Tag color="blue">{t("Công việc đang mở")}</Tag> : null}
                  <Tag color={normalize(finding.finding_type) === "major_nc" ? "red" : "orange"}>
                    {displayLabel(ncTypeLabels[normalize(finding.finding_type)] ?? finding.finding_type)}
                  </Tag>
                  <Tag color={statusColor(finding.status)}>{displayLabel(statusLabel(finding.status))}</Tag>
                  {finding.is_overdue && normalize(finding.status) !== "closed" ? (
                    <Tag color="red" icon={<WarningOutlined />}>{t("Quá hạn")}</Tag>
                  ) : null}
                </Space>
                <Text className="cmp-cap-finding-due" type="secondary">{t("Hạn:")}{formatDate(finding.due_date)}</Text>
              </div>
            ),
            children: (
              <Space orientation="vertical" size={16} style={{ width: "100%" }}>
                <Card size="small" title={t("Nội dung điểm không phù hợp")}>
                  <Descriptions column={breakpoints.sm ? 2 : 1} size="small">
                    <Descriptions.Item label={t("Điều khoản")}>{finding.clause || "—"}</Descriptions.Item>
                    <Descriptions.Item label={t("Ngày phát hiện")}>{formatDate(finding.detected_date)}</Descriptions.Item>
                    <Descriptions.Item label={t("Yêu cầu")} span={breakpoints.sm ? 2 : 1}>{finding.requirement || "—"}</Descriptions.Item>
                    <Descriptions.Item label={t("Mô tả NC")} span={breakpoints.sm ? 2 : 1}>{finding.description}</Descriptions.Item>
                    <Descriptions.Item label={t("Bằng chứng khách quan")} span={breakpoints.sm ? 2 : 1}>{finding.objective_evidence}</Descriptions.Item>
                  </Descriptions>
                </Card>

                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <Space wrap>
                    {canSubmitResponse ? (
                      <Button icon={<FormOutlined />} onClick={() => openResponse(finding)} type="primary">
                        {latest ? t("Gửi phiên bản CAP mới") : t("Nhập phản hồi khắc phục")}
                      </Button>
                    ) : null}
                    {onOpenFinding ? <Button onClick={() => onOpenFinding(finding.id)}>{t("Mở trang HĐKP")}</Button> : null}
                    {canClose ? (
                      <Button icon={<CheckCircleOutlined />} onClick={() => setCloseFinding(finding)}>
                        {t("Đóng NC")}</Button>
                    ) : null}
                  </Space>
                  {!isCustomer ? (
                    <Space wrap>
                      <Button
                        icon={<FileWordOutlined />}
                        loading={generateF10Mutation.isPending
                          && generateF10Mutation.variables?.findingId === finding.id
                          && generateF10Mutation.variables?.format === "docx"}
                        onClick={() => generateF10Mutation.mutate({ findingId: finding.id, format: "docx" })}
                      >
                        {t("Xuất F.10 Word")}</Button>
                      <Button
                        icon={<FilePdfOutlined />}
                        loading={generateF10Mutation.isPending
                          && generateF10Mutation.variables?.findingId === finding.id
                          && generateF10Mutation.variables?.format === "pdf"}
                        onClick={() => generateF10Mutation.mutate({ findingId: finding.id, format: "pdf" })}
                      >
                        {t("Xuất PDF")}</Button>
                    </Space>
                  ) : null}
                </div>

                {currentF10.length ? (
                  <Alert
                    action={(
                      <Space>
                        {currentF10.map((file) => (
                          <Button icon={<DownloadOutlined />} key={file.id} onClick={() => void downloadFile(file)} size="small">
                            {file.file_kind === "generated_pdf" ? "PDF" : "Word"} v{file.version_no ?? 1}
                          </Button>
                        ))}
                      </Space>
                    )}
                    showIcon
                    title={`${t("F.10 hiện hành")} · ${currentF10.length} ${t("định dạng")}`}
                    type="success"
                  />
                ) : null}

                <Card extra={<Tag>{finding.corrective_actions.length} {t("phiên bản")}</Tag>} size="small" title={<Space><HistoryOutlined /> {t("Lịch sử CAP và bằng chứng")}</Space>}>
                  {renderActionTimeline(finding)}
                </Card>
              </Space>
            ),
          };
        })}
      />
    </Space>
  );

  return (
    <>
      {page ? <CapWorkspaceView
        {...page}
        editing={Boolean(responseFinding || reviewTarget || closeFinding)}
        onRefresh={() => void refresh()}
        onRespond={() => {
          page.onVersion(null);
          page.onSection("response");
          openResponse(page.data.finding);
        }}
        onReview={(action) => openReview(page.data.finding, action)}
        onClose={() => setCloseFinding(page.data.finding)}
        onUpload={(action) => { setEvidenceFiles([]); setEvidenceTarget({ finding: page.data.finding, action }); }}
        onDownload={(file) => void downloadFile(file)}
      /> : <Modal
        className="cmp-corrective-action-workspace-modal"
        destroyOnHidden
        footer={null}
        mask={{ closable: false }}
        onCancel={onClose}
        open={open}
        title={(
          <div>
            <span style={{ color: "#667085", display: "block", fontSize: 12, fontWeight: 500 }}>{t("KHÔNG GIAN NC & HÀNH ĐỘNG KHẮC PHỤC")}</span>
            <strong>{planData?.plan_code || t("Đang tải kế hoạch...")}</strong>
            {planData?.certification_projects?.certification_applications?.customers?.company_name ? (
              <Text style={{ display: "block" }} type="secondary">
                {planData.certification_projects.certification_applications.customers.company_name}
              </Text>
            ) : null}
          </div>
        )}
        width="min(1180px, calc(100vw - 32px))"
      >
        {content}
      </Modal>}

      <ResponseContainer
        page={Boolean(page)}
        className="cmp-cap-response-modal"
        cancelText={t("Hủy")}
        destroyOnHidden
        mask={{ closable: false }}
        okButtonProps={{ loading: createResponseMutation.isPending }}
        okText={t("Lưu và gửi phản hồi")}
        onCancel={() => {
          setResponseFinding(null);
          responseForm.resetFields();
        }}
        onOk={() => responseForm.submit()}
        open={Boolean(responseFinding) && (!page || (page.section === "response" && !page.versionId))}
        title={`${t("Phản hồi CAP")} · ${responseFinding?.finding_code ?? ""}`}
        width={820}
      >
        <Form<CorrectiveActionFormValues>
          form={responseForm}
          layout="vertical"
          onFinish={(values) => createResponseMutation.mutate(values)}
        >
          <Alert
            description={t("Mỗi lần gửi tạo một phiên bản mới. Phiên bản cũ được giữ nguyên để truy xuất.")}
            showIcon
            style={{ marginBottom: 16 }}
            title={t("Phân tích nguyên nhân và hành động khắc phục")}
            type="info"
          />
          <Form.Item name="root_cause" label={t("Nguyên nhân gốc rễ")} rules={[{ required: true, message: t("Nhập nguyên nhân gốc rễ") }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <Form.Item name="correction" label={t("Hành động sửa chữa tức thời")} rules={[{ required: true, message: t("Nhập hành động sửa chữa tức thời") }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="corrective_action_plan" label={t("Kế hoạch hành động khắc phục")} rules={[{ required: true, message: t("Nhập kế hoạch hành động khắc phục") }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
          <div className="cmp-cap-response-grid">
            <Form.Item name="responsible_person" label={t("Người phụ trách")}>
              <Input />
            </Form.Item>
            <Form.Item name="target_date" label={t("Ngày dự kiến hoàn thành")}>
              <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} />
            </Form.Item>
          </div>
          <Form.Item name="customer_comment" label={t("Ghi chú của khách hàng/người nhập")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </ResponseContainer>

      <Modal
        cancelText={t("Hủy")}
        destroyOnHidden
        mask={{ closable: false }}
        okButtonProps={{ loading: uploadEvidenceMutation.isPending }}
        okText={t("Tải bằng chứng")}
        onCancel={() => {
          setEvidenceTarget(null);
          setEvidenceFiles([]);
        }}
        onOk={() => uploadEvidenceMutation.mutate()}
        open={Boolean(evidenceTarget)}
        title={`${t("Bằng chứng CAP")} · ${evidenceTarget?.finding.finding_code ?? ""}`}
      >
        <Upload.Dragger
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
          beforeUpload={() => false}
          fileList={evidenceFiles}
          maxCount={1}
          onChange={({ fileList }) => setEvidenceFiles(fileList.slice(-1))}
        >
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text">{t("Chọn hoặc kéo tệp bằng chứng vào đây")}</p>
          <p className="ant-upload-hint">{t("PDF, Word, JPG hoặc PNG; tối đa 20 MB.")}</p>
        </Upload.Dragger>
      </Modal>

      <Modal
        cancelText={t("Hủy")}
        destroyOnHidden
        mask={{ closable: false }}
        okButtonProps={{ loading: reviewMutation.isPending }}
        okText={t("Ghi nhận kết quả")}
        onCancel={() => {
          setReviewTarget(null);
          reviewForm.resetFields();
        }}
        onOk={() => reviewForm.submit()}
        open={Boolean(reviewTarget)}
        title={`${t("Xem xét CAP")} · ${reviewTarget?.finding.finding_code ?? ""}`}
        width={680}
      >
        <Form<ReviewFormValues>
          form={reviewForm}
          layout="vertical"
          onFinish={(values) => reviewMutation.mutate(values)}
        >
          {reviewEvidence ? (
            <Alert type="info" showIcon style={{ marginBottom: 16 }}
              title={t("Bằng chứng hiện hành") + " · " + t("Phiên bản") + " " + reviewEvidence.version_no}
              description={<span style={{overflowWrap:"anywhere"}}>{reviewEvidence.original_name}</span>}
              action={<Button icon={<DownloadOutlined />} onClick={() => void downloadFile(reviewEvidence)}>{t("Tải xuống")}</Button>}
            />
          ) : (

            <Alert
              description={t("Cần tải bằng chứng thực hiện trước khi chấp nhận CAP.")}
              showIcon
              style={{ marginBottom: 16 }}
              title={t("Chưa có bằng chứng")}
              type="warning"
            />
          )}
          <Form.Item name="review_result" label={t("Kết quả xem xét")} rules={[{ required: true, message: t("Chọn kết quả xem xét") }]}>
            <Select
              options={[
                { label: t("Chấp nhận hành động khắc phục"), value: "accepted", disabled: !reviewEvidence },
                { label: t("Yêu cầu bổ sung/chỉnh sửa"), value: "revision_required" },
              ]}
            />
          </Form.Item>
          <Form.Item name="review_comment" label={t("Nhận xét xem xét")} rules={[{ required: true, message: t("Nhập nhận xét xem xét") }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        cancelText={t("Hủy")}
        destroyOnHidden
        mask={{ closable: false }}
        okButtonProps={{ loading: closeMutation.isPending }}
        okText={t("Đóng NC")}
        onCancel={() => {
          setCloseFinding(null);
          closeForm.resetFields();
        }}
        onOk={() => closeForm.submit()}
        open={Boolean(closeFinding)}
        title={`${t("Đóng điểm không phù hợp")} · ${closeFinding?.finding_code ?? ""}`}
      >
        <Alert
          description={t("Sau khi đóng, NC được khóa. Khi toàn bộ NC đã đóng và báo cáo đã nộp, hồ sơ sẽ chuyển sang trạng thái sẵn sàng thẩm xét.")}
          showIcon
          style={{ marginBottom: 16 }}
          title={t("Xác nhận đóng NC")}
          type="success"
        />
        <Form<CloseFormValues> form={closeForm} layout="vertical" onFinish={(values) => closeMutation.mutate(values)}>
          <Form.Item name="close_comment" label={t("Nhận xét khi đóng NC")}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
