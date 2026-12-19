"use client";

import { FolderOpenOutlined, ReloadOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import type { TableColumnsType } from "antd";
import { Button, Select, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";

import { useLanguage } from "../../lib/ui-language";
import type { PersonalWorkItem } from "../../types/personal-workspace";
import { businessDate } from "../ApplicationRecord";
import { api, getErrorMessage } from "../../lib/api";
import {
  DataTable,
  DomainStatusBadge,
  resolveDomainStatus,
  EmptyState,
  ErrorState,
  FilterPopover,
  ForbiddenState,
  LoadingSkeleton,
  PageHeader,
  SearchToolbar,
} from "../design-system";
import "./certification-case.css";
import { caseCustomer, caseScope, normalizeCaseValue } from "./case-model";
import type { CertificationCaseRecord } from "./types";

export interface RegistryState {
  query:string; status:string; standard:string; page:number; size:number;
  sort:"ascend"|"descend"|null;
}
interface RegistryContext {
  tasks?:PersonalWorkItem[];
  previous?:RegistryState;
  onRemember?:(state:RegistryState)=>void;
  onTask?:(path:string|null,context:Record<string,unknown>|null)=>void;
}

interface RegistryFilters {
  query: string;
  status: string;
  standard: string;
}

function filtersFromLocation(): RegistryFilters {
  if (typeof window === "undefined") return { query: "", status: "all", standard: "all" };
  const params = new URLSearchParams(window.location.search);
  return {
    query: params.get("q") ?? "",
    status: params.get("status") ?? "all",
    standard: params.get("standard") ?? "all",
  };
}

function replaceRegistryQuery(filters: RegistryFilters) {
  const params = new URLSearchParams(window.location.search);
  const update = (key: string, value: string) => value && value !== "all" ? params.set(key, value) : params.delete(key);
  update("q", filters.query.trim());
  update("status", filters.status);
  update("standard", filters.standard);
  const next = `${window.location.pathname}${params.size ? `?${params.toString()}` : ""}`;
  window.history.replaceState(window.history.state, "", next);
}

export interface CertificationCaseRegistryViewProps extends RegistryContext {
  records: CertificationCaseRecord[];
  loading?: boolean;
  error?: unknown;
  refreshing?: boolean;
  onRefresh: () => void;
  onOpenCase: (caseId: string) => void;
}

export function CertificationCaseRegistryView({ records, loading = false, error, refreshing = false, onRefresh, onOpenCase,tasks=[],previous,onRemember,onTask }: CertificationCaseRegistryViewProps) {
  const {displayLabel:l,language}=useLanguage();
  const initialFilters = useMemo(() => previous ?? filtersFromLocation(), [previous]);
  const [page,setPage]=useState(previous?.page??1);
  const [size,setSize]=useState(previous?.size??12);
  const [sort,setSort]=useState<RegistryState["sort"]>(previous?.sort??null);
  const priority = new Map<string,PersonalWorkItem>();
  for(const task of tasks) {
    if(task.project_id && !priority.has(task.project_id)) priority.set(task.project_id,task);
  }
  const [query, setQuery] = useState(initialFilters.query);
  const [status, setStatus] = useState(initialFilters.status);
  const [standard, setStandard] = useState(initialFilters.standard);

  useEffect(() => {
    const handlePopState = () => {
      const next = filtersFromLocation();
      setQuery(next.query);
      setStatus(next.status);
      setStandard(next.standard);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    replaceRegistryQuery({ query, status, standard });
  }, [query, standard, status]);

  const standardOptions = useMemo(() => Array.from(new Set(records.map((record) => record.standard_name).filter(Boolean)))
    .sort((left, right) => left.localeCompare(right, "vi"))
    .map((value) => ({ value, label: value })), [records]);
  const statusOptions = Array.from(new Set(records.map((record) => record.status).filter(Boolean)))
    .sort()
    .map((value) => ({ value, label: l(resolveDomainStatus("case",normalizeCaseValue(value)).label) }));

  const filteredRecords = useMemo(() => {
    const keyword = normalizeCaseValue(query);
    const rows=records.filter((record) => {
      const customer = caseCustomer(record);
      const searchable = normalizeCaseValue([
        record.project_code,
        customer?.customer_code,
        customer?.company_name,
        record.standard_name,
        caseScope(record),
      ].filter(Boolean).join(" "));
      return (!keyword || searchable.includes(keyword))
        && (status === "all" || record.status === status)
        && (standard === "all" || record.standard_name === standard);
    });
    return sort ? rows.sort((a,b)=>a.project_code.localeCompare(b.project_code,language,{numeric:true})*(sort==="ascend"?1:-1)) : rows;
  }, [query,records,standard,status,sort,language]);

  const open=(id:string)=>{
    onRemember?.({query,status,standard,page,size,sort});
    onOpenCase(id);
  };
  const work = (record:CertificationCaseRecord)=>{
    const task=priority.get(record.id);
    if(!task)return <span>{l("Ngày cập nhật")} · {businessDate(record.updated_at,language,true)}</span>;
    return <div className="case-task-cell">
      {task.can_execute && task.destination_path && onTask ?
        <button type="button" onClick={()=>{onRemember?.({query,status,standard,page,size,sort});onTask(task.destination_path,task.context);}}>{task.title}</button> :
        <strong>{task.title}</strong>}
      <small className={task.is_overdue?"metric-danger":undefined}>
        {task.assignee || l("Việc ưu tiên")} · {task.is_overdue?l("Quá hạn"):l("Hạn xử lý")} {businessDate(task.due_at,language)}
      </small>
    </div>;
  };

  const columns: TableColumnsType<CertificationCaseRecord> = [
    {
      title: l("Mã hồ sơ"),
      dataIndex: "project_code",
      key: "project_code", sorter:true,sortOrder:sort,
      width: 160,
      render: (value: string, record) => <button type="button" className="case-ledger-code" title={value} onClick={()=>open(record.id)}>{value}</button>,
    },
    {
      title: l("Khách hàng"),
      key: "customer",
      width: 200,
      render: (_, record) => {
        const customer = caseCustomer(record);
        return <div className="cmp-case-table-identity"><strong title={customer?.company_name}>{customer?.company_name ?? l("Chưa xác định")}</strong><span>{customer?.customer_code ?? "Chưa có mã khách hàng"}</span></div>;
      },
    },
    { title: l("Tiêu chuẩn / phiên bản"), dataIndex: "standard_name", key: "standard_name", width: 150 },
    {
      title:l("Đơn đăng ký"),
      key:"application",
      width:145,
      render:(_,row)=><span className="case-ledger-reference">{row.certification_applications?.application_code??"—"}</span>,
    },
    {
      title:l("Việc ưu tiên")+" / "+l("Ngày cập nhật"),
      key:"task",
      width:180,
      render:(_,row)=>work(row),
    },
    {
      title: l("Trạng thái"),
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (value: string) => <DomainStatusBadge domain="case" code={normalizeCaseValue(value)} />,
    },
    {
      title: <span className="cmp-visually-hidden">Thao tác</span>,
      key: "action",
      width: 48,
      align: "right",
      render: (_, record) => <Button aria-label={`${l("Xem hồ sơ chứng nhận")} ${record.project_code}`} icon={<FolderOpenOutlined />} onClick={() => open(record.id)} type="text" />,
    },
  ];

  const responsiveCards = filteredRecords.map((record) => {
    const customer = caseCustomer(record);
    return {
      key: record.id,
      title: record.project_code,
      status: <DomainStatusBadge domain="case" code={normalizeCaseValue(record.status)} />,
      fields: [
        { key: "customer", label: l("Khách hàng"), value: customer?.company_name ?? l("Chưa xác định") },
        { key: "standard", label: l("Tiêu chuẩn"), value: record.standard_name },
        {key:"application",label:l("Đơn đăng ký"),value:record.certification_applications?.application_code??"—"},
        {key:"task",label:l(priority.has(record.id)?"Việc ưu tiên":"Cập nhật"),value:work(record)},
      ],
      actions: <Button block type="primary" onClick={() => open(record.id)}>{l("Xem hồ sơ chứng nhận")}</Button>,
    };
  });

  const appliedFilters = Number(status !== "all") + Number(standard !== "all");
  const hasSearchOrFilters = Boolean(query.trim()) || appliedFilters > 0;
  const filterControl = (
    <FilterPopover appliedCount={appliedFilters} onReset={() => { setPage(1);setStatus("all"); setStandard("all"); }}>
      <label className="cmp-case-filter-field"><span>{l("Trạng thái hồ sơ")}</span><Select value={status} onChange={v=>{setStatus(v);setPage(1);}} options={[{ value: "all", label: l("Tất cả") }, ...statusOptions]} /></label>
      <label className="cmp-case-filter-field"><span>{l("Tiêu chuẩn / phiên bản")}</span><Select value={standard} onChange={v=>{setStandard(v);setPage(1);}} options={[{ value: "all", label: l("Tất cả") }, ...standardOptions]} /></label>
    </FilterPopover>
  );
  const emptyState = records.length === 0 ? (
    <EmptyState title="Chưa có hồ sơ chứng nhận" description="Hồ sơ chứng nhận sẽ xuất hiện sau khi đơn đăng ký và quy trình liên quan tạo hồ sơ." />
  ) : (
    <EmptyState title="Không tìm thấy hồ sơ phù hợp" description="Thử thay đổi từ khóa hoặc bộ lọc đang áp dụng." />
  );

  return (
    <main className="cmp-case-page cmp-case-registry case-precision-ledger">
      <PageHeader
        title={l("Hồ sơ chứng nhận")}
      />

      <section className="cmp-case-registry-surface" aria-label={l("Sổ hồ sơ chứng nhận")}>
        <SearchToolbar
          query={query}
          onQueryChange={v=>{setQuery(v);setPage(1);}}
          queryParam="q"
          placeholder={l("Tìm mã hồ sơ, khách hàng hoặc tiêu chuẩn")}
          filterControl={filterControl}
          actions={(
            <div className="cmp-case-toolbar-actions">
              <Typography.Text className="cmp-case-result-count">{filteredRecords.length} / {records.length} {l("hồ sơ")}</Typography.Text>
              <Button aria-label={l("Làm mới danh sách hồ sơ")} icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh}>{l("Làm mới")}</Button>
            </div>
          )}
        />

        {loading ? <LoadingSkeleton variant="list" rows={7} /> : error ? (
          <ErrorState description={getErrorMessage(error)} retry={{ label: l("Thử lại"), onAction: onRefresh }} />
        ) : filteredRecords.length === 0 ? (
          <div data-empty-kind={hasSearchOrFilters && records.length > 0 ? "filtered" : "registry"}>{emptyState}</div>
        ) : (
          <DataTable
            aria-label={l("Danh sách hồ sơ chứng nhận")}
            columns={columns}
            dataSource={filteredRecords}
            rowKey="id"
            scroll={{ x: 900 }}
            tableLayout="fixed"
            pagination={{ current:Math.min(page,Math.max(1,Math.ceil(filteredRecords.length/size))),pageSize:size,showSizeChanger:true,
              onChange:(current,nextSize)=>{setPage(current);setSize(nextSize);} }}
            onChange={(_,__,order,extra)=>{
              if(extra.action==="sort"){setSort((Array.isArray(order)?order[0]:order)?.order??null);setPage(1);}
            }}
            responsiveCards={responsiveCards}
            onRow={(record) => ({ className:"clickable-project-row",onClick:event=>{if(!(event.target as Element).closest("button,a,input"))open(record.id);} })}
          />
        )}
      </section>


    </main>
  );
}

export interface CertificationCaseRegistryPageProps extends RegistryContext {
  authorized: boolean;
  accessPending?: boolean;
  onExit: () => void;
  onOpenCase: (caseId: string) => void;
}

export function CertificationCaseRegistryPage({ authorized, accessPending = false, onExit, onOpenCase,...context }: CertificationCaseRegistryPageProps) {
  const {displayLabel:l}=useLanguage();
  const casesQuery = useQuery({
    queryKey: ["certification-projects", "case-registry-v2"],
    queryFn: async () => (await api.get<CertificationCaseRecord[]>("/certification-projects")).data,
    enabled: authorized,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (accessPending) return <LoadingSkeleton variant="page" rows={8} />;
  if (!authorized || (isAxiosError(casesQuery.error) && casesQuery.error.response?.status === 403)) {
    return <ForbiddenState exit={{ label: l("Về tổng quan"), onAction: onExit }} />;
  }

  return (
    <CertificationCaseRegistryView
      {...context}
      records={casesQuery.data ?? []}
      loading={casesQuery.isLoading}
      error={casesQuery.isError ? casesQuery.error : undefined}
      refreshing={casesQuery.isFetching}
      onRefresh={() => void casesQuery.refetch()}
      onOpenCase={onOpenCase}
    />
  );
}
