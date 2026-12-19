"use client";

import { downloadDraft } from "../lib/email-draft";
import { CheckOutlined, ReloadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Input,
  List,
  Popconfirm,
  Segmented,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

import { recordMatcher } from "../lib/record-search";
import { useLanguage } from "../lib/ui-language";
import { api, getErrorMessage } from "../lib/api";
import type { NotificationResponse, PersonalNotification } from "../types/notification";
import {
  markNotificationRead,
  notificationCategoryLabels,
  notificationIcon,
  notificationSeverityMeta,
} from "./NotificationCenter";

const { Text, Title } = Typography;

type ViewFilter = "all" | "unread" | "work" | "reminder" | "overdue" | "certificate";

interface NotificationsScreenProps {
  onEntity?: (type: string, id: string) => void;
  customerMode?: boolean;
  onOpenPath: (path: string | null, context?: Record<string, unknown> | null) => void;
}

function matchesView(item: PersonalNotification, filter: ViewFilter) {
  if (filter === "all") return true;
  if (filter === "unread") return item.status === "unread";
  if (filter === "work") return ["WORK_ASSIGNED", "TECHNICAL_REVIEW_READY", "CERTIFICATION_DECISION_READY", "CERTIFICATE_ISSUE_READY"].includes(item.category);
  if (filter === "reminder") return ["WORK_DUE_SOON", "CAP_DUE"].includes(item.category);
  if (filter === "overdue") return ["WORK_OVERDUE", "WORK_ESCALATED"].includes(item.category);
  return item.category.startsWith("CERTIFICATE_");
}

export function NotificationsScreen({ customerMode = false, onEntity, onOpenPath }: NotificationsScreenProps) {
  const { t } = useLanguage();
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewFilter>("all");
  const [severity, setSeverity] = useState("all");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["notifications", "me", customerMode ? "customer" : "internal", "all", severity],
    queryFn: async () => {
      const severityQuery = severity === "all" ? "" : `&severity=${severity}`;
      const response = await api.get<NotificationResponse>(
        customerMode
          ? "/customer-portal/me/notifications?limit=200"
          : `/notifications/me?status=all&limit=200${severityQuery}`,
      );
      return response.data;
    },
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["notifications", "me"] });
  };
  const markOne = useMutation({
    mutationFn: async (id: string) => customerMode
      ? api.patch(`/customer-portal/me/notifications/${id}/read`)
      : markNotificationRead(id),
    onSuccess: refresh,
    onError: (error) => message.error(getErrorMessage(error)),
  });
  const markAll = useMutation({
    mutationFn: async () => api.patch(
      customerMode
        ? "/customer-portal/me/notifications/read-all"
        : "/notifications/me/read-all",
    ),
    onSuccess: refresh,
    onError: (error) => message.error(getErrorMessage(error)),
  });
  const matches = useMemo(() => recordMatcher(keyword), [keyword]);
  const items = useMemo(
    () => (query.data?.items ?? []).filter((item) => (
      matchesView(item, view) && matches(item.title, item.message, notificationCategoryLabels[item.category])
      && (severity === "all" || item.severity === severity)
    )),
    [query.data?.items, severity, view, matches],
  );

  if (query.isLoading) return <Skeleton active paragraph={{ rows: 10 }} />;
  if (query.isError) return <Alert action={<Button onClick={() => void query.refetch()}>{t("Thử lại")}</Button>} title={t("Không thể tải thông báo")} description={getErrorMessage(query.error)} type="error" showIcon />;

  return (
    <div className="notifications-screen">
      <div className="screen-heading-row">
        <div>
          <Text className="screen-eyebrow">{t("TRUNG TÂM THÔNG BÁO")}</Text>
          <Title level={1}>{t("Thông báo của tôi")}</Title>
          <Text type="secondary">{t("Thông báo là lịch sử truyền tin; công việc vẫn được xử lý trong đúng hồ sơ nghiệp vụ.")}</Text>
        </div>
        <Space wrap>
          <Popconfirm title={t("Đánh dấu tất cả thông báo đã đọc?")} description={t("Áp dụng cả cho thông báo ngoài bộ lọc hiện tại.")}
            onConfirm={() => markAll.mutateAsync()} okText={t("Đánh dấu tất cả")} cancelText={t("Hủy")}>
          <Button icon={<CheckOutlined />} loading={markAll.isPending}>
            {t("Đánh dấu tất cả đã đọc")}
          </Button>
          </Popconfirm>
          <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{t("Làm mới")}</Button>
        </Space>
      </div>

      <Card className="notification-list-card">
        <div className="notification-screen-filters">
          <Segmented
            onChange={(value) => { setView(value as ViewFilter); setPage(1); }}
            options={[
              { value: "all", label: t("Tất cả") },
              { value: "unread", label: t("Chưa đọc") },
              { value: "work", label: t("Công việc") },
              { value: "reminder", label: t("Nhắc hạn") },
              { value: "overdue", label: t("Quá hạn") },
              { value: "certificate", label: t("Chứng nhận") },
            ]}
            value={view}
          />
          <Select
            aria-label={t("Lọc mức độ thông báo")}
            onChange={(value) => { setSeverity(value); setPage(1); }}
            options={[
              { value: "all", label: t("Tất cả mức độ") },
              { value: "CRITICAL", label: t("Nghiêm trọng") },
              { value: "WARNING", label: t("Cần theo dõi") },
              { value: "NORMAL", label: t("Bình thường") },
              { value: "INFO", label: t("Thông tin") },
            ]}
            value={severity}
          />
        </div>

        <div className="cmp-record-filter">
          <Input aria-label={t("Tìm thông báo")} allowClear placeholder={t("Tìm thông báo")} value={keyword}
            onChange={(event) => { setKeyword(event.target.value); setPage(1); }} />
          <span role="status">{t("{count} kết quả", items.length)} · {t("Trong danh sách đã tải")}</span>
          <Button disabled={!keyword && severity === "all" && view === "all"}
            onClick={() => { setKeyword(""); setView("all"); setSeverity("all"); setPage(1); }}>{t("Xóa bộ lọc")}</Button>
        </div>
        <List
          pagination={{ current: Math.max(1, Math.min(page, Math.ceil(items.length / 10))), pageSize: 10,
            onChange: setPage, hideOnSinglePage: true, showSizeChanger: false, responsive: true }}
          dataSource={items}
          locale={{ emptyText: <Empty description={t("Không có thông báo trong nhóm này")} /> }}
          renderItem={(item) => {
            const severityMeta = notificationSeverityMeta(item.severity);
            return (
              <List.Item
                actions={[
                  customerMode ? <Button key="draft" size="small" onClick={() => downloadDraft(t("Bản nháp chưa gửi"), item.title, item.message)}>{t("Email nháp")}</Button> : null,
                  item.status === "unread" ? (
                    <Button key="read" loading={markOne.isPending && markOne.variables === item.id} onClick={() => markOne.mutate(item.id)} size="small" type="link">{t("Đánh dấu đã đọc")}</Button>
                  ) : null,
                  (item.destination_path || (!customerMode && item.entity_id && item.entity_type && onEntity)) ? <Button key="open" onClick={() => {
                    if (item.status === "unread") markOne.mutate(item.id);
                    if (item.destination_path) onOpenPath(item.destination_path, item.context);
                  else if (!customerMode && item.entity_type && item.entity_id) onEntity?.(item.entity_type, item.entity_id);
                  }} size="small" type="primary">{t("Mở nội dung")}</Button> : null,
                ].filter(Boolean)}
                className={item.status === "unread" ? "notification-list-item is-unread" : "notification-list-item"}
              >
                <List.Item.Meta
                  avatar={<span className={`notification-category-icon severity-${item.severity.toLowerCase()}`}>{notificationIcon(item.category)}</span>}
                  description={(
                    <div>
                      <p>{item.message}</p>
                      <Space size={6} wrap>
                        <Tag>{t(notificationCategoryLabels[item.category] ?? "Cập nhật khách hàng")}</Tag>
                        <Tag color={severityMeta.color}>{t(severityMeta.label)}</Tag>
                        <Text type="secondary">{dayjs(item.created_at).format("HH:mm · DD/MM/YYYY")}</Text>
                        {item.work_item?.completed ? <Tag color="green">{t("Công việc đã hoàn thành")}</Tag> : null}
                      </Space>
                    </div>
                  )}
                  title={<Space>{item.status === "unread" ? <Badge status="processing" /> : null}<Text strong>{item.title}</Text></Space>}
                />
              </List.Item>
            );
          }}
        />
      </Card>
    </div>
  );
}
