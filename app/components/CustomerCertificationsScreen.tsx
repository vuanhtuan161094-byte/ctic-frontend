"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Input, Pagination, Space, Typography } from "antd";

import { useState } from "react";
import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import type { CustomerCertificate } from "./CustomerCertificatesScreen";
import type { CustomerResultNotification } from "./CustomerResultNotificationsScreen";
import { api, getErrorMessage } from "../lib/api";
import {
  DetailDrawer,
  DomainStatusBadge,
  EmptyState,
  EntityList,
  EntityRow,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from "./design-system";

export interface CustomerCertificationCase {
  id: string;
  project_code: string;
  standard_name: string | null;
  status: string;
  certification_scope: string | null;
  application: {
    id: string;
    application_code: string;
  };
  customer: {
    id: string;
    customer_code: string;
    company_name: string;
  };
  created_at: string;
  updated_at: string;
}

interface CustomerCertificationsScreenProps {
  onOpenCertificate?: (id: string) => void;
  selectedCaseId?: string | null;
  onSelectCase?: (caseId: string | null) => void;
}

export function CustomerCertificationsScreen({
  selectedCaseId, onOpenCertificate,
  onSelectCase,
}: CustomerCertificationsScreenProps) {
  const { t } = useLanguage();
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["customer-portal", "certifications"],
    queryFn: async () => (
      await api.get<CustomerCertificationCase[]>("/customer-portal/me/certifications")
    ).data,
    staleTime: 20_000,
  });

  const selected = query.data?.find((item) => item.id === selectedCaseId);
  const results = useQuery({
    queryKey: ["customer-portal", "results"],
    enabled: Boolean(selected),
    queryFn: async () => (await api.get<CustomerResultNotification[]>("/customer-portal/me/results")).data,
  });
  const certificates = useQuery({
    queryKey: ["customer-portal", "certificates"],
    enabled: Boolean(selected),
    queryFn: async () => (await api.get<CustomerCertificate[]>("/customer-portal/me/certificates")).data,
  });

  if (query.isLoading) {
    return <LoadingSkeleton variant="list" rows={8} />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title={t("Không tải được hồ sơ chứng nhận")}
        description={getErrorMessage(query.error)}
        retry={{ label: t("Thử lại"), onAction: () => void query.refetch() }}
      />
    );
  }

  const matches = recordMatcher(keyword);
  const rows = query.data.filter((row) => matches(row.project_code, row.application.application_code,
    row.standard_name, row.customer.company_name, row.customer.customer_code, row.certification_scope));
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  const events = [
    ...(results.data ?? []).filter((row) => row.project.id === selected?.id).map((row) => ({
      key: "result-" + row.id, date: row.notification_date, title: row.notification_number,
      description: [row.plan.plan_code, row.audit_type, row.standard_name].filter(Boolean).join(" · "),
      certificateId: null,
    })),
    ...(certificates.data ?? []).filter((row) => row.project.id === selected?.id).map((row) => ({
      key: "certificate-" + row.id, date: row.issue_date, title: row.cert_number,
      description: [row.standard_name, "v" + row.version_no].join(" · "), certificateId: row.id,
    })),
  ].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.key.localeCompare(b.key));

  return (
    <div className="cmp-page-stack customer-portal-screen">
      <PageHeader
        identity={t("Cổng khách hàng")}
        title={t("Hồ sơ chứng nhận")}
        description={t("Theo dõi các hồ sơ chứng nhận thuộc tổ chức mà tài khoản của bạn được phép truy cập.")}
      />

      <div className="cmp-record-filter">
        <Input allowClear aria-label={t("Lọc hồ sơ")} placeholder={t("Mã hồ sơ, mã đơn, khách hàng, tiêu chuẩn…")} value={keyword}
          onChange={(event) => { setKeyword(event.target.value); setPage(1); }} />
        <span role="status">{t("{count} kết quả", rows.length)}</span>
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>{t("Làm mới")}</Button>
      </div>
      {selectedCaseId && !selected && <Alert type="warning" title={t("Không tìm thấy hồ sơ được phép xem")}
        action={<Button onClick={() => onSelectCase?.(null)}>{t("Đóng")}</Button>} />}
      <EntityList
        ariaLabel={t("Danh sách hồ sơ chứng nhận")}
        items={rows.slice((current - 1) * 10, current * 10)}
        itemKey={(item) => item.id}
        empty={keyword.trim() ? <EmptyState title={t("Không có kết quả phù hợp")} /> : (
          <EmptyState
            title={t("Chưa có hồ sơ chứng nhận")}
            description={t("Hồ sơ sẽ xuất hiện sau khi đơn đăng ký được chấp thuận và tạo hồ sơ chứng nhận.")}
          />
        )}
        renderItem={(item) => (
          <EntityRow
            title={item.project_code}
            description={`${item.customer.company_name} · ${item.standard_name ?? "Chưa xác định tiêu chuẩn"}`}
            metadata={(
              <Space wrap size={8}>
                <Typography.Text type="secondary">{t("Đơn đăng ký")} · {item.application.application_code}</Typography.Text>
                {item.certification_scope ? (
                  <Typography.Text type="secondary" style={{ overflowWrap: "anywhere" }}>
                    {item.certification_scope}
                  </Typography.Text>
                ) : null}
              </Space>
            )}
            status={<DomainStatusBadge domain="case" code={item.status} />}
            onSelect={() => onSelectCase?.(item.id)}
          />
        )}
      />

      <Pagination current={current} pageSize={10} total={rows.length} hideOnSinglePage responsive showSizeChanger={false} onChange={setPage} />
      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => onSelectCase?.(null)}
        title={selected ? `${t("Hồ sơ")} · ${selected.project_code}` : t("Hồ sơ chứng nhận")}
        size="lg"
      >
        {selected ? (
          <div className="cmp-section-stack">
            <DomainStatusBadge domain="case" code={selected.status} />
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label={t("Khách hàng")}>{selected.customer.company_name}</Descriptions.Item>
              <Descriptions.Item label={t("Mã khách hàng")}>{selected.customer.customer_code}</Descriptions.Item>
              <Descriptions.Item label={t("Tiêu chuẩn")}>{selected.standard_name ?? "—"}</Descriptions.Item>
              <Descriptions.Item label={t("Phạm vi")}>{selected.certification_scope ?? "—"}</Descriptions.Item>
              <Descriptions.Item label={t("Đơn đăng ký")}>{selected.application.application_code}</Descriptions.Item>
            </Descriptions>
            <Typography.Title level={4}>{t("Thông báo kết quả và chứng chỉ")}</Typography.Title>
            {results.isLoading || certificates.isLoading ? <LoadingSkeleton variant="list" rows={3} /> :
              results.isError || certificates.isError ? (
                <Alert title={t("Không tải được đầy đủ lịch sử")} type="error" action={<Button onClick={() => {
                  void results.refetch(); void certificates.refetch();
                }}>{t("Thử lại")}</Button>} />
              ) : events.length ? (
                <ol className="cmp-case-history">
                  {events.map((event) => (
                    <li key={event.key}>
                      <time>{event.date?.slice(0, 10) || "—"}</time>
                      <div className="cmp-record-details"><strong>{event.title}</strong><span>{event.description}</span></div>
                      {event.certificateId && <Button onClick={() => onOpenCertificate?.(event.certificateId ?? "")}>{t("Chứng chỉ")}</Button>}
                    </li>
                  ))}
                </ol>
              ) : <Typography.Text type="secondary">{t("Chưa có kết quả hoặc chứng chỉ đã công bố.")}</Typography.Text>}
            <Button onClick={() => onSelectCase?.(null)}>{t("Đóng")}</Button>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
