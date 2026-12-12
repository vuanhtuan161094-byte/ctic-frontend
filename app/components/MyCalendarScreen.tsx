"use client";

import { CalendarOutlined, ClockCircleOutlined, ReloadOutlined } from "@ant-design/icons";
import type { CalendarProps } from "antd";
import { Alert, Input, Select, Skeleton, Badge, Button, Calendar, Card, Empty, Grid, Pagination, Segmented, Space, Tag, Typography } from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { useLanguage } from "../lib/ui-language";
import { recordMatcher } from "../lib/record-search";
import type { PersonalCalendarItem } from "../types/personal-workspace";

const { Text, Title } = Typography;

interface MyCalendarScreenProps {
  items: PersonalCalendarItem[];
  refreshing: boolean;
  loading?: boolean;
  error?: unknown;
  onRefresh: () => void;
  onOpenPath: (path: string | null, context?: Record<string, unknown> | null) => void;
}

const typeMeta = {
  AUDIT: { label: "Đánh giá", color: "green" },
  WORK_DUE: { label: "Hạn công việc", color: "blue" },
  REVIEW_DUE: { label: "Hạn thẩm xét", color: "purple" },
  DECISION_DUE: { label: "Hạn quyết định", color: "orange" },
  CERTIFICATE_ACTION_DUE: { label: "Hạn chứng chỉ", color: "cyan" },
} as const satisfies Record<PersonalCalendarItem["type"], { label: string; color: string }>;

const actionLabels = {
  AUDIT: "Xem lịch đánh giá",
  WORK_DUE: "Xem công việc",
  REVIEW_DUE: "Xem thẩm xét",
  DECISION_DUE: "Xem quyết định",
  CERTIFICATE_ACTION_DUE: "Xem chứng chỉ",
} as const satisfies Record<PersonalCalendarItem["type"], string>;

// All-day API dates represent calendar days. Timed events use the local clock.
function eventTime(value: string, allDay: boolean) {
  return dayjs(allDay ? value.slice(0, 10) : value);
}

