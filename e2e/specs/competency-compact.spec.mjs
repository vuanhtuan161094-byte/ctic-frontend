import { test, expect } from '@playwright/test';

// Controlled API fixtures, never live SQL UAT or backend authorization proof.
test.use({ viewport: { width: 1784, height: 864 } });
const catalog = [{ iaf_code: '14', iaf_name: 'Cao su và sản phẩm nhựa' }, { iaf_code: '17', iaf_name: 'Kim loại cơ bản và sản phẩm kim loại' }];
const competency = (id, status = 'DRAFT') => ({ id, expert_id: 'e1', standard_code: 'ISO 9001:2015', management_system: 'QMS',
  competency_role: 'AUDITOR', competency_level: 'QUALIFIED', scope_level: 'IAF', iaf_code: '14',
  effective_date: '2026-01-01', approval_status: status, evidence_summary: 'Chứng chỉ và kinh nghiệm', evidence_records: [], action_records: [] });

async function fixture(page, { self = false, role = 'ADMIN', subject = 'other', duplicate = false, withDetails = false, withRecommendations = false, withDevelopment = false, withResources = false } = {}) {
  let completed = false;
  const session = { access_token: 'controlled-compact-fixture', user: { id: 'actor', username: 'fixture', full_name: 'Tài khoản kiểm thử', roles: [self ? 'AUDITOR' : role] } };
  const rows = self ? ['DRAFT', 'RETURNED', 'PENDING_APPROVAL', 'APPROVED', 'SUSPENDED'].map((status, i) => ({ ...competency('c' + i, status), evidence_records: [{ id: 'ev' + i, title: 'Chứng chỉ ' + i, status: 'ACTIVE' }] }))
    : [{ ...competency('pending', 'PENDING_APPROVAL'), action_records: [{ action_type: 'SUBMIT', actor_id: 'actor' }] },
      { ...competency('legacy', 'RETURNED'), scope_level: 'NACE', nace_code: '22.19', nace_revision: 'NACE_REV_2', competency_role: 'TECHNICAL_REVIEWER', competency_level: 'SENIOR' }];
  const expert = { id: 'e1', full_name: 'Nguyễn Minh An', employee_code: 'CG-001', status: 'active', profile_status: 'APPROVED',
    ...(withDetails && { email: 'an@example.test', phone: '000 000 0000', date_of_birth: '1987-01-20', gender: 'male',
      address: 'Khu thử nghiệm A', employment_type: 'internal', organization: 'Đơn vị kiểm thử', job_title: 'Trưởng đoàn',
      education_level: 'Đại học', specialization: 'Quản lý chất lượng', education_summary: 'Kỹ sư • Chứng chỉ trưởng đoàn ISO 9001:2015',
      experience_summary: 'Đánh giá hệ thống quản lý tại các cơ sở sản xuất nhựa từ năm 2020.', approved_at: '2025-12-01' }),
    account: { id: subject, username: 'expert', roles: ['AUDITOR'] }, programs: [], industry_codes: [], competencies: rows,
    summary: { approved_competencies: 1, pending_competencies: 1, audit_count: 2, certificate_count: 1 },
    work_experiences: withDetails ? [{ id: 'work-1', organization: 'Công ty Kiểm định An Bình', position: 'Chuyên gia đánh giá', start_date: '2020-01-01', industry_codes: 'IAF 14', responsibility: 'Đánh giá hệ thống chất lượng' }] : [],
    certificates: withDetails ? [{ id: 'cert-1', certificate_name: 'Chứng chỉ trưởng đoàn', certificate_number: 'LA-001', issuing_organization: 'Tổ chức đào tạo', standard_code: 'ISO 9001:2015', issue_date: '2024-01-01', expiry_date: '2028-01-01', credential_url: 'https://example.test/certificate' }] : [],
    audit_team_members: withDetails ? [{ id: 'audit-1', team_role: 'TEAM_LEADER', planned_start_date: '2026-02-01', planned_end_date: '2026-02-03', planned_mandays: 3, scopes: [{ iaf_code: '14', nace_code: '22.19' }], audit_team_appointments: { audit_plans: { id: 'plan-1', plan_code: 'PLAN-001', certification_projects: { project_code: 'PRJ-001', standard_name: 'ISO 9001:2015', certification_applications: { customers: { company_name: 'Khách hàng An Bình' } } } } } }] : [] };
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(value => sessionStorage.setItem('ctic_cmp_session', JSON.stringify(value)), session);
  await page.route(/http:\/\/(?:127\.0\.0\.1|localhost):3000\/.*/, async route => {
    const req = route.request(); const path = new URL(req.url()).pathname;
    requests.push({ path, method: req.method(), body: req.headers()['content-type']?.includes('application/json') ? req.postDataJSON() : null });
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/experts/e1/trainings/training-1/complete' && req.method() === 'POST') {
      completed = true;
      return json({id:'training-1',status:'COMPLETED'},201);
    }
    if (path === '/auth/me') return json({ user: { ...session.user, permissions: self ? [] : ['experts.read', 'competencies.read', 'competencies.manage'] } });
    if (path === '/notifications/me') return json({ items: [], summary: { total: 0, unread: 0 } });
    if (path === '/platform-branding') return json({});
    if (path === '/me/workspace') return json({ work_summary: { open: 0, in_progress: 0, overdue: 0, due_soon: 0, high_priority: 0 }, priority_work_items: [], recent_records: [], role_kpis: [] });
    if (path === '/experts/overview') return json({ experts: { total: 2 }, competencies: { approved: 3, expiring_90_days: 1, review_overdue: 1 }, certificates: {} });
    if (path === '/audit-plans') return json(withRecommendations ? [{ id: 'plan-1', plan_code: 'PLAN-001', certification_projects: { project_code: 'PRJ-001', standard_name: 'ISO 9001:2015' } }] : []);
    if (path === '/experts/recommendations') return json({
      plan: { id: 'plan-1', plan_code: 'PLAN-001', project_code: 'PRJ-001', customer_name: 'Khách hàng An Bình', standard_code: 'ISO 9001:2015', planned_start_date: '2026-09-01', planned_end_date: '2026-09-03' },
      required_scopes: [{ iaf_code: '14', nace_code: '22.19' }],
      scope_status: 'APPROVED', team_context: { missing_scope_ids: ['scope1'] },
      recommendations: withRecommendations ? [
        { checks: { program_and_role: true, schedule_available: true, availability_available: true, independence_eligible: true }, expert: { id: 'candidate-1', full_name: 'Nguyễn Minh An', employee_code: 'CG-001', email: 'an@example.test', account: { username: 'expert-an' } }, eligible: true, match_status: 'ELIGIBLE', reasons: [], eligibility_reasons: [], competencies: [competency('match-1')], coverage: { covered: 1, total: 1, scopes: [{ iaf_code: '14', nace_code: '22.19', qualified: true }] }, workload: { assigned_mandays: 2, engagement_count: 1, other_commitments: 0 } },
        { checks: { program_and_role: true, schedule_available: true, availability_available: true, independence_eligible: true }, expert: { id: 'candidate-2', full_name: 'Trần Thanh Bình', employee_code: 'CG-002' }, eligible: false, match_status: 'INSUFFICIENT_SCOPE', reasons: [], eligibility_reasons: [{ code: 'SCOPE_GAP', message: 'Thiếu phạm vi IAF 14', severity: 'BLOCK' }], competencies: [], coverage: { covered: 0, total: 1, scopes: [{ iaf_code: '14', nace_code: '22.19', qualified: false }] }, workload: { assigned_mandays: 8, engagement_count: 3, other_commitments: 1 } },
      ] : [],
    });
    if (path === '/experts/e1/development') return json({
      expert: { id: 'e1', full_name: 'Nguyễn Minh An', profile_status: 'APPROVED' },
      competencies: [], audit_plan_options: [], governance: null,
      trainings: withDevelopment ? [{ id: 'training-1', training_type: 'INTERNAL', title: 'Đào tạo ISO 9001', provider: 'CTIC', certificate_number: 'SYN-中文-101', duration_hours: 16, standard_code: 'ISO 9001:2015', start_date: '2026-01-10', status: completed ? 'COMPLETED' : 'PLANNED', attachments: [] }] : [],
      monitoring: withDevelopment ? [{ id: 'monitoring-1', monitoring_method: 'WITNESS', monitoring_content: 'Chứng kiến đánh giá tại nhà máy', plan_type: 'SCHEDULED', planned_date: '2026-03-10', status: 'PLANNED', witness_items: [{ criterion_code: 'F09-1', criterion_label: 'Chuẩn bị đánh giá', rating: '4' }], attachments: [] }] : [],
    });
    if (path === '/experts/e1/resource-governance') return json({
      requested_period: { start_datetime: '2026-01-01', end_datetime: '2026-12-31' },
      workload: { assigned_mandays: 2, engagement_count: 1, occupied_days: 3, other_commitments: 0 },
      workload_assignments: withResources ? [{ id: 'assignment-1', plan_code: 'PLAN-001', audit_type: 'STAGE_1', start_date: '2026-03-10', end_date: '2026-03-12', planned_mandays: 2, workload_type: 'OCCUPIED' }] : [],
      action_history: withResources ? [{ id: 'action-1', action_type: 'AVAILABILITY_CREATED', created_at: '2026-01-01T09:00:00', actor: { full_name: 'Quản trị viên' }, reason: 'Cập nhật lịch nguồn lực' }] : [],
      availability_periods: withResources ? [{ id: 'availability-1', availability_type: 'LEAVE', start_datetime: '2026-03-01', end_datetime: '2026-03-03', reason: 'Nghỉ phép năm', status: 'ACTIVE', created_at: '2026-01-01' }] : [],
      independence_conflicts: withResources ? [{ id: 'conflict-1', customer_id: 'customer-1', customer: { customer_code: 'KH-001', company_name: 'Khách hàng An Bình' }, conflict_type: 'CONSULTANCY', description: 'Đã tư vấn quy trình', valid_from: '2026-01-01', declaration_status: 'ACTIVE', independence_status: 'OPEN', review_note: 'Chưa review', declared_at: '2026-01-01' }] : [],
    });
    if (path === '/experts') return json([expert]);
    if (path === '/experts/e1') return json(expert);
    if (path.endsWith('/iaf-scopes')) return json(catalog);
    if (path === '/expert-competencies/me') return json(rows);
    if (path.endsWith('/batch')) return duplicate ? json({ message: 'Phạm vi đã tồn tại: IAF 14' }, 409) : json(catalog.map((c, i) => ({ ...competency('new' + i), iaf_code: c.iaf_code })));
    if (path.startsWith('/document-files/self/competency-evidence/')) return json([{ id: 'f1', original_name: 'chung-chi.txt' }]);
    if (path === '/document-files/self/competency-files/f1/download') return route.fulfill({ contentType: 'text/plain', body: 'Controlled attachment' });
    if (req.method() === 'PATCH') return json(req.postDataJSON());
    return json([]);
  });
  return { requests, errors };
}

