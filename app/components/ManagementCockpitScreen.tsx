"use client";

import {
  BarChartOutlined,
  DollarOutlined,
  DownloadOutlined,
  FileAddOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Grid,
  Input,
  Modal,
  Pagination,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useMemo, useState } from "react";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import { ResponsiveCardList, type ResponsiveCardItem } from "./design-system";

const { RangePicker } = DatePicker;
const { Text, Title } = Typography;

type PeriodPreset = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "QUARTER" | "YEAR" | "CUSTOM";
interface Kpi { key: string; label: string; definition: string; unit: string; value: number | string; numerator?: number; denominator?: number }
interface CurrencyMetrics { currency: string; pipeline_value: string; contracted_value: string; invoiced: string; collected: string; outstanding: string }
interface Cockpit {
  generated_at: string;
  filter_context: { preset: string; from: string; to_exclusive: string; timezone: string; scheme: { id: string; code: string; name: string } | null };
  executive: Kpi[];
  operations: { open_nc: number; overdue_nc: number; pending_technical_reviews: number; status_breakdowns: Record<string, Array<{ status: string | null; _count: { _all: number } }>> };
  commercial: { by_currency: CurrencyMetrics[]; mixed_currency_total: null };
  resource: { utilization_percentage: null; utilization_note: string; workload: Array<{ expert_id: string; expert_name: string; assigned_mandays: string; completed_mandays: string; engagement_count: number }> };
  governance: { open_changes: number; open_complaints: number; open_appeals: number; documents_by_status: Array<{ status: string | null; _count: { _all: number } }> };
}
interface Scheme { id: string; code: string; name: string }
interface Customer { id: string; customer_code: string; company_name: string }
interface Contract { id: string; contract_number: string; currency?: string | null; customers?: Customer }
interface Quotation {
  id: string; quotation_number: string; version_no: number; quotation_date: string; validity_date?: string | null;
  currency: string; total_amount: string; technical_approved_mandays?: string | null; status: string;
  customer: Customer; scheme?: Scheme | null; linked_contract?: { id: string; contract_number: string } | null;
}
interface BillingMilestone { id: string; milestone_name: string; milestone_type: string; planned_amount: string; paid_amount: string; currency: string; status: string; invoice_reference?: string | null; planned_date?: string | null; contract: { contract_number: string } }
interface PageResult<T> { items: T[]; total: number; page: number; page_size: number }

const money = (value: string, currency: string) => new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 4 }).format(Number(value));
const statusColor: Record<string, string> = { DRAFT: "default", UNDER_REVIEW: "blue", APPROVED: "cyan", SENT: "geekblue", ACCEPTED: "green", REJECTED: "red", EXPIRED: "orange", CANCELLED: "default", PAID: "green", PARTIALLY_PAID: "orange", INVOICED: "blue" };

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  URL.revokeObjectURL(url);
}

