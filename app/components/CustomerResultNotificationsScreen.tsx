"use client";

import { FileDoneOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import { Alert, Button, Card, Empty, Grid, Input, Pagination, Select, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";

const { Text, Title } = Typography;

export interface CustomerResultNotification {
  id: string;
  notification_number: string;
  notification_date: string;
  audit_type: string;
  audit_start_date: string | null;
  audit_end_date: string | null;
  notification_result: string;
  has_certification_changes: boolean;
  organization_name: string;
  standard_name: string;
  certification_scope: string;
  next_audit_due_date: string | null;
  status: string;
  sent_at: string | null;
  plan: { id: string; plan_code: string | null };
  project: { id: string; project_code: string };
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD/MM/YYYY") : "—";
}

export function CustomerResultNotificationsScreen() {
  const { t } = useLanguage();
  function resultLabel(value?: string | null) {
    const key = (value ?? "").trim().toLowerCase();
    const labels: Record<string, string> = {
      certification_granted: t("Cấp chứng nhận"),
      certification_maintained: t("Duy trì chứng nhận"),
      certification_not_granted: t("Không cấp chứng nhận"),
      recertified: t("Tái chứng nhận"),
      amended: t("Sửa đổi chứng chỉ"),
      scope_extended: t("Mở rộng phạm vi"),
      scope_reduced: t("Thu hẹp phạm vi"),
      suspended: t("Đình chỉ chứng chỉ"),
      restored: t("Khôi phục hiệu lực"),
      withdrawn: t("Thu hồi chứng chỉ"),
    };
    return labels[key] ?? (value || "—").replaceAll("_", " ");
  }

  const breakpoints = Grid.useBreakpoint();
  const useCompactPortalList = !breakpoints.lg;
  const [resultPage, setResultPage] = useState(1);
  const [search, setSearch] = useState("");
  const [result, setResult] = useState("all");
  const query = useQuery({
    queryKey: ["customer-portal", "results"],
    queryFn: async () => (
      await api.get<CustomerResultNotification[]>("/customer-portal/me/results")
    ).data,
  });

  const columns: TableColumnsType<CustomerResultNotification> = [
    {
      title: t("Thông báo"),
      key: "notification",
      render: (_, item) => (
        <div className="table-primary-cell">
          <strong>{item.notification_number}</strong>
          <small>{formatDate(item.notification_date)} · {item.audit_type}</small>
        </div>
      ),
    },
    {
      title: t("Hồ sơ"),
      key: "project",
      render: (_, item) => (
        <div className="table-primary-cell">
          <strong>{item.project.project_code}</strong>
          <small>{item.plan.plan_code ?? "—"}</small>
        </div>
      ),
    },
    {
      title: t("Tiêu chuẩn"),
      dataIndex: "standard_name",
      key: "standard_name",
    },
    {
      title: t("Kết quả"),
      dataIndex: "notification_result",
      key: "notification_result",
      render: (value: string, item) => (
        <Tag color={item.has_certification_changes ? "orange" : "green"}>{resultLabel(value)}</Tag>
      ),
    },
    {
      title: t("Kỳ tiếp theo"),
      dataIndex: "next_audit_due_date",
      key: "next_audit_due_date",
      render: (value: string | null) => formatDate(value),
    },
  ];

  if (query.isError) return <Card><Alert action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>{t("Thử lại")}</Button>} title={t("Không tải được thông báo kết quả")} description={getErrorMessage(query.error)} showIcon type="error" /></Card>;

  const results = query.data ?? [];
  const matches = recordMatcher(search);
  const filteredResults = results.filter((item) => (
    (result === "all" || item.notification_result.toLowerCase() === result)
    && matches(item.notification_number, item.project.project_code, item.plan.plan_code, item.standard_name,
      item.organization_name, item.certification_scope, item.audit_type, resultLabel(item.notification_result))
  ));
  const resultOptions = Array.from(new Set(results.map((item) => item.notification_result.toLowerCase())))
    .map((value) => ({ label: resultLabel(value), value }));
  const resultPageCount = Math.max(1, Math.ceil(filteredResults.length / 10));
  const visibleResultPage = Math.min(resultPage, resultPageCount);
  const visibleResults = filteredResults.slice((visibleResultPage - 1) * 10, visibleResultPage * 10);

  return (
    <div className="projects-screen customer-portal-screen">
      <div className="module-page-heading">
        <div>
          <span className="eyebrow">{t("Cổng khách hàng")}</span>
          <Title level={2}>{t("Kết quả đánh giá")}</Title>
          <Text type="secondary">{t("Các thông báo kết quả F.12 đã được gửi chính thức cho tổ chức của bạn.")}</Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{t("Làm mới")}</Button>
      </div>
      <Card className="customer-records-card" loading={query.isLoading} title={<span><FileDoneOutlined /> {t("Thông báo đã gửi")}</span>}>
        {results.length ? (
          <>
            <div className="customer-records-toolbar">
              <Input allowClear aria-label={t("Tìm thông báo kết quả")} onChange={(event) => { setSearch(event.target.value); setResultPage(1); }} placeholder={t("Tìm số thông báo, hồ sơ, tiêu chuẩn")} prefix={<SearchOutlined />} value={search} />
              <Select aria-label={t("Lọc kết quả chứng nhận")} onChange={(value) => { setResult(value); setResultPage(1); }} options={[{ label: t("Tất cả kết quả"), value: "all" }, ...resultOptions]} value={result} />
              <Text type="secondary">{t("{count} thông báo", filteredResults.length)}</Text>
            </div>
            {filteredResults.length ? (useCompactPortalList ? (
            <>
              <div aria-label={t("Danh sách kết quả đánh giá")} className="portal-mobile-list">
                {visibleResults.map((item) => (
                  <article className="portal-mobile-card" key={item.id}>
                    <div className="portal-mobile-card__heading">
                      <div className="portal-mobile-card__identity">
                        <strong>{item.notification_number}</strong>
                        <small>{formatDate(item.notification_date)} · {item.audit_type}</small>
                      </div>
                      <Tag color={item.has_certification_changes ? "orange" : "green"}>{resultLabel(item.notification_result)}</Tag>
                    </div>
                    <div className="portal-mobile-card__meta">
                      <span><strong>{t("Hồ sơ")}:</strong> {item.project.project_code} · {item.plan.plan_code ?? "—"}</span>
                      <span>{item.organization_name}</span>
                      <span><strong>{t("Tiêu chuẩn")}:</strong> {item.standard_name}</span>
                      <span><strong>{t("Phạm vi")}:</strong> {item.certification_scope}</span>
                      <span><strong>{t("Ngày đánh giá")}:</strong> {formatDate(item.audit_start_date)} – {formatDate(item.audit_end_date)}</span>
                      <span><strong>{t("Ngày gửi")}:</strong> {formatDate(item.sent_at)}</span>
                      <span><strong>{t("Kỳ tiếp theo")}:</strong> {formatDate(item.next_audit_due_date)}</span>
                    </div>
                  </article>
                ))}
              </div>
              {filteredResults.length > 10 ? <Pagination className="compact-mobile-pagination" current={visibleResultPage} onChange={setResultPage} pageSize={10} responsive showSizeChanger={false} showTotal={(total) => t("{count} thông báo", total)} total={filteredResults.length} /> : null}
            </>
          ) : (
          <Table<CustomerResultNotification>
            expandable={{ expandedRowRender: (item) => (
              <div className="cmp-record-details">
                <strong>{item.organization_name}</strong>
                <span>{t("Phạm vi")}: {item.certification_scope}</span>
                <span>{t("Ngày đánh giá")}: {formatDate(item.audit_start_date)} – {formatDate(item.audit_end_date)}</span>
                <span>{t("Ngày gửi")}: {formatDate(item.sent_at)}</span>
              </div>
            ) }}
            columns={columns}
            dataSource={filteredResults}
            loading={query.isLoading}
            pagination={{ current: visibleResultPage, onChange: setResultPage, pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
            rowKey="id"
            size="small"
            scroll={{ x: 760 }}
          />
            )) : <Empty description={t("Không có thông báo khớp bộ lọc")}><Button onClick={() => { setSearch(""); setResult("all"); setResultPage(1); }}>{t("Xóa bộ lọc")}</Button></Empty>}
          </>
        ) : <Empty description={t("Chưa có thông báo kết quả được gửi")} />}
      </Card>
    </div>
  );
}
