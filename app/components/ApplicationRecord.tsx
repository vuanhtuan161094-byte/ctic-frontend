import { Alert, App, Button, Tabs, Tag } from "antd";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, getErrorMessage } from "../lib/api";
import {
  openDocumentFile,
  downloadDocumentFile,
} from "../lib/document-file-client";
import { useLanguage } from "../lib/ui-language";

import { businessDate, type DateValue } from "../lib/business-date";
export { businessDate };
const types: Record<string, string> = {
  INITIAL: "Chứng nhận lần đầu",
  EXPANSION: "Mở rộng chứng nhận",
  TRANSFER: "Chuyển đổi chứng nhận",
  RECERTIFICATION: "Tái chứng nhận",
  SPECIAL: "Đánh giá đặc biệt",
  OTHER: "Khác",
};
export function certificationLabel(
  value: DateValue,
  label: (s: string) => string,
) {
  return value ? label(types[value.toUpperCase()] ?? value) : "—";
}
type FileRow = {
  id: string;
  original_name: string;
  version_no?: number | null;
  download_url: string;
  mime_type?: string | null;
  is_current?: boolean;
};
type Contact = { full_name?: DateValue; username?: string };
type Review = {
  submitted_at?: DateValue;
  returned_at?: DateValue;
  approved_at?: DateValue;
  workflow_status?: DateValue;
  users?: Contact | null;
  prepared_by?: Contact | null;
  approver_comment?: DateValue;
  workflow_actions?: Array<{
    created_at: string;
    to_status: string;
    comment?: DateValue;
  }>;
};
type RecordData = Partial<
  Record<
    | "application_date"
    | "certification_type"
    | "other_certification_type"
    | "certification_scope"
    | "company_name_en"
    | "headquarters_address"
    | "representative_name"
    | "representative_position"
    | "representative_phone"
    | "representative_email"
    | "representative_fax"
    | "contact_name"
    | "contact_position"
    | "contact_phone"
    | "contact_email"
    | "contact_fax"
    | "requested_audit_date"
    | "stage1_requested_date"
    | "stage2_requested_date"
    | "excluded_clauses"
    | "consultant_organization"
    | "consultant_name"
    | "associated_documents"
    | "certificate_languages"
    | "other_requests"
    | "management_system_details"
    | "outsourced_processes"
    | "updated_at"
    | "created_at"
    | "portal_status",
    DateValue
  >
> &
  Partial<
    Record<
      | "employee_count"
      | "total_employee_count"
      | "shift_count"
      | "shift1_count"
      | "shift2_count"
      | "shift3_count"
      | "site_count",
      number | null
    >
  > & {
    id: string;
    application_code: string;
    status: string;
    standard_name: string;
    declaration_accepted?: boolean;
    external_provider_used?: boolean | null;
    other_management_systems?: boolean | null;
    customers?: {
      company_name: string;
      customer_code?: string;
      tax_code?: DateValue;
      address?: DateValue;
    } | null;
    sites?: Array<{
      site_name?: DateValue;
      address: string;
      activities?: DateValue;
      employee_count?: number | null;
      is_headquarters?: boolean;
    }>;
    review?: Review | null;
    application_reviews?: Review[];
    can_edit?: boolean;
    can_submit?: boolean;
  };
