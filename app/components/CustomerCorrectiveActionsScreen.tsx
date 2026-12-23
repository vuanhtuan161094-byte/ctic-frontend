"use client";

import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import {
  Alert,
  Button,
  Card,
  Empty,
  Grid, Input, Select,
  Pagination,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import { auditTypeLabel } from "../lib/audit-type-label";
import CorrectiveActionWorkspaceModal from "./CorrectiveActionWorkspaceModal";

const { Text, Title } = Typography;

interface CustomerWorkspaceSummary {
  plan: {
    id: string;
    plan_code: string | null;
    audit_type: string | null;
    planned_start_date: string | null;
    planned_end_date: string | null;
    status: string | null;
  };
  project: {
    project_code: string;
    standard_name: string | null;
    status: string | null;
  };
  customer: {
    customer_code: string;
    company_name: string;
  };
  finding_summary: {
    total: number;
    open: number;
    overdue: number;
  };
}

interface CustomerCorrectiveActionsScreenProps {
  roles: string[];
  onOpenPath?: (path: string) => void;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD/MM/YYYY") : "—";
}

function customerSafeError(error: unknown, denied: string) {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 403) {
    return denied;
  }
  return getErrorMessage(error);
}

export function CustomerCorrectiveActionsScreen({ roles, onOpenPath }: CustomerCorrectiveActionsScreenProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const breakpoints = Grid.useBreakpoint();
  const useCompactPortalList = !breakpoints.lg;
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [workspacePage, setWorkspacePage] = useState(1);

  const workspacesQuery = useQuery({
    queryKey: ["customer-corrective-action-workspaces"],
    queryFn: async () => (
      await api.get<CustomerWorkspaceSummary[]>("/audit-findings/customer/workspaces")
    ).data,
    staleTime: 30_000,
    retry: false,
  });

  const workspaces = useMemo(
    () => {
      const matches = recordMatcher(search);
      return (workspacesQuery.data ?? []).filter((row) =>
        (status === "all" || (status === "open" ? row.finding_summary.open : row.finding_summary.overdue) > 0) &&
        matches(row.plan.plan_code, row.project.project_code, row.project.standard_name,
          row.customer.company_name, row.customer.customer_code, auditTypeLabel(row.plan.audit_type)));
    },
    [workspacesQuery.data, search, status],
  );
  const totals = useMemo(() => workspaces.reduce(
    (summary, workspace) => ({
      findings: summary.findings + workspace.finding_summary.total,
      open: summary.open + workspace.finding_summary.open,
      overdue: summary.overdue + workspace.finding_summary.overdue,
    }),
    { findings: 0, open: 0, overdue: 0 },
  ), [workspaces]);
  const workspacePageCount = Math.max(1, Math.ceil(workspaces.length / 10));
  const visibleWorkspacePage = Math.min(workspacePage, workspacePageCount);
  const visibleWorkspaces = workspaces.slice((visibleWorkspacePage - 1) * 10, visibleWorkspacePage * 10);

  const columns: TableColumnsType<CustomerWorkspaceSummary> = [
    {
      title: t("Hồ sơ"),
      key: "project",
      render: (_, workspace) => (
        <div className="table-primary-cell">
          <strong>{workspace.project.project_code}</strong>
          <small>{workspace.customer.company_name}</small>
          <small>{workspace.project.standard_name ?? t("Chưa xác định tiêu chuẩn")}</small>
        </div>
      ),
    },
    {
      title: t("Kế hoạch đánh giá"),
      key: "plan",
      render: (_, workspace) => (
        <div className="table-primary-cell">
          <strong>{workspace.plan.plan_code ?? t("Chưa cấp mã")}</strong>
          <small>{auditTypeLabel(workspace.plan.audit_type)} · {formatDate(workspace.plan.planned_start_date)}</small>
        </div>
      ),
    },
    {
      title: "NC/CAP",
      key: "findings",
      render: (_, workspace) => (
        <Space wrap>
          <Tag color={workspace.finding_summary.open > 0 ? "orange" : "green"}>
            {t("{count} đang xử lý", workspace.finding_summary.open)}
          </Tag>
          {workspace.finding_summary.overdue > 0 ? (
            <Tag color="red">{t("Quá hạn")} · {workspace.finding_summary.overdue}</Tag>
          ) : null}
        </Space>
      ),
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, workspace) => (
        <Button
          disabled={workspace.finding_summary.total === 0}
          icon={<AuditOutlined />}
          onClick={() => setSelectedPlanId(workspace.plan.id)}
          type={workspace.finding_summary.open > 0 ? "primary" : "default"}
        >
          {t("Mở khắc phục")}
        </Button>
      ),
    },
  ];

  if (workspacesQuery.isLoading) {
    return <Card><Skeleton active paragraph={{ rows: 10 }} /></Card>;
  }

  if (workspacesQuery.isError) {
    return (
      <Card>
        <Alert
          action={<Button icon={<ReloadOutlined />} onClick={() => void workspacesQuery.refetch()}>{t("Thử lại")}</Button>}
          description={customerSafeError(workspacesQuery.error, t("Bạn không có quyền truy cập không gian khắc phục này."))}
          title={t("Không tải được hồ sơ khắc phục")}
          showIcon
          type="error"
        />
      </Card>
    );
  }

  return (
    <div className="projects-screen customer-portal-screen">
      <div className="module-page-heading">
        <div>
          <span className="eyebrow">{t("Cổng khách hàng")}</span>
          <Title level={2}>{t("Hành động khắc phục")}</Title>
          <Text type="secondary">
            {t("Theo dõi điểm không phù hợp, gửi kế hoạch khắc phục và đính kèm bằng chứng của tổ chức bạn.")}
          </Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={workspacesQuery.isFetching} onClick={() => void workspacesQuery.refetch()}>{t("Làm mới")}</Button>
      </div>

      <section className="project-summary-grid" aria-label={t("Tổng hợp hành động khắc phục")}>
        <Card><Statistic prefix={<FolderOpenOutlined />} title={t("Kế hoạch đánh giá")} value={workspaces.length} /></Card>
        <Card><Statistic prefix={<CheckCircleOutlined />} title={t("Tổng NC")} value={totals.findings} /></Card>
        <Card><Statistic prefix={<ClockCircleOutlined />} title={t("Đang xử lý")} value={totals.open} /></Card>
        <Card><Statistic prefix={<WarningOutlined />} title={t("Quá hạn")} value={totals.overdue} styles={totals.overdue ? { content: { color: "#cf1322" } } : undefined} /></Card>
      </section>

      <Card>
        {workspacesQuery.data?.length ? (
          <div className="customer-records-toolbar">
            <Input allowClear aria-label={t("Tìm hành động khắc phục")} placeholder={t("Tìm hành động khắc phục")} value={search}
              onChange={(event) => { setSearch(event.target.value); setWorkspacePage(1); }} />
            <Select aria-label={t("Trạng thái")} value={status}
              onChange={(value) => { setStatus(value); setWorkspacePage(1); }}
              options={[{ value: "all", label: t("Tất cả trạng thái") }, { value: "open", label: t("Đang xử lý") }, { value: "overdue", label: t("Quá hạn") }]} />
            <span role="status">{t("{count} kết quả", workspaces.length)}</span>
          </div>
        ) : null}
        {!workspaces.length && workspacesQuery.data?.length ? (
          <Empty description={t("Không có kết quả phù hợp")}>
            <Button onClick={() => { setSearch(""); setStatus("all"); setWorkspacePage(1); }}>{t("Xóa bộ lọc")}</Button>
          </Empty>
        ) : workspaces.length ? (
          useCompactPortalList ? (
            <>
              <div aria-label={t("Các kế hoạch có hành động khắc phục")} className="portal-mobile-list">
                {visibleWorkspaces.map((workspace) => (
                  <article className="portal-mobile-card" key={workspace.plan.id}>
                    <div className="portal-mobile-card__heading">
                      <div className="portal-mobile-card__identity">
                        <strong>{workspace.project.project_code}</strong>
                        <small>{workspace.project.standard_name ?? t("Chưa xác định tiêu chuẩn")}</small>
                      </div>
                      <Tag color={workspace.finding_summary.open > 0 ? "orange" : "green"}>{t("{count} đang xử lý", workspace.finding_summary.open)}</Tag>
                    </div>
                    <div className="portal-mobile-card__meta">
                      <span>{workspace.customer.company_name}</span>
                      <span><strong>{t("Kế hoạch")}:</strong> {workspace.plan.plan_code ?? t("Chưa cấp mã")} · {auditTypeLabel(workspace.plan.audit_type)}</span>
                      <span><strong>{t("Thời gian")}:</strong> {formatDate(workspace.plan.planned_start_date)} – {formatDate(workspace.plan.planned_end_date)}</span>
                      <span><strong>{t("Tổng NC")}:</strong> {workspace.finding_summary.total}</span>
                      {workspace.finding_summary.overdue > 0 ? <span><strong>{t("Quá hạn")}:</strong> {workspace.finding_summary.overdue}</span> : null}
                    </div>
                    <Button
                      block
                      disabled={workspace.finding_summary.total === 0}
                      icon={<AuditOutlined />}
                      onClick={() => setSelectedPlanId(workspace.plan.id)}
                      size="small"
                      type={workspace.finding_summary.open > 0 ? "primary" : "default"}
                    >
                      {t("Mở khắc phục")}
                    </Button>
                  </article>
                ))}
              </div>
              {workspaces.length > 10 ? <Pagination className="compact-mobile-pagination" current={visibleWorkspacePage} onChange={setWorkspacePage} pageSize={10} responsive showSizeChanger={false} showTotal={(total) => t("{count} kế hoạch", total)} total={workspaces.length} /> : null}
            </>
          ) : (
            <Table<CustomerWorkspaceSummary>
              columns={columns}
              dataSource={workspaces}
              pagination={{ current: visibleWorkspacePage, onChange: setWorkspacePage, pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
              rowKey={(workspace) => workspace.plan.id}
              scroll={{ x: 760 }}
            />
          )
        ) : (
          <Empty description={t("Chưa có kế hoạch đánh giá được gán cho tài khoản này")} />
        )}
      </Card>

      <CorrectiveActionWorkspaceModal
        onOpenFinding={onOpenPath ? (id) => onOpenPath(`/portal/corrective-actions/${encodeURIComponent(id)}`) : undefined}
        onChanged={async () => {
          await workspacesQuery.refetch();
        }}
        onClose={() => setSelectedPlanId(null)}
        open={Boolean(selectedPlanId)}
        planId={selectedPlanId}
        roles={roles}
      />
    </div>
  );
}
