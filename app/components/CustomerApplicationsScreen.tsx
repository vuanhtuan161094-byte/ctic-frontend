"use client";

import {
  CheckCircleOutlined,
  EditOutlined,
  FileAddOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TableColumnsType } from "antd";
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useMemo, useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { saveRecords, saveWord, printCopy } from "../lib/record-workbook";
import { api, getErrorMessage } from "../lib/api";

const { Text, Title } = Typography;
const { TextArea } = Input;

interface CustomerPortalOrganization {
  id: string;
  customer_code: string;
  company_name: string;
}

interface OperationalStandardEdition {
  id: string;
  scheme_id: string;
  standard_code: string;
  standard_name: string;
  edition: string;
  effective_from: string;
  label?: string;
  scheme: {
    id: string;
    code: string;
    name: string;
  };
}

interface CustomerApplicationSite {
  site_no?: number;
  site_name?: string | null;
  address: string;
  activities?: string | null;
  employee_count?: number | null;
  is_headquarters?: boolean;
}

interface CustomerApplication {
  id: string;
  customer_id: string;
  application_code: string;
  application_date: string;
  certification_type: string | null;
  standard_name: string;
  certification_scope: string;
  headquarters_address: string | null;
  representative_name: string | null;
  representative_position: string | null;
  representative_phone: string | null;
  representative_email: string | null;
  contact_name: string | null;
  contact_position: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  total_employee_count: number | null;
  employee_count: number | null;
  shift_count: number | null;
  shift1_count: number | null;
  shift2_count: number | null;
  shift3_count: number | null;
  external_provider_used: boolean | null;
  outsourced_processes: string | null;
  requested_audit_date: string | null;
  stage1_requested_date: string | null;
  stage2_requested_date: string | null;
  other_management_systems: boolean | null;
  management_system_details: string | null;
  certificate_languages: string | null;
  other_requests: string | null;
  declaration_accepted: boolean;
  status: string;
  portal_status: "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "REVISION_REQUIRED" | "ACCEPTED" | "IN_CERTIFICATION" | "REJECTED" | "CANCELLED";
  can_edit: boolean;
  can_submit: boolean;
  customers: CustomerPortalOrganization;
  sites: CustomerApplicationSite[];
  review?: { submitted_at?: string; returned_at?: string; approved_at?: string } | null;
  project: { id: string; project_code: string; status: string | null } | null;
}

interface ApplicationFormValues {
  customer_id?: string;
  application_date: Dayjs;
  certification_type?: string;
  standard_names: string[];
  certification_scope: string;
  headquarters_address?: string;
  representative_name?: string;
  representative_position?: string;
  representative_phone?: string;
  representative_email?: string;
  contact_name?: string;
  contact_position?: string;
  contact_phone?: string;
  contact_email?: string;
  total_employee_count?: number;
  employee_count?: number;
  shift_count?: number;
  shift1_count?: number;
  shift2_count?: number;
  shift3_count?: number;
  external_provider_used?: boolean;
  outsourced_processes?: string;
  requested_audit_date?: Dayjs;
  stage1_requested_date?: Dayjs;
  stage2_requested_date?: Dayjs;
  other_management_systems?: boolean;
  management_system_details?: string;
  certificate_languages?: string[];
  other_requests?: string;
  declaration_accepted: boolean;
  sites?: Array<{
    site_name?: string;
    address: string;
    activities?: string;
    employee_count?: number;
    is_headquarters?: boolean;
  }>;
}

const portalStatusMeta = {
  DRAFT: { label: "Bản nháp", color: "default" },
  SUBMITTED: { label: "Đã gửi", color: "blue" },
  UNDER_REVIEW: { label: "Đang xem xét", color: "processing" },
  REVISION_REQUIRED: { label: "Cần bổ sung", color: "orange" },
  ACCEPTED: { label: "Đã chấp nhận", color: "green" },
  IN_CERTIFICATION: { label: "Đã tạo hồ sơ chứng nhận", color: "green" },
  REJECTED: { label: "Không chấp nhận", color: "red" },
  CANCELLED: { label: "Đã hủy", color: "default" },
} as const;

