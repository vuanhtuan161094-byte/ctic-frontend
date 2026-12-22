import { businessDate } from "../../lib/business-date";
import { useLanguage } from "../../lib/ui-language";
import { Button, Descriptions, List, Select, Space, Tag, Typography, Alert } from "antd";
import { ArrowLeftOutlined, DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { Breadcrumb, DomainStatusBadge, EmptyState, PageHeader, ReadOnlyState, SectionHeader } from "../design-system";
import { capSections, selectedCapVersion, type CapSection, type CapWorkspaceProjection, type CapEvidence, type CapVersion } from "./cap-model";
import "./certification-cap.css";

export interface CapWorkspaceViewProps {
  data: CapWorkspaceProjection; section: CapSection; versionId: string | null; editing: boolean;
  onSection: (section: CapSection) => void; onVersion: (id: string | null) => void;
  onOpenPath: (path: string) => void; onRefresh: () => void; onRespond: () => void;
  onReview: (version: CapVersion) => void; onClose: () => void;
  onUpload: (version: CapVersion) => void; onDownload: (file: CapEvidence) => void;
}
export function CapWorkspaceView({ data, section, versionId, editing, onSection, onVersion, onOpenPath, onRefresh, onRespond, onReview, onClose, onUpload, onDownload }: CapWorkspaceViewProps) {
  const { t, language, displayLabel } = useLanguage();
  const date = (value?: string | null) => value ? businessDate(value, language) : t("Chưa ghi nhận");
  const { finding, context, allowed_actions: actions } = data;
  const { latest, selected, versions } = selectedCapVersion(finding, versionId);
  const historical = Boolean(selected && latest && selected.id !== latest.id);
  const versionUnavailable = Boolean(versionId && !selected);
  const versionReadOnly = historical || versionUnavailable;
  const portal = data.audience === "customer";
  const auditPath = `/certifications/${encodeURIComponent(context.case_id)}/audits/${encodeURIComponent(context.audit_id)}?section=findings`;
  const primary = editing || versionReadOnly ? null : actions.respond ? { label: latest ? t("Gửi phiên bản HĐKP mới") : t("Gửi HĐKP"), run: onRespond }
    : actions.close ? { label: t("Đóng NC"), run: onClose }
      : actions.review && latest?.status === "submitted" ? { label: t("Thẩm xét CAP"), run: () => onReview(latest) } : null;
  const evidence = selected?.evidence_files ?? [];
  return <main className="cmp-cap-page" data-cap-route={`${context.case_id}:${finding.id}`}>
    <Breadcrumb items={[{ key: "cases", label: portal ? t("Hành động khắc phục") : t("Hồ sơ chứng nhận"), onNavigate: () => onOpenPath(portal ? "/portal/corrective-actions" : `/certifications/${encodeURIComponent(context.case_id)}/progress`) }, { key: "finding", label: finding.finding_code }]} />
    <PageHeader title={finding.finding_code} description={context.customer_name} secondaryActions={<Space wrap>
      <Button icon={<ArrowLeftOutlined />} onClick={() => onOpenPath(portal ? "/portal/corrective-actions" : auditPath)}>{portal ? t("Danh sách HĐKP") : t("Về cuộc đánh giá")}</Button>
      <Button aria-label={t("Tải lại HĐKP")} icon={<ReloadOutlined />} onClick={onRefresh} />
      {primary ? <Button type="primary" onClick={primary.run}>{primary.label}</Button> : null}
    </Space>} />
    <div className="cmp-cap-summary">
      <Space wrap><DomainStatusBadge domain="finding" code={finding.status === "action_accepted" ? "response_accepted" : finding.status} /><Tag>{finding.finding_type === "major_nc" ? t("NC nặng") : finding.finding_type === "minor_nc" ? t("NC nhẹ") : finding.finding_type}</Tag><span>{context.project_code} · {context.plan_code || t("Chưa cấp mã kế hoạch")}</span></Space>
      <Space wrap><span>{t("Điều khoản:")}{finding.clause || t("Chưa ghi nhận")}</span><Tag color={finding.is_overdue && finding.status !== "closed" ? "red" : undefined}>{finding.status === "closed" ? t("Đã hoàn tất") : finding.is_overdue ? t("Quá hạn") : finding.due_date ? t("Hạn HĐKP") : t("Chưa cấu hình hạn")}: {date(finding.due_date)}</Tag><span>{latest ? `${t("Phiên bản hiện hành:")} ${latest.version_no}` : t("Chưa có phản hồi")}</span></Space>
    </div>
    {finding.status === "revision_required" && latest?.review_comment ? <Alert type="warning" showIcon title={t("Yêu cầu bổ sung/chỉnh sửa")} description={latest.review_comment} /> : null}
    {versionReadOnly ? <Alert className="p09-cap-version-notice" showIcon type={versionUnavailable ? "warning" : "info"} title={versionUnavailable ? t("Phiên bản không còn khả dụng") : t("Chỉ xem phiên bản lịch sử")} description={versionUnavailable ? t("Về bản hiện hành để tiếp tục xử lý.") : t("Nội dung và bằng chứng của phiên bản này được giữ nguyên.")} action={<Button size="small" onClick={() => onVersion(null)}>{t("Về bản hiện hành")}</Button>} /> : null}
    {!versionReadOnly && !primary && !editing && !actions.upload_evidence ? <ReadOnlyState reason={t("Tài khoản hiện tại chưa có thao tác HĐKP khả dụng cho phát hiện này.")} /> : null}
    <nav className="cmp-cap-nav" aria-label={t("Nội dung HĐKP")}>{Object.entries(capSections).map(([key, label]) => <Button key={key} aria-current={section === key ? "page" : undefined} onClick={() => onSection(key as CapSection)}>{displayLabel(label)}</Button>)}</nav>
    {!(editing && section === "response") ? <section className="cmp-cap-content">
      <SectionHeader title={displayLabel(capSections[section])} />
      {section === "overview" ? <Descriptions column={1} items={[
        { key: "requirement", label: t("Yêu cầu"), children: finding.requirement || t("Chưa ghi nhận") },
        { key: "description", label: t("Mô tả phát hiện"), children: finding.description },
        { key: "evidence", label: t("Bằng chứng khách quan"), children: finding.objective_evidence || t("Chưa ghi nhận") },
        { key: "detected", label: t("Ngày phát hiện"), children: date(finding.detected_date) },
        { key: "audit", label: t("Cuộc đánh giá"), children: context.audit_type || t("Chưa ghi nhận") },
      ]} /> : null}
      {["response", "evidence", "versions", "review"].includes(section) ? <>
        {section === "evidence" && !portal ? <Button onClick={() => onOpenPath(`/projects/${encodeURIComponent(context.case_id)}?workspace=cap&audit_plan_id=${encodeURIComponent(context.audit_id)}&finding_id=${encodeURIComponent(finding.id)}&compatibility=legacy`)}>{t("Mở biểu mẫu và tài liệu hiện hữu")}</Button> : null}
        <div className="cmp-cap-version" data-version-context={versionUnavailable ? "unavailable" : historical ? "historical" : "current"}><Typography.Text strong>{versionUnavailable ? t("Không xác định được phiên bản") : historical ? t("Đang xem phiên bản lịch sử · chỉ đọc") : t("Phản hồi hiện hành")}</Typography.Text>
          <Select aria-label={t("Phiên bản HĐKP")} value={selected?.id} placeholder={versionUnavailable ? t("Chọn phiên bản") : t("Chưa có phiên bản")} onChange={onVersion} options={versions.map((version) => ({ value: version.id, label: `${t("Phiên bản")} ${version.version_no} ${version.id === latest?.id ? t("· Hiện hành") : t("· Lịch sử")}` }))} />
          {versionId && !versionReadOnly ? <Button onClick={() => onVersion(null)}>{t("Về bản hiện hành")}</Button> : null}
        </div>
        {!selected ? <EmptyState title={versionId ? t("Phiên bản không còn khả dụng") : t("Chưa có phản hồi HĐKP")} /> : <>
          <DomainStatusBadge domain="capVersion" code={selected.status} />
          {["response", "versions"].includes(section) ? <Descriptions column={1} items={[
            { key: "root", label: t("Nguyên nhân gốc rễ"), children: selected.root_cause },
            { key: "correction", label: t("Sửa chữa tức thời"), children: selected.correction },
            { key: "plan", label: t("Hành động khắc phục"), children: selected.corrective_action_plan },
            { key: "owner", label: t("Người phụ trách"), children: selected.responsible_person || t("Chưa ghi nhận") },
            { key: "target", label: t("Dự kiến hoàn thành"), children: date(selected.target_date) },
          ]} /> : null}
          {["evidence", "versions"].includes(section) ? <>
            <Typography.Title level={5}>{t("Bằng chứng · phiên bản")} {selected.version_no}</Typography.Title>
            {evidence.length ? <List dataSource={evidence} renderItem={(file) => <List.Item style={{flexWrap:"wrap",gap:8}}>
              <Space orientation="vertical" size={2} style={{minWidth:0}}>
                <Typography.Text strong style={{overflowWrap:"anywhere"}}>{file.original_name}</Typography.Text>
                <Typography.Text type="secondary">{t("Phiên bản")} {file.version_no ?? "—"} · {date(file.created_at)}</Typography.Text>
              </Space><Button icon={<DownloadOutlined />} onClick={() => onDownload(file)}>{t("Tải xuống")}</Button></List.Item>} /> : <EmptyState title={t("Chưa có bằng chứng cho phiên bản này")} />}
            {!versionReadOnly && actions.upload_evidence && selected.status === "submitted" && finding.status === "response_submitted" ? <Button onClick={() => onUpload(selected)}>{t("Tải bằng chứng")}</Button> : null}
          </> : null}
          {["review", "versions"].includes(section) ? <Descriptions column={1} items={[
            { key: "submitted", label: t("Ngày gửi"), children: date(selected.submitted_at) },
            { key: "reviewed", label: t("Ngày thẩm xét"), children: date(selected.reviewed_at) },
            { key: "comment", label: t("Kết quả/ý kiến thẩm xét"), children: selected.review_comment || t("Chưa có ý kiến thẩm xét") },
            ...(!portal ? [{ key: "reviewer", label: t("Người thẩm xét"), children: selected.reviewed_by_user?.full_name || t("Chưa ghi nhận") }] : []),
          ]} /> : null}
        </>}
      </> : null}
      {section === "activity" ? <>
        <Typography.Paragraph type="secondary">{t("Các mốc gửi và thẩm xét từ lịch sử phiên bản của phát hiện này.")}</Typography.Paragraph>
        {versions.length ? <List dataSource={[...versions].reverse()} renderItem={(version) => <List.Item><span>{t("Phiên bản")}{version.version_no} {t("· Gửi:")}{date(version.submitted_at)}{version.reviewed_at ? ` · ${t("Thẩm xét:")} ${date(version.reviewed_at)}` : ""}</span><DomainStatusBadge domain="capVersion" code={version.status} /></List.Item>} /> : <EmptyState title={t("Chưa có hoạt động phản hồi")} />}
        {finding.closed_at ? <Typography.Paragraph>{t("Đóng NC:")}{date(finding.closed_at)}{!portal && finding.close_comment ? ` · ${finding.close_comment}` : ""}</Typography.Paragraph> : null}
      </> : null}
    </section> : null}
  </main>;
}
