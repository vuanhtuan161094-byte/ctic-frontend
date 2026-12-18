"use client";

import { useLanguage } from "../lib/ui-language";
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  DownOutlined,
  ClockCircleOutlined,
  UpOutlined,
  FolderOpenOutlined,
  FileSearchOutlined,
  AuditOutlined,
  SafetyCertificateOutlined,
  CalendarOutlined,
  FileTextOutlined,
  FilterOutlined,
  InfoCircleOutlined,
  LockOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Grid,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import dayjs from "dayjs";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { api, getErrorMessage } from "../lib/api";

const { Text, Title } = Typography;

type TaskPriority = "URGENT" | "HIGH" | "NORMAL" | "LOW";
type TimeFilter = "all" | "overdue" | "due_soon" | "no_due";
type StatusFilter = "ACTIVE" | "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";

interface WorkTaskItem {
  id: string;
  work_type: string;
  action_code: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: string;
  entity_type: string;
  entity_id: string;
  project_id: string | null;
  project_code: string | null;
  organization_name: string | null;
  assignee: string | null;
  assigned_user_id?: string | null;
  assigned_role?: string | null;
  due_at: string | null;
  is_overdue: boolean;
  sla_state: string;
  sla_label: string;
  days_until_due: number | null;
  days_overdue: number;
  escalation_level: 1 | 2 | 3 | null;
  destination_path: string | null;
  context: Record<string, unknown> | null;
  can_execute: boolean;
  can_view?: boolean;
  is_delegated: boolean;
  delegated_from_user?: {
    id: string;
    username: string;
    full_name?: string | null;
  } | null;
  delegation_validity?: {
    effective_from: string;
    effective_to: string;
  } | null;
  cycle_key?: string | null;
  audit_event_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface WorkTaskResponse {
  generated_at: string;
  summary: {
    total: number;
    overdue: number;
    due_soon: number;
    high_priority: number;
  };
  filter: { limit: number; };
  pagination?: { page: number; page_size: number; total: number; page_count: number; has_more: boolean; };
  items: WorkTaskItem[];
}

interface MyTasksScreenProps {
  roles: string[];
  onOpenPath: (
    path: string | null,
    context?: Record<string, unknown> | null,
  ) => void;
}

const priorityMeta: Record<
  TaskPriority,
  { color: string; label: string }
> = {
  URGENT: { color: "red", label: "Khẩn cấp" },
  HIGH: { color: "orange", label: "Ưu tiên cao" },
  NORMAL: { color: "blue", label: "Bình thường" },
  LOW: { color: "default", label: "Ưu tiên thấp" },
};

const workTypeLabels: Record<string, string> = {
  CUSTOMER_APPLICATION_INTAKE: "Tiếp nhận đơn đăng ký",
  APPLICATION_REVIEW: "Xem xét đăng ký",
  SURVEILLANCE_CHANGE_REVIEW: "Rà soát thay đổi giám sát",
  F04_TEAM_APPOINTMENT: "Bổ nhiệm đoàn đánh giá",
  AUDIT_PLAN: "Kế hoạch đánh giá",
  AUDIT_EXECUTION: "Thực hiện đánh giá",
  CAP_ACTION_OR_REVIEW: "NC / Hành động khắc phục",
  REVIEWER_ASSIGNMENT: "Phân công người thẩm xét",
  TECHNICAL_REVIEW: "Thẩm xét kỹ thuật",
  CERTIFICATION_DECISION: "Quyết định chứng nhận",
  CERTIFICATE_ISSUE: "Phát hành chứng chỉ",
};

function normalizeWorkType(value: string) {
  return value.trim().replace(/[\s-]+/g, "_").toUpperCase();
}

function getWorkTypeLabel(value: string) {
  return workTypeLabels[normalizeWorkType(value)] ?? "Công việc nghiệp vụ";
}

function TaskTypeIcon({ type }: { type: string }) {
  switch (normalizeWorkType(type)) {
    case "CUSTOMER_APPLICATION_INTAKE":
    case "APPLICATION_REVIEW": return <FileSearchOutlined />;
    case "AUDIT_PLAN":
    case "F04_TEAM_APPOINTMENT": return <CalendarOutlined />;
    case "AUDIT_EXECUTION":
    case "TECHNICAL_REVIEW":
    case "REVIEWER_ASSIGNMENT":
    case "CAP_ACTION_OR_REVIEW": return <AuditOutlined />;
    case "CERTIFICATION_DECISION":
    case "CERTIFICATE_ISSUE": return <SafetyCertificateOutlined />;
    default: return <FileTextOutlined />;
  }
}

function getTaskActionLabel(item: Pick<WorkTaskItem, "work_type" | "can_execute">) {
  if (!item.can_execute) return "Xem chi tiết";

  const actionLabels: Record<string, string> = {
    CUSTOMER_APPLICATION_INTAKE: "Tiếp nhận đơn",
    APPLICATION_REVIEW: "Xem xét đơn",
    SURVEILLANCE_CHANGE_REVIEW: "Xem xét thay đổi",
    F04_TEAM_APPOINTMENT: "Phân công đoàn",
    AUDIT_PLAN: "Lập kế hoạch",
    AUDIT_EXECUTION: "Thực hiện đánh giá",
    CAP_ACTION_OR_REVIEW: "Xử lý NC/CAP",
    REVIEWER_ASSIGNMENT: "Phân công thẩm xét",
    TECHNICAL_REVIEW: "Thẩm xét hồ sơ",
    CERTIFICATION_DECISION: "Ra quyết định",
    CERTIFICATE_ISSUE: "Phát hành chứng chỉ",
  };

  return actionLabels[normalizeWorkType(item.work_type)] ?? "Xử lý";
}

function getTaskTitle(item: Pick<WorkTaskItem, "title" | "work_type">) {
  const normalizedTitle = normalizeWorkType(item.title);
  const normalizedType = normalizeWorkType(item.work_type);
  if (normalizedTitle === normalizedType || workTypeLabels[normalizedTitle]) {
    return workTypeLabels[normalizedTitle] ?? getWorkTypeLabel(item.work_type);
  }
  return item.title;
}

const statusLabels: Record<string, string> = {
  active: "Đang hiệu lực",
  assigned: "Đã phân công",
  corrective_action_required: "Chờ khắc phục NC",
  cancelled: "Đã hủy",
  done: "Đã hoàn thành",
  draft: "Bản nháp",
  in_progress: "Đang xử lý",
  in_review: "Đang thẩm xét",
  issued: "Đã phát hành",
  pending: "Chờ xử lý",
  pending_decision: "Chờ quyết định",
  pending_technical_review: "Chờ thẩm xét kỹ thuật",
  planned: "Đã lập kế hoạch",
  open: "Mới mở",
  project_created: "Đã tạo hồ sơ",
  resubmitted: "Đã gửi lại",
  response_submitted: "Đã gửi phản hồi",
  revision_required: "Yêu cầu bổ sung",
  submitted: "Đã gửi",
  technical_review_completed: "Đã thẩm xét kỹ thuật",
  under_review: "Đang xem xét",
};

function normalize(value?: string | null) {
  return (value ?? "").trim().toLowerCase();
}

function getStatusLabel(value?: string | null) {
  const status = normalize(value);
  return statusLabels[status] ?? status.replaceAll("_", " ");
}

// Display known unassigned role codes as role labels, not as person names.
const taskAssigneeRoleLabels: Record<string, string> = {
  ADMIN: "Quản trị viên hệ thống",
  AUDITOR: "Chuyên gia đánh giá",
  COORDINATOR: "Điều phối viên chứng nhận",
  DECISION_MAKER: "Người ra quyết định",
  LEAD_AUDITOR: "Trưởng đoàn đánh giá",
  SALES: "Kinh doanh",
  STAFF: "Nhân viên",
  TECHNICAL_REVIEWER: "Thẩm xét viên kỹ thuật",
  TECHNICAL_EXPERT: "Chuyên gia kỹ thuật",
  APPROVER: "Người phê duyệt",
  CERTIFICATION_MANAGER: "Quản lý chứng nhận",
  WITNESS_EVALUATOR: "Chuyên gia đánh giá chứng kiến",
  CUSTOMER: "Khách hàng",
};

function formatTaskAssignee(item: WorkTaskItem, translate: (label: string) => string) {
  const assignee = item.assignee || "";
  if (!assignee) return "—";
  if (!item.assigned_user_id && (!item.assigned_role || item.assigned_role === assignee)) {
    const label = Object.prototype.hasOwnProperty.call(taskAssigneeRoleLabels, assignee)
      ? taskAssigneeRoleLabels[assignee] : undefined;
    if (label) return translate(label);
  }
  return assignee;
}

function formatDateTime(value?: string | number | null) {
  if (!value) return "—";
  const date = dayjs(value);
  return date.isValid() ? date.format("HH:mm · DD/MM/YYYY") : "—";
}

function getDueMeta(value?: string | null) {
  if (!value) {
    return {
      label: "Chưa thiết lập",
      className: "task-due-neutral",
    };
  }

  const dueDate = dayjs(value).startOf("day");
  const today = dayjs().startOf("day");
  const days = dueDate.diff(today, "day");

  if (days < 0) {
    return {
      label: `Quá hạn ${Math.abs(days)} ngày`,
      className: "task-due-overdue",
    };
  }

  if (days === 0) {
    return {
      label: "Hạn hôm nay",
      className: "task-due-today",
    };
  }

  if (days <= 7) {
    return {
      label: `Còn ${days} ngày`,
      className: "task-due-soon",
    };
  }

  return {
    label: dueDate.format("DD/MM/YYYY"),
    className: "task-due-neutral",
  };
}
// Keep the server's SLA label and severity together. Date-only fallback is
// reserved for records without a recognized server SLA state.
function getTaskDueMeta(item: Pick<WorkTaskItem, "due_at" | "sla_state" | "sla_label">) {
  const fallback = getDueMeta(item.due_at);
  const state = item.sla_state?.toUpperCase();
  const className = state === "OVERDUE" || state?.startsWith("OVERDUE_L")
    ? "task-due-overdue"
    : state === "DUE_SOON" ? "task-due-soon"
    : state === "ON_TRACK" || state === "COMPLETED" ? "task-due-neutral"
    : fallback.className;
  return { label: item.sla_label || fallback.label, className };
}


export function MyTasksScreen({ onOpenPath }: MyTasksScreenProps) {
  const { t, displayLabel } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [openingItemId, setOpeningItemId] = useState<string | null>(null);
  const [historyItem, setHistoryItem] = useState<WorkTaskItem | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const deskRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<HTMLDivElement>(null);
  const [deskHeight, setDeskHeight] = useState<number>();
  const [serverPage, setServerPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const pageSize = 20;
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => window.clearTimeout(id);
  }, [searchTerm]);
  const screens = Grid.useBreakpoint();
  const useCaseflowDesk = Boolean(screens.xl);
  const useMobileTaskCards = !screens.lg;

