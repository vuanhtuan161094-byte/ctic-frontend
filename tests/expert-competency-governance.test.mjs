import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('competency workflow labels and self-service boundary are explicit', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  for (const [status, label] of Object.entries({ DRAFT: 'Dự thảo', PENDING_APPROVAL: 'Chờ phê duyệt', RETURNED: 'Cần bổ sung', APPROVED: 'Đã phê duyệt', SUSPENDED: 'Tạm đình chỉ' })) {
    assert.ok(source.includes(status + ': "' + label + '"'));
  }
  const own = source.slice(source.indexOf('function OwnCompetenciesWorkspace'), source.indexOf('export function ExpertsScreen'));
  assert.match(own, /\/expert-competencies\/me/);
  assert.doesNotMatch(own, /\/approve|\/suspend|\/reactivate|\/renew/);
  assert.match(own, /\["DRAFT", "RETURNED"\]/);
  assert.match(own, /action_records\[0\]\?\.reason/);
  assert.match(source, /canManage && normalize\(record.approval_status\) === "PENDING_APPROVAL"/);
  assert.match(source, /returnCompetency\(record.id\)/);
});

test('self-service reuses the experts route from the account menu', () => {
  const shell = read('app/components/DashboardShell.tsx');
  const navigation = read('app/lib/app-navigation.ts');
  assert.match(shell, /label: t\("Năng lực của tôi"\)/);
  assert.match(shell, /<ExpertsScreen roles=\{session.user.roles\} selfService/);
  assert.match(navigation, /\/resources\/experts\?view=me/);
});

test('admin and coordinator navigation uses effective expert access next to scheduling', () => {
  const shell = read('app/components/DashboardShell.tsx');
  const navigation = read('app/lib/app-navigation.ts');
  const entry = 'if (hasRole("ADMIN", "COORDINATOR") && hasPermission("experts.read")) operations.push({ key: "experts", icon: <TeamOutlined />, label: t("Chuyên gia & năng lực") });';
  assert.ok(shell.includes(entry));
  assert.ok(shell.indexOf(entry) > shell.indexOf('operations.push({ key: "schedule-resources"'));
  assert.ok(shell.indexOf(entry) < shell.indexOf('operations.push({ key: "documents"'));
  assert.equal(shell.split('operations.push({ key: "experts"').length - 1, 1);
  assert.match(navigation, /experts: "\/resources\/experts"/);
  assert.match(shell, /<ExpertsScreen roles=\{effectiveAccess.roles\} currentUserId=\{session.user.id\}/);
});

test('expert competency screen exposes governance detail with evidence review and decision history', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /expert-competency-governance/);
  assert.match(source, /\/expert-competencies\/\$\{selectedCompetencyId\}/);
  assert.match(source, /Bằng chứng/);
  assert.match(source, /Đánh giá năng lực/);
  assert.match(source, /Lịch sử quyết định/);
});

test('competency evidence uses structured record plus secure DocumentFile attachment pipeline', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /\/expert-competencies\/\$\{selectedCompetencyId\}\/evidence/);
  assert.match(source, /formData\.append\("entity_type", "expert_competency_evidence"\)/);
  assert.match(source, /formData\.append\("document_type", "competency_evidence"\)/);
  assert.match(source, /\/document-files\/upload/);
  assert.match(source, /openDocumentFile/);
});

