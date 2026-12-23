import { useLanguage } from "../../lib/ui-language";
import { certificationLabel } from "../ApplicationRecord";
import { ArrowRightOutlined } from "@ant-design/icons";
import { Button, Progress, Typography } from "antd";

import { ReadinessBlockerPanel, SectionHeader } from "../design-system";
import { caseCustomer, caseScope, cycleLabel, formatCaseDate, projectionBlockers } from "./case-model";
import type { CertificationCaseArea, CertificationCaseProjectionCycle, CertificationCaseWorkspaceProjection } from "./types";

export interface CertificationCaseOverviewProps {
  data: CertificationCaseWorkspaceProjection;
  cycle: CertificationCaseProjectionCycle | null;
  onNavigateArea: (area: CertificationCaseArea) => void;
}

export function CertificationCaseOverview({ data, cycle, onNavigateArea }: CertificationCaseOverviewProps) {
  const {displayLabel:l}=useLanguage();
  const customer = caseCustomer(data);
  const sites = data.standards_scope.sites;
  const reviewActions = data.recent_activity.items.slice(0, 3);
  const recentFiles = data.document_summary.groups
    .flatMap((group) => group.latest ? [group.latest] : [])
    .sort((left, right) => new Date(right.uploaded_at).getTime() - new Date(left.uploaded_at).getTime())
    .slice(0, 3);

  return (
    <div className="cmp-case-area cmp-case-overview" data-case-area="overview">
      {cycle && <div className="case-progress-line">
        <strong>{cycleLabel(cycle)}</strong>
        <Progress aria-label={l("Tiến trình")} percent={cycle.summary.completion_percentage ?? 0} size="small"/>
        {cycle.summary.total_items ? <span>{cycle.summary.completed_items ?? 0}/{cycle.summary.total_items} {l("Đã hoàn tất")}</span> : null}
      </div>}

      {data.blockers.length ? (
        <section className="cmp-case-blocker-section" aria-label={l("Điểm cần chú ý")}>
          <ReadinessBlockerPanel title={l("Điều kiện sẵn sàng")} blockers={projectionBlockers(data)} />
        </section>
      ) : null}

      <section className="cmp-case-section">
        <SectionHeader title={l("Nhận diện chứng nhận")} />
        <div className="cmp-case-identity-grid">
          <div className="cmp-case-identity-block">
            <h3>{l("Khách hàng & phạm vi")}</h3>
            <dl>
              <div><dt>{l("Khách hàng")}</dt><dd>{customer?.name ?? "Chưa xác định"}</dd></div>
              <div><dt>{l("Mã khách hàng")}</dt><dd>{customer?.code ?? "Chưa có"}</dd></div>
              <div><dt>{l("Phạm vi")}</dt><dd>{caseScope(data)}</dd></div>
              <div><dt>{l("Số địa điểm")}</dt><dd>{sites.length || "Chưa ghi nhận"}</dd></div>
            </dl>
          </div>
          <div className="cmp-case-identity-block">
            <h3>{l("Tiêu chuẩn & chương trình")}</h3>
            <dl>
              <div><dt>{l("Tiêu chuẩn / phiên bản")}</dt><dd>{data.standards_scope.display_name}</dd></div>
              <div><dt>{l("Loại chứng nhận")}</dt><dd>{certificationLabel(data.standards_scope.certification_type,l)}</dd></div>
              <div><dt>{l("Mã đơn đăng ký")}</dt><dd>{data.identity.application_reference}</dd></div>

            </dl>
          </div>
        </div>
      </section>

      {sites.length>0 && <details className="cmp-case-section">
        <summary>{l("Địa điểm chứng nhận")} · {sites.length}</summary>
        {sites.map(site=><div className="record-site" key={site.id??site.site_no}>
          <strong>{site.site_name || site.address}</strong>{site.site_name && site.address} {site.activities}
          {site.employee_count!=null && <span>{l("Nhân sự")} · {site.employee_count}</span>}
        </div>)}
      </details>}
      <section className="cmp-case-section">
        <SectionHeader
          title={l("Thông tin chu kỳ")}
          actions={<Button type="link" icon={<ArrowRightOutlined />} onClick={() => onNavigateArea("progress")}>{l("Xem toàn bộ tiến trình")}</Button>}
        />
        <div className="cmp-case-plan-strip">
          <div><span>{l("Bắt đầu dự kiến")}</span><strong>{formatCaseDate(cycle?.planned_start_date)}</strong></div>
          <div><span>{l("Kết thúc dự kiến")}</span><strong>{formatCaseDate(cycle?.planned_end_date)}</strong></div>
          <div><span>{l("Kế hoạch liên quan")}</span><strong>{cycle?.plan_ids.length || 0}</strong></div>
          <div><span>{l("Ngày công dự kiến")}</span><strong>{cycle?.planned_mandays == null ? l("Chưa ghi nhận") : `${cycle.planned_mandays} MD`}</strong></div>
        </div>
      </section>

      <div className="cmp-case-preview-grid">
        <section className="cmp-case-section">
          <SectionHeader
            title={l("Hoạt động gần đây")}
            actions={<Button type="link" onClick={() => onNavigateArea("activity")}>{l("Xem hoạt động")}</Button>}
          />
          {reviewActions.length ? reviewActions.map((action) => (
            <div className="cmp-case-preview-row" key={action.id}>
              <strong>{action.title}</strong>
              <span>{action.actor?.display_name ?? "Hệ thống nghiệp vụ"} · {formatCaseDate(action.occurred_at)}</span>
            </div>
          )) : <Typography.Text type="secondary">{l("Chưa có hoạt động")}</Typography.Text>}
        </section>

        <section className="cmp-case-section">
          <SectionHeader
            title={l("Tài liệu mới nhất")}
            actions={<Button type="link" onClick={() => onNavigateArea("documents")}>{l("Xem tài liệu")}</Button>}
          />
          {recentFiles.length ? recentFiles.map((file) => (
            <div className="cmp-case-preview-row" key={file.id}>
              <strong>{file.original_name}</strong>
              <span>Phiên bản {file.version_no} · {formatCaseDate(file.uploaded_at)}</span>
            </div>
          )) : <Typography.Text type="secondary">{l("Chưa có tệp được liên kết với hồ sơ.")}</Typography.Text>}
        </section>
      </div>
    </div>
  );
}