export function MyCalendarScreen({ items, loading, error, refreshing, onRefresh, onOpenPath }: MyCalendarScreenProps) {
  const screens = Grid.useBreakpoint();
  const [view, setView] = useState<"month" | "agenda">("month");
  const [hasChosenView, setHasChosenView] = useState(false);
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [agendaPage, setAgendaPage] = useState(1);
  const activeView = screens.xl === false && !hasChosenView ? "agenda" : view;

  const { language, t } = useLanguage();
  const [keyword, setKeyword] = useState("");
  const [kind, setKind] = useState("all");
  const agendaItems = useMemo(() => {
    const matches = recordMatcher(keyword);
    return items.filter((item) => (kind === "all" || kind === item.type) &&
      matches(item.title, item.project_code, item.organization_name, item.role_in_event))
      .sort((left, right) => eventTime(left.start, left.all_day).valueOf() - eventTime(right.start, right.all_day).valueOf());
  }, [items, keyword, kind]);
  const ranges = useMemo(() => agendaItems.map((item) => {
    const start = eventTime(item.start, item.all_day);
    const end = item.end ? eventTime(item.end, item.all_day) : start;
    const last = end.isAfter(start) && !item.all_day ? end.subtract(1, "millisecond") : end;
    return { item, from: start.format("YYYY-MM-DD"), to: last.format("YYYY-MM-DD") };
  }), [agendaItems]);
  const onDay = (date: Dayjs) => {
    const day = date.format("YYYY-MM-DD");
    return ranges.filter(({ from, to }) => from === day || (from < day && day <= to)).map(({ item }) => item);
  };
  const selectedItems = onDay(selectedDate);
  const dateLabel = (value: Dayjs) => value.format(language === "zh-CN" ? "YYYY/MM/DD" : "DD/MM/YYYY");
  const period = (item: PersonalCalendarItem) => {
    const start = eventTime(item.start, item.all_day);
    const end = item.end ? eventTime(item.end, item.all_day) : null;
    const first = item.all_day ? dateLabel(start) : dateLabel(start) + " " + start.format("HH:mm");
    if (!end || !end.isAfter(start)) return first;
    const last = item.all_day ? dateLabel(end) :
      (end.isSame(start, "day") ? "" : dateLabel(end) + " ") + end.format("HH:mm");
    return [first, last].join(" – ");
  };
  if (loading) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (error) return <Alert type="error" showIcon title={t("Không tải được lịch")}
    action={<Button loading={refreshing} onClick={onRefresh}>{t("Thử lại")}</Button>} />;
  const agendaPageSize = 12;
  const agendaPageCount = Math.max(1, Math.ceil(agendaItems.length / agendaPageSize));
  const currentAgendaPage = Math.min(agendaPage, agendaPageCount);
  const visibleAgendaItems = agendaItems.slice((currentAgendaPage - 1) * agendaPageSize, currentAgendaPage * agendaPageSize);

  const cellRender: CalendarProps<Dayjs>["cellRender"] = (date, info) => {
    if (info.type !== "date") return info.originNode;
    const dateItems = onDay(date);
    return (
      <div className="my-calendar-cell-items">
        {dateItems.slice(0, 2).map((item) => (
          <button disabled={!item.destination_path} aria-label={`${t(typeMeta[item.type].label)}: ${item.title}`} key={item.id} onClick={() => onOpenPath(item.destination_path, item.context)} type="button">
            <Badge color={typeMeta[item.type].color} />
            <span>{t(typeMeta[item.type].label)}: {item.title}</span>
          </button>
        ))}
        {dateItems.length > 2 ? <small>{t("+{count} lịch khác", dateItems.length - 2)}</small> : null}
      </div>
    );
  };

  const renderAgendaItem = (item: PersonalCalendarItem) => (
    <li className="my-calendar-agenda-row" key={item.id}>
      <div className="my-calendar-agenda-date">
        <strong>{eventTime(item.start, item.all_day).format("DD")}</strong>
        <span>{eventTime(item.start, item.all_day).format("MM/YYYY")}</span>
      </div>
      <div className="my-calendar-agenda-copy">
        <div className="my-calendar-agenda-title">
          <Tag color={typeMeta[item.type].color}>{t(typeMeta[item.type].label)}</Tag>
          <Text strong>{item.title}</Text>
        </div>
        <div className="my-calendar-agenda-description">
          <Space size={[8, 4]} wrap>
            <span>{item.project_code ?? t("Chưa tạo hồ sơ")}</span>
            <span>{item.organization_name ?? "—"}</span>
            {item.role_in_event ? <span>{t("Vai trò")}: {item.role_in_event.toLowerCase() === "lead_auditor" ? t("Trưởng đoàn") : item.role_in_event.toLowerCase() === "auditor" ? t("Đánh giá viên") : item.role_in_event.replaceAll("_", " ")}</span> : null}
            <span><ClockCircleOutlined /> {period(item)}</span>
          </Space>
        </div>
      </div>
      <Button disabled={!item.destination_path} onClick={() => onOpenPath(item.destination_path, item.context)} size="small" type="primary">{t(actionLabels[item.type])}</Button>
    </li>
  );

  return (
    <div className="my-calendar-screen">
      <div className="screen-heading-row">
        <div>
          <Title level={1}>{t("Lịch")}</Title>
          <Text type="secondary">{t("Lịch đánh giá được phân công và các hạn công việc liên quan.")}</Text>
        </div>
        <Space>
          <Segmented
            onChange={(value) => {
              setView(value as "month" | "agenda");
              setHasChosenView(true);
            }}
            options={[{ label: t("Tháng"), value: "month" }, { label: t("Danh sách"), value: "agenda" }]}
            value={activeView}
          />
          <Button icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh}>{t("Làm mới")}</Button>
        </Space>
      </div>

      <div className="cmp-record-filter">
        <Input allowClear aria-label={t("Tìm lịch theo hồ sơ hoặc tổ chức")} placeholder={t("Tìm lịch theo hồ sơ hoặc tổ chức")}
          value={keyword} onChange={(event) => { setKeyword(event.target.value); setAgendaPage(1); }} />
        <Select aria-label={t("Loại lịch")} value={kind} onChange={(value) => { setKind(value); setAgendaPage(1); }}
          options={[{ value: "all", label: t("Tất cả") },
            ...Object.entries(typeMeta).map(([value, meta]) => ({ value, label: t(meta.label) }))]} />
        <span role="status">{t("{count} kết quả", agendaItems.length)}</span>
        <Button disabled={!keyword && kind === "all"} onClick={() => { setKeyword(""); setKind("all"); setAgendaPage(1); }}>{t("Xóa bộ lọc")}</Button>
      </div>

      {activeView === "month" ? (
        <section className="my-calendar-layout">
          <Card className="my-calendar-month-card">
            <Calendar cellRender={cellRender} onSelect={setSelectedDate} value={selectedDate} />
          </Card>
          <Card title={<Space><CalendarOutlined />{t("Ngày")} {dateLabel(selectedDate)}</Space>}>
            {selectedItems.length
              ? <ul aria-label={t("Lịch trong ngày đã chọn")} className="my-calendar-agenda-list">{selectedItems.map(renderAgendaItem)}</ul>
              : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Không có lịch trong ngày đã chọn.")} />}
          </Card>
        </section>
      ) : (
        <Card title={t("Danh sách lịch")}>
          {agendaItems.length
            ? <ul aria-label={t("Danh sách lịch")} className="my-calendar-agenda-list">{visibleAgendaItems.map(renderAgendaItem)}</ul>
            : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Không có lịch đánh giá hoặc hạn công việc.")} />}
          {agendaItems.length > agendaPageSize ? (
            <Pagination
              current={currentAgendaPage}
              onChange={setAgendaPage}
              pageSize={agendaPageSize}
              showSizeChanger={false}
              size="small"
              total={agendaItems.length}
            />
          ) : null}
        </Card>
      )}
    </div>
  );
}