test('periodic competency review defaults the next review to twelve months and supports lifecycle actions', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /dayjs\(\)\.add\(12, "month"\)/);
  assert.match(source, /\/reviews`/);
  assert.match(source, /\/renew`/);
  assert.match(source, /\/reactivate`/);
});

test('evidence void and competency suspension require explicit reasons instead of destructive deletion or hard-coded reason', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /competencyVoidEvidenceForm/);
  assert.match(source, /Vô hiệu bằng chứng năng lực/);
  assert.match(source, /Nhập lý do vô hiệu/);
  assert.match(source, /competencySuspendForm/);
  assert.match(source, /Lý do đình chỉ/);
  assert.doesNotMatch(source, /Tạm đình chỉ theo quyết định quản lý năng lực/);
});

test('expert overview surfaces competency expiry review overdue and evidence gap governance signals', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /Năng lực đã hết hiệu lực/);
  assert.match(source, /Đánh giá năng lực quá hạn/);
  assert.match(source, /Thiếu bằng chứng năng lực/);
  assert.match(source, /management_action_required/);
});

test('renewal and reactivation UI respect review governance blockers', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /!selectedCompetency\.governance\.latest_review/);
  assert.match(source, /normalize\(selectedCompetency\.governance\.review_status\) === "OVERDUE"/);
  assert.match(source, /selectedCompetency\.governance\.requires_management_action/);
  assert.match(source, /Cần có đánh giá năng lực phù hợp trước khi khôi phục/);
});

test('compact competency entry uses canonical multi-IAF and subject identity', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  assert.match(source, /\/expert-competencies\/batch/);
  assert.match(source, /\/expert-competencies\/me\/batch/);
  assert.match(source, /\/industry-classifications\/iaf-scopes\?active=true/);
  assert.match(source, /mode="multiple"/);
  assert.match(source, /optionFilterProp="label"/);
  assert.doesNotMatch(source, /Vai trò bổ sung/);
  assert.match(source, /competencyRoleOptions.slice\(0, 2\)/);
  assert.doesNotMatch(source, /<Form.Item[^>]*label="(?:Mức năng lực|Cấp mã lĩnh vực|Mã NACE)"/);
  assert.match(source, /selectedExpert.account\?\.id !== currentUserId/);
  assert.doesNotMatch(source, /submitter !== currentUserId/);
  assert.equal(source.slice(source.indexOf('<div className="expert-kpi-grid">'), source.indexOf('<Card className="expert-list-card"')).match(/<Statistic/g).length, 4);
});

test('own evidence attachments use dedicated endpoints and editable-state guard', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  const own = source.slice(source.indexOf('function OwnEvidenceFiles'), source.indexOf('function OwnCompetenciesWorkspace'));
  assert.match(own, /\/document-files\/self\/competency-evidence/);
  assert.match(own, /\/document-files\/self\/competency-files/);
  assert.doesNotMatch(own, /\/document-files\/upload/);
  assert.match(own, /editable && evidence.status === "ACTIVE"/);
});

test('evidence entry is concise by type and treats the file as the detailed source', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  const fields = read('app/components/CompetencyEvidenceFields.tsx');

  assert.match(source, /<CompetencyEvidenceFields/);
  assert.match(fields, /Form\.useWatch\("evidence_type"/);
  assert.match(fields, /TRAINING_CERTIFICATE/);
  assert.match(fields, /AUDIT_LOG/);
  assert.match(fields, /WORK_EXPERIENCE/);
  assert.match(fields, /WITNESS_ASSESSMENT/);
  assert.match(fields, /INTERVIEW_TEST/);
  assert.match(fields, /CUSTOMER_FEEDBACK/);
  assert.match(fields, /AUDIT_REPORT_REVIEW/);
  assert.match(fields, /showMandays/);
  assert.match(fields, /showScore/);
  assert.match(fields, /Không cần nhập lại nội dung đã có trong tài liệu/);
  assert.match(fields, /nội dung chi tiết xem trực tiếp trong tệp minh chứng/);
  assert.doesNotMatch(source, /<Descriptions\.Item label="Mức năng lực"/);
  assert.match(source, /\/document-files\/self\/competency-evidence\/\$\{created\.id\}\/files/);
  assert.match(source, /Tệp minh chứng/);
});

 test('multi-IAF selection shows exact selected codes and disables unresolved catalog', () => {
  const source = read('app/components/ExpertsScreen.tsx');
  const field = source.slice(source.indexOf('function CompetencyIafField'), source.indexOf('function OwnEvidenceFiles'));
  assert.match(field, /autoClearSearchValue virtual=\{false\}/);
  assert.match(field, /disabled=\{query.isPending/);
  assert.match(field, /data-testid="competency-iaf-selection"/);
  assert.match(field, /selectedCodes\?\.length/);
});
