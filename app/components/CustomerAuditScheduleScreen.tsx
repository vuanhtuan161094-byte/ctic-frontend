"use client";

import { CalendarOutlined, EnvironmentOutlined, ReloadOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import { Alert, Button, Card, Empty, Grid, Input, Select, Pagination, Skeleton, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import { auditTypeLabel } from "../lib/audit-type-label";

const { Text, Title } = Typography;

interface CustomerAuditPlan {
  id: string;
  plan_code: string | null;
  audit_type: string | null;
  planned_start_date: string | null;
  planned_end_date: string | null;
  location: string | null;
  audit_scope: string | null;
  audit_criteria: string | null;
  status: string | null;
  project: {
    id: string;
    project_code: string;
    standard_name: string | null;
  };
  customer: {
    customer_code: string;
    company_name: string;
  };
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD/MM/YYYY") : "—";
}

export function CustomerAuditScheduleScreen() {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  function planStatusLabel(value?: string | null) {
    const key = (value ?? "").trim().toLowerCase();
    const labels: Record<string, string> = {
      issued: t("Đã ban hành"),
      approved: t("Đã phê duyệt"),
      confirmed: t("Đã xác nhận"),
      in_progress: t("Đang thực hiện"),
      completed: t("Hoàn thành"),
      cancelled: t("Đã hủy"),
    };
    return labels[key] ?? (value || "—").replaceAll("_", " ");
  }

  const breakpoints = Grid.useBreakpoint();
  const useCompactPortalList = !breakpoints.lg;
  const [schedulePage, setSchedulePage] = useState(1);
  const query = useQuery({
    queryKey: ["customer-portal", "schedule"],
    queryFn: async () => (
      await api.get<CustomerAuditPlan[]>("/customer-portal/me/schedule")
    ).data,
  });

  const columns: TableColumnsType<CustomerAuditPlan> = [
    {
      title: t("Hồ sơ"),
      key: "project",
      render: (_, item) => (
        <div className="table-primary-cell">
          <strong>{item.project.project_code}</strong>
          <small>{item.project.standard_name ?? "—"}</small>
          <small>{item.customer.company_name}</small>
        </div>
      ),
    },
    {
      title: t("Kế hoạch"),
      key: "plan",
      render: (_, item) => (
        <Space direction="vertical" size={2}>
          <Text strong>{item.plan_code ?? t("Kế hoạch đánh giá")}</Text>
          <Tag>{auditTypeLabel(item.audit_type)}</Tag>
        </Space>
      ),
    },
    {
      title: t("Thời gian"),
      key: "date",
      render: (_, item) => (
        <Space><CalendarOutlined /><Text>{formatDate(item.planned_start_date)} – {formatDate(item.planned_end_date ?? item.planned_start_date)}</Text></Space>
      ),
    },
    {
      title: t("Địa điểm"),
      key: "location",
      render: (_, item) => item.location ? <Space><EnvironmentOutlined /><Text>{item.location}</Text></Space> : "—",
    },
    {
      title: t("Trạng thái"),
      dataIndex: "status",
      key: "status",
      render: (value: string | null) => <Tag color="blue">{planStatusLabel(value)}</Tag>,
    },
  ];

  if (query.isLoading) return <Card><Skeleton active paragraph={{ rows: 10 }} /></Card>;
  if (query.isError) {
    return (
      <Alert
        action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>{t("Thử lại")}</Button>}
        description={getErrorMessage(query.error)}
        message={t("Không tải được lịch đánh giá")}
        showIcon
        type="error"
      />
    );
  }

  const matches = recordMatcher(search);
  const plans = (query.data ?? []).filter((row) =>
    (status === "all" || row.status === status) &&
    matches(row.plan_code, row.project.project_code, row.project.standard_name, row.location,
      row.customer.company_name, row.customer.customer_code, row.audit_scope, row.audit_criteria, auditTypeLabel(row.audit_type)));
  const statuses = [...new Set(query.data?.map((row) => row.status).filter((value): value is string => Boolean(value)))];
  const schedulePageCount = Math.max(1, Math.ceil(plans.length / 10));
  const visibleSchedulePage = Math.min(schedulePage, schedulePageCount);
  const visiblePlans = plans.slice((visibleSchedulePage - 1) * 10, visibleSchedulePage * 10);

  return (
    <div className="projects-screen customer-portal-screen">
      <div className="module-page-heading">
        <div>
          <span className="eyebrow">{t("Cổng khách hàng")}</span>
          <Title level={2}>{t("Lịch đánh giá")}</Title>
          <Text type="secondary">{t("Các kế hoạch được công bố cho tổ chức của bạn.")}</Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{t("Làm mới")}</Button>
      </div>
      <Card loading={query.isLoading}>
        {query.data?.length ? (
          <div className="customer-records-toolbar">
            <Input allowClear aria-label={t("Tìm kế hoạch, địa điểm, tổ chức")} placeholder={t("Tìm kế hoạch, địa điểm, tổ chức")} value={search}
              onChange={(event) => { setSearch(event.target.value); setSchedulePage(1); }} />
            <Select aria-label={t("Trạng thái")} value={status}
              onChange={(value) => { setStatus(value); setSchedulePage(1); }}
              options={[{ value: "all", label: t("Tất cả trạng thái") }, ...statuses.map((value) => ({ value, label: planStatusLabel(value) }))]} />
            <span role="status">{t("{count} kết quả", plans.length)}</span>
          </div>
        ) : null}
        {!plans.length && query.data?.length ? (
          <Empty description={t("Không có kết quả phù hợp")}>
            <Button onClick={() => { setSearch(""); setStatus("all"); setSchedulePage(1); }}>{t("Xóa bộ lọc")}</Button>
          </Empty>
        ) : plans.length ? (
          useCompactPortalList ? (
            <>
              <div aria-label={t("Danh sách lịch đánh giá")} className="portal-mobile-list">
                {visiblePlans.map((item) => (
                  <article className="portal-mobile-card" key={item.id}>
                    <div className="portal-mobile-card__heading">
                      <div className="portal-mobile-card__identity">
                        <strong>{item.project.project_code}</strong>
                        <small>{item.project.standard_name ?? "—"}</small>
                        <small>{item.customer.company_name}</small>
                      </div>
                      <Tag color="blue">{planStatusLabel(item.status)}</Tag>
                    </div>
                    <div className="portal-mobile-card__meta">
                      <span><strong>{t("Kế hoạch")}:</strong> {item.plan_code ?? t("Kế hoạch đánh giá")} · {auditTypeLabel(item.audit_type)}</span>
                      <span><strong>{t("Thời gian")}:</strong> <CalendarOutlined /> {formatDate(item.planned_start_date)} – {formatDate(item.planned_end_date ?? item.planned_start_date)}</span>
                      <span><strong>{t("Địa điểm")}:</strong> {item.location ? <><EnvironmentOutlined /> {item.location}</> : "—"}</span>
                      {item.audit_criteria && <span><strong>{t("Tiêu chí đánh giá")}:</strong> {item.audit_criteria}</span>}
                      {item.audit_scope ? <span><strong>{t("Phạm vi")}:</strong> {item.audit_scope}</span> : null}
                    </div>
                  </article>
                ))}
              </div>
              {plans.length > 10 ? <Pagination className="compact-mobile-pagination" current={visibleSchedulePage} onChange={setSchedulePage} pageSize={10} responsive showSizeChanger={false} showTotal={(total) => t("{count} kế hoạch", total)} total={plans.length} /> : null}
            </>
          ) : (
          <Table<CustomerAuditPlan>
            expandable={{ expandedRowRender: (item) => (
              <div className="cmp-record-details">
                <span>{t("Phạm vi")}: {item.audit_scope || "—"}</span>
                <span>{t("Tiêu chí đánh giá")}: {item.audit_criteria || "—"}</span>
              </div>
            ) }}
            columns={columns}
            dataSource={plans}
            pagination={{ current: visibleSchedulePage, onChange: setSchedulePage, pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
            rowKey="id"
            scroll={{ x: 900 }}
          />
          )
        ) : <Empty description={t("Chưa có lịch đánh giá được công bố")} />}
      </Card>
    </div>
  );
}