  const taskQuery = useQuery({
    queryKey: ["work-tasks", "me", statusFilter, timeFilter, priorityFilter, groupFilter, debouncedSearch, serverPage],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(serverPage), limit: String(pageSize) });
      if (statusFilter !== "ACTIVE") params.set("status", statusFilter);
      if (timeFilter !== "all") params.set("due", timeFilter);
      if (priorityFilter !== "all") params.set("priority", priorityFilter === "important" ? "IMPORTANT" : priorityFilter);
      if (groupFilter !== "all") params.set("work_type", groupFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);
      const response = await api.get<WorkTaskResponse>(`/my-work?${params.toString()}`);
      return response.data;
    },
    staleTime: 20_000,
    // Keep filters and the search input mounted while a new page is loading.
    placeholderData: (previousData) => previousData,
  });

  const items = useMemo(() => taskQuery.data?.items ?? [], [taskQuery.data?.items]);
  const summary = taskQuery.data?.summary ?? {
    total: 0,
    overdue: 0,
    due_soon: 0,
    high_priority: 0,
  };

  // Work groups remain selectable even when the current page contains other types.
  const groupOptions = Object.keys(workTypeLabels)
    .sort((left, right) => getWorkTypeLabel(left).localeCompare(getWorkTypeLabel(right), "vi"))
    .map((value) => ({ value, label: getWorkTypeLabel(value) }));
  // Search/filter/paging are evaluated server-side after resource scope checks.
  const filteredItems = items;
  const matchingTotal = taskQuery.data?.pagination?.total ?? items.length;
  const mobilePageItems = filteredItems;

  const openTask = async (item: WorkTaskItem) => {
    if (!item.can_execute && item.can_view) {
      setHistoryItem(item);
      return;
    }

    setOpeningItemId(item.id);

    try {
      if (!item.destination_path) {
        throw new Error("Công việc chưa có đường dẫn đích hợp lệ.");
      }

      onOpenPath(item.destination_path, item.context);
    } catch (error) {
      const detail = error instanceof Error && error.constructor === Error
        ? error.message
        : getErrorMessage(error);
      message.warning(detail);
    } finally {
      setOpeningItemId(null);
    }
  };

  const columns: TableColumnsType<WorkTaskItem> = [
      {
        title: "Công việc cần xử lý",
        key: "task",
        render: (_, item) => (
          <div className="my-task-title my-task-title-v2">
            <span className={`my-task-priority-dot priority-${item.priority}`} />
            <div>
              <Space size={8} wrap>
                <Text strong>{getTaskTitle(item)}</Text>
                {item.is_delegated ? (
                  <Tag color="purple">
                    Xử lý thay cho {item.delegated_from_user?.full_name || item.delegated_from_user?.username || "người ủy quyền"}
                  </Tag>
                ) : <Text type="secondary" className="operator-record-code">Được phân công</Text>}
              </Space>
              {item.project_code ? <span className="operator-record-code">{item.project_code}</span> : null}
              {item.description ? <p>{item.description}</p> : null}
              <small>
                {item.organization_name ?? getWorkTypeLabel(item.work_type)}
                {item.assignee ? ` · Phụ trách: ${formatTaskAssignee(item, displayLabel)}` : ""}
              </small>
            </div>
          </div>
        ),
      },
      {
        title: "Nhóm nghiệp vụ",
        dataIndex: "work_type",
        key: "group",
        width: 142,
        render: (value: string) => <span>{getWorkTypeLabel(value)}</span>,
      },
      {
        title: "Trạng thái / Ưu tiên",
        key: "state",
        width: 142,
        render: (_, item) => (
          <div className="operator-task-state">
            <span>{getStatusLabel(item.status)}</span>
            <span className="operator-priority" data-priority={item.priority}>{priorityMeta[item.priority].label}</span>
          </div>
        ),
      },
      {
        title: "Hạn xử lý",
        dataIndex: "due_at",
        key: "due_at",
        width: 132,
        render: (value: string | null, item) => {
          const due = getTaskDueMeta(item);
          return (
            <Space orientation="vertical" size={2}>
              <span className={due.className}>{due.label}</span>
              {value && <small className="operator-due-date">{dayjs(value).format("DD/MM/YYYY")}</small>}
              {item.escalation_level ? (
                <Tag color={item.escalation_level === 3 ? "red" : "orange"}>
                  Mức cảnh báo {item.escalation_level}
                </Tag>
              ) : null}
            </Space>
          );
        },
      },
      {
        title: "Thao tác",
        key: "action",
        width: 168,
        fixed: "right",
        render: (_, item) => (
          <Button
            disabled={!item.can_execute && !item.can_view}
            className="operator-task-action"
            loading={openingItemId === item.id}
            onClick={() => void openTask(item)}
            size="small"
            type={item.can_execute ? "primary" : "default"}
          >
            {getTaskActionLabel(item)}
          </Button>
        ),
      },
    ];

  // Keep recovery controls mounted even when the selected server query fails.
  // A placeholder page does not confirm the currently selected filters.
  const awaitingResults = taskQuery.isLoading || taskQuery.isPlaceholderData;
  const showResults = !taskQuery.isError && !awaitingResults;
  // Resolve selection against the current authorized server projection, never a cached record.
  const selectedTask = showResults ? (filteredItems.find(item => item.id === selectedTaskId && (item.can_view || item.can_execute))
    ?? filteredItems.find(item => item.can_view || item.can_execute)) : undefined;
  const selectedDue = selectedTask ? getTaskDueMeta(selectedTask) : undefined;
  const activeFilters = Number(timeFilter !== "all") + Number(statusFilter !== "ACTIVE") + Number(priorityFilter !== "all") + Number(groupFilter !== "all");
  const showAdvancedFilters = filtersOpen || taskQuery.isError;
  const selectableTasks = filteredItems.filter(item => item.can_view || item.can_execute);
  const selectedIndex = selectableTasks.findIndex(item => item.id === selectedTask?.id);
  // Use the actual workspace origin rather than an estimated fixed header height.
  // Keep the action in view on short desktop screens; natural scrolling on smaller screens.
  useLayoutEffect(() => {
    const desk = deskRef.current;
    if (!desk) return;
    const measure = () => {
      const top = desk.getBoundingClientRect().top + window.scrollY;
      setDeskHeight(Math.max(280, Math.floor(window.innerHeight - top - 42)));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    const body = desk.parentElement;
    if (body) for (const child of Array.from(body.children)) if (child !== desk) observer.observe(child);
    const heading = desk.closest(".caseflow-workspace")?.querySelector(".my-tasks-heading");
    if (heading) observer.observe(heading);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [showResults, useCaseflowDesk, showAdvancedFilters, activeFilters, searchTerm]);

  const selectRelative = (direction: number, focusRow = false) => {
    const next = selectableTasks[selectedIndex + direction];
    if (!next) return;
    setSelectedTaskId(next.id);
    const row = Array.from(queueRef.current?.querySelectorAll<HTMLButtonElement>(".caseflow-task-row") ?? [])
      .find(button => button.dataset.taskId === next.id);
    if (row) {
      row.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (focusRow) row.focus({ preventScroll: true });
    }
  };

  return (
    <div className="my-tasks-screen my-tasks-screen-v2 operator-workspace caseflow-workspace caseflow-assurance" data-filters-open={showAdvancedFilters}>
      <div className="screen-heading-row my-tasks-heading">
        <div>
          <Title level={1}>Công việc</Title>
          <Text type="secondary">{t("Theo dõi, ưu tiên và xử lý công việc được phân công.")}</Text>
        </div>
        <div className="caseflow-heading-actions">
          <span className="caseflow-sync-time">{t("Dữ liệu cập nhật lúc")} {formatDateTime(showResults ? taskQuery.data?.generated_at : null)}</span>
        <Tooltip title={t("Tải lại dữ liệu công việc từ máy chủ")} trigger={["hover", "focus"]}>
          <Button aria-label={t("Làm mới")} className="caseflow-refresh"
            icon={<ReloadOutlined />} loading={taskQuery.isFetching}
            onClick={() => void taskQuery.refetch()}>{t("Làm mới")}</Button>
        </Tooltip>
        </div>
      </div>

      <Card className="my-tasks-table-card my-tasks-table-card-v2 operator-work-surface" variant="borderless">
        <section className="my-tasks-kpi-grid my-tasks-kpi-grid-v2 operator-work-summary" aria-label={t("Lọc công việc theo chỉ số")}>
          <Tooltip title={t("Bỏ lọc thời hạn; giữ các điều kiện lọc khác.")} trigger={["hover", "focus"]}>
            <button type="button" aria-pressed={timeFilter === "all"}
              onClick={() => { setTimeFilter("all"); setServerPage(1); }}>
              <CheckCircleOutlined className="caseflow-metric-icon" />
              <span className="caseflow-metric-copy"><span>{t("Tổng việc cần xử lý")}</span><strong>{showResults ? summary.total : "—"}</strong></span>
            </button>
          </Tooltip>
          <Tooltip title={t("Chỉ hiển thị công việc quá hạn theo SLA máy chủ.")} trigger={["hover", "focus"]}>
            <button type="button" aria-pressed={timeFilter === "overdue"}
              onClick={() => { setTimeFilter("overdue"); setServerPage(1); }}>
              <WarningOutlined className="caseflow-metric-icon" />
              <span className="caseflow-metric-copy"><span>{t("Đã quá hạn")}</span><strong className={showResults && summary.overdue ? "operator-overdue-count" : undefined}>{showResults ? summary.overdue : "—"}</strong></span>
            </button>
          </Tooltip>
          <Tooltip title={t("Công việc đến hạn trong 7 ngày theo dữ liệu máy chủ.")} trigger={["hover", "focus"]}>
            <button type="button" aria-pressed={timeFilter === "due_soon"}
              onClick={() => { setTimeFilter("due_soon"); setServerPage(1); }}>
              <ClockCircleOutlined className="caseflow-metric-icon" />
              <span className="caseflow-metric-copy"><span>{t("Đến hạn trong 7 ngày")}</span><strong>{showResults ? summary.due_soon : "—"}</strong></span>
            </button>
          </Tooltip>
          <Tooltip title={t("Lọc mức khẩn cấp và ưu tiên cao; bấm lại để bỏ lọc ưu tiên.")} trigger={["hover", "focus"]}>
            <button type="button" aria-pressed={priorityFilter === "important"}
              onClick={() => { setPriorityFilter(priorityFilter === "important" ? "all" : "important"); setServerPage(1); }}>
              <ThunderboltOutlined className="caseflow-metric-icon" />
              <span className="caseflow-metric-copy"><span>{t("Ưu tiên cao")}</span><strong>{showResults ? summary.high_priority : "—"}</strong></span>
            </button>
          </Tooltip>
        </section>
        <div className="caseflow-command-bar">
          <Input
            aria-label={t("Từ khóa tìm kiếm")}
            allowClear
            onChange={(event) => { setSearchTerm(event.target.value); setServerPage(1); }}
            placeholder="Tìm mã hồ sơ, khách hàng hoặc nội dung công việc..."
            prefix={<SearchOutlined />}
            value={searchTerm}
          />
          <Tooltip title={t("Lọc theo thời hạn, trạng thái, ưu tiên và nhóm nghiệp vụ")} trigger={["hover", "focus"]}>
            <Button aria-label={t("Bộ lọc")} aria-expanded={showAdvancedFilters} aria-controls="caseflow-advanced-filters"
              icon={<FilterOutlined />} className={showAdvancedFilters || activeFilters ? "caseflow-filter-active" : ""}
              onClick={() => setFiltersOpen(!showAdvancedFilters)}>{t("Bộ lọc")}{activeFilters ? ` (${activeFilters})` : ""}</Button>
          </Tooltip>
          <span className="caseflow-result-count" role="status">{taskQuery.isFetching ? t("Đang cập nhật") : showResults ? `${matchingTotal} ${t("Công việc").toLocaleLowerCase()}` : "—"}</span>
        </div>
        {showAdvancedFilters ? <div id="caseflow-advanced-filters" className="my-tasks-filters my-tasks-filters-v2 caseflow-advanced-filters">
          <Select
            aria-label="Lọc thời hạn"
            onChange={(value) => { setTimeFilter(value); setServerPage(1); }}
            options={[
              { value: "all", label: "Tất cả thời hạn" },
              { value: "overdue", label: "Đã quá hạn" },
              { value: "due_soon", label: "Đến hạn trong 7 ngày" },
              { value: "no_due", label: "Chưa có hạn" },
            ]}
            value={timeFilter}
          />
          <Select
            aria-label="Lọc trạng thái"
            onChange={(value) => { setStatusFilter(value); setServerPage(1); }}
            options={[
              { value: "ACTIVE", label: "Đang hoạt động" },
              { value: "OPEN", label: "Mới mở" },
              { value: "IN_PROGRESS", label: "Đang xử lý" },
              { value: "DONE", label: "Đã hoàn thành" },
              { value: "CANCELLED", label: "Đã hủy" },
            ]}
            value={statusFilter}
          />
          <Select
            aria-label="Lọc mức ưu tiên"
            onChange={(value) => { setPriorityFilter(value); setServerPage(1); }}
            options={[
              { value: "all", label: "Tất cả ưu tiên" },
              { value: "important", label: "Khẩn cấp & ưu tiên cao" },
              { value: "URGENT", label: "Khẩn cấp" },
              { value: "HIGH", label: "Ưu tiên cao" },
              { value: "NORMAL", label: "Bình thường" },
              { value: "LOW", label: "Ưu tiên thấp" },
            ]}
            value={priorityFilter}
          />
          <Select
            aria-label="Lọc nhóm nghiệp vụ"
            onChange={(value) => { setGroupFilter(value); setServerPage(1); }}
            options={[
              { value: "all", label: "Tất cả nghiệp vụ" },
              ...groupOptions,
            ]}
            value={groupFilter}
          />
        </div> : <div id="caseflow-advanced-filters" hidden />}

        {searchTerm || statusFilter !== "ACTIVE" || [timeFilter, priorityFilter, groupFilter].some((item) => item !== "all") ? (
          <Button type="link" onClick={() => {
            setSearchTerm(""); setDebouncedSearch(""); setStatusFilter("ACTIVE"); setServerPage(1);
            setTimeFilter("all"); setPriorityFilter("all"); setGroupFilter("all");
          }}>{t("Xóa bộ lọc")}</Button>
        ) : null}

        {taskQuery.isError ? (
          <Alert type="error" showIcon title={t("Không thể tải công việc")}
            description={getErrorMessage(taskQuery.error)}
            action={<Button loading={taskQuery.isFetching} onClick={() => void taskQuery.refetch()}>{t("Thử lại")}</Button>} />
        ) : awaitingResults ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : useCaseflowDesk ? (
          <div className="caseflow-desk" ref={deskRef} style={deskHeight === undefined ? undefined : { height: deskHeight }}>
            <section className="caseflow-queue" aria-label={t("Danh sách xử lý")}>
              <div className="caseflow-pane-heading"><h3>{t("Danh sách xử lý")}</h3><span>{filteredItems.length}/{matchingTotal}</span></div>
              <div className="caseflow-queue-scroll" ref={queueRef}>
                {filteredItems.length ? filteredItems.map(item => {
                  const due = getTaskDueMeta(item);
                  return (
                    <button type="button" className="caseflow-task-row" key={item.id} data-task-id={item.id}
                      aria-current={selectedTask?.id === item.id ? "true" : undefined}
                      disabled={!item.can_execute && !item.can_view}
                      onKeyDown={event => {
                        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                          event.preventDefault();
                          const index = selectableTasks.findIndex(task => task.id === item.id);
                          const next = selectableTasks[index + (event.key === "ArrowDown" ? 1 : -1)];
                          if (next) {
                            setSelectedTaskId(next.id);
                            const row = Array.from(queueRef.current?.querySelectorAll<HTMLButtonElement>(".caseflow-task-row") ?? []).find(button => button.dataset.taskId === next.id);
                            row?.focus();
                          }
                        }
                      }}
                      onClick={() => setSelectedTaskId(item.id)}>
                      <span className="caseflow-task-glyph" data-priority={item.priority}><TaskTypeIcon type={item.work_type} /></span>
                      <span className="caseflow-task-copy" data-sla={item.sla_state}>
                        <strong>{getTaskTitle(item)}</strong>
                        {item.organization_name && <small className="caseflow-organization">{item.organization_name}</small>}
                        <small className="caseflow-record-id">{item.project_code || getWorkTypeLabel(item.work_type)}</small>
                        {item.is_delegated && <small className="caseflow-delegated">Xử lý thay cho {item.delegated_from_user?.full_name || item.delegated_from_user?.username || "người ủy quyền"}</small>}
                      </span>
                      <span className={due.className}>{due.label}</span>
                    </button>
                  );
                }) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Không có công việc phù hợp bộ lọc")} />}
              </div>
              <div className="caseflow-queue-footer">
                <Pagination current={serverPage} onChange={setServerPage} pageSize={pageSize}
                  showSizeChanger={false} size="small" total={matchingTotal} hideOnSinglePage />
              </div>
            </section>
            <section className="caseflow-detail" aria-label={t("Ngữ cảnh công việc")}>
              {selectedTask ? <>
                <div className="caseflow-inspector-bar">
                  <span><FolderOpenOutlined /> {t("Chi tiết hồ sơ")}</span>
                  <div className="caseflow-inspector-nav">
                    <small>{selectedIndex + 1}/{selectableTasks.length}</small>
                    <Tooltip title={t("Công việc trước (↑ trong danh sách)")} trigger={["hover", "focus"]}>
                      <Button type="text" size="small" aria-label={t("Công việc trước")} icon={<UpOutlined />} disabled={selectedIndex <= 0} onClick={() => selectRelative(-1)} />
                    </Tooltip>
                    <Tooltip title={t("Công việc tiếp theo (↓ trong danh sách)")} trigger={["hover", "focus"]}>
                      <Button type="text" size="small" aria-label={t("Công việc tiếp theo")} icon={<DownOutlined />} disabled={selectedIndex >= selectableTasks.length - 1} onClick={() => selectRelative(1)} />
                    </Tooltip>
                  </div>
                </div>
                <div className="caseflow-detail-scroll">
                  <div className="caseflow-record-header">
                    <div className="caseflow-record-mark"><TaskTypeIcon type={selectedTask.work_type} /></div>
                    <div className="caseflow-record-heading">
                      <div className="caseflow-detail-eyebrow"><span>{getWorkTypeLabel(selectedTask.work_type)}</span><span className={selectedDue?.className}>{selectedDue?.label}</span></div>
                      <h2 className="caseflow-detail-title">{getTaskTitle(selectedTask)}</h2>
                      <p className="caseflow-detail-org">{selectedTask.organization_name || "—"}</p>
                      {selectedTask.project_code && <span className="caseflow-record-reference">{selectedTask.project_code}</span>}
                    </div>
                  </div>
                  <dl className="caseflow-facts">
                    <div><dt>{t("Hạn xử lý")}</dt><dd>{selectedTask.due_at ? dayjs(selectedTask.due_at).format("DD/MM/YYYY") : "—"}</dd></div>
                    <div><dt>{t("Ưu tiên")}</dt><dd className="operator-priority" data-priority={selectedTask.priority}>{priorityMeta[selectedTask.priority].label}</dd></div>
                    <div><dt>{t("Trạng thái")}</dt><dd>{getStatusLabel(selectedTask.status)}</dd></div>
                  </dl>
                  <div className="caseflow-section-heading">
                    <h3>{t("Ngữ cảnh công việc")}</h3>
                    <Tooltip title={t("Dữ liệu lấy từ công việc đang chọn. Quyền thao tác do máy chủ xác định.")} trigger={["hover", "focus", "click"]}>
                      <Button type="text" size="small" aria-label={t("Giải thích ngữ cảnh công việc")} icon={<InfoCircleOutlined />} />
                    </Tooltip>
                  </div>
                  <dl className="caseflow-context">
                    <dt>{t("Người phụ trách")}</dt><dd>{formatTaskAssignee(selectedTask, displayLabel)}</dd>
                    <dt>{t("Phân công")}</dt><dd>{selectedTask.is_delegated ? "Xử lý thay cho " + (selectedTask.delegated_from_user?.full_name || selectedTask.delegated_from_user?.username || "người ủy quyền") : t("Được phân công")}</dd>
                    {selectedTask.escalation_level ? <><dt>{t("Mức cảnh báo")}</dt><dd>{selectedTask.escalation_level}</dd></> : null}
                  </dl>
                  {selectedTask.description && <p className="caseflow-description">{selectedTask.description}</p>}
                  <details className="caseflow-record-metadata">
                    <summary>{t("Thông tin bản ghi")}</summary>
                    <dl className="caseflow-context">
                      <dt>{t("Ngày tạo")}</dt><dd>{formatDateTime(selectedTask.created_at)}</dd>
                      <dt>{t("Cập nhật cuối")}</dt><dd>{formatDateTime(selectedTask.updated_at)}</dd>
                    </dl>
                  </details>
                </div>
                <div className="caseflow-detail-footer">
                  <div className="caseflow-access-note">
                    {selectedTask.can_execute ? <FileTextOutlined /> : <LockOutlined />}
                    <span><strong>{t(selectedTask.can_execute ? "Hồ sơ nguồn" : "Chỉ xem")}</strong>
                      <small>{t(selectedTask.can_execute ? "Thao tác theo quyền hiện có." : "Không thay đổi dữ liệu nghiệp vụ.")}</small></span>
                  </div>
                  <Button className="operator-task-action" type={selectedTask.can_execute ? "primary" : "default"}
                    disabled={!selectedTask.can_execute && !selectedTask.can_view}
                    loading={openingItemId === selectedTask.id}
                    onClick={() => void openTask(selectedTask)}>
                    {getTaskActionLabel(selectedTask)} <ArrowRightOutlined />
                  </Button>
                </div>
              </> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Chọn công việc để xem chi tiết")} />}
            </section>
          </div>
        ) : useMobileTaskCards ? (
          <div className="my-task-mobile-list">
            {mobilePageItems.length ? mobilePageItems.map((item) => {
              const due = getTaskDueMeta(item);
              return (
                <article className="my-task-mobile-card" key={item.id}>
                  <div className="my-task-mobile-copy">
                    <div className="my-task-mobile-title">
                      <span className={`my-task-priority-dot priority-${item.priority}`} />
                      <div>
                        <Text strong>{getTaskTitle(item)}</Text>
                        <Space size={6} wrap>
                          {item.is_delegated ? (
                            <Tag color="purple">
                              Xử lý thay cho {item.delegated_from_user?.full_name || item.delegated_from_user?.username || "người ủy quyền"}
                            </Tag>
                          ) : <Text type="secondary" className="operator-record-code">Được phân công</Text>}
                          {item.project_code ? <span className="operator-record-code">{item.project_code}</span> : null}
                        </Space>
                      </div>
                    </div>
                    {item.description ? <p>{item.description}</p> : null}
                    <small>
                      {item.organization_name ?? getWorkTypeLabel(item.work_type)}
                      {item.assignee ? ` · Phụ trách: ${formatTaskAssignee(item, displayLabel)}` : ""}
                    </small>
                    <div className="my-task-mobile-meta">
                      <Tag color={priorityMeta[item.priority].color}>{priorityMeta[item.priority].label}</Tag>
                      <Tag>{getStatusLabel(item.status)}</Tag>
                      <span className={due.className}>
                        {due.label}
                        {item.due_at ? ` · ${dayjs(item.due_at).format("DD/MM/YYYY")}` : ""}
                      </span>
                    </div>
                  </div>
                  <Button
                    disabled={!item.can_execute && !item.can_view}
                    className="operator-task-action"
                    loading={openingItemId === item.id}
                    onClick={() => void openTask(item)}
                    size="small"
                    type={item.can_execute ? "primary" : "default"}
                  >
                    {getTaskActionLabel(item)}
                  </Button>
                </article>
              );
            }) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có công việc phù hợp bộ lọc" />
            )}
            {matchingTotal > pageSize ? (
              <Pagination
                current={serverPage}
                onChange={setServerPage}
                pageSize={pageSize}
                showSizeChanger={false}
                showTotal={(total) => `${total} công việc`}
                size="small"
                total={matchingTotal}
              />
            ) : null}
          </div>
        ) : (
          <Table<WorkTaskItem>
            loading={taskQuery.isFetching}
            columns={columns}
            dataSource={filteredItems}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có công việc phù hợp bộ lọc"
                />
              ),
            }}
            pagination={{
              current: serverPage,
              onChange: setServerPage,
              pageSize,
              total: matchingTotal,
              showSizeChanger: false,
              showTotal: (total) => `${total} công việc`,
            }}
            rowClassName={(item) => `task-row-priority-${item.priority.toLowerCase()}`}
            rowKey="id"
            scroll={{ x: 900 }}
            size="small"
          />
        )}
      </Card>

      <Modal
        footer={<Button onClick={() => setHistoryItem(null)}>Đóng</Button>}
        onCancel={() => setHistoryItem(null)}
        open={showResults && Boolean(historyItem)}
        title={<Space size={8}><span>Chi tiết công việc</span><Tag>Chỉ xem</Tag></Space>}
      >
        {historyItem ? (
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Công việc">{getTaskTitle(historyItem)}</Descriptions.Item>
            <Descriptions.Item label="Nhóm nghiệp vụ">{getWorkTypeLabel(historyItem.work_type)}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái">{getStatusLabel(historyItem.status)}</Descriptions.Item>
            <Descriptions.Item label="Hồ sơ / dự án">
              {historyItem.project_code || historyItem.organization_name || "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Người phụ trách">{formatTaskAssignee(historyItem, displayLabel)}</Descriptions.Item>
            <Descriptions.Item label="Hạn xử lý">{formatDateTime(historyItem.due_at)}</Descriptions.Item>
            <Descriptions.Item label="Cập nhật cuối">{formatDateTime(historyItem.updated_at)}</Descriptions.Item>
            <Descriptions.Item label="Mô tả">{historyItem.description || "—"}</Descriptions.Item>
            {historyItem.is_delegated ? (
              <Descriptions.Item label="Ủy quyền">
                Xử lý thay cho {historyItem.delegated_from_user?.full_name || historyItem.delegated_from_user?.username || "người ủy quyền"}
              </Descriptions.Item>
            ) : null}
          </Descriptions>
        ) : null}
        <Alert
          description="Chỉ hiển thị dấu vết công việc; không mở lại thao tác nghiệp vụ đã hoàn thành, đã hủy hoặc đang bị chặn bởi phân quyền/SoD."
          message="Bản ghi chỉ xem"
          showIcon
          style={{ marginTop: 16 }}
          type="info"
        />
      </Modal>

      <Text className="my-tasks-updated-at" type="secondary">{t("Dữ liệu cập nhật lúc")} {formatDateTime(showResults ? taskQuery.data?.generated_at : null)}</Text>
    </div>
  );
}
