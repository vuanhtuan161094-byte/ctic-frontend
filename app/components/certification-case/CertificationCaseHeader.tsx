import { useLanguage } from "../../lib/ui-language";
import { ArrowLeftOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, Typography } from "antd";

import {
  DeadlineSlaBadge,
  DomainStatusBadge,
  NextActionBar,
  PageHeader,
  type DeadlineSlaState,
  type ProjectedAction,
} from "../design-system";
import { actionWorkspacePath, caseCustomer, caseScope, currentCycleItem, cycleLabel, formatCaseDate, normalizeCaseValue } from "./case-model";
import type { CertificationCaseProjectionCycle, CertificationCaseWorkspaceProjection } from "./types";

function slaState(status: CertificationCaseWorkspaceProjection["sla"]["status"]): DeadlineSlaState {
  if (status === "OVERDUE") return "OVERDUE";
  if (status === "WARNING") return "DUE_SOON";
  if (status === "NOT_APPLICABLE" || status === "NOT_CONFIGURED") return status;
  return "ON_TRACK";
}

export interface CertificationCaseHeaderProps {
  data: CertificationCaseWorkspaceProjection;
  cycle: CertificationCaseProjectionCycle | null;
  refreshing?: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onOpenCompatibility: (path: string) => void;
}

export function CertificationCaseHeader({ data, cycle, refreshing, onBack, onRefresh, onOpenCompatibility }: CertificationCaseHeaderProps) {
  const {displayLabel:l}=useLanguage();
  const customer = caseCustomer(data);
  const scope = caseScope(data);
  const currentItem = currentCycleItem(cycle);
  const compatibilityPath = actionWorkspacePath(data);
  const blockingCount = data.blockers.filter((blocker) => blocker.severity === "CRITICAL").length;
  const warningCount = data.blockers.filter((blocker) => blocker.severity === "WARNING").length;
  const viewingHistoricalCycle = Boolean(cycle && data.current_cycle && cycle.key !== data.current_cycle.key);
  const primaryAction: ProjectedAction | null = data.next_action && cycle?.key === data.current_cycle?.key ? {
    code: data.next_action.code,
    label: l(data.next_action.label),
    businessMeaning: l(data.next_action.disabled_reason || data.next_action.business_meaning),
    enabled: data.next_action.authorized && Boolean(compatibilityPath),
    disabledReason: l(data.next_action.disabled_reason ?? "Chưa có thao tác tiếp theo"),
    severity: "IMPORTANT",
    onAction: compatibilityPath ? () => onOpenCompatibility(compatibilityPath) : undefined,
  } : null;

  return (
    <section className="cmp-case-hero case-precision-hero" aria-labelledby="certification-case-title">
      <PageHeader
        title={<span id="certification-case-title">{data.identity.case_reference}</span>}
        description={(
          <div className="cmp-case-primary-identity">
            <strong>{customer?.name ?? "Chưa xác định khách hàng"}</strong>
            <span>{data.standards_scope.display_name}</span>
          </div>
        )}
        metadata={(
          <>
            <DomainStatusBadge domain="case" code={normalizeCaseValue(data.case_status)} />
            <Typography.Text type="secondary">{l("Cập nhật")} {formatCaseDate(data.identity.updated_at)}</Typography.Text>
          </>
        )}
        secondaryActions={(
          <div className="cmp-case-header-actions">
            <Button icon={<ArrowLeftOutlined />} onClick={onBack}>{l("Danh sách hồ sơ")}</Button>
            <Button icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh}>{l("Làm mới")}</Button>
          </div>
        )}
      />

      <div className="cmp-case-operational-context">
        <div className="cmp-case-operational-scope">
          <span>{l("Phạm vi chứng nhận")}</span>
          <strong>{scope}</strong>
        </div>
        <div className="cmp-case-operational-grid">
          <div><span>{l("Chu kỳ đang xem")}</span><strong>{cycle ? cycleLabel(cycle) : "Chưa có dữ liệu"}</strong></div>
          <div><span>{l(viewingHistoricalCycle ? "Bước hiện tại của hồ sơ" : "Bước hiện tại")}</span><strong>{data.current_stage?.label ?? currentItem?.document_name ?? l("Chưa xác định")}</strong></div>
          <div><span>{l("Người xử lý")}</span><strong>{l(data.responsibility?.label ?? "Chưa có thông tin tổng hợp")}</strong></div>
          <div>
            <span>{l("Hạn quan trọng")}</span>
            {data.sla.applicability === "APPLICABLE" ? (
              <DeadlineSlaBadge
                state={slaState(data.sla.status)}
                dueAt={data.sla.due_at}
                formattedDueAt={formatCaseDate(data.sla.due_at)}
                explanation={data.sla.remaining_days === null ? undefined : `${data.sla.remaining_days} ngày còn lại theo nguồn thời hạn hiện có.`}
              />
            ) : <DeadlineSlaBadge state={slaState(data.sla.status)} />}
          </div>
        </div>
      </div>

      {blockingCount || warningCount ? (
        <div className="cmp-case-alert-summary" data-severity={blockingCount ? "blocking" : "warning"}>
          <strong>{blockingCount ? l("Điều kiện đang chặn")+" · "+blockingCount : l("Điểm cần chú ý")+" · "+warningCount}</strong>
          <span>{(data.blockers.find(b=>b.severity==="CRITICAL") ?? data.blockers.find(b=>b.severity==="WARNING"))?.message}</span>
        </div>
      ) : null}

      {viewingHistoricalCycle && <div className="case-history-context" role="note">{l("Đang xem chu kỳ lịch sử. Thông tin xử lý và thời hạn ở trên thuộc hồ sơ hiện tại; không hiển thị thao tác tiếp theo cho chu kỳ này.")}</div>}
      {primaryAction ? <NextActionBar
        primaryAction={primaryAction}
      /> : null}
    </section>
  );
}
