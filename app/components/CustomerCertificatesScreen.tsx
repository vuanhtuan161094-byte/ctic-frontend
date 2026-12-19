"use client";

import { FilePdfOutlined, QrcodeOutlined, ReloadOutlined, SafetyCertificateOutlined, SearchOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import { Alert, Button, Card, Empty, Grid, Input, Pagination, Select, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import { buildPublicApiUrl } from "../lib/deployment-config";

const { Text, Title } = Typography;

export interface CustomerCertificate {
  id: string;
  verification_code: string;
  cert_number: string;
  version_no: number;
  issue_date: string | null;
  expire_date: string | null;
  status: string | null;
  organization_name: string;
  management_system: string | null;
  standard_name: string;
  certification_scope: string;
  series_code: string;
  project: { id: string; project_code: string };
  official_pdf_available: boolean;
  public_verification_path: string;
  public_pdf_path: string | null;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD/MM/YYYY") : "—";
}

function statusColor(value?: string | null) {
  const status = (value ?? "").toLowerCase();
  if (status === "active") return "green";
  if (status === "suspended") return "orange";
  if (["withdrawn", "expired"].includes(status)) return "red";
  return "default";
}

export function CustomerCertificatesScreen({ selectedId, onShowAll }: { selectedId?: string | null; onShowAll?: () => void }) {
  const { t } = useLanguage();
  function statusLabel(value?: string | null) {
    const key = (value ?? "").trim().toLowerCase();
    const labels: Record<string, string> = {
      active: t("Đang hiệu lực"),
      suspended: t("Đình chỉ"),
      withdrawn: t("Đã thu hồi"),
      expired: t("Hết hiệu lực"),
      replaced: t("Đã được thay thế"),
    };
    return labels[key] ?? (value || "—").replaceAll("_", " ");
  }

  const breakpoints = Grid.useBreakpoint();
  const useCompactPortalList = !breakpoints.lg;
  const [certificatePage, setCertificatePage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const query = useQuery({
    queryKey: ["customer-portal", "certificates"],
    queryFn: async () => (
      await api.get<CustomerCertificate[]>("/customer-portal/me/certificates")
    ).data,
  });

  const columns: TableColumnsType<CustomerCertificate> = [
    {
      title: t("Chứng chỉ"),
      key: "certificate",
      render: (_, item) => (
        <div className="table-primary-cell">
          <strong>{item.cert_number}</strong>
          <small>{item.series_code} · {t("Phiên bản {count}", item.version_no)}</small>
        </div>
      ),
    },
    { title: t("Tiêu chuẩn"), dataIndex: "standard_name", key: "standard_name" },
    {
      title: t("Hiệu lực"),
      key: "dates",
      render: (_, item) => <Text>{formatDate(item.issue_date)} – {formatDate(item.expire_date)}</Text>,
    },
    {
      title: t("Trạng thái"),
      dataIndex: "status",
      key: "status",
      render: (value: string | null) => <Tag color={statusColor(value)}>{statusLabel(value)}</Tag>,
    },
    {
      title: t("Tra cứu / PDF"),
      key: "actions",
      align: "right",
      render: (_, item) => (
        <Space wrap>
          <Button
            icon={<SearchOutlined />}
            onClick={() => window.open(buildPublicApiUrl(item.public_verification_path), "_blank", "noopener,noreferrer")}
            size="small"
          >
            {t("Tra cứu")}
          </Button>
          {item.verification_code && <Button size="small" icon={<QrcodeOutlined />}
            href={buildPublicApiUrl(`/public/certificates/${encodeURIComponent(item.verification_code)}/qr`)}
            aria-label={t("Tải mã QR") + " " + item.cert_number + " v" + item.version_no}>QR</Button>}
          <Button
            disabled={!item.public_pdf_path}
            icon={<FilePdfOutlined />}
            onClick={() => item.public_pdf_path && window.open(buildPublicApiUrl(item.public_pdf_path), "_blank", "noopener,noreferrer")}
            size="small"
            type={item.official_pdf_available ? "primary" : "default"}
          >
            {t("PDF chính thức")}
          </Button>
        </Space>
      ),
    },
  ];

  if (query.isError) return <Card><Alert action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>{t("Thử lại")}</Button>} title={t("Không tải được chứng chỉ")} description={getErrorMessage(query.error)} showIcon type="error" /></Card>;

  const certificates = (query.data ?? []).filter((item) => !selectedId || item.id === selectedId);
  const matches = recordMatcher(search);
  const filteredCertificates = certificates.filter((item) => (
    (status === "all" || item.status?.toLowerCase() === status)
    && matches(item.cert_number, item.series_code, item.project.project_code, item.standard_name,
      item.organization_name, item.certification_scope, item.management_system, statusLabel(item.status))
  ));
  const statusOptions = Array.from(new Set(certificates.map((item) => item.status?.toLowerCase()).filter((value): value is string => Boolean(value))))
    .map((value) => ({ label: statusLabel(value), value }));
  const certificatePageCount = Math.max(1, Math.ceil(filteredCertificates.length / 10));
  const visibleCertificatePage = Math.min(certificatePage, certificatePageCount);
  const visibleCertificates = filteredCertificates.slice((visibleCertificatePage - 1) * 10, visibleCertificatePage * 10);

  return (
    <div className="projects-screen customer-portal-screen">
      <div className="module-page-heading">
        <div>
          <span className="eyebrow">{t("Cổng khách hàng")}</span>
          <Title level={2}>{t("Chứng chỉ")}</Title>
          <Text type="secondary">{t("Tra cứu trạng thái và tải đúng PDF chính thức theo từng phiên bản chứng chỉ.")}</Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{t("Làm mới")}</Button>
      </div>
      {selectedId ? <Button onClick={onShowAll}>{t("Tất cả chứng chỉ")}</Button> : null}
      <Card className="customer-records-card" loading={query.isLoading} title={<span><SafetyCertificateOutlined /> {t("Chứng chỉ của tổ chức")}</span>}>
        {certificates.length ? (
          <>
            <div className="customer-records-toolbar">
              <Input allowClear aria-label={t("Tìm chứng chỉ")} onChange={(event) => { setSearch(event.target.value); setCertificatePage(1); }} placeholder={t("Tìm chứng chỉ, mã hồ sơ, tiêu chuẩn, phạm vi")} prefix={<SearchOutlined />} value={search} />
              <Select aria-label={t("Lọc trạng thái chứng chỉ")} onChange={(value) => { setStatus(value); setCertificatePage(1); }} options={[{ label: t("Tất cả trạng thái"), value: "all" }, ...statusOptions]} value={status} />
              <Text type="secondary">{t("{count} chứng chỉ", filteredCertificates.length)}</Text>
            </div>
            {filteredCertificates.length ? (useCompactPortalList ? (
            <>
              <div aria-label={t("Danh sách chứng chỉ")} className="portal-mobile-list">
                {visibleCertificates.map((item) => (
                  <article className="portal-mobile-card" key={item.id}>
                    <div className="portal-mobile-card__heading">
                      <div className="portal-mobile-card__identity">
                        <strong>{item.cert_number}</strong>
                        <small>{item.series_code} · {t("Phiên bản {count}", item.version_no)}</small>
                      </div>
                      <Tag color={statusColor(item.status)}>{statusLabel(item.status)}</Tag>
                    </div>
                    <div className="portal-mobile-card__meta">
                      <span>{item.organization_name}</span>
                      <span><strong>{t("Hồ sơ")}:</strong> {item.project.project_code} · {item.management_system || item.standard_name}</span>
                      <span><strong>{t("Tiêu chuẩn")}:</strong> {item.standard_name}</span>
                      <span><strong>{t("Phạm vi")}:</strong> {item.certification_scope}</span>
                      <span><strong>{t("Hiệu lực")}:</strong> {formatDate(item.issue_date)} – {formatDate(item.expire_date)}</span>
                    </div>
                    <Space className="portal-mobile-card__actions" wrap>
                      <Button
                        icon={<SearchOutlined />}
                        onClick={() => window.open(buildPublicApiUrl(item.public_verification_path), "_blank", "noopener,noreferrer")}
                        size="small"
                      >
                        {t("Tra cứu")}
                      </Button>
                      {item.verification_code && <Button size="small" icon={<QrcodeOutlined />}
                        href={buildPublicApiUrl(`/public/certificates/${encodeURIComponent(item.verification_code)}/qr`)}
                        aria-label={t("Tải mã QR") + " " + item.cert_number + " v" + item.version_no}>QR</Button>}
                      <Button
                        disabled={!item.public_pdf_path}
                        icon={<FilePdfOutlined />}
                        onClick={() => item.public_pdf_path && window.open(buildPublicApiUrl(item.public_pdf_path), "_blank", "noopener,noreferrer")}
                        size="small"
                        type={item.official_pdf_available ? "primary" : "default"}
                      >
                        {t("PDF chính thức")}
                      </Button>
                    </Space>
                  </article>
                ))}
              </div>
              {filteredCertificates.length > 10 ? (
                <Pagination
                  className="compact-mobile-pagination"
                  current={visibleCertificatePage}
                  onChange={setCertificatePage}
                  pageSize={10}
                  responsive
                  showSizeChanger={false}
                  showTotal={(total) => t("{count} chứng chỉ", total)}
                  total={filteredCertificates.length}
                />
              ) : null}
            </>
          ) : (
          <Table<CustomerCertificate>
            expandable={{ expandedRowRender: (item) => (
              <div className="cmp-record-details">
                <strong>{item.organization_name}</strong>
                <span>{t("Phạm vi")}: {item.certification_scope}</span>
                <span>{t("Hồ sơ")}: {item.project.project_code} · {item.management_system || item.standard_name}</span>
              </div>
            ) }}
            columns={columns}
            dataSource={filteredCertificates}
            loading={query.isLoading}
            pagination={{ current: visibleCertificatePage, onChange: setCertificatePage, pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
            rowKey="id"
            size="small"
            scroll={{ x: 760 }}
          />
            )) : <Empty description={t("Không có chứng chỉ khớp bộ lọc")}><Button onClick={() => { setSearch(""); setStatus("all"); setCertificatePage(1); }}>{t("Xóa bộ lọc")}</Button></Empty>}
          </>
        ) : <Empty description={selectedId ? t("Không tìm thấy phiên bản chứng chỉ được phép xem") : t("Chưa có chứng chỉ")} />}
      </Card>
    </div>
  );
}