function toDate(value?: string | null) {
  return value ? dayjs(value) : undefined;
}

function operationalStandardLabel(row: Pick<OperationalStandardEdition, "standard_code" | "edition" | "label">) {
  if (row.label?.trim()) return row.label.trim();
  const code = row.standard_code.trim();
  const edition = row.edition.trim();
  return edition && !code.toUpperCase().includes(edition.toUpperCase())
    ? `${code}:${edition}`
    : code;
}

function toPayload(values: ApplicationFormValues) {
  const { standard_names, ...rest } = values;
  return {
    ...rest,
    standard_name: (standard_names ?? []).join(" + "),
    application_date: values.application_date.format("YYYY-MM-DD"),
    requested_audit_date: values.requested_audit_date?.format("YYYY-MM-DD"),
    stage1_requested_date: values.stage1_requested_date?.format("YYYY-MM-DD"),
    stage2_requested_date: values.stage2_requested_date?.format("YYYY-MM-DD"),
    sites: (values.sites ?? []).map((site, index) => ({
      ...site,
      site_no: index + 1,
      is_headquarters: index === 0 ? true : Boolean(site.is_headquarters),
    })),
  };
}

export function CustomerApplicationsScreen({ onOpenCase }: { onOpenCase?: (id: string) => void }) {
  const { t } = useLanguage();
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [detailId, setDetailId] = useState<string>();
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const breakpoints = Grid.useBreakpoint();
  const useCompactPortalList = !breakpoints.lg;
  const [form] = Form.useForm<ApplicationFormValues>();
  const [editing, setEditing] = useState<CustomerApplication | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [applicationPage, setApplicationPage] = useState(1);

  const applicationsQuery = useQuery({
    queryKey: ["customer-portal", "applications"],
    queryFn: async () => (
      await api.get<CustomerApplication[]>("/customer-portal/me/applications")
    ).data,
  });
  const operationalStandardsQuery = useQuery({
    queryKey: ["customer-portal", "operational-standards"],
    queryFn: async () => (
      await api.get<OperationalStandardEdition[]>("/customer-portal/me/operational-standards")
    ).data,
    enabled: modalOpen,
    staleTime: 60_000,
    retry: false,
  });
  const organizationsQuery = useQuery({
    queryKey: ["customer-portal", "profile"],
    queryFn: async () => (
      await api.get<CustomerPortalOrganization[]>("/customer-portal/me/profile")
    ).data,
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["customer-portal", "applications"] }),
      queryClient.invalidateQueries({ queryKey: ["customer-portal", "dashboard"] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ApplicationFormValues) => {
      const payload = toPayload(values);
      if (editing) {
        return (await api.patch(`/customer-portal/me/applications/${editing.id}`, payload)).data;
      }
      return (await api.post("/customer-portal/me/applications", payload)).data;
    },
    onSuccess: async () => {
      setApplicationPage(1);
      setKeyword("");
      setStatusFilter("all");
      message.success(editing ? t("Đã cập nhật đơn đăng ký.") : t("Đã tạo bản nháp đơn đăng ký."));
      setModalOpen(false);
      setEditing(null);
      form.resetFields();
      await refresh();
    },
    onError: (error) => { message.error(getErrorMessage(error)); void refresh(); },
  });

  const submitMutation = useMutation({
    mutationFn: async (id: string) => (
      await api.post(`/customer-portal/me/applications/${id}/submit`)
    ).data,
    onSuccess: async () => {
      message.success(t("Đã gửi đơn đăng ký tới tổ chức chứng nhận."));
      await refresh();
    },
    onError: (error) => { message.error(getErrorMessage(error)); void refresh(); },
  });

  const organizations = useMemo(() => organizationsQuery.data ?? [], [organizationsQuery.data]);
  const operationalStandards = useMemo(() => operationalStandardsQuery.data ?? [], [operationalStandardsQuery.data]);
  const operationalStandardOptions = useMemo(() => {
    const groups = new Map<string, { label: string; options: Array<{ value: string; label: string }> }>();
    for (const row of operationalStandards) {
      const group = groups.get(row.scheme.id) ?? {
        label: `${row.scheme.code} · ${row.scheme.name}`,
        options: [],
      };
      const label = operationalStandardLabel(row);
      if (!group.options.some((item) => item.value === label)) {
        group.options.push({ value: label, label });
      }
      groups.set(row.scheme.id, group);
    }
    return Array.from(groups.values());
  }, [operationalStandards]);
  const organizationOptions = useMemo(
    () => organizations.map((item) => ({
      value: item.id,
      label: `${item.customer_code} · ${item.company_name}`,
    })),
    [organizations],
  );

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      application_date: dayjs(),
      certification_type: "INITIAL",
      customer_id: organizations.length === 1 ? organizations[0].id : undefined,
      declaration_accepted: false,
      sites: [{ address: "", is_headquarters: true }],
    });
    setModalOpen(true);
  };

  const openEdit = (item: CustomerApplication) => {
    setDetailId(undefined);
    setEditing(item);
    form.resetFields();
    form.setFieldsValue({
      customer_id: item.customer_id,
      application_date: dayjs(item.application_date),
      certification_type: item.certification_type ?? undefined,
      standard_names: item.standard_name.split(" + ").map((value) => value.trim()).filter(Boolean),
      certification_scope: item.certification_scope,
      headquarters_address: item.headquarters_address ?? undefined,
      representative_name: item.representative_name ?? undefined,
      representative_position: item.representative_position ?? undefined,
      representative_phone: item.representative_phone ?? undefined,
      representative_email: item.representative_email ?? undefined,
      contact_name: item.contact_name ?? undefined,
      contact_position: item.contact_position ?? undefined,
      contact_phone: item.contact_phone ?? undefined,
      contact_email: item.contact_email ?? undefined,
      total_employee_count: item.total_employee_count ?? undefined,
      employee_count: item.employee_count ?? undefined,
      shift_count: item.shift_count ?? undefined,
      shift1_count: item.shift1_count ?? undefined,
      shift2_count: item.shift2_count ?? undefined,
      shift3_count: item.shift3_count ?? undefined,
      external_provider_used: item.external_provider_used ?? undefined,
      outsourced_processes: item.outsourced_processes ?? undefined,
      requested_audit_date: toDate(item.requested_audit_date),
      stage1_requested_date: toDate(item.stage1_requested_date),
      stage2_requested_date: toDate(item.stage2_requested_date),
      other_management_systems: item.other_management_systems ?? undefined,
      management_system_details: item.management_system_details ?? undefined,
      certificate_languages: item.certificate_languages
        ? item.certificate_languages.split(",").map((value) => value.trim()).filter(Boolean)
        : undefined,
      other_requests: item.other_requests ?? undefined,
      declaration_accepted: item.declaration_accepted,
      sites: item.sites.map((site) => ({
        site_name: site.site_name ?? undefined,
        address: site.address,
        activities: site.activities ?? undefined,
        employee_count: site.employee_count ?? undefined,
        is_headquarters: site.is_headquarters,
      })),
    });
    setModalOpen(true);
  };

  const columns: TableColumnsType<CustomerApplication> = [
    {
      title: t("Đơn đăng ký"),
      key: "application",
      render: (_, item) => (
        <div className="table-primary-cell">
          <strong>{item.application_code}</strong>
          <small>{dayjs(item.application_date).format("DD/MM/YYYY")} · {item.customers.company_name}</small>
        </div>
      ),
    },
    {
      title: t("Tiêu chuẩn"),
      dataIndex: "standard_name",
      key: "standard_name",
    },
    {
      title: t("Phạm vi"),
      dataIndex: "certification_scope",
      key: "certification_scope",
      ellipsis: true,
    },
    {
      title: t("Trạng thái"),
      key: "portal_status",
      render: (_, item) => {
        const meta = portalStatusMeta[item.portal_status];
        return <Tag color={meta.color}>{t(meta.label)}</Tag>;
      },
    },
    {
      title: t("Hồ sơ"),
      key: "project",
      render: (_, item) => item.project ? <Tag color="green">{item.project.project_code}</Tag> : "—",
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, item) => renderApplicationActions(item),
    },
  ];

  const renderApplicationActions = (item: CustomerApplication, compact = false) => (
        <Space className={compact ? "portal-mobile-card__actions" : undefined} wrap>
          {detailId !== item.id && <Button size="small" onClick={() => setDetailId(item.id)}>{t("Xem chi tiết")}</Button>}
          {item.can_edit && <Button disabled={!item.can_edit} icon={<EditOutlined />} onClick={() => openEdit(item)} size="small">
            {t("Sửa")}</Button>}
          {item.can_submit && <Button
            disabled={!item.can_submit}
            icon={<SendOutlined />}
            loading={submitMutation.isPending && submitMutation.variables === item.id}
            onClick={() => modal.confirm({
              title: t("Gửi đơn đăng ký?"),
              content: <><strong>{item.application_code} · {item.customers.company_name}</strong><p>{item.standard_name} · {item.certification_scope}</p>{t("Sau khi gửi, đơn sẽ chuyển sang trạng thái chờ tiếp nhận và tạm khóa chỉnh sửa.")}</>,
              okText: t("Gửi đơn"),
              cancelText: t("Hủy"),
              onOk: async () => submitMutation.mutateAsync(item.id),
            })}
            size="small"
            type={item.can_submit ? "primary" : "default"}
          >
            {t("Gửi đơn")}</Button>}
          {item.project && onOpenCase && <Button type="link" size="small" onClick={() => onOpenCase(item.project!.id)}>{item.project.project_code}</Button>}
        </Space>
      );

  const all = applicationsQuery.data ?? [];
  const detail = all.find(item => item.id === detailId);
  const fields = detail ? [
            [t("Ngày đăng ký"), detail.application_date.slice(0, 10)],
            [t("Loại chứng nhận"), detail.certification_type],
            [t("Tiêu chuẩn"), detail.standard_name],
            [t("Phạm vi"), detail.certification_scope],
            [t("Địa chỉ trụ sở"), detail.headquarters_address],
            [t("Người đại diện"), [detail.representative_name, detail.representative_position, detail.representative_phone, detail.representative_email].filter(Boolean).join(" · ")],
            [t("Người liên hệ"), [detail.contact_name, detail.contact_position, detail.contact_phone, detail.contact_email].filter(Boolean).join(" · ")],
            [t("Tổng nhân sự"), detail.total_employee_count],
            [t("Nhân sự hiệu lực"), detail.employee_count],
            [t("Số ca"), detail.shift_count],
            [t("Nhân sự và ca làm việc"), [detail.shift1_count, detail.shift2_count, detail.shift3_count].map(n => n ?? "—").join(" / ")],
            [t("Ngày đánh giá đề nghị"), detail.requested_audit_date?.slice(0, 10)],
            [t("GĐ1 đề nghị"), detail.stage1_requested_date?.slice(0, 10)],
            [t("GĐ2 đề nghị"), detail.stage2_requested_date?.slice(0, 10)],
            [t("Quá trình thuê ngoài"), detail.external_provider_used ? detail.outsourced_processes || t("Có") : detail.external_provider_used === false ? t("Không") : null],
            [t("Thông tin hệ thống quản lý khác"), detail.other_management_systems ? detail.management_system_details || t("Có") : detail.other_management_systems === false ? t("Không") : null],
            [t("Ngôn ngữ chứng chỉ"), detail.certificate_languages], [t("Yêu cầu khác"), detail.other_requests],
            [t("Xác nhận cam kết"), detail.declaration_accepted ? t("Có") : t("Không")],
          ] : [];
  const copyLines = detail ? [
    t("Bản tra cứu cá nhân · Không phải biểu mẫu chính thức"),
    detail.application_code, detail.customers.company_name, t(portalStatusMeta[detail.portal_status].label),
    ...fields.map(([key, value]) => key + " · " + (value ?? "—")),
    t("Địa điểm chứng nhận") + " · " + detail.sites.length,
    ...detail.sites.map(site => [site.is_headquarters && t("Trụ sở chính"), site.site_name, site.address,
      site.activities, t("Nhân sự") + " · " + (site.employee_count ?? "—")].filter(Boolean).join(" · ")),
  ] : [];

  const matches = recordMatcher(keyword);
  const applications = all.filter(item => (statusFilter === "all" || item.portal_status === statusFilter)
    && matches(item.application_code, item.customers.company_name, item.standard_name, item.certification_scope,
      item.project?.project_code, ...item.sites.flatMap(site => [site.address, site.site_name, site.activities])));
  const exportList = () => {
    try {
      saveRecords("CTIC-applications", [t("Đơn đăng ký"), t("Tổ chức"), t("Ngày đăng ký"), t("Tiêu chuẩn"),
        t("Phạm vi"), t("Địa điểm"), t("Trạng thái"), t("Hồ sơ")],
      applications.map(item => [item.application_code, item.customers.company_name, item.application_date.slice(0, 10),
        item.standard_name, item.certification_scope, item.sites.length, t(portalStatusMeta[item.portal_status].label), item.project?.project_code]));
    } catch { message.error(t("Không thể xuất Excel")); }
  };
  const applicationPageCount = Math.max(1, Math.ceil(applications.length / 10));
  const visibleApplicationPage = Math.min(applicationPage, applicationPageCount);
  const visibleApplications = applications.slice((visibleApplicationPage - 1) * 10, visibleApplicationPage * 10);

  if (applicationsQuery.isError) {
    return <Alert action={<Button onClick={() => void applicationsQuery.refetch()}>{t("Thử lại")}</Button>} message={t("Không tải được đơn đăng ký")} description={getErrorMessage(applicationsQuery.error)} showIcon type="error" />;
  }

  return (
    <div className="projects-screen customer-portal-screen">
      <div className="module-page-heading">
        <div>
          <span className="eyebrow">{t("Cổng khách hàng")}</span>
          <Title level={2}>{t("Đơn đăng ký chứng nhận")}</Title>
          <Text type="secondary">{t("Tạo, cập nhật và gửi đơn đăng ký trực tiếp. Sau khi gửi, tổ chức chứng nhận tiếp nhận và phân công người xem xét.")}</Text>
        </div>
        <Button icon={<FileAddOutlined />} onClick={openCreate} type="primary">{t("Tạo đơn đăng ký")}</Button>
      </div>

      <Card loading={applicationsQuery.isLoading}>
        <div className="r1-record-tools">
          <Input allowClear value={keyword} aria-label={t("Tìm đơn, tiêu chuẩn, địa điểm")} placeholder={t("Tìm đơn, tiêu chuẩn, địa điểm")}
            onChange={e => {setKeyword(e.target.value); setApplicationPage(1);}} />
          <Select value={statusFilter} aria-label={t("Trạng thái")} onChange={value => {setStatusFilter(value); setApplicationPage(1);}}
            options={[{ value: "all", label: t("Tất cả trạng thái") }, ...Object.entries(portalStatusMeta).map(([value, meta]) => ({
              value, label: t(meta.label) + " (" + all.filter(item => item.portal_status === value).length + ")",
            }))]} />
          <span role="status">{t("{count} kết quả", applications.length)}</span>
          <Button onClick={exportList} disabled={!applications.length}>{t("Xuất Excel")}</Button>
        </div>
        {applications.length ? (
          useCompactPortalList ? (
            <>
              <div aria-label={t("Danh sách đơn đăng ký")} className="portal-mobile-list">
                {visibleApplications.map((item) => {
                  const status = portalStatusMeta[item.portal_status];
                  return (
                    <article className="portal-mobile-card" key={item.id}>
                      <div className="portal-mobile-card__heading">
                        <div className="portal-mobile-card__identity">
                          <strong>{item.application_code}</strong>
                          <small>{dayjs(item.application_date).format("DD/MM/YYYY")} · {item.customers.company_name}</small>
                        </div>
                        <Tag color={status.color}>{t(status.label)}</Tag>
                      </div>
                      <div className="portal-mobile-card__meta">
                        <span><strong>{t("Tiêu chuẩn:")}</strong> {item.standard_name}</span>
                        <span><strong>{t("Phạm vi:")}</strong> {item.certification_scope}</span>
                        <span><strong>{t("Hồ sơ:")}</strong> {item.project?.project_code ?? t("Chưa hình thành")}</span>
                      </div>
                      {renderApplicationActions(item, true)}
                    </article>
                  );
                })}
              </div>
              {applications.length > 10 ? (
                <Pagination
                  className="compact-mobile-pagination"
                  current={visibleApplicationPage}
                  onChange={setApplicationPage}
                  pageSize={10}
                  responsive
                  showSizeChanger={false}
                  showTotal={(total) => t("{count} đơn", total)}
                  total={applications.length}
                />
              ) : null}
            </>
          ) : (
          <Table<CustomerApplication>
            columns={columns}
            dataSource={applications}
            loading={applicationsQuery.isLoading}
            pagination={{ current: visibleApplicationPage, onChange: setApplicationPage, pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
            rowKey="id"
            scroll={{ x: 1000 }}
          />
          )
        ) : <Empty description={all.length ? t("Không có kết quả phù hợp") : t("Chưa có đơn đăng ký")} />}
      </Card>

      <Drawer className="r1-case" width={720} title={detail?.application_code}
        extra={<Space wrap>
          <Button size="small" onClick={() => saveWord(copyLines)}>Word</Button>
          <Button size="small" onClick={() => { if (!printCopy(copyLines)) message.warning(t("Vui lòng cho phép mở cửa sổ in")); }}>{t("In / PDF")}</Button>
        </Space>} open={Boolean(detail)} onClose={() => setDetailId(undefined)}
        footer={detail && renderApplicationActions(detail, true)}>
        {detail && <>
          <Tag color={portalStatusMeta[detail.portal_status].color}>{t(portalStatusMeta[detail.portal_status].label)}</Tag>
          <Title level={4}>{detail.customers.company_name}</Title>
          {detail.can_edit && !detail.declaration_accepted && <Alert showIcon type="info" message={t("Sửa đơn và xác nhận cam kết trước khi gửi.")} />}
          <Descriptions bordered size="small" column={1} items={
           fields.map(([label, value], key) => ({ label, key, children: value ?? "—" }))} />
          <Title level={5}>{t("Địa điểm chứng nhận")} · {detail.sites.length}</Title>
          {detail.sites.map((site, index) => <Card key={index} size="small" title={site.site_name || site.address} extra={site.is_headquarters && <Tag>{t("Trụ sở chính")}</Tag>}>
            <div>{site.address}</div><div>{site.activities}</div>{t("Nhân sự")} · {site.employee_count ?? "—"}
          </Card>)}
          {detail.review && <Descriptions title={t("Xem xét đơn")} column={1} size="small" items={[
            [t("Đang xem xét"), detail.review.submitted_at], [t("Cần bổ sung"), detail.review.returned_at],
            [t("Đã chấp nhận"), detail.review.approved_at],
          ].filter(([, value]) => value).map(([label, value], key) => ({key, label, children: dayjs(value).format("DD/MM/YYYY HH:mm")}))} />}
        </>}
      </Drawer>
      <Modal
        centered
        className="customer-application-modal"
        footer={null}
        forceRender
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        open={modalOpen}
        title={editing ? `${t("Cập nhật")} ${editing.application_code}` : t("Tạo đơn đăng ký chứng nhận")}
        width={980}
      >
        <Form<ApplicationFormValues>
          className="customer-application-form"
          form={form}
          layout="vertical"
          onFinish={(values) => saveMutation.mutate(values)}
        >
          <div className="customer-application-form__fields">
          {organizations.length > 1 ? (
            <Form.Item label={t("Tổ chức")} name="customer_id" rules={[{ required: true, message: t("Chọn tổ chức") }]}>
              <Select disabled={Boolean(editing)} options={organizationOptions} />
            </Form.Item>
          ) : null}

          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item label={t("Ngày đăng ký")} name="application_date" rules={[{ required: true, message: t("Chọn ngày đăng ký") }]}>
                <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label={t("Loại chứng nhận")} name="certification_type">
                <Select options={[
                  { value: "INITIAL", label: t("Chứng nhận lần đầu") },
                  { value: "TRANSFER", label: t("Chuyển đổi chứng nhận") },
                  { value: "OTHER", label: t("Khác") },
                ]} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                extra={t("Chỉ hiển thị tiêu chuẩn mà tổ chức chứng nhận đang tiếp nhận.")}
                label={t("Tiêu chuẩn")}
                name="standard_names"
                rules={[{ required: true, message: t("Chọn ít nhất một tiêu chuẩn") }]}
              >
                <Select
                  disabled={operationalStandardsQuery.isError || (!operationalStandardsQuery.isLoading && operationalStandards.length === 0)}
                  loading={operationalStandardsQuery.isLoading}
                  mode="multiple"
                  optionFilterProp="label"
                  options={operationalStandardOptions}
                  placeholder={operationalStandardsQuery.isLoading ? t("Đang tải tiêu chuẩn...") : t("Chọn tiêu chuẩn")}
                  showSearch
                />
              </Form.Item>
            </Col>
          </Row>

          {operationalStandardsQuery.isError ? (
            <Alert
              action={<Button onClick={() => void operationalStandardsQuery.refetch()}>{t("Thử lại")}</Button>}
              description={t("Không thể tải danh sách tiêu chuẩn đang tiếp nhận. Vui lòng thử lại trước khi lưu đơn.")}
              message={t("Chưa tải được danh sách tiêu chuẩn")}
              showIcon
              style={{ marginBottom: 16 }}
              type="error"
            />
          ) : !operationalStandardsQuery.isLoading && operationalStandards.length === 0 ? (
            <Alert
              description={t("Hiện chưa có chương trình và phiên bản tiêu chuẩn sẵn sàng tiếp nhận đơn mới.")}
              message={t("Chưa có tiêu chuẩn đang tiếp nhận")}
              showIcon
              style={{ marginBottom: 16 }}
              type="warning"
            />
          ) : null}

          <Form.Item label={t("Phạm vi đề nghị chứng nhận")} name="certification_scope" rules={[{ required: true, message: t("Nhập phạm vi chứng nhận") }]}>
            <TextArea autoSize={{ minRows: 2, maxRows: 5 }} />
          </Form.Item>
          <Form.Item label={t("Địa chỉ trụ sở")} name="headquarters_address">
            <TextArea autoSize={{ minRows: 1, maxRows: 3 }} />
          </Form.Item>

          <Title level={5}>{t("Đại diện và người liên hệ")}</Title>
          <Row gutter={16}>
            <Col xs={24} md={12}><Form.Item label={t("Người đại diện")} name="representative_name"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Chức vụ")} name="representative_position"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Điện thoại đại diện")} name="representative_phone"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Email đại diện")} name="representative_email" rules={[{ type: "email", message: t("Email không hợp lệ") }]}><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Người liên hệ")} name="contact_name"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Chức vụ người liên hệ")} name="contact_position"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Điện thoại liên hệ")} name="contact_phone"><Input /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label={t("Email liên hệ")} name="contact_email" rules={[{ type: "email", message: t("Email không hợp lệ") }]}><Input /></Form.Item></Col>
          </Row>

          <Title level={5}>{t("Nhân sự và ca làm việc")}</Title>
          <Row gutter={16}>
            <Col xs={12} md={4}><Form.Item label={t("Tổng nhân sự")} name="total_employee_count"><InputNumber min={0} style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={12} md={4}><Form.Item label={t("Nhân sự hiệu lực")} name="employee_count"><InputNumber min={1} style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={12} md={4}><Form.Item label={t("Số ca")} name="shift_count"><InputNumber min={1} max={3} style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={12} md={4}><Form.Item label={t("Ca 1")} name="shift1_count"><InputNumber min={0} style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={12} md={4}><Form.Item label={t("Ca 2")} name="shift2_count"><InputNumber min={0} style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={12} md={4}><Form.Item label={t("Ca 3")} name="shift3_count"><InputNumber min={0} style={{ width: "100%" }} /></Form.Item></Col>
          </Row>

          <Title level={5}>{t("Địa điểm chứng nhận")}</Title>
          <Form.List name="sites">
            {(fields, { add, remove }) => (
              <Space direction="vertical" style={{ width: "100%" }}>
                {fields.map((field, index) => (
                  <Card key={field.key} size="small" title={index === 0 ? t("Trụ sở chính") : `${t("Địa điểm")} ${index + 1}`}>
                    <Row gutter={12}>
                      <Col xs={24} md={8}><Form.Item label={t("Tên địa điểm")} name={[field.name, "site_name"]}><Input /></Form.Item></Col>
                      <Col xs={24} md={16}><Form.Item label={t("Địa chỉ")} name={[field.name, "address"]} rules={[{ required: index === 0, message: t("Nhập địa chỉ") }]}><Input /></Form.Item></Col>
                      <Col xs={24} md={16}><Form.Item label={t("Hoạt động")} name={[field.name, "activities"]}><Input /></Form.Item></Col>
                      <Col xs={16} md={5}><Form.Item label={t("Nhân sự")} name={[field.name, "employee_count"]}><InputNumber min={0} style={{ width: "100%" }} /></Form.Item></Col>
                      <Col xs={8} md={3} style={{ display: "flex", alignItems: "center" }}>
                        {index > 0 ? <Button danger onClick={() => remove(field.name)}>{t("Xóa")}</Button> : null}
                      </Col>
                    </Row>
                  </Card>
                ))}
                <Button onClick={() => add({ address: "" })}>{t("+ Thêm địa điểm")}</Button>
              </Space>
            )}
          </Form.List>

          <Title level={5} style={{ marginTop: 20 }}>{t("Thời gian đề nghị và thông tin bổ sung")}</Title>
          <Row gutter={16}>
            <Col xs={24} md={8}><Form.Item label={t("Ngày đánh giá đề nghị")} name="requested_audit_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item label={t("GĐ1 đề nghị")} name="stage1_requested_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item label={t("GĐ2 đề nghị")} name="stage2_requested_date"><DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} /></Form.Item></Col>
          </Row>
          <Form.Item name="external_provider_used" valuePropName="checked"><Checkbox>{t("Có sử dụng quá trình thuê ngoài / nhà cung cấp bên ngoài liên quan")}</Checkbox></Form.Item>
          <Form.Item label={t("Quá trình thuê ngoài")} name="outsourced_processes"><TextArea autoSize={{ minRows: 1, maxRows: 4 }} /></Form.Item>
          <Form.Item name="other_management_systems" valuePropName="checked"><Checkbox>{t("Có hệ thống quản lý khác đang áp dụng")}</Checkbox></Form.Item>
          <Form.Item label={t("Thông tin hệ thống quản lý khác")} name="management_system_details"><TextArea autoSize={{ minRows: 1, maxRows: 4 }} /></Form.Item>
          <Form.Item label={t("Ngôn ngữ chứng chỉ")} name="certificate_languages">
            <Select mode="tags" placeholder={t("Ví dụ: Vietnamese, English, Chinese")} />
          </Form.Item>
          <Form.Item label={t("Yêu cầu khác")} name="other_requests"><TextArea autoSize={{ minRows: 1, maxRows: 4 }} /></Form.Item>

          <Form.Item
            name="declaration_accepted"
            valuePropName="checked"
          >
            <Checkbox>
              {t("Tôi xác nhận các thông tin cung cấp là chính xác và đồng ý sử dụng cho quá trình xem xét đăng ký chứng nhận. Xác nhận này là bắt buộc trước khi Gửi đơn, nhưng không bắt buộc khi lưu bản nháp.")}</Checkbox>
          </Form.Item>

          <Alert
            message={t("Bản nháp chưa được tổ chức chứng nhận xem xét cho đến khi bạn bấm Gửi đơn.")}
            showIcon
            style={{ marginBottom: 16 }}
            type="info"
          />
          </div>

          <Space className="customer-application-form-actions" style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button onClick={() => setModalOpen(false)}>{t("Hủy")}</Button>
            <Button htmlType="submit" icon={<CheckCircleOutlined />} loading={saveMutation.isPending} type="primary">
              {t("Lưu bản nháp")}</Button>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