async function openAdmin(page) {
  await page.goto('/resources/experts');
  await expect(page.getByRole('heading', { name: 'Chuyên gia & năng lực', exact: true })).toBeVisible();
  await page.locator('.expert-list-card').getByRole('button', { name: 'Mở', exact: true }).click();
  await page.getByRole('tab', { name: /Chương trình & lĩnh vực/ }).click();
}

async function selectIaf(page, code) {
  const dialog = page.getByRole('dialog', { name: /^(Thêm|Sửa) năng lực/ });
  const field = dialog.getByLabel('Phạm vi IAF');
  await expect(field).toBeEnabled();
  await field.fill(code);
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: `IAF ${code} —` });
  await expect(option).toHaveCount(1);
  await option.click();
  await expect(dialog.getByTestId('competency-iaf-selection')).toContainText(new RegExp('(?:[: ,])' + code + '(?:,|$)'));
}

async function chooseMobileOption(page, label, useTouch) {
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: label });
  await expect(option).toBeVisible();
  if (!useTouch) {
    await option.click();
    return;
  }
  await option.tap();
}

test('compact desktop, canonical multi-IAF and two primary roles', async ({ page }, info) => {
  const h = await fixture(page);
  await page.goto('/resources/experts');
  await expect(page.locator('.expert-kpi-grid .ant-statistic')).toHaveCount(4);
  await expect(page.locator('.expert-list-card tr[data-row-key="e1"]')).toBeVisible();
  expect((await page.locator('.expert-list-card').boundingBox()).y).toBeLessThan(430);
  await page.screenshot({ path: info.outputPath('experts-1784x864.png') });
  await page.locator('.expert-list-card').getByRole('button', { name: 'Mở', exact: true }).click();
  await page.getByRole('tab', { name: /Chương trình & lĩnh vực/ }).click();
  await expect(page.locator('tr[data-row-key="pending"]').getByRole('button', { name: 'Phê duyệt', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Thêm chương trình/phạm vi' }).click();
  const dialog = page.getByRole('dialog', { name: /^(Thêm|Sửa) năng lực/ });
  await dialog.getByLabel('Vai trò', { exact: true }).click();
  await expect(page.locator('.ant-select-dropdown:visible .ant-select-item-option')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await selectIaf(page, '14'); await selectIaf(page, '17');
  await expect(dialog.getByTestId('competency-iaf-selection')).toHaveText('IAF đã chọn (2): 14, 17');
  await page.keyboard.press('Escape');
  await dialog.getByLabel('Cơ sở phê duyệt / ghi chú').click();
  await expect(dialog.getByLabel('Mức năng lực')).toHaveCount(0);
  await expect(dialog.getByLabel('Mã NACE')).toHaveCount(0);
  const box = await dialog.boundingBox(); expect(box.height).toBeLessThan(750);
  await page.screenshot({ path: info.outputPath('competency-form-1784x864.png') });
  await dialog.getByRole('button', { name: 'Lưu dự thảo' }).click();
  await expect(dialog).toBeHidden();
  const batches = h.requests.filter(r => r.path === '/expert-competencies/batch');
  expect(batches).toHaveLength(1);
  const batch = batches[0];
  expect(batch.body.iaf_codes).toEqual(['14', '17']);
  expect(batch.body).not.toHaveProperty('nace_code');
  expect(batch.body).not.toHaveProperty('competency_level');
  expect(h.errors).toEqual([]);
});

test('self expert admin cannot approve; legacy NACE and role stay unchanged on edit', async ({ page }) => {
  const h = await fixture(page, { subject: 'actor' }); await openAdmin(page);
  await expect(page.locator('tr[data-row-key="pending"]').getByRole('button', { name: 'Phê duyệt', exact: true })).toBeDisabled();
  await page.locator('tr[data-row-key="legacy"]').getByRole('button', { name: 'Sửa', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /^(Thêm|Sửa) năng lực/ });
  await expect(dialog.getByLabel('Phạm vi IAF')).toBeDisabled();
  await dialog.getByLabel('Cơ sở phê duyệt / ghi chú').fill('Bổ sung hồ sơ');
  await dialog.getByRole('button', { name: 'Lưu dự thảo' }).click();
  await expect(dialog).toBeHidden();
  const patch = h.requests.find(r => r.method === 'PATCH').body;
  expect(patch.competency_role).toBe('TECHNICAL_REVIEWER');
  for (const key of ['scope_level', 'nace_code', 'nace_revision', 'competency_level']) expect(patch[key] === undefined || patch[key] === { scope_level: 'NACE', nace_code: '22.19', nace_revision: 'NACE_REV_2', competency_level: 'SENIOR' }[key]).toBe(true);
  expect(h.errors).toEqual([]);
});

test('duplicate response keeps selected IAF and entered notes', async ({ page }) => {
  await fixture(page, { duplicate: true }); await openAdmin(page);
  await page.getByRole('button', { name: 'Thêm chương trình/phạm vi' }).click();
  const dialog = page.getByRole('dialog', { name: /^(Thêm|Sửa) năng lực/ });
  await selectIaf(page, '14'); await page.keyboard.press('Escape');
  await dialog.getByLabel('Cơ sở phê duyệt / ghi chú').fill('Giữ nội dung');
  await dialog.getByRole('button', { name: 'Lưu dự thảo' }).click();
  await expect(page.getByText('Phạm vi đã tồn tại: IAF 14', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Cơ sở phê duyệt / ghi chú')).toHaveValue('Giữ nội dung');
  await expect(dialog.getByText('IAF 14 — Cao su và sản phẩm nhựa')).toBeVisible();
});

test('self evidence uses narrow upload/download routes and locks submitted states', async ({ page }, info) => {
  const h = await fixture(page, { self: true });
  await page.goto('/resources/experts?view=me');
  await expect(page.getByRole('heading', { name: 'Năng lực của tôi' })).toBeVisible();
  for (let i = 0; i < 5; i++) await page.locator(`tr[data-row-key="c${i}"] .ant-table-row-expand-icon`).click();
  await expect(page.locator('input[type="file"]')).toHaveCount(2);
  await page.getByLabel('Tệp đính kèm Chứng chỉ 0').setInputFiles({ name: 'evidence.txt', mimeType: 'text/plain', buffer: Buffer.from('Controlled upload') });
  await expect.poll(() => h.requests.some(r => r.method === 'POST' && r.path === '/document-files/self/competency-evidence/ev0/files')).toBe(true);
  await page.getByRole('button', { name: 'chung-chi.txt', exact: true }).first().click();
  await expect.poll(() => h.requests.some(r => r.path === '/document-files/self/competency-files/f1/download')).toBe(true);
  await expect(page.getByRole('button', { name: 'Phê duyệt', exact: true })).toHaveCount(0);
  expect(h.requests.some(r => ['/document-files', '/document-files/upload'].includes(r.path))).toBe(false);
  await page.screenshot({ path: info.outputPath('self-evidence-1784x864.png'), fullPage: true });
  expect(h.errors).toEqual([]);
});

test('mobile competency cards preserve scope, owner approval guard and review actions', async ({ page }, info) => {
  const h = await fixture(page, { subject: 'actor' });
  await openAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });

  const competencyView = page.locator('.expert-competency-responsive');
  await expect(competencyView.locator('.cmp-data-table--responsive')).toBeHidden();
  const cards = competencyView.locator('.cmp-responsive-card');
  await expect(cards).toHaveCount(2);

  const pending = cards.nth(0);
  await expect(pending.getByText('IAF 14', { exact: true })).toBeVisible();
  await expect(pending.getByRole('button', { name: 'Phê duyệt', exact: true })).toBeDisabled();
  await expect(pending.getByRole('button', { name: 'Yêu cầu bổ sung', exact: true })).toBeVisible();

  const returned = cards.nth(1);
  await expect(returned.getByText('NACE 22.19', { exact: true })).toBeVisible();
  await expect(returned.getByRole('button', { name: 'Sửa', exact: true })).toBeVisible();
  await expect(returned.getByRole('button', { name: 'Gửi phê duyệt', exact: true })).toBeVisible();
  const cardTitleBox = await page.locator('.expert-competency-tab-card > .ant-card-head .ant-card-head-title').boundingBox();
  const cardActionBox = await page.locator('.expert-competency-tab-card > .ant-card-head .ant-card-extra').boundingBox();
  expect(cardTitleBox).not.toBeNull();
  expect(cardActionBox).not.toBeNull();
  expect(cardActionBox.y).toBeGreaterThan(cardTitleBox.y + cardTitleBox.height - 1);
  await page.screenshot({ path: info.outputPath('expert-competencies-mobile.png') });
  expect(h.errors).toEqual([]);
});

test('mobile expert profile shows work, certificate and audit details without wide tables', async ({ page }, info) => {
  const h = await fixture(page, { withDetails: true });
  await openAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });

  const mobileSections = page.getByRole('combobox', { name: 'Mục hồ sơ chuyên gia' });
  await expect(page.locator('.expert-detail-tabs > .ant-tabs-nav')).toBeHidden();
  await mobileSections.click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Kinh nghiệm công việc' }).click();
  await expect(page.locator('.ant-select-dropdown')).toBeHidden();
  let detail = page.getByRole('tabpanel', { name: /Kinh nghiệm công việc/ }).locator('.expert-detail-responsive');
  await expect(detail.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(detail.locator('.cmp-responsive-card')).toHaveCount(1);
  await expect(detail.locator('.cmp-responsive-card').getByText('Đánh giá hệ thống chất lượng')).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByRole('button', { name: 'Sửa kinh nghiệm' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-work-mobile.png') });

  await mobileSections.click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Chứng chỉ (1)' }).click();
  await expect(page.locator('.ant-select-dropdown')).toBeHidden();
  detail = page.getByRole('tabpanel', { name: /Chứng chỉ \(/ }).locator('.expert-detail-responsive');
  await expect(detail.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(detail.locator('.cmp-responsive-card').getByText('LA-001')).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByRole('button', { name: 'Sửa chứng chỉ' })).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByRole('link', { name: 'Mở' })).toHaveAttribute('href', 'https://example.test/certificate');
  await page.screenshot({ path: info.outputPath('expert-certificate-mobile.png') });

  await mobileSections.click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Nhật ký đánh giá' }).click();
  await expect(page.locator('.ant-select-dropdown')).toBeHidden();
  detail = page.getByRole('tabpanel', { name: /Nhật ký đánh giá/ }).locator('.expert-detail-responsive');
  await expect(detail.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(detail.locator('.cmp-responsive-card').getByText('PLAN-001 · PRJ-001')).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByText('Khách hàng An Bình')).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByText('Trưởng đoàn đánh giá')).toBeVisible();
  await expect(detail.locator('.cmp-responsive-card').getByText('IAF 14 · NACE 22.19')).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-history-mobile.png') });
  expect(h.errors).toEqual([]);
});

test('mobile expert recommendation shows eligibility and scope in cards', async ({ page }, info) => {
  const h = await fixture(page, { withRecommendations: true });
  await page.goto('/resources/experts');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /Đối chiếu chuyên gia/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Đối chiếu chuyên gia theo kế hoạch' });
  await dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'PLAN-001' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);

  const results = dialog.locator('.expert-recommendation-responsive');
  await expect(results.locator('.cmp-data-table--responsive')).toBeHidden();
  const cards = results.locator('.cmp-responsive-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0).getByText('Nguyễn Minh An')).toBeVisible();
  await expect(cards.nth(0).getByText('Có thể phân công')).toBeVisible();
  await expect(cards.nth(0).getByText('IAF 14 · NACE 22.19')).toBeVisible();
  await expect(cards.nth(1).getByText('Thiếu phạm vi IAF 14')).toBeVisible();
  await expect(cards.nth(1).getByText('Không thể phân công')).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-recommendations-mobile.png') });
  // Re-open after choosing: the stale close guard must not swallow a new user action.
  const planField = dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' });
  await planField.click();
  await expect(planField).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('option', { name: /PLAN-001/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('plan-reopened.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(planField).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog).toBeVisible();
  await planField.press('ArrowDown');
  await expect(planField).toHaveAttribute('aria-expanded', 'true');
  await planField.press('Enter');
  await expect(planField).toHaveAttribute('aria-expanded', 'false');
  await expect(cards).toHaveCount(2);
  const search = dialog.getByRole('textbox', { name: 'Tìm chuyên gia đối chiếu' });
  await search.fill('cg-002');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Thiếu phạm vi IAF 14');
  await search.fill('unknown');
  await expect(dialog.getByText('Không có chuyên gia khớp bộ lọc')).toBeVisible();
  await search.clear();
  await dialog.getByRole('combobox', { name: 'Khả năng phân công' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Không thể phân công' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('CG-002');
  const clear = dialog.locator('.recommendation-filter-grid .ant-select-clear');
  await planField.hover();
  await clear.click();
  await expect(results).toBeHidden();
  if (info.project.use.hasTouch) await planField.tap();
  else await planField.click();
  await expect(planField).toHaveAttribute('aria-expanded', 'true');
  await planField.fill('PLAN-001');
  await planField.press('Enter');
  await expect(cards).toHaveCount(2);
  await expect(planField).toHaveAttribute('aria-expanded', 'false');
  expect(h.errors).toEqual([]);
});

test('effective reviewer role removes stale admin comparison and profile actions', async ({ page }) => {
  const h = await fixture(page, { withRecommendations: true });
  await page.route('**/auth/me', route => route.fulfill({ json: {
    user: { id: 'actor', roles: ['TECHNICAL_REVIEWER'], permissions: ['experts.read'] },
  } }));
  await page.goto('/resources/experts');
  await expect(page.getByRole('heading', { name: 'Chuyên gia & năng lực' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Đối chiếu chuyên gia|Thêm chuyên gia/ })).toHaveCount(0);
  expect(h.requests.some(request => request.path === '/experts/recommendations')).toBe(false);
  expect(h.errors).toEqual([]);
});

test('coordinator retries a plan comparison and changes role without stale results', async ({ page }, info) => {
  const h = await fixture(page, { withRecommendations: true, role: 'COORDINATOR' });
  let unavailable = true;
  const roles = [];
  await page.route('**/experts/recommendations?*', async route => {
    roles.push(new URL(route.request().url()).searchParams.get('team_role'));
    if (unavailable) return route.fulfill({ status: 503, json: { message: 'Đối chiếu tạm gián đoạn' } });
    return route.fallback();
  });
  await page.goto('/resources/experts');
  await expect(page.getByRole('button', { name: 'Thêm chuyên gia' })).toHaveCount(0);
  await page.getByRole('button', { name: /Đối chiếu chuyên gia/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Đối chiếu chuyên gia theo kế hoạch' });
  const plan = dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' });
  await plan.press('ArrowDown');
  await page.getByRole('option', { name: /PLAN-001/ }).click();
  await expect(dialog.getByText('Đối chiếu tạm gián đoạn')).toBeVisible();
  await page.screenshot({ path: info.outputPath('comparison-retry.png') });
  unavailable = false;
  await dialog.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog.getByText('Nguyễn Minh An')).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Vai trò đối chiếu' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Chuyên gia kỹ thuật' }).click();
  await expect.poll(() => roles.at(-1)).toBe('TECHNICAL_EXPERT');
  expect(roles[0]).toBe('TEAM_LEADER');
  await expect(dialog.getByText('Nguyễn Minh An')).toBeVisible();
  expect(h.errors).toEqual([]);
});

test('desktop expert recommendation keeps the comparison table', async ({ page }, info) => {
  const h = await fixture(page, { withRecommendations: true });
  await page.goto('/resources/experts');
  await page.getByRole('button', { name: /Đối chiếu chuyên gia/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Đối chiếu chuyên gia theo kế hoạch' });
  await dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'PLAN-001' }).click();
  const results = dialog.locator('.expert-recommendation-responsive');

  for (const width of [1440, 1366]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 768 });
    await expect(results.locator('.cmp-data-table--responsive')).toBeVisible();
    await expect(results.locator('.cmp-responsive-card-list')).toBeHidden();
    await expect(results.locator('tr[data-row-key="candidate-1"]')).toBeVisible();
    await page.screenshot({ path: info.outputPath(`expert-recommendations-${width}.png`) });
  }
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(results.locator('.cmp-responsive-card')).toHaveCount(2);
  await expect(results.locator('.cmp-responsive-card').nth(1)).toContainText('Thiếu phạm vi IAF 14');
  await expect(results.locator('.cmp-data-table--responsive')).toHaveCount(0);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('expert-recommendations-820.png') });
  expect(h.errors).toEqual([]);
});

test('mobile expert development cards keep training and monitoring actions', async ({ page }, info) => {
  const h = await fixture(page, { withDevelopment: true });
  await openAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const expertSection = page.getByRole('combobox', { name: 'Mục hồ sơ chuyên gia' });
  await expertSection.click();
  await chooseMobileOption(page, 'Đào tạo & giám sát', info.project.name === 'mobile-390x844');
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);

  const development = page.locator('.expert-development-stack');
  await expect(development.locator('.expert-development-tabs > .ant-tabs-nav')).toBeHidden();
  const training = development.getByRole('tabpanel', { name: /Đào tạo \(/ }).locator('.expert-development-responsive');
  await expect(training.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(training.locator('.cmp-responsive-card').getByText('Đào tạo ISO 9001')).toBeVisible();
  await expect(training.locator('.cmp-responsive-card').getByRole('button', { name: 'Đánh giá hiệu quả' })).toHaveCount(0);
  await expect(training.locator('.cmp-responsive-card').getByRole('button', { name: 'Ghi nhận hoàn thành' })).toBeVisible();
  await expect(training.locator('.cmp-responsive-card').getByRole('button', { name: 'Hủy' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-training-mobile.png') });

  const developmentSection = page.getByRole('combobox', { name: 'Mục đào tạo và giám sát' });
  await developmentSection.click();
  await chooseMobileOption(page, 'Giám sát F.12', info.project.name === 'mobile-390x844');
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
  const monitoring = development.getByRole('tabpanel', { name: /Giám sát F.12/ }).locator('.expert-development-responsive');
  await expect(monitoring.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(monitoring.locator('.cmp-responsive-card').getByText('Chứng kiến đánh giá tại nhà máy')).toBeVisible();
  await expect(monitoring.locator('.cmp-responsive-card').getByRole('button', { name: 'Hoàn tất' })).toBeVisible();
  await expect(monitoring.locator('.cmp-responsive-card').getByRole('button', { name: 'Hủy' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-monitoring-mobile.png') });
  expect(h.errors).toEqual([]);
});

test('desktop expert development keeps training and monitoring tables', async ({ page }, info) => {
  const h = await fixture(page, { withDevelopment: true });
  await openAdmin(page);
  await page.getByRole('tab', { name: /Đào tạo & giám sát/ }).click();
  const development = page.locator('.expert-development-stack');
  await expect(development.locator('.precision-subcontext')).toContainText('Chưa có dữ liệu tổng hợp năng lực');
  await expect(development.locator('.precision-submetrics .ant-statistic-content-value')).toHaveText(['—','—','—','—']);
  for (const width of [1440, 1366]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 768 });
    await expect(development.locator('.expert-development-tabs > .ant-tabs-nav')).toBeVisible();
    await expect(development.locator('.cmp-data-table--responsive').first()).toBeVisible();
    await expect(development.locator('.cmp-responsive-card-list').first()).toBeHidden();
    if (info.project.name.startsWith('desktop')) {
      await expect(development.locator('.ant-table:visible')).toContainText('SYN-中文-101');
      await expect(development.getByRole('button', {name:'Ghi nhận hoàn thành'})).toBeInViewport();
      await page.screenshot({ path: info.outputPath('precision-training-'+width+'.png'), animations:'disabled' });
    }
  }
  const search = development.getByRole('textbox', { name: 'Tìm hồ sơ đào tạo và giám sát' });
  await search.fill('dao tao 中文');
  await expect(development.locator('.ant-table:visible')).toContainText('SYN-中文-101');
  await search.fill('missing-record');
  await expect(development.locator('.ant-table:visible')).toContainText('Không có kết quả phù hợp');
  await development.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await development.getByRole('tab', { name: /Giám sát F.12/ }).click();
  await expect(development.getByRole('tabpanel', { name: /Giám sát F.12/ }).locator('tr[data-row-key="monitoring-1"]')).toBeVisible();
  if (info.project.name.startsWith('desktop')) {
    for (const width of [1440,1366]) {
      await page.setViewportSize({width,height:width===1440?900:768});
      await page.screenshot({path:info.outputPath('precision-monitoring-'+width+'.png'),animations:'disabled'});
    }
  }
  expect(h.errors).toEqual([]);
});

test('mobile expert resource cards keep availability and independence actions', async ({ page }, info) => {
  const h = await fixture(page, { withResources: true });
  await openAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('combobox', { name: 'Mục hồ sơ chuyên gia' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Nguồn lực & độc lập' }).click();
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);

  const resources = page.locator('.expert-resource-tabs');
  await expect(resources.locator('> .ant-tabs-nav')).toBeHidden();
  const availability = resources.getByRole('tabpanel', { name: /Lịch nguồn lực/ }).locator('.expert-resource-responsive');
  await expect(availability.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(availability.locator('.cmp-responsive-card').getByText('Nghỉ phép năm')).toBeVisible();
  await expect(availability.locator('.cmp-responsive-card').getByRole('button', { name: 'Hủy' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-availability-mobile.png') });

  await page.getByRole('combobox', { name: 'Mục nguồn lực và độc lập' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Tính độc lập' }).click();
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
  const independence = resources.getByRole('tabpanel', { name: /Tính độc lập/ }).locator('.expert-resource-responsive');
  await expect(independence.locator('.cmp-data-table--responsive')).toBeHidden();
  await expect(independence.locator('.cmp-responsive-card').getByText('KH-001 · Khách hàng An Bình')).toBeVisible();
  await expect(independence.locator('.cmp-responsive-card').getByText('Đã tư vấn quy trình')).toBeVisible();
  await expect(independence.locator('.cmp-responsive-card').getByRole('button', { name: 'Xem xét' })).toBeVisible();
  await expect(independence.locator('.cmp-responsive-card').getByRole('button', { name: 'Hủy' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('expert-independence-mobile.png') });

  await page.getByRole('combobox', { name: 'Mục nguồn lực và độc lập' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'Tổng quan nguồn lực' }).click();
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
  const overview = resources.getByRole('tabpanel', { name: /Tổng quan nguồn lực/ });
  await expect(overview.locator('.cmp-data-table--responsive')).toHaveCount(2);
  await expect(overview.locator('.cmp-data-table--responsive').first()).toBeHidden();
  await expect(overview.locator('.cmp-responsive-card').filter({ hasText: 'PLAN-001' })).toBeVisible();
  await expect(overview.locator('.cmp-responsive-card').filter({ hasText: 'Đã tạo lịch nguồn lực' })).toBeVisible();
  expect(h.errors).toEqual([]);
});

test('desktop expert resources keep availability and independence tables', async ({ page }, info) => {
  const h = await fixture(page, { withResources: true });
  await openAdmin(page);
  await page.getByRole('tab', { name: /Nguồn lực & độc lập/ }).click();
  const resources = page.locator('.expert-resource-tabs');
  for (const width of [1440, 1366]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 768 });
    await expect(resources.locator('> .ant-tabs-nav')).toBeVisible();
    await expect(resources.locator('.cmp-data-table--responsive').first()).toBeVisible();
    await expect(resources.locator('.cmp-responsive-card-list').first()).toBeHidden();
    if (info.project.name.startsWith('desktop')) {
      await expect(resources.locator('tr[data-row-key="availability-1"]')).toBeVisible();
      await page.screenshot({path:info.outputPath('precision-availability-'+width+'.png'),animations:'disabled'});
    }
  }
  await resources.getByRole('tab', { name: /Tính độc lập/ }).click();
  await expect(resources.getByRole('tabpanel', { name: /Tính độc lập/ }).locator('tr[data-row-key="conflict-1"]')).toBeVisible();
  if (info.project.name.startsWith('desktop')) {
    for (const width of [1440,1366]) {
      await page.setViewportSize({width,height:width===1440?900:768});
      await page.screenshot({path:info.outputPath('precision-independence-'+width+'.png'),animations:'disabled'});
    }
  }
  await resources.getByRole('tab', { name: /Tổng quan nguồn lực/ }).click();
  const overview = resources.getByRole('tabpanel', { name: /Tổng quan nguồn lực/ });
  await expect(overview.locator('.cmp-data-table--responsive').first()).toBeVisible();
  await expect(overview.locator('.cmp-responsive-card-list').first()).toBeHidden();
  if (info.project.name.startsWith('desktop')) {
    for (const width of [1440,1366]) {
      await page.setViewportSize({width,height:width===1440?900:768});
      await page.screenshot({path:info.outputPath('precision-resource-overview-'+width+'.png'),animations:'disabled'});
    }
  }
  expect(h.errors).toEqual([]);
});

test('training completion stays separate from evaluation and uses the selected expert', async ({ page }, info) => {
  const h = await fixture(page, { withDevelopment: true });
  await openAdmin(page);
  await page.getByRole('tab', { name: /Đào tạo & giám sát/ }).click();
  const panel = page.locator('.expert-development-stack');
  await panel.getByRole('button', { name: 'Ghi nhận hoàn thành' }).click();
  await page.getByRole('dialog').filter({ hasText: 'Xác nhận đã hoàn thành khóa học?' })
    .getByRole('button', { name: 'Ghi nhận hoàn thành' }).last().click();
  await expect.poll(() => h.requests.filter(r => r.path === '/experts/e1/trainings/training-1/complete' && r.method === 'POST').length).toBe(1);
  expect(h.requests.filter(r => r.path.endsWith('/evaluate'))).toHaveLength(0);
  await panel.getByRole('button', { name: 'Đánh giá hiệu quả' }).click();
  const evaluation = page.locator('.ant-modal:visible').last();
  await expect(evaluation).toContainText('F.05-P.08');
  await expect(evaluation.getByText('Đạt', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('evaluate-training.png'), animations: 'disabled' });
});

for (const pending of [false, true]) {
  test(`expert recommendation fails closed for ${pending ? 'pending' : 'missing'} approved scopes`, async ({ page }, info) => {
  if (info.project.name.startsWith("mobile")) await page.setViewportSize({width:390,height:844});
  await fixture(page, { withRecommendations: true });
  await page.route('**/experts/recommendations?*', route => route.fulfill({ json: {
    plan: { id: 'plan-1', plan_code: 'PLAN-001', customer_name: 'An Bình', standard_code: 'ISO 9001:2015' },
    scope_status: pending ? 'NEEDS_APPROVAL' : 'NOT_CONFIGURED', required_scopes: pending ? [{ iaf_code: '14', nace_code: '22.19' }] : [],
    recommendations: [{
      expert: { id: 'demo', full_name: 'An Nguyễn' }, eligible: true,
      checks: { program_and_role: true, schedule_available: true, availability_available: true, independence_eligible: true },
      eligibility_reasons: [], competencies: [competency('matched')],
      coverage: pending ? { covered: 1, total: 1, scopes: [{ iaf_code: '14', nace_code: '22.19', qualified: true }] } : { covered: 0, total: 0, scopes: [] }, workload: { assigned_mandays: 0, engagement_count: 0 },
    }],
  } }));
  await page.goto('/resources/experts');
  await page.getByRole('button', { name: /Đối chiếu chuyên gia/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Đối chiếu chuyên gia theo kế hoạch' });
  await dialog.getByRole('combobox', { name: 'Kế hoạch đối chiếu chuyên gia' }).click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: 'PLAN-001' }).click();
  await expect(dialog.locator('.comparison-scope-gate')).toHaveText(pending ? 'Chờ duyệt phạm vi' : 'Chưa có phạm vi được duyệt');
  await expect(dialog.locator('.comparison-coverage-unverified')).toHaveText('Phạm vi chưa được duyệt');
  await expect(dialog.getByText('Không thể phân công', {exact:true})).toBeVisible();
  await expect(dialog.locator('.recommendation-result')).not.toContainText(/0\/0|Có thể phân công|Đủ điều kiện/);
  await expect(dialog.getByRole('button', {name:'Mở phân công'})).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  await dialog.screenshot({path:info.outputPath('scope-block.png'),animations:'disabled'});
});
}

test('expert record preserves search and leads to competence and audit evidence', async ({page}, info)=>{
  const h = await fixture(page,{withDetails:true});
  await page.setViewportSize({width:1366,height:768});
  await page.goto('/resources/experts');
  const search = page.locator('.expert-filter-bar input.ant-input').first();
  await search.fill('CG-001');
  await page.locator('.expert-list-card').getByRole('button',{name:'Mở',exact:true}).click();
  await expect(page.locator('.expert-detail-stack')).toBeVisible();
  for(const [width,height] of [[1440,900],[1366,768],[820,1180],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:info.outputPath('profile-'+width+'.png'),animations:'disabled'});
  }
  await page.setViewportSize({width:1366,height:768});
  // Reuse the populated record to capture the requested desktop sections; no new fixture or workflow.
  if (info.project.name.startsWith('desktop')) {
    for (const [key,name,record] of [
      ['competencies',/Chương trình & lĩnh vực/,'ISO 9001:2015'],
      ['experience',/Kinh nghiệm công việc/,'Công ty Kiểm định An Bình'],
      ['certificates',/Chứng chỉ/,'LA-001'],
      ['history',/Nhật ký đánh giá/,'PLAN-001'],
    ]) {
      await page.getByRole('tab',{name}).click();
      await expect(page.getByRole('tabpanel',{name})).toContainText(record);
      for (const width of [1440,1366]) {
        await page.setViewportSize({width,height:width===1440?900:768});
        await page.screenshot({path:info.outputPath('precision-'+key+'-'+width+'.png'),animations:'disabled'});
      }
    }
  } else {
    await page.getByRole('tab',{name:/Nhật ký đánh giá/}).click();
    await expect(page.getByRole('tabpanel',{name:/Nhật ký đánh giá/})).toContainText('PLAN-001');
  }
  await page.screenshot({path:info.outputPath('history.png'),animations:'disabled'});
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('CG-001');
  expect(h.errors).toEqual([]);
});