const states: Record<string, string> = {
  DRAFT: "Bản nháp",
  SUBMITTED: "Đã gửi",
  UNDER_REVIEW: "Đang xem xét",
  RETURNED: "Đã trả lại",
  REVISION_REQUIRED: "Cần bổ sung",
  ACCEPTED: "Đã chấp nhận",
  APPROVED: "Đã duyệt",
  IN_CERTIFICATION: "Đã tạo hồ sơ chứng nhận",
  REJECTED: "Không chấp nhận",
  CANCELLED: "Đã hủy",
};
function FileList({ files }: { files: FileRow[] }) {
  const { t } = useLanguage();
  const { message } = App.useApp();
  async function access(file: FileRow, preview: boolean) {
    try {
      const options = {
        url: file.download_url,
        filename: file.original_name,
        mimeType: file.mime_type ?? undefined,
        title: file.original_name,
      };
      if (preview) await openDocumentFile(options);
      else await downloadDocumentFile(options);
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  }
  return files.length ? (
    <ul className="record-files">
      {files.map((file) => (
        <li key={file.id}>
          <strong>
            {file.original_name} · v{file.version_no ?? "—"}
          </strong>
          {file.is_current === false && <Tag>{t("Lịch sử")}</Tag>}
          {file.mime_type?.match(/^(image\/|application\/pdf)/) && (
            <Button onClick={() => access(file, true)}>{t("Xem file")}</Button>
          )}
          <Button onClick={() => access(file, false)}>{t("Tải xuống")}</Button>
        </li>
      ))}
    </ul>
  ) : (
    <p>{t("Chưa có tệp")}</p>
  );
}
function PortalFiles({ id }: { id: string }) {
  const { t } = useLanguage();
  const query = useQuery({
    queryKey: ["customer-portal", "documents"],
    queryFn: async () =>
      (
        await api.get<{
          applications: Array<{ id: string; documents: FileRow[] }>;
        }>("/customer-portal/me/documents")
      ).data,
  });
  if (query.isError)
    return <Button onClick={() => query.refetch()}>{t("Thử lại")}</Button>;
  if (!query.data) return <div aria-busy="true">…</div>;
  return (
    <FileList
      files={query.data.applications?.find((a) => a.id === id)?.documents ?? []}
    />
  );
}
export function ApplicationRecord({
  record: r,
  files = [],
  fileError,
  links,
  nextAction,
}: {
  record: RecordData;
  files?: FileRow[];
  fileError?: ReactNode;
  links?: ReactNode;
  nextAction?: ReactNode;
}) {
  const { t, language, displayLabel: l } = useLanguage();
  const portal = Boolean(r.portal_status);
  const review = portal ? r.review : r.application_reviews?.[0];
  const status = (
    r.portal_status ||
    review?.workflow_status ||
    r.status
  ).toUpperCase();
  const label = (key: string) => l(states[key.toUpperCase()] ?? key);
  const day = (date: DateValue) => businessDate(date, language);
  const stamp = (date: DateValue) => businessDate(date, language, true);
  const number = (value?: number | null) => value?.toLocaleString(language);
  const yn = (value?: boolean | null) =>
    value == null ? null : value ? t("Có") : t("Không");
  const sites = r.sites ?? [];
  const siteDetailsKnown = Array.isArray(r.sites);
  const siteMismatch = siteDetailsKnown && r.site_count != null && r.site_count !== sites.length;
  const required = [
    !r.standard_name?.trim() && t("Tiêu chuẩn"),
    !r.certification_scope?.trim() && t("Phạm vi"),
    !r.declaration_accepted && t("Xác nhận cam kết"),
  ].filter(Boolean);
  const owner = review?.users?.full_name || review?.users?.username;
  const action = r.can_submit
    ? t("Kiểm tra và gửi đơn")
    : r.can_edit && !r.declaration_accepted
      ? t("Xác nhận cam kết để gửi đơn")
      : status === "IN_CERTIFICATION"
        ? t("Theo dõi hồ sơ")
        : status === "SUBMITTED" && portal
          ? t("Đang chờ tiếp nhận")
          : ["SUBMITTED", "UNDER_REVIEW"].includes(status)
            ? t("Chờ kết quả xem xét")
            : null;
  const group = (items: Array<[string, ReactNode]>) => {
    const missing = items.filter(([, v]) => v == null || v === "—" || v === "");
    return (
      <>
        <dl className="record-grid">
          {items
            .filter((pair) => !missing.includes(pair))
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        {missing.length > 0 && (
          <details>
            <summary>
              {t("Chưa khai báo")} ({missing.length})
            </summary>
            {missing.map(([k]) => k).join(" · ")}
          </details>
        )}
      </>
    );
  };
  const contact = (prefix: "representative" | "contact") =>
    [
      r[`${prefix}_name`],
      r[`${prefix}_position`],
      r[`${prefix}_phone`],
      r[`${prefix}_email`],
      r[`${prefix}_fax`] ? "Fax " + r[`${prefix}_fax`] : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const events = review?.workflow_actions?.length
    ? review.workflow_actions.map((e) => [
        e.created_at,
        label(e.to_status),
        e.comment,
      ])
    : [
        [review?.submitted_at, t("Đang xem xét")],
        [review?.returned_at, t("Đã trả lại")],
        [review?.approved_at, t("Đã duyệt")],
      ];
  const timeline = [
    [r.created_at, t("Đơn đăng ký")],
    ...events,
    [r.updated_at, t("Ngày cập nhật")],
  ]
    .filter((e) => e[0])
    .sort((a, b) => Date.parse(a[0]!) - Date.parse(b[0]!));
  const siteSummary = (
    <>
      {group([
        [t("Số địa điểm trên hồ sơ"), number(r.site_count) ?? "—"],
        [t("Số bản ghi địa điểm"), siteDetailsKnown ? number(sites.length) : "—"],
      ])}
      {siteMismatch && <Alert className="record-site-discrepancy" type="warning" showIcon title={t("Số địa điểm trên hồ sơ không khớp số bản ghi chi tiết.")} />}
    </>
  );
  return (
    <div className="record-page">
      <div className="record-identity">
        <Tag
          color={
            ["ACCEPTED", "APPROVED", "IN_CERTIFICATION"].includes(status)
              ? "green"
              : ["RETURNED", "REVISION_REQUIRED", "REJECTED"].includes(status)
                ? "orange"
                : "blue"
          }
        >
          {label(status)}
        </Tag>
        <span>{day(r.application_date)}</span>
        <strong>{r.customers?.company_name}</strong>
        <span>
          {r.standard_name} · {certificationLabel(r.certification_type, l)}
        </span>
        {(nextAction === undefined ? action : nextAction) && <b>{nextAction === undefined ? action : nextAction}</b>}
        {links}
      </div>
      {!!required.length && (
        <Alert
          type="warning"
          showIcon
          title={t("Còn thiếu") + " · " + required.join(", ")}
        />
      )}
      {review?.approver_comment && (
        <Alert
          showIcon
          type="warning"
          title={t("Ý kiến xem xét")}
          description={review.approver_comment}
        />
      )}
      <Tabs
        key={r.id}
        size="small"
        items={[
          {
            key: "overview",
            label: t("Tổng quan"),
            children: (
              <>
                <h4>{t("Phạm vi")}</h4>
                <p>{r.certification_scope}</p>
                {group([
                  [t("Địa chỉ trụ sở"), r.headquarters_address],
                  [t("Người liên hệ"), contact("contact")],
                  [t("Nhân sự hiệu lực"), number(r.employee_count)],
                  [t("Ngày đánh giá đề nghị"), day(r.requested_audit_date)],
                  ...(!portal
                    ? ([
                        [t("Người xử lý"), owner || t("Chưa phân công")],
                        [
                          t("Người lập"),
                          review?.prepared_by?.full_name ||
                            review?.prepared_by?.username,
                        ],
                      ] as [string, ReactNode][])
                    : []),
                ])}
                <h4>{t("Địa điểm chứng nhận")}</h4>
                {siteSummary}
                {sites.length === 0 && <p>{t(siteDetailsKnown ? "Chưa có dữ liệu" : "Chi tiết địa điểm chưa được cung cấp")}</p>}
                {sites.map((site, i) => (
                  <div className="record-site" key={i}>
                    <b>{site.site_name || site.address}</b>
                    <span>
                      {site.site_name ? site.address : site.activities}
                    </span>
                  </div>
                ))}
                <h4>
                  {t("Xác nhận cam kết")} · {yn(r.declaration_accepted) ?? "—"}
                </h4>
              </>
            ),
          },
          {
            key: "sites",
            label: t("Địa điểm") + " (" + (siteDetailsKnown ? number(sites.length) : "—") + ")",
            children: (
              <>
                {siteSummary}
                {sites.length ? sites.map((site, i) => (
                  <section key={i}>
                    <h4>
                      {i + 1}. {site.site_name || site.address}{" "}
                      {site.is_headquarters && <Tag>{t("Trụ sở chính")}</Tag>}
                    </h4>
                    {site.site_name && <p>{site.address}</p>}
                    <p>{site.activities}</p>
                    <p>{t("Nhân sự")} · {number(site.employee_count) ?? "—"}</p>
                  </section>
                )) : <p>{t(siteDetailsKnown ? "Chưa có dữ liệu" : "Chi tiết địa điểm chưa được cung cấp")}</p>}
              </>
            ),
          },
          {
            key: "people",
            label: t("Liên hệ") + " · " + t("Nhân sự"),
            children: group([
              [t("Người đại diện"), contact("representative")],
              [t("Người liên hệ"), contact("contact")],
              [t("Tổng nhân sự"), number(r.total_employee_count)],
              [t("Nhân sự hiệu lực"), number(r.employee_count)],
              [t("Số ca"), number(r.shift_count)],
              [
                t("Nhân sự và ca làm việc"),
                [r.shift1_count, r.shift2_count, r.shift3_count]
                  .map((n) => number(n) ?? "—")
                  .join(" / "),
              ],
              [t("Tổ chức tư vấn"), r.consultant_organization],
              [t("Chuyên gia tư vấn"), r.consultant_name],
            ]),
          },
          {
            key: "more",
            label: t("Thông tin bổ sung"),
            children: group([
              [t("Tên tiếng Anh"), r.company_name_en],
              [t("Loại chứng nhận"), r.other_certification_type],
              [t("Điều khoản loại trừ"), r.excluded_clauses],
              [t("GĐ1 đề nghị"), day(r.stage1_requested_date)],
              [t("GĐ2 đề nghị"), day(r.stage2_requested_date)],
              [
                t("Quá trình thuê ngoài"),
                [yn(r.external_provider_used), r.outsourced_processes]
                  .filter(Boolean)
                  .join(" · "),
              ],
              [
                t("Thông tin hệ thống quản lý khác"),
                [yn(r.other_management_systems), r.management_system_details]
                  .filter(Boolean)
                  .join(" · "),
              ],
              [t("Ngôn ngữ chứng chỉ"), r.certificate_languages],
              [t("Yêu cầu khác"), r.other_requests],
            ]),
          },
          {
            key: "files",
            label: t("Tài liệu"),
            children: (
              <>
                {r.associated_documents && <p>{r.associated_documents}</p>}
                {portal ? (
                  <PortalFiles id={r.id} />
                ) : (
                  fileError || <FileList files={files} />
                )}
              </>
            ),
          },
          {
            key: "history",
            label: t("Lịch sử"),
            children: timeline.length ? (
              <ol className="record-timeline">
                {timeline.map(([date, text, comment], i) => (
                  <li key={i}>
                    <time>{stamp(date)}</time> <strong>{text}</strong>
                    {comment && <p>{comment}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              t("Chưa có dữ liệu")
            ),
          },
        ]}
      />
    </div>
  );
}
