import { useLanguage } from "../../lib/ui-language";
import { Button, Typography } from "antd";
import "../design-system/commercial-programme-precision.css";

import { LifecycleStepper, SectionHeader } from "../design-system";
import { cycleLabel, formatCaseDate, lifecycleSteps, normalizeCaseValue } from "./case-model";
import type { CertificationCaseProjectionCycle, CertificationCaseWorkspaceProjection } from "./types";

const sourceStateLabel = (status: string) => {
  const normalized = normalizeCaseValue(status);
  if (normalized === "completed") return "Đã hoàn tất";
  if (normalized === "not_applicable") return "Không áp dụng";
  if (normalized === "pending") return "Đang chờ";
  return status;
};

export function CertificationCaseProgress({ data, cycle, onOpenAudit, onOpenPath }: { data: CertificationCaseWorkspaceProjection; cycle: CertificationCaseProjectionCycle | null; onOpenAudit: (auditId: string) => void; onOpenPath?: (path: string) => void }) {
  const {displayLabel:l}=useLanguage();
  if (!cycle) return <Typography.Text type="secondary">Chưa có dữ liệu chu kỳ để dựng tiến trình.</Typography.Text>;
  const steps = lifecycleSteps(data, cycle);

  return (
    <div className="cmp-case-area cmp-case-progress" data-case-area="progress">
      <section className="cmp-case-section">
        <SectionHeader
          title={l("Tiến trình")+" · "+cycleLabel(cycle)}
          actions={onOpenPath ? <div className="p09-caseflow-links"><Button onClick={() => onOpenPath(`/certification-projects/${encodeURIComponent(data.identity.id)}?workspace=commercial&dossier_key=${encodeURIComponent(cycle.key)}`)}>{l("Hợp đồng và thỏa thuận")}</Button><Button onClick={() => onOpenPath(`/certification-projects/${encodeURIComponent(data.identity.id)}?workspace=audit-program&dossier_key=${encodeURIComponent(cycle.key)}`)}>{l("Chương trình đánh giá")}</Button></div> : undefined}
        />
        {steps.length ? <div className="cmp-case-lifecycle"><LifecycleStepper steps={steps} /></div> : (
          <Typography.Text type="secondary">Nguồn chưa trả về thành phần tiến trình cho chu kỳ này.</Typography.Text>
        )}
      </section>

      <section className="cmp-case-section">
        <SectionHeader title={l("Thành phần nghiệp vụ")} />
        <div className="cmp-case-source-list" role="list" aria-label="Thành phần nghiệp vụ theo chu kỳ">
          {[...cycle.stages].sort((left, right) => left.item_no - right.item_no).map((item) => (
            <div className="cmp-case-source-row" role="listitem" key={`${item.document_key}-${item.item_no}`} data-source-state={normalizeCaseValue(item.status)}>
              <span className="cmp-case-source-index">{item.item_no}</span>
              <div><strong>{item.document_name}</strong><small>{l(sourceStateLabel(item.status))}</small></div>
              {item.document_key === "certificate" && (item.entity_id || item.reference_id) && onOpenPath ? <Button onClick={() => onOpenPath(`/certifications/${encodeURIComponent(data.identity.id)}/certificates/${encodeURIComponent((item.entity_id || item.reference_id)!)}`)}>{l("Mở chứng chỉ")}</Button> : null}
            </div>
          ))}
        </div>
      </section>

      <section className="cmp-case-section p09-programme-cycle">
        <SectionHeader title={l("Kế hoạch và cửa sổ đánh giá")} />
        <div className="p09-commercial-context">
          <div><span>{l("Chu kỳ đang xem")}</span><strong>{cycleLabel(cycle)}</strong></div>
          <div><span>{l("Ngày công dự kiến")}</span><strong>{cycle.planned_mandays == null ? l("Chưa ghi nhận") : `${cycle.planned_mandays} MD`}</strong></div>
          <div><span>{l("Kế hoạch liên quan")}</span><strong>{cycle.plan_ids.length}</strong></div>
        </div>
        <Typography.Text type="secondary">{l("Cửa sổ thời gian dưới đây là của chu kỳ; mở từng cuộc đánh giá để xem ngày và kế hoạch cụ thể.")}</Typography.Text>
        {cycle.plan_ids.length ? (
          <div className="cmp-case-plan-list">
            {cycle.plan_ids.map((planId, index) => (
              <article key={planId}>
                <div><strong>{cycle.plan_codes[index] ?? "Kế hoạch chưa có mã"}</strong></div>
                <div><span>{formatCaseDate(cycle.planned_start_date)}</span><span aria-hidden="true">→</span><span>{formatCaseDate(cycle.planned_end_date ?? cycle.planned_start_date)}</span></div>
                <Button onClick={() => onOpenAudit(planId)}>{l("Mở cuộc đánh giá")}</Button>
              </article>
            ))}
          </div>
        ) : <Typography.Text type="secondary">Chu kỳ chưa có kế hoạch đánh giá được liên kết.</Typography.Text>}
      </section>
    </div>
  );
}