export function ManagementCockpitScreen({ roles }: { roles: string[] }) {
  const normalizedRoles = roles.map((role) => role.trim().toUpperCase());
  const canManageCommercial = normalizedRoles.some((role) => ["ADMIN", "STAFF", "SALES"].includes(role));
  const [preset, setPreset] = useState<PeriodPreset>("THIS_MONTH");
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [schemeId, setSchemeId] = useState<string>();
  const [workloadPage, setWorkloadPage] = useState(1);
  const [quotationPage, setQuotationPage] = useState(1);
  const [billingPage, setBillingPage] = useState(1);
  const [quotationOpen, setQuotationOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quotationForm] = Form.useForm();
  const [billingForm] = Form.useForm();

  const filterQuery = useMemo(() => {
    const params = new URLSearchParams({ preset });
    if (schemeId) params.set("scheme_id", schemeId);
    if (preset === "CUSTOM" && customRange) {
      params.set("from", customRange[0].format("YYYY-MM-DD"));
      params.set("to", customRange[1].format("YYYY-MM-DD"));
    }
    return params.toString();
  }, [customRange, preset, schemeId]);

  const cockpitQuery = useQuery({
    queryKey: ["management-cockpit", filterQuery],
    queryFn: async () => (await api.get<Cockpit>(`/commercial-management-reporting/cockpit?${filterQuery}`)).data,
    enabled: preset !== "CUSTOM" || Boolean(customRange),
  });
  const schemesQuery = useQuery({ queryKey: ["management-cockpit", "schemes"], queryFn: async () => (await api.get<Scheme[]>("/master-data-configuration/schemes?active_only=true")).data });
  const quotationsQuery = useQuery({ queryKey: ["commercial", "quotations", quotationPage], queryFn: async () => (await api.get<PageResult<Quotation>>(`/commercial-management-reporting/quotations?page=${quotationPage}&page_size=25`)).data });
  const billingQuery = useQuery({ queryKey: ["commercial", "billing", billingPage], queryFn: async () => (await api.get<PageResult<BillingMilestone>>(`/commercial-management-reporting/billing-milestones?page=${billingPage}&page_size=25`)).data });
  const customersQuery = useQuery({ queryKey: ["commercial", "customers"], queryFn: async () => (await api.get<Customer[]>("/customers")).data, enabled: canManageCommercial });
  const contractsQuery = useQuery({ queryKey: ["commercial", "contracts"], queryFn: async () => (await api.get<Contract[]>("/contracts")).data, enabled: canManageCommercial });

  const refresh = () => Promise.all([
    cockpitQuery.refetch(), quotationsQuery.refetch(), billingQuery.refetch(), schemesQuery.refetch(),
  ]);

  const exportCsv = async () => {
    try {
      const response = await api.get(`/commercial-management-reporting/cockpit/export.csv?${filterQuery}`, { responseType: "blob" });
      downloadBlob(response.data as Blob, `cmp-management-${dayjs().format("YYYYMMDD-HHmm")}.csv`);
      message.success("Đã xuất báo cáo theo đúng bộ lọc hiện tại.");
    } catch (error) { message.error(getErrorMessage(error)); }
  };

  const createQuotation = async () => {
    try {
      const values = await quotationForm.validateFields();
      setSaving(true);
      await api.post("/commercial-management-reporting/quotations", {
        quotation_number: values.quotation_number.trim(), customer_id: values.customer_id, scheme_id: values.scheme_id,
        quotation_date: values.quotation_date.format("YYYY-MM-DD"), validity_date: values.validity_date?.format("YYYY-MM-DD"),
        currency: values.currency.trim().toUpperCase(), discount_amount: values.discount_amount || "0", tax_amount: values.tax_amount || "0",
        commercial_notes: values.commercial_notes,
        lines: [{ description: values.line_description.trim(), quantity: String(values.quantity), unit_price: String(values.unit_price) }],
      });
      message.success("Đã lưu báo giá nháp.");
      setQuotationOpen(false); quotationForm.resetFields();
      await Promise.all([quotationsQuery.refetch(), cockpitQuery.refetch()]);
    } catch (error) { if (error instanceof Error || (error && typeof error === "object" && "response" in error)) message.error(getErrorMessage(error)); }
    finally { setSaving(false); }
  };

  const transitionQuotation = async (id: string, action: string) => {
    try {
      await api.post(`/commercial-management-reporting/quotations/${id}/transition`, { action });
      await Promise.all([quotationsQuery.refetch(), cockpitQuery.refetch()]);
      message.success("Đã cập nhật vòng đời báo giá.");
    } catch (error) { message.error(getErrorMessage(error)); }
  };

  const createBilling = async () => {
    try {
      const values = await billingForm.validateFields(); setSaving(true);
      await api.post("/commercial-management-reporting/billing-milestones", {
        contract_id: values.contract_id, milestone_type: values.milestone_type, milestone_name: values.milestone_name.trim(),
        planned_amount: String(values.planned_amount), currency: values.currency.trim().toUpperCase(),
        planned_date: values.planned_date?.format("YYYY-MM-DD"), note: values.note,
      });
      setBillingOpen(false); billingForm.resetFields();
      await Promise.all([billingQuery.refetch(), cockpitQuery.refetch()]); message.success("Đã tạo mốc thanh toán.");
    } catch (error) { if (error instanceof Error || (error && typeof error === "object" && "response" in error)) message.error(getErrorMessage(error)); }
    finally { setSaving(false); }
  };

  const renderQuotationActions = (row: Quotation) => canManageCommercial ? <Space wrap>
    {row.status === "DRAFT" ? <Button size="small" onClick={() => void transitionQuotation(row.id, "SUBMIT_REVIEW")}>Gửi duyệt</Button> : null}
    {row.status === "UNDER_REVIEW" ? <Button size="small" onClick={() => void transitionQuotation(row.id, "APPROVE")}>Duyệt</Button> : null}
    {row.status === "APPROVED" ? <Button size="small" onClick={() => void transitionQuotation(row.id, "SEND")}>Đã gửi</Button> : null}
    {row.status === "SENT" ? <Button size="small" type="primary" onClick={() => void transitionQuotation(row.id, "ACCEPT")}>Chấp nhận</Button> : null}
  </Space> : null;
  const quotationColumns: TableColumnsType<Quotation> = [
    { title: "Báo giá", render: (_, row) => <Space direction="vertical" size={0}><Text strong>{row.quotation_number} · v{row.version_no}</Text><Text type="secondary">{row.customer.company_name}</Text></Space> },
    { title: "Scheme", render: (_, row) => row.scheme?.code ?? "—" },
    { title: "MD kỹ thuật", dataIndex: "technical_approved_mandays", render: (value) => value ?? "Không có snapshot" },
    { title: "Giá trị", render: (_, row) => money(row.total_amount, row.currency) },
    { title: "Trạng thái", dataIndex: "status", render: (value) => <Tag color={statusColor[value]}>{value}</Tag> },
    { title: "Hợp đồng", render: (_, row) => row.linked_contract?.contract_number ?? "—" },
    { title: "Thao tác", render: (_, row) => renderQuotationActions(row) },
  ];
  const billingColumns: TableColumnsType<BillingMilestone> = [
    { title: "Mốc", render: (_, row) => <Space direction="vertical" size={0}><Text strong>{row.milestone_name}</Text><Text type="secondary">{row.contract.contract_number}</Text></Space> },
    { title: "Kế hoạch", render: (_, row) => money(row.planned_amount, row.currency) },
    { title: "Đã thu", render: (_, row) => money(row.paid_amount, row.currency) },
    { title: "Tham chiếu hóa đơn", dataIndex: "invoice_reference", render: (value) => value ?? "—" },
    { title: "Trạng thái", dataIndex: "status", render: (value) => <Tag color={statusColor[value]}>{value}</Tag> },
  ];

  const cockpit = cockpitQuery.data;
  const workload = cockpit?.resource.workload ?? [];
  const workloadPageCount = Math.max(1, Math.ceil(workload.length / 10));
  const currentWorkloadPage = Math.min(workloadPage, workloadPageCount);
  const workloadPageItems = workload.slice((currentWorkloadPage - 1) * 10, currentWorkloadPage * 10);
  const quotationRows = quotationsQuery.data?.items ?? [];
  const quotationPageSize = quotationsQuery.data?.page_size ?? 25;
  const billingRows = billingQuery.data?.items ?? [];
  const billingPageSize = billingQuery.data?.page_size ?? 25;
  const workloadCards: ResponsiveCardItem[] = workloadPageItems.map((row) => ({
    key: row.expert_id,
    title: row.expert_name,
    fields: [
      { key: "assigned", label: "MD phân công", value: row.assigned_mandays },
      { key: "completed", label: "MD hoàn tất", value: row.completed_mandays },
      { key: "engagements", label: "Engagement", value: row.engagement_count },
    ],
  }));
  const quotationCards: ResponsiveCardItem[] = quotationRows.map((row) => ({
    key: row.id,
    title: `${row.quotation_number} · v${row.version_no}`,
    status: <Tag color={statusColor[row.status]}>{row.status}</Tag>,
    fields: [
      { key: "customer", label: "Khách hàng", value: row.customer.company_name },
      { key: "scheme", label: "Scheme", value: row.scheme?.code ?? "—" },
      { key: "mandays", label: "MD kỹ thuật", value: row.technical_approved_mandays ?? "Không có snapshot" },
      { key: "amount", label: "Giá trị", value: money(row.total_amount, row.currency) },
      { key: "contract", label: "Hợp đồng", value: row.linked_contract?.contract_number ?? "—" },
    ],
    actions: renderQuotationActions(row),
  }));
  const billingCards: ResponsiveCardItem[] = billingRows.map((row) => ({
    key: row.id,
    title: row.milestone_name,
    status: <Tag color={statusColor[row.status]}>{row.status}</Tag>,
    fields: [
      { key: "contract", label: "Hợp đồng", value: row.contract.contract_number },
      { key: "planned", label: "Kế hoạch", value: money(row.planned_amount, row.currency) },
      { key: "paid", label: "Đã thu", value: money(row.paid_amount, row.currency) },
      { key: "invoice", label: "Tham chiếu hóa đơn", value: row.invoice_reference ?? "—" },
    ],
  }));
  const { t } = useLanguage();
  const [report, setReport] = useState("executive");
  const desktop = Grid.useBreakpoint().md;
  const sections = cockpit ? [
      { key: "executive", label: t("Điều hành"), children: <>
        <section className="management-kpi-grid" aria-label="Chỉ số điều hành">{cockpit.executive.map((kpi) => <Card key={kpi.key} title={kpi.label}><Statistic value={kpi.value} /><Text type="secondary">{kpi.definition}</Text>{kpi.denominator !== undefined ? <div><Tag>{kpi.numerator}/{kpi.denominator}</Tag></div> : null}</Card>)}</section>
        <section className="management-detail-grid">
          <Card title="Vận hành chứng nhận"><Descriptions column={1}><Descriptions.Item label="NC đang mở">{cockpit.operations.open_nc}</Descriptions.Item><Descriptions.Item label="NC quá hạn">{cockpit.operations.overdue_nc}</Descriptions.Item><Descriptions.Item label="Chờ thẩm xét kỹ thuật">{cockpit.operations.pending_technical_reviews}</Descriptions.Item></Descriptions></Card>
          <Card title="Chất lượng & quản trị"><Descriptions column={1}><Descriptions.Item label="Yêu cầu thay đổi đang xử lý">{cockpit.governance.open_changes}</Descriptions.Item><Descriptions.Item label="Khiếu nại đang xử lý">{cockpit.governance.open_complaints}</Descriptions.Item><Descriptions.Item label="Kháng nghị đang xử lý">{cockpit.governance.open_appeals}</Descriptions.Item></Descriptions></Card>
        </section>
      </> },
      { key: "commercial", label: t("Kinh doanh"), children: <>
        <Alert showIcon type="info" message="Các khoản tiền được tổng hợp theo từng loại tiền tệ, không tự quy đổi. Giá trị hợp đồng không đồng nghĩa với doanh thu đã ghi nhận." />
        <section className="commercial-currency-grid">{cockpit.commercial.by_currency.map((item) => <Card key={item.currency} title={`Kinh doanh · ${item.currency}`}><Descriptions column={1}><Descriptions.Item label="Pipeline">{money(item.pipeline_value, item.currency)}</Descriptions.Item><Descriptions.Item label="Đã ký">{money(item.contracted_value, item.currency)}</Descriptions.Item><Descriptions.Item label="Đã lập tham chiếu hóa đơn">{money(item.invoiced, item.currency)}</Descriptions.Item><Descriptions.Item label="Đã thu">{money(item.collected, item.currency)}</Descriptions.Item><Descriptions.Item label="Còn phải thu">{money(item.outstanding, item.currency)}</Descriptions.Item></Descriptions></Card>)}</section>
        {!cockpit.commercial.by_currency.length ? <Card>Chưa có dữ liệu kinh doanh trong khoảng đã chọn.</Card> : null}
      </> },
      { key: "resource", label: t("Nguồn lực"), children: <Card title="Khối lượng phân công chuyên gia" extra={<Tag color="orange">Chưa tính tỷ lệ sử dụng</Tag>}><Alert showIcon type="warning" message={cockpit.resource.utilization_note} /><div className="cmp-data-table--responsive"><Table pagination={{ current: currentWorkloadPage, pageSize: 10, showSizeChanger: false }} onChange={(pagination) => setWorkloadPage(pagination.current ?? 1)} rowKey="expert_id" dataSource={workload} columns={[{ title: "Chuyên gia", dataIndex: "expert_name" }, { title: "Ngày công phân công", dataIndex: "assigned_mandays" }, { title: "Ngày công hoàn tất", dataIndex: "completed_mandays" }, { title: "Lượt phân công", dataIndex: "engagement_count" }]} /></div><ResponsiveCardList empty={<Text type="secondary">Chưa có dữ liệu phân công chuyên gia.</Text>} items={workloadCards} />{workload.length > 10 ? <div className="management-mobile-pagination"><Pagination current={currentWorkloadPage} onChange={setWorkloadPage} pageSize={10} showSizeChanger={false} total={workload.length} /></div> : null}</Card> },
      { key: "quotations", label: t("Báo giá"), children: <Card title="Danh sách báo giá" extra={canManageCommercial ? <Button icon={<FileAddOutlined />} type="primary" onClick={() => setQuotationOpen(true)}>Tạo báo giá</Button> : null}><div className="cmp-data-table--responsive"><Table columns={quotationColumns} dataSource={quotationRows} loading={quotationsQuery.isLoading} onChange={(pagination) => setQuotationPage(pagination.current ?? 1)} pagination={{ current: quotationPage, total: quotationsQuery.data?.total, pageSize: quotationPageSize }} rowKey="id" scroll={{ x: 1100 }} /></div><ResponsiveCardList items={quotationCards} />{(quotationsQuery.data?.total ?? 0) > quotationPageSize ? <div className="management-mobile-pagination"><Pagination current={quotationPage} onChange={setQuotationPage} pageSize={quotationPageSize} showSizeChanger={false} total={quotationsQuery.data?.total ?? 0} /></div> : null}</Card> },
      { key: "billing", label: t("Thanh toán"), children: <Card title="Mốc lập hóa đơn / thanh toán" extra={canManageCommercial ? <Button icon={<DollarOutlined />} onClick={() => setBillingOpen(true)}>Thêm mốc</Button> : null}><div className="cmp-data-table--responsive"><Table columns={billingColumns} dataSource={billingRows} loading={billingQuery.isLoading} onChange={(pagination) => setBillingPage(pagination.current ?? 1)} pagination={{ current: billingPage, total: billingQuery.data?.total, pageSize: billingPageSize }} rowKey="id" /></div><ResponsiveCardList items={billingCards} />{(billingQuery.data?.total ?? 0) > billingPageSize ? <div className="management-mobile-pagination"><Pagination current={billingPage} onChange={setBillingPage} pageSize={billingPageSize} showSizeChanger={false} total={billingQuery.data?.total ?? 0} /></div> : null}</Card> },
    ] : [];
  return <div className="management-cockpit-screen">
    <div className="page-heading management-cockpit-heading">
      <div><span className="eyebrow">ĐIỀU HÀNH & KINH DOANH</span><Title level={2}>Tổng quan điều hành</Title><Text type="secondary">Số liệu tổng hợp từ các hồ sơ chứng nhận, nguồn lực và giao dịch đã ghi nhận.</Text></div>
      <Space wrap>
        <Select aria-label="Khoảng báo cáo" value={preset} onChange={setPreset} options={[
          { value: "TODAY", label: "Hôm nay" }, { value: "THIS_WEEK", label: "Tuần này" }, { value: "THIS_MONTH", label: "Tháng này" },
          { value: "QUARTER", label: "Quý này" }, { value: "YEAR", label: "Năm nay" }, { value: "CUSTOM", label: "Tùy chỉnh" },
        ]} />
        {preset === "CUSTOM" ? <RangePicker aria-label="Khoảng tùy chỉnh" value={customRange} onChange={(value) => setCustomRange(value as [Dayjs, Dayjs] | null)} /> : null}
        <Select allowClear aria-label="Lọc chương trình chứng nhận" placeholder="Tất cả chương trình" value={schemeId} onChange={setSchemeId} options={(schemesQuery.data ?? []).map((scheme) => ({ value: scheme.id, label: `${scheme.code} · ${scheme.name}` }))} />
        <Button icon={<DownloadOutlined />} disabled={!cockpit} onClick={() => void exportCsv()}>Xuất CSV</Button>
        <Button icon={<ReloadOutlined />} loading={cockpitQuery.isFetching} onClick={() => void refresh()}>Làm mới</Button>
      </Space>
    </div>
    {cockpitQuery.isError ? <Alert showIcon type="error" message="Không tải được báo cáo điều hành" description={getErrorMessage(cockpitQuery.error)} /> : null}
    {cockpit ? (desktop
      ? <Tabs items={sections} activeKey={report} onChange={setReport} />
      : <>
          <div className="management-sections" role="group" aria-label={t("Báo cáo điều hành")}>
            {sections.map(({ key, label }) => (
              <Button key={key} type={key === report ? "primary" : "default"}
                aria-pressed={key === report} onClick={() => setReport(key)}>{label}</Button>
            ))}
          </div>
          {sections.find(({ key }) => key === report)?.children}
        </>) : <Card loading={cockpitQuery.isLoading}><BarChartOutlined /> Chưa có số liệu phù hợp bộ lọc.</Card>}

    <Modal title="Tạo báo giá" open={quotationOpen} onCancel={() => setQuotationOpen(false)} onOk={() => void createQuotation()} confirmLoading={saving} okText="Lưu nháp">
      <Form form={quotationForm} layout="vertical" initialValues={{ quotation_date: dayjs(), currency: "VND", quantity: "1", discount_amount: "0", tax_amount: "0" }}>
        <Form.Item label="Số báo giá" name="quotation_number" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item label="Khách hàng" name="customer_id" rules={[{ required: true }]}><Select showSearch optionFilterProp="label" options={(customersQuery.data ?? []).map((customer) => ({ value: customer.id, label: `${customer.customer_code} · ${customer.company_name}` }))} /></Form.Item>
        <Form.Item label="Chương trình chứng nhận" name="scheme_id"><Select allowClear options={(schemesQuery.data ?? []).map((scheme) => ({ value: scheme.id, label: `${scheme.code} · ${scheme.name}` }))} /></Form.Item>
        <Space style={{ width: "100%" }}><Form.Item label="Ngày báo giá" name="quotation_date" rules={[{ required: true }]}><DatePicker /></Form.Item><Form.Item label="Hiệu lực đến" name="validity_date"><DatePicker /></Form.Item><Form.Item label="Loại tiền" name="currency" rules={[{ required: true }]}><Input maxLength={3} /></Form.Item></Space>
        <Form.Item label="Dòng dịch vụ" name="line_description" rules={[{ required: true }]}><Input /></Form.Item>
        <Space><Form.Item label="Số lượng" name="quantity" rules={[{ required: true }]}><Input inputMode="decimal" /></Form.Item><Form.Item label="Đơn giá" name="unit_price" rules={[{ required: true }]}><Input inputMode="decimal" /></Form.Item><Form.Item label="Chiết khấu" name="discount_amount"><Input inputMode="decimal" /></Form.Item><Form.Item label="Số tiền thuế dự kiến" name="tax_amount"><Input inputMode="decimal" /></Form.Item></Space>
        <Form.Item label="Ghi chú báo giá" name="commercial_notes"><Input.TextArea rows={2} /></Form.Item>
        <Alert showIcon type="info" message="Ngày công đánh giá được lấy từ kết quả xem xét đơn đã phê duyệt; không điều chỉnh ngày công tại bước lập báo giá." />
      </Form>
    </Modal>
    <Modal title="Tạo mốc thanh toán" open={billingOpen} onCancel={() => setBillingOpen(false)} onOk={() => void createBilling()} confirmLoading={saving}>
      <Form form={billingForm} layout="vertical" initialValues={{ milestone_type: "CONTRACT_SIGNING", currency: "VND" }}>
        <Form.Item label="Hợp đồng" name="contract_id" rules={[{ required: true }]}><Select options={(contractsQuery.data ?? []).map((contract) => ({ value: contract.id, label: `${contract.contract_number} · ${contract.customers?.company_name ?? ""}` }))} /></Form.Item>
        <Form.Item label="Loại mốc" name="milestone_type" rules={[{ required: true }]}><Select options={["CONTRACT_SIGNING", "STAGE_1", "STAGE_2", "SURVEILLANCE", "RECERTIFICATION", "CERTIFICATE_ISSUANCE", "CUSTOM"].map((value) => ({ value, label: value }))} /></Form.Item>
        <Form.Item label="Tên mốc" name="milestone_name" rules={[{ required: true }]}><Input /></Form.Item>
        <Space><Form.Item label="Giá trị kế hoạch" name="planned_amount" rules={[{ required: true }]}><Input inputMode="decimal" /></Form.Item><Form.Item label="Loại tiền" name="currency" rules={[{ required: true }]}><Input maxLength={3} /></Form.Item><Form.Item label="Ngày kế hoạch" name="planned_date"><DatePicker /></Form.Item></Space>
        <Form.Item label="Ghi chú" name="note"><Input.TextArea rows={2} /></Form.Item>
      </Form>
    </Modal>
  </div>;
}
