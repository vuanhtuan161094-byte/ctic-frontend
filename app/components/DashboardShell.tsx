"use client";

import {
  AppstoreOutlined,
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  FileDoneOutlined,
  FileSearchOutlined,
  FolderOpenOutlined,
  LogoutOutlined,
  MenuOutlined,
  NotificationOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useLanguage, type Language } from "../lib/ui-language";
import { useQuery } from "@tanstack/react-query";
import type { InputRef, MenuProps } from "antd";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Drawer,
  Dropdown,
  Empty,
  Grid,
  Input,
  Layout,
  List,
  Menu,
  Modal,
  Pagination,
  Select,
  Space,
  Tag,
  message,
} from "antd";
import { recordMatcher } from "../lib/record-search";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";

import { api, type AuthSession, getErrorMessage } from "../lib/api";
import {
  canonicalPathForNavigation,
  createBrowserHistoryPayload,
  isCanonicalRoutePath,
  parseCanonicalLocation,
  readBrowserNavigationState,
  type ActiveView,
  type BrowserNavigationState,
  type CertificationCaseArea,
} from "../lib/app-navigation";
import { useOrganizationBranding } from "../lib/useOrganizationBranding";
import { Breadcrumb as CmpBreadcrumb, ForbiddenState, LoadingSkeleton } from "./design-system";
import {
  resolveTaskNavigation,
  type TaskDestination,
} from "../lib/task-navigation";
import type { CustomerCertificationCase } from "./CustomerCertificationsScreen";
import type { CustomerCertificate } from "./CustomerCertificatesScreen";
import type { PersonalWorkspace } from "../types/personal-workspace";
import type { CertificationAuditExecutionView, CertificationAuditSection } from "./certification-audit/CertificationAuditWorkspace";
import type { ConfigurationRouteSection } from "./ConfigurationRouteScreen";
import type { AccountDetailSection } from "./AccountAccessDetailScreen";
import type { CapSection } from "./certification-cap/cap-model";
import { NotificationCenter } from "./NotificationCenter";

const CertificationProjectDetailScreen = lazy(() =>
  import("./CertificationProjectDetailScreen").then((module) => ({ default: module.CertificationProjectDetailScreen })),
);
const CertificationProjectsScreen = lazy(() =>
  import("./CertificationProjectsScreen").then((module) => ({ default: module.CertificationProjectsScreen })),
);
const ExpertsScreen = lazy(() =>
  import("./ExpertsScreen").then((module) => ({ default: module.ExpertsScreen })),
);
const ScheduleResourcesScreen = lazy(() =>
  import("./ScheduleResourcesScreen").then((module) => ({ default: module.ScheduleResourcesScreen })),
);
const CertificationCaseRegistryPage = lazy(() =>
  import("./certification-case/CertificationCaseRegistryPage").then((module) => ({ default: module.CertificationCaseRegistryPage })),
);
const CertificationCaseWorkspace = lazy(() =>
  import("./certification-case/CertificationCaseWorkspace").then((module) => ({ default: module.CertificationCaseWorkspace })),
);
const CertificationAuditWorkspace = lazy(() =>
  import("./certification-audit/CertificationAuditWorkspace").then((module) => ({ default: module.CertificationAuditWorkspace })),
);
const CertificationCapWorkspace = lazy(() =>
  import("./certification-cap/CertificationCapWorkspace").then((module) => ({ default: module.CertificationCapWorkspace })),
);
const CertificationTechnicalReviewWorkspace = lazy(() =>
  import("./certification-review/CertificationTechnicalReviewWorkspace").then((module) => ({ default: module.CertificationTechnicalReviewWorkspace })),
);
const CertificationDecisionWorkspace = lazy(() =>
  import("./certification-decision/CertificationDecisionWorkspace").then((module) => ({ default: module.CertificationDecisionWorkspace })),
);
const CertificationCertificateWorkspace = lazy(() =>
  import("./certificate-workspace/CertificationCertificateWorkspace").then((module) => ({ default: module.CertificationCertificateWorkspace })),
);
const CertificatesScreen = lazy(() =>
  import("./CertificatesScreen").then((module) => ({ default: module.CertificatesScreen })),
);
const CustomersScreen = lazy(() =>
  import("./CustomersScreen").then((module) => ({ default: module.CustomersScreen })),
);
const CustomerCorrectiveActionsScreen = lazy(() =>
  import("./CustomerCorrectiveActionsScreen").then((module) => ({ default: module.CustomerCorrectiveActionsScreen })),
);
const CustomerPortalDashboardScreen = lazy(() =>
  import("./CustomerPortalDashboardScreen").then((module) => ({ default: module.CustomerPortalDashboardScreen })),
);
const CustomerProfileScreen = lazy(() =>
  import("./CustomerProfileScreen").then((module) => ({ default: module.CustomerProfileScreen })),
);
const CustomerApplicationsScreen = lazy(() =>
  import("./CustomerApplicationsScreen").then((module) => ({ default: module.CustomerApplicationsScreen })),
);
const CustomerAuditScheduleScreen = lazy(() =>
  import("./CustomerAuditScheduleScreen").then((module) => ({ default: module.CustomerAuditScheduleScreen })),
);
const CustomerResultNotificationsScreen = lazy(() =>
  import("./CustomerResultNotificationsScreen").then((module) => ({ default: module.CustomerResultNotificationsScreen })),
);
const CustomerCertificatesScreen = lazy(() =>
  import("./CustomerCertificatesScreen").then((module) => ({ default: module.CustomerCertificatesScreen })),
);
const CustomerCertificationsScreen = lazy(() =>
  import("./CustomerCertificationsScreen").then((module) => ({ default: module.CustomerCertificationsScreen })),
);
const CustomerChangeRequestsScreen = lazy(() =>
  import("./CustomerChangeRequestsScreen").then((module) => ({ default: module.CustomerChangeRequestsScreen })),
);
const CustomerPortalUsersScreen = lazy(() =>
  import("./CustomerPortalUsersScreen").then((module) => ({ default: module.CustomerPortalUsersScreen })),
);
const CustomerUserRequestsScreen = lazy(() =>
  import("./CustomerUserRequestsScreen").then((module) => ({ default: module.CustomerUserRequestsScreen })),
);
const CustomerDocumentsScreen = lazy(() =>
  import("./CustomerDocumentsScreen").then((module) => ({ default: module.CustomerDocumentsScreen })),
);
const CustomerDocumentRequestsScreen = lazy(() =>
  import("./CustomerDocumentRequestsScreen").then((module) => ({ default: module.CustomerDocumentRequestsScreen })),
);
const DocumentsScreen = lazy(() =>
  import("./DocumentsScreen").then((module) => ({ default: module.DocumentsScreen })),
);
const GovernanceCasesScreen = lazy(() =>
  import("./GovernanceCasesScreen").then((module) => ({ default: module.GovernanceCasesScreen })),
);
const CustomerCasesScreen = lazy(() =>
  import("./CustomerCasesScreen").then((module) => ({ default: module.CustomerCasesScreen })),
);
const MyTasksScreen = lazy(() =>
  import("./MyTasksScreen").then((module) => ({ default: module.MyTasksScreen })),
);
const MyCalendarScreen = lazy(() =>
  import("./MyCalendarScreen").then((module) => ({ default: module.MyCalendarScreen })),
);
const NotificationsScreen = lazy(() =>
  import("./NotificationsScreen").then((module) => ({ default: module.NotificationsScreen })),
);
const PersonalDashboardScreen = lazy(() =>
  import("./PersonalDashboardScreen").then((module) => ({ default: module.PersonalDashboardScreen })),
);
const ManagementCockpitScreen = lazy(() =>
  import("./ManagementCockpitScreen").then((module) => ({ default: module.ManagementCockpitScreen })),
);
const SystemAdminScreen = lazy(() =>
  import("./SystemAdminScreen").then((module) => ({ default: module.SystemAdminScreen })),
);
const DelegationScreen = lazy(() =>
  import("./DelegationScreen").then((module) => ({ default: module.DelegationScreen })),
);
const ConfigurationRouteScreen = lazy(() =>
  import("./ConfigurationRouteScreen").then((module) => ({ default: module.ConfigurationRouteScreen })),
);
const AccountAccessDetailScreen = lazy(() =>
  import("./AccountAccessDetailScreen").then((module) => ({ default: module.AccountAccessDetailScreen })),
);
const RolesPermissionsScreen = lazy(() =>
  import("./RolesPermissionsScreen").then((module) => ({ default: module.RolesPermissionsScreen })),
);
const { Header, Content, Sider } = Layout;
interface DashboardShellProps {
  session: AuthSession;
  onLogout: () => void;
}

const configurationSectionByView: Partial<Record<ActiveView, ConfigurationRouteSection>> = {
  "configuration-schemes": "schemes",
  "configuration-standards": "standards",
  "configuration-capabilities": "capabilities",
  "configuration-numbering": "numbering",
  "configuration-branding": "branding",
  "configuration-classifications": "classifications",
  "configuration-mappings": "classifications",
  "configuration-import": "import",
};

const configurationViewBySection: Record<ConfigurationRouteSection, ActiveView> = {
  schemes: "configuration-schemes",
  standards: "configuration-standards",
  capabilities: "configuration-capabilities",
  numbering: "configuration-numbering",
  branding: "configuration-branding",
  classifications: "configuration-classifications",
  mappings: "configuration-classifications",
  import: "configuration-import",
};

const accountSectionByView: Partial<Record<ActiveView, AccountDetailSection>> = {
  "admin-account-overview": "overview",
  "admin-account-access": "access",
  "admin-account-sessions": "sessions",
  "admin-account-activity": "activity",
};

const accountViewBySection: Record<AccountDetailSection, ActiveView> = {
  overview: "admin-account-overview",
  access: "admin-account-access",
  sessions: "admin-account-sessions",
  activity: "admin-account-activity",
};

type GlobalSearchCategory = 'all' | 'customer' | 'application' | 'project' | 'certificate' | 'work';
interface GlobalSearchRecord {
  key: string;
  type: Exclude<GlobalSearchCategory, 'all'>;
  title: string;
  description: string;
  entity_id: string;
  project_id: string | null;
  destination_path: string | null;
}
interface GlobalSearchResponse {
  items: GlobalSearchRecord[];
  totals: Record<string, number>;
  pagination: { page: number; page_size: number; total: number; page_count: number; has_more: boolean; grouped_preview: boolean };
}
interface WorkTaskPreview {
  id: string;
  title: string;
  description: string | null;
  work_type: string;
  priority: "URGENT" | "HIGH" | "NORMAL" | "LOW";
  status: string;
  due_at: string | null;
  destination_path: string | null;
  project_id: string | null;
  project_code: string | null;
  context: Record<string, unknown> | null;
  cycle_key?: string | null;
}

interface WorkTaskPreviewResponse {
  summary: {
    total: number;
    overdue: number;
    due_soon: number;
    high_priority: number;
  };
  items: WorkTaskPreview[];
}

function normalizeStatus(status?: string | null) {
  return (status ?? "unknown").trim().toLowerCase();
}

function formatRole(role?: string) {
  const labels: Record<string, string> = {
    admin: "Quản trị viên hệ thống",
    auditor: "Chuyên gia đánh giá",
    coordinator: "Điều phối viên chứng nhận",
    decision_maker: "Người ra quyết định",
    lead_auditor: "Trưởng đoàn đánh giá",
    sales: "Kinh doanh",
    staff: "Nhân viên",
    technical_reviewer: "Thẩm xét viên kỹ thuật",
    technical_expert: "Chuyên gia kỹ thuật",
    approver: "Người phê duyệt",
    certification_manager: "Quản lý chứng nhận",
    witness_evaluator: "Chuyên gia đánh giá chứng kiến",
    customer: "Khách hàng",
  };
  return labels[role?.toLowerCase() ?? ""] ?? role ?? "Người dùng";
}

function getDisplayName(session: AuthSession) {
  return session.user.full_name?.trim() || session.user.username;
}

function MenuLabel({ label, count }: { label: string; count?: number }) {
  return (
    <span className="menu-label-with-count">
      <span>{label}</span>
      {count ? <Badge count={count} size="small" /> : null}
    </span>
  );
}

export function DashboardShell({ session, onLogout }: DashboardShellProps) {
  const { language, change, t } = useLanguage();
  const globalSearchCategoryLabels: Record<GlobalSearchCategory, string> = {
    all: t("Tất cả"),
    customer: t("Khách hàng"),
    application: t("Đơn đăng ký"),
    project: t("Hồ sơ chứng nhận"),
    certificate: t("Chứng chỉ"),
    work: t("Công việc"),
  };
  const branding = useOrganizationBranding();
  const [activeView, setActiveView] = useState<ActiveView>("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedProjectDossierKey, setSelectedProjectDossierKey] = useState<string | null>(null);
  const [selectedCertificateId, setSelectedCertificateId] = useState<string | null>(null);
  const [registryState,rememberRegistry]=useState<import("./certification-case/CertificationCaseRegistryPage").RegistryState>();
  const [selectedAuditPlanId, setSelectedAuditPlanId] = useState<string | null>(null);
  const [selectedProjectWorkspacePath, setSelectedProjectWorkspacePath] = useState<string | null>(null);
  const [selectedProjectArea, setSelectedProjectArea] = useState<CertificationCaseArea>("overview");
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [selectedCapSection, setSelectedCapSection] = useState<CapSection>("overview");
  const [selectedCapVersionId, setSelectedCapVersionId] = useState<string | null>(null);
  const [selectedTechnicalReviewId, setSelectedTechnicalReviewId] = useState<string | null>(null);
  const [selectedTechnicalReviewSection, setSelectedTechnicalReviewSection] = useState("documents");
  const [selectedAuditSection, setSelectedAuditSection] = useState<CertificationAuditSection>("overview");
  const [selectedAuditExecutionView, setSelectedAuditExecutionView] = useState<CertificationAuditExecutionView>("report");
  const [selectedApplicationReviewId, setSelectedApplicationReviewId] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [applicationTarget, setApplicationTarget] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [searchCategory, setSearchCategory] = useState<GlobalSearchCategory>("all");
  const [searchPage, setSearchPage] = useState(1);
  const [searchCustomerId, setSearchCustomerId] = useState<string | null>(null);

  const searchInputRef = useRef<InputRef>(null);
  const historyReadyRef = useRef(false);
  const restoringHistoryRef = useRef(false);
  const screens = Grid.useBreakpoint();
  const isDesktop = Boolean(screens.lg);
  const normalizedRoles = useMemo(
    () => session.user.roles.map((role) => normalizeStatus(role)),
    [session.user.roles],
  );
  const customerPortalMode = normalizedRoles.includes("customer");

  const accessQuery = useQuery({
    queryKey: ["auth", "me", "effective-access", session.user.id],
    queryFn: async () => {
      const response = await api.get<{
        user: { id: string | null; username: string | null; email: string | null; roles: string[]; permissions: string[] };
      }>("/auth/me");
      return response.data.user;
    },
    staleTime: 60_000,
  });

  const effectiveAccess = useMemo(() => ({
    roles: accessQuery.data?.roles ?? session.user.roles,
    permissions: accessQuery.data?.permissions ?? [],
  }), [accessQuery.data?.permissions, accessQuery.data?.roles, session.user.roles]);

  const normalizedAccessRoles = useMemo(
    () => new Set(effectiveAccess.roles.map((role) => role.trim().toUpperCase())),
    [effectiveAccess.roles],
  );
  const effectivePermissions = useMemo(
    () => new Set(effectiveAccess.permissions.map((permission) => permission.trim().toLowerCase())),
    [effectiveAccess.permissions],
  );
  const hasRole = (...roles: string[]) => roles.some((role) => normalizedAccessRoles.has(role.toUpperCase()));
  const hasPermission = (...permissions: string[]) =>
    normalizedAccessRoles.has("ADMIN") || permissions.some((permission) => effectivePermissions.has(permission.toLowerCase()));
  const canManageConfiguration = hasPermission("classifications.manage");
  const canManageAccounts = hasRole("ADMIN") && hasPermission("users.read");
  const canReadCertificationCases = hasPermission("projects.read");
  const configurationSection = configurationSectionByView[activeView];
  const accountDetailSection = accountSectionByView[activeView];

  const workspaceQuery = useQuery({
    queryKey: ["personal-workspace", session.user.id],
    queryFn: async () => {
      const response = await api.get<PersonalWorkspace>("/me/workspace");
      return response.data;
    },
    enabled: !customerPortalMode,
    staleTime: 20_000,
  });

  const taskSummaryQuery = {
    data: workspaceQuery.data
      ? {
        summary: {
          total: workspaceQuery.data.work_summary.open + workspaceQuery.data.work_summary.in_progress,
          overdue: workspaceQuery.data.work_summary.overdue,
          due_soon: workspaceQuery.data.work_summary.due_soon,
          high_priority: workspaceQuery.data.work_summary.high_priority,
        },
        items: workspaceQuery.data.priority_work_items.slice(0, 5) as WorkTaskPreview[],
      } satisfies WorkTaskPreviewResponse
      : undefined,
    isLoading: workspaceQuery.isLoading,
    refetch: workspaceQuery.refetch,
  };

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const applyNavigationState = (navigation: BrowserNavigationState) => {
      setActiveView(navigation.activeView);
      setSelectedProjectId(navigation.selectedProjectId);
      setSelectedCertificateId(navigation.selectedCertificateId);
      setSelectedAuditPlanId(navigation.selectedAuditPlanId);
      setSelectedApplicationReviewId(navigation.selectedApplicationReviewId ?? null);
      setSelectedProjectDossierKey(navigation.selectedProjectDossierKey ?? null);
      setSelectedProjectWorkspacePath(navigation.selectedProjectWorkspacePath ?? null);
      setSelectedProjectArea(navigation.selectedProjectArea ?? "overview");
      setSelectedAuditSection(navigation.selectedAuditSection ?? "overview");
      setSelectedAuditExecutionView(navigation.selectedAuditExecutionView ?? "report");
      setSelectedFindingId(navigation.selectedFindingId ?? null);
      setSelectedCapSection(navigation.selectedCapSection ?? "overview");
      setSelectedCapVersionId(navigation.selectedCapVersionId ?? null);
      setSelectedTechnicalReviewId(navigation.selectedTechnicalReviewId ?? null);
      setSelectedTechnicalReviewSection(navigation.selectedTechnicalReviewSection ?? "documents");
      setSelectedAccountId(navigation.selectedAccountId ?? null);
    };

    const navigation = parseCanonicalLocation(
      window.location.pathname,
      window.location.search,
      customerPortalMode,
    );
    restoringHistoryRef.current = true;
    applyNavigationState(navigation);

    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const canonicalUrl = isCanonicalRoutePath(window.location.pathname, customerPortalMode)
      ? currentUrl
      : canonicalPathForNavigation(navigation, customerPortalMode);
    window.history.replaceState(
      createBrowserHistoryPayload(navigation),
      "",
      canonicalUrl,
    );
    historyReadyRef.current = true;

    const handlePopState = (event: PopStateEvent) => {
      const stateNavigation = readBrowserNavigationState(event.state);
      const locationNavigation = parseCanonicalLocation(
        window.location.pathname,
        window.location.search,
        customerPortalMode,
      );
      const nextNavigation = stateNavigation ?? locationNavigation;
      restoringHistoryRef.current = true;
      applyNavigationState(nextNavigation);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [customerPortalMode]);

  useEffect(() => {
    if (!historyReadyRef.current) return;

    const navigation: BrowserNavigationState = {
      activeView,
      selectedProjectId,
      selectedCertificateId,
      selectedAuditPlanId,
      selectedApplicationReviewId,
      selectedProjectDossierKey,
      selectedProjectWorkspacePath,
      selectedProjectArea,
      selectedAuditSection,
      selectedAuditExecutionView,
      selectedAccountId,
      selectedFindingId, selectedCapSection, selectedCapVersionId,
      selectedTechnicalReviewId, selectedTechnicalReviewSection,
    };

    if (restoringHistoryRef.current) {
      restoringHistoryRef.current = false;
      return;
    }

    const currentNavigation = readBrowserNavigationState(window.history.state);
    const targetPath = canonicalPathForNavigation(navigation, customerPortalMode);
    const currentPath = `${window.location.pathname}${window.location.search}`;
    const isSameNavigation = currentNavigation
      && currentNavigation.activeView === navigation.activeView
      && currentNavigation.selectedProjectId === navigation.selectedProjectId
      && currentNavigation.selectedCertificateId === navigation.selectedCertificateId
      && currentNavigation.selectedAuditPlanId === navigation.selectedAuditPlanId
      && currentNavigation.selectedApplicationReviewId === navigation.selectedApplicationReviewId
      && currentNavigation.selectedProjectDossierKey === navigation.selectedProjectDossierKey;
    const isSameCaseArea = currentNavigation?.selectedProjectArea === navigation.selectedProjectArea;
    const isSameAuditLocation = currentNavigation?.selectedAuditSection === navigation.selectedAuditSection
      && currentNavigation?.selectedAuditExecutionView === navigation.selectedAuditExecutionView;
    const isSameAccount = currentNavigation?.selectedAccountId === navigation.selectedAccountId;

    if (isSameNavigation && isSameAccount && isSameCaseArea && isSameAuditLocation && currentPath === targetPath) return;

    window.history.pushState(
      createBrowserHistoryPayload(navigation),
      "",
      targetPath,
    );
  }, [
    activeView,
    customerPortalMode,
    selectedApplicationReviewId,
    selectedAuditPlanId,
    selectedCertificateId,
    selectedProjectDossierKey,
    selectedProjectId,
    selectedProjectWorkspacePath,
    selectedProjectArea,
    selectedAuditSection,
    selectedAuditExecutionView,
    selectedAccountId,
    selectedFindingId, selectedCapSection, selectedCapVersionId,
    selectedTechnicalReviewId, selectedTechnicalReviewSection,
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [activeView, selectedProjectId, selectedCertificateId, selectedAuditPlanId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const globalSearchQuery = useQuery({
    queryKey: ["me", "global-search", session.user.id, debouncedSearch, searchCategory, searchPage],
    enabled: searchOpen && !customerPortalMode && !accessQuery.isLoading && debouncedSearch.length >= 2,
    queryFn: async () => (
      await api.get<GlobalSearchResponse>("/me/global-search", {
        params: { q: debouncedSearch, type: searchCategory, page: searchPage, limit: 10 },
      })
    ).data,
    staleTime: 15_000,
    retry: 1,
  });

  const taskCount = taskSummaryQuery.data?.summary.total ?? 0;
  const searchPortal = searchOpen && customerPortalMode && searchTerm.trim().length >= 2;
  const portalCases = useQuery({
    queryKey: ["customer-portal", "certifications", session.user.id],
    enabled: searchPortal,
    queryFn: async () => (await api.get<CustomerCertificationCase[]>("/customer-portal/me/certifications")).data,
    staleTime: 20_000, retry: 1,
  });
  const portalCertificates = useQuery({
    queryKey: ["customer-portal", "certificates", session.user.id],
    enabled: searchPortal,
    queryFn: async () => (await api.get<CustomerCertificate[]>("/customer-portal/me/certificates")).data,
    staleTime: 20_000, retry: 1,
  });
  const searchResults = useMemo(() => {
    if (!searchPortal) return [];
    const matches = recordMatcher(searchTerm);
    const cases = (portalCases.data ?? []).filter((row) => matches(row.project_code, row.customer.company_name,
      row.application.application_code, row.standard_name, row.certification_scope));
    const certificates = (portalCertificates.data ?? []).filter((row) => matches(row.cert_number,
      row.project.project_code, row.organization_name, row.standard_name, row.certification_scope));
    return [
      ...cases.map((row) => ({ key: "case-" + row.id, kind: "project" as const, title: row.project_code,
        description: [row.application.application_code, row.customer.company_name, row.standard_name].join(" · "),
        path: "/portal/certifications/" + encodeURIComponent(row.id) })),
      ...certificates.map((row) => ({ key: "cert-" + row.id, kind: "certificate" as const, title: row.cert_number,
        description: [row.project.project_code, row.standard_name, "v" + row.version_no].join(" · "),
        path: "/portal/certificates/" + encodeURIComponent(row.id) })),
    ];
  }, [searchPortal, searchTerm, portalCases.data, portalCertificates.data]);

  const openPlannedScreen = (label: string) => {
    message.info(`${label} đang được hoàn thiện trong bước tiếp theo.`);
  };

  const openTaskDestination = (
    destination: TaskDestination,
    entityId?: string | null,
    dossierKey?: string | null,
  ) => {
    setSelectedProjectId(null);
    setSelectedCertificateId(null);
    setSelectedAuditPlanId(null);
    setSelectedAuditSection("overview");
    setSelectedAuditExecutionView("report");

    if (destination === "project-detail") {
      if (!entityId) {
        setActiveView("projects");
        return;
      }

      setSelectedProjectId(entityId);
      setSelectedProjectDossierKey(dossierKey ?? null);
      setSelectedProjectWorkspacePath(null);
      setSelectedProjectArea("overview");
      setActiveView("project-detail");
      return;
    }

    if (destination === "certificates") {
      setSelectedCertificateId(entityId ?? null);
      setActiveView("certificates");
      return;
    }

    if (destination === "schedule-resources") {
      setSelectedAuditPlanId(entityId ?? null);
      setActiveView("schedule-resources");
      return;
    }

    if (destination === "applications") {
      setSelectedApplicationReviewId(null);
      setActiveView("applications");
      return;
    }

    setActiveView("projects");
  };

  const openWorkspacePath = (
    path: string | null,
    context?: Record<string, unknown> | null,
  ) => {
    if (!path) {
      message.warning("Nội dung này chưa có đường dẫn nghiệp vụ hợp lệ.");
      return;
    }

    try {
      const canonicalUrl = new URL(path, window.location.origin);
      if (
        isCanonicalRoutePath(canonicalUrl.pathname, customerPortalMode)
        || /^\/(?:projects|certification-projects)\//.test(canonicalUrl.pathname)
        || (customerPortalMode && canonicalUrl.pathname.startsWith("/customer-portal/corrective-actions"))
      ) {
        const navigation = parseCanonicalLocation(
          canonicalUrl.pathname,
          canonicalUrl.search,
          customerPortalMode,
        );
        setActiveView(navigation.activeView);
        setSelectedProjectId(navigation.selectedProjectId);
        setSelectedCertificateId(navigation.selectedCertificateId);
        setSelectedAuditPlanId(navigation.selectedAuditPlanId);
        setSelectedApplicationReviewId(navigation.selectedApplicationReviewId ?? null);
        setSelectedProjectDossierKey(navigation.selectedProjectDossierKey ?? (typeof context?.dossier_key === "string" ? context.dossier_key : null));
        setSelectedProjectWorkspacePath(navigation.selectedProjectWorkspacePath ?? null);
        setSelectedProjectArea(navigation.selectedProjectArea ?? "overview");
        setSelectedAuditSection(navigation.selectedAuditSection ?? "overview");
        setSelectedAuditExecutionView(navigation.selectedAuditExecutionView ?? "report");
        setSelectedFindingId(navigation.selectedFindingId ?? null);
        setSelectedCapSection(navigation.selectedCapSection ?? "overview");
        setSelectedCapVersionId(navigation.selectedCapVersionId ?? null);
        setSelectedTechnicalReviewId(navigation.selectedTechnicalReviewId ?? null);
        setSelectedTechnicalReviewSection(navigation.selectedTechnicalReviewSection ?? "documents");
        return;
      }
    } catch {
      // Legacy resolver below remains authoritative for malformed/old destinations.
    }

    if (path.startsWith("/my-work")) {
      setActiveView("my-tasks");
      return;
    }

    if (path.startsWith("/my-calendar")) {
      setActiveView("my-calendar");
      return;
    }

    if (path.startsWith("/delegations")) {
      setActiveView("delegations");
      return;
    }

    if (customerPortalMode) {
      if (path.startsWith("/customer-portal/profile")) {
        setActiveView("customers");
        return;
      }
      if (path.startsWith("/customer-portal/users")) {
        setActiveView("customer-portal-users");
        return;
      }
      if (path.startsWith("/customer-portal/documents")) {
        setActiveView("customer-documents");
        return;
      }
      if (path.startsWith("/customer-portal/corrective-actions")) {
        setActiveView("projects");
        return;
      }
      if (path.startsWith("/customer-portal/certificates")) {
        setActiveView("certificates");
        return;
      }
      if (path.startsWith("/customer-portal/results")) {
        setActiveView("customer-results");
        return;
      }
      if (path.startsWith("/customer-portal/notifications")) {
        setActiveView("notifications");
        return;
      }
      if (path.startsWith("/customer-portal/cases")) {
        setActiveView("governance-cases");
        return;
      }
    }

    if (path.startsWith("/governance-cases")) {
      setActiveView("governance-cases");
      return;
    }

    if (path.startsWith("/customer-change-requests")) {
      setActiveView("customer-change-requests");
      return;
    }

    if (path.startsWith("/customer-user-requests")) {
      setActiveView("customer-user-requests");
      return;
    }

    if (path.startsWith("/customer-document-requests")) {
      setActiveView("customer-document-requests");
      return;
    }

    const projectMatch = path.match(/^\/projects\/([^/?#]+)/);
    if (projectMatch) {
      const dossierKey = typeof context?.dossier_key === "string"
        ? context.dossier_key
        : null;
      openTaskDestination("project-detail", decodeURIComponent(projectMatch[1]), dossierKey);
      setSelectedProjectWorkspacePath(path);
      return;
    }

    const certificateMatch = path.match(/^\/certificates\/([^/?#]+)/);
    if (certificateMatch) {
      openTaskDestination("certificates", decodeURIComponent(certificateMatch[1]));
      return;
    }

    if (path.startsWith("/certificates")) {
      openTaskDestination("certificates", null);
      return;
    }

    if (path.startsWith("/applications")) {
      try {
        const url = new URL(path, window.location.origin);
        setSelectedApplicationReviewId(url.searchParams.get("review_id"));
      } catch {
        setSelectedApplicationReviewId(null);
      }
      setActiveView("applications");
      return;
    }

    message.warning("Không xác định được màn hình nghiệp vụ của nội dung này.");
  };

  const openLegacyProjectWorkspace = (path: string) => {
    try {
      const url = new URL(path, window.location.origin);
      const projectMatch = url.pathname.match(/^\/(?:projects|certification-projects)\/([^/?#]+)/);
      if (!projectMatch) {
        openWorkspacePath(path);
        return;
      }
      setSelectedProjectId(decodeURIComponent(projectMatch[1]));
      setSelectedProjectDossierKey(url.searchParams.get("dossier_key") ?? url.searchParams.get("cycle"));
      setSelectedAuditPlanId(url.searchParams.get("audit_plan_id"));
      setSelectedProjectWorkspacePath(`${url.pathname}${url.search}`);
      setSelectedProjectArea("progress");
      setActiveView("project-detail");
    } catch {
      openWorkspacePath(path);
    }
  };

  const openInternalEntity = async (type: string, id: string) => {
    if (customerPortalMode) return;
    try {
      const target = await resolveTaskNavigation(type, id);
      if (target.workspacePath) openWorkspacePath(target.workspacePath);
      else openTaskDestination(target.destination, target.entityId);
    } catch (error) {
      message.warning(getErrorMessage(error));
    }
  };

  const openGlobalSearchRecord = (record: GlobalSearchRecord) => {
    setSearchOpen(false);
    setSearchTerm("");
    setDebouncedSearch("");
    setSearchPage(1);

    if (record.type === "customer") {
      setSearchCustomerId(record.entity_id);
      setActiveView("customers");
    } else if (record.type === "application") {
      setApplicationTarget(record.entity_id);
      openTaskDestination("applications");
    } else if (record.type === "project") {
      openTaskDestination("project-detail", record.project_id ?? record.entity_id);
    } else if (record.type === "certificate") {
      if (record.destination_path) openWorkspacePath(record.destination_path);
      else openTaskDestination("certificates", record.entity_id);
    } else if (record.destination_path) {
      openWorkspacePath(record.destination_path);
    } else {
      setActiveView("my-tasks");
    }
  };

  const navigationItems: MenuProps["items"] = (() => {
    if (customerPortalMode) {
      return [
        {
          key: "customer-main-group",
          type: "group",
          label: t("Cổng khách hàng"),
          children: [
            { key: "dashboard", icon: <AppstoreOutlined />, label: t("Tổng quan") },
            { key: "customers", icon: <BankOutlined />, label: t("Hồ sơ tổ chức") },
            { key: "applications", icon: <FileSearchOutlined />, label: t("Đơn đăng ký") },
            { key: "customer-certifications", icon: <FolderOpenOutlined />, label: t("Hồ sơ chứng nhận") },
            { key: "schedule-resources", icon: <CalendarOutlined />, label: t("Lịch") },
            { key: "projects", icon: <CheckCircleOutlined />, label: t("Hành động khắc phục") },
            { key: "customer-documents", icon: <FileDoneOutlined />, label: t("Tài liệu") },
            { key: "customer-results", icon: <FileDoneOutlined />, label: t("Kết quả") },
            { key: "certificates", icon: <SafetyCertificateOutlined />, label: t("Chứng chỉ") },
            { key: "governance-cases", className: "main-menu-label--governance", icon: <FileSearchOutlined />, label: t("Yêu cầu, khiếu nại & kháng nghị"), title: t("Yêu cầu, khiếu nại & kháng nghị") },
            { key: "notifications", icon: <NotificationOutlined />, label: t("Thông báo") },
          ],
        },
      ];
    }

    const operations: NonNullable<MenuProps["items"]> = [];
    if (hasPermission("customers.read")) operations.push({ key: "customers", icon: <BankOutlined />, label: t("Khách hàng") });

    const certificationChildren: NonNullable<MenuProps["items"]> = [];
    if (hasPermission("applications.read")) certificationChildren.push({ key: "applications", icon: <FileSearchOutlined />, label: t("Đơn đăng ký") });
    if (hasPermission("projects.read")) certificationChildren.push({ key: "projects", icon: <FolderOpenOutlined />, label: t("Hồ sơ chứng nhận") });
    if (hasPermission("certificates.read")) certificationChildren.push({ key: "certificates", icon: <SafetyCertificateOutlined />, label: <MenuLabel label={t("Sổ đăng ký chứng chỉ")} count={workspaceQuery.data?.role_kpis.find((item) => item.key === "certificates_expiring")?.value} /> });
    if (certificationChildren.length) operations.push({ key: "certification-group", icon: <SafetyCertificateOutlined />, label: t("Chứng nhận"), children: certificationChildren });

    if (hasPermission("audit_plans.read", "audit_teams.read", "experts.read", "competencies.read")) operations.push({ key: "schedule-resources", icon: <CalendarOutlined />, label: t("Lịch & nguồn lực") });
    if (hasRole("ADMIN", "COORDINATOR") && hasPermission("experts.read")) operations.push({ key: "experts", icon: <TeamOutlined />, label: t("Chuyên gia & năng lực") });
    if (hasPermission("documents.read")) operations.push({ key: "documents", icon: <FileDoneOutlined />, label: t("Tài liệu") });
    if (hasPermission("projects.read") && hasRole("ADMIN", "COORDINATOR", "AUDITOR", "LEAD_AUDITOR", "TECHNICAL_REVIEWER", "DECISION_MAKER")) operations.push({ key: "governance-cases", className: "main-menu-label--governance", icon: <FileSearchOutlined />, label: t("Thay đổi, khiếu nại & kháng nghị"), title: t("Thay đổi, khiếu nại & kháng nghị") });
    if (hasPermission("contracts.read") || hasRole("ADMIN", "SALES")) operations.push({ key: "reports", icon: <NotificationOutlined />, label: t("Báo cáo điều hành") });

    const administration: NonNullable<MenuProps["items"]> = [];
    if (canManageAccounts) {
      administration.push({
        key: "account-access-group",
        icon: <TeamOutlined />,
        label: t("Tài khoản & truy cập"),
        children: [
          { key: "admin-accounts", label: t("Tài khoản") },
          { key: "admin-roles-permissions", label: t("Vai trò & quyền") },
        ],
      });
    }
    if (canManageConfiguration) {
      administration.push({
        key: "configuration-group",
        icon: <SettingOutlined />,
        label: t("Cấu hình"),
        children: [
          {
            key: "configuration-certification-group",
            label: t("Cấu hình chứng nhận"),
            children: [
              { key: "configuration-schemes", label: t("Chương trình & tiêu chuẩn") },
              { key: "configuration-capabilities", label: t("Phạm vi năng lực") },
              { key: "configuration-numbering", label: t("Quy tắc đánh số") },
              { key: "configuration-branding", label: t("Tổ chức & nhận diện") },
            ],
          },
          {
            key: "configuration-classification-group",
            label: t("Dữ liệu phân loại"),
            children: [
              { key: "configuration-classifications", label: t("Phân loại ngành") },
              { key: "configuration-import", label: t("Nhập dữ liệu") },
            ],
          },
        ],
      });
    }

    return [
      {
        key: "workspace-group",
        type: "group",
        label: t("Công việc"),
        children: [
          { key: "dashboard", icon: <AppstoreOutlined />, label: t("Tổng quan") },
          { key: "my-tasks", icon: <CheckCircleOutlined />, label: <MenuLabel label={t("Công việc")} count={taskCount} /> },
          { key: "my-calendar", icon: <CalendarOutlined />, label: t("Lịch") },
          { key: "notifications", icon: <NotificationOutlined />, label: t("Thông báo") },
        ],
      },
      ...(operations.length ? [{ key: "operations-group", type: "group" as const, label: t("Nghiệp vụ"), children: operations }] : []),
      ...(administration.length ? [{ key: "administration-group", type: "group" as const, label: t("Quản trị"), children: administration }] : []),
    ];
  })();

  const accountItems: MenuProps["items"] = [
    { key: "account", icon: <UserOutlined />, label: session.user.username, disabled: true },
    ...(!customerPortalMode ? [{ key: "expert-self", icon: <UserOutlined />, label: t("Năng lực của tôi"), onClick: () => setActiveView("expert-self") }] : []),
    ...(!customerPortalMode ? [{ key: "delegations", icon: <TeamOutlined />, label: t("Ủy quyền công việc"), onClick: () => setActiveView("delegations") }] : []),
    ...(customerPortalMode ? [{ key: "portal-access", icon: <TeamOutlined />, label: t("Quyền truy cập tổ chức"), onClick: () => setActiveView("customer-portal-users") }] : []),
    { type: "divider" },
    { key: "logout", icon: <LogoutOutlined />, label: t("Đăng xuất"), danger: true, onClick: onLogout },
  ];

  const currentPageLabel: Partial<Record<ActiveView, string>> = {
    "expert-self": t("Năng lực của tôi"),
    "my-tasks": t("Công việc"),
    "my-calendar": t("Lịch"),
    notifications: t("Thông báo"),
    delegations: t("Ủy quyền công việc"),
    customers: customerPortalMode ? t("Hồ sơ tổ chức") : t("Khách hàng"),
    applications: t("Đơn đăng ký"),
    projects: customerPortalMode ? t("Hành động khắc phục") : t("Hồ sơ chứng nhận"),
    "project-detail": t("Chi tiết hồ sơ chứng nhận"),
    "audit-workspace": t("Cuộc đánh giá"),
    "cap-workspace": t("Hành động khắc phục"),
    "technical-review-workspace": t("Thẩm xét kỹ thuật"),
    "decision-workspace": t("Quyết định chứng nhận"),
    "certificate-workspace": t("Chứng chỉ"),
    "customer-certifications": t("Hồ sơ chứng nhận"),
    "schedule-resources": customerPortalMode ? t("Lịch") : t("Lịch & nguồn lực"),
    certificates: t("Chứng chỉ"),
    documents: t("Tài liệu"),
    "customer-documents": t("Tài liệu"),
    experts: t("Chuyên gia & năng lực"),
    reports: t("Báo cáo điều hành"),
    "system-admin": t("Quản trị hệ thống"),
    "admin-accounts": t("Tài khoản"),
    "admin-account-overview": t("Chi tiết tài khoản"),
    "admin-account-access": t("Vai trò & quyền hiệu lực"),
    "admin-account-sessions": t("Phiên & bảo mật"),
    "admin-account-activity": t("Hoạt động tài khoản"),
    "admin-roles-permissions": t("Vai trò & quyền"),
    "configuration-schemes": t("Chương trình & tiêu chuẩn"),
    "configuration-standards": t("Chương trình & tiêu chuẩn"),
    "configuration-capabilities": t("Phạm vi năng lực"),
    "configuration-numbering": t("Quy tắc đánh số"),
    "configuration-branding": t("Tổ chức & nhận diện"),
    "configuration-classifications": t("Phân loại ngành"),
    "configuration-mappings": t("Phân loại ngành"),
    "configuration-import": t("Nhập dữ liệu cấu hình"),
    "customer-results": t("Kết quả"),
    "customer-change-requests": t("Yêu cầu thay đổi khách hàng"),
    "customer-portal-users": t("Quyền truy cập tổ chức"),
    "customer-user-requests": t("Yêu cầu tài khoản khách hàng"),
    "customer-document-requests": t("Yêu cầu tài liệu khách hàng"),
    "governance-cases": customerPortalMode ? t("Yêu cầu, khiếu nại & kháng nghị") : t("Thay đổi, khiếu nại & kháng nghị"),
  };

  const shellBreadcrumbItems = activeView === "dashboard"
    ? []
    : [
      {
        key: "root",
        label: customerPortalMode ? t("Cổng khách hàng") : t("Tổng quan"),
        onNavigate: () => {
          setActiveView("dashboard");
          setSelectedProjectId(null);
          setSelectedCertificateId(null);
          setSelectedAuditPlanId(null);
        },
      },
      { key: "current", label: currentPageLabel[activeView] ?? "Nghiệp vụ" },
    ];

  const navigation = (
    <>
      <div className="side-brand">
        <span className="side-brand-mark">{branding.shortName}</span>
        <span className="side-brand-copy"><strong title={branding.organizationName}>{branding.organizationName}</strong><small title={branding.platformName}>{branding.platformName}</small></span>
      </div>
      <Menu
        className="main-menu main-menu-v2"
        items={navigationItems}
        mode="inline"
        defaultOpenKeys={!customerPortalMode ? ["certification-group"] : undefined}
        onClick={({ key }) => {
          setMobileMenuOpen(false);
          if (key === "dashboard") {
            setActiveView("dashboard");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "my-tasks") {
            setActiveView("my-tasks");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "my-calendar") {
            setActiveView("my-calendar");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "customers") {
            setActiveView("customers");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "customer-change-requests") {
            setActiveView("customer-change-requests");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "governance-cases") {
            setActiveView("governance-cases");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "customer-document-requests") {
            setActiveView("customer-document-requests");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "customer-documents") {
            setActiveView("customer-documents");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "customer-certifications") {
            setActiveView("customer-certifications");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "applications") {
            setSelectedApplicationReviewId(null);
            setActiveView("applications");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "projects") {
            setActiveView("projects");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "schedule-resources") {
            setActiveView("schedule-resources");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "certificates") {
            setActiveView("certificates");
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "documents") {
            setActiveView("documents");
          }
          else if (key === "experts") {
            setActiveView("experts");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "reports") {
            setActiveView("reports");
            setSelectedProjectId(null);
          }
          else if (key === "customer-results") {
            setActiveView("customer-results");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "notifications") {
            setActiveView("notifications");
            setSelectedProjectId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "system-admin") {
            setActiveView("system-admin");
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key === "admin-accounts" || key === "admin-roles-permissions") {
            setActiveView(key as ActiveView);
            setSelectedAccountId(null);
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else if (key in configurationSectionByView) {
            setActiveView(key as ActiveView);
            setSelectedProjectId(null);
            setSelectedCertificateId(null);
            setSelectedAuditPlanId(null);
          }
          else openPlannedScreen("Chức năng đã chọn");
        }}
        selectedKeys={[["project-detail", "audit-workspace", "cap-workspace", "technical-review-workspace", "decision-workspace", "certificate-workspace"].includes(activeView) ? "projects" : activeView]}
        theme={customerPortalMode ? "dark" : "light"}
      />
      <div className="side-module-switcher">
        <span>Phân hệ nghiệp vụ</span>
        <Select
          aria-label="Chọn phân hệ nghiệp vụ"
          defaultValue="management-systems"
          title="Chứng nhận hệ thống quản lý"
          options={[
            { value: "management-systems", label: "Chứng nhận hệ thống quản lý" },
            { value: "products", label: "Chứng nhận sản phẩm", disabled: true },
            { value: "validation", label: "Thẩm tra & xác nhận", disabled: true },
          ]}
          popupMatchSelectWidth={260}
        />
      </div>
    </>
  );

  return (
    <Layout className={`application-shell ${customerPortalMode ? "application-shell--portal" : "application-shell--internal"} ${!customerPortalMode ? "application-shell--assurance" : ""}`}>
      {isDesktop ? <Sider className="desktop-sider" width={252}>{navigation}</Sider> : null}
      <Drawer className={`mobile-navigation ${!customerPortalMode ? "assurance-mobile-navigation" : ""}`} closable={false} onClose={() => setMobileMenuOpen(false)} open={mobileMenuOpen} placement="left" styles={{ body: { padding: 0, background: !customerPortalMode ? "#ffffff" : "var(--cmp-brand-strong)" } }} size={272}>{navigation}</Drawer>

      <Layout>
        <Header className="top-header top-header-v2">
          <div className="header-left">
            {!isDesktop ? <Button aria-label={t("Mở menu")} icon={<MenuOutlined />} onClick={() => setMobileMenuOpen(true)} type="text" /> : null}
            <button className="global-search-trigger" aria-label={customerPortalMode ? t("Tìm hồ sơ và chứng chỉ") : t("Tìm kiếm toàn hệ thống")} aria-keyshortcuts="Control+K Meta+K" title={customerPortalMode ? undefined : t("Tìm trên toàn hệ thống (Ctrl/⌘ + K)")} onClick={() => setSearchOpen(true)} type="button"><SearchOutlined /><span>{customerPortalMode ? t("Tìm hồ sơ và chứng chỉ...") : t("Tìm toàn hệ thống...")}</span><kbd>Ctrl K</kbd></button>
          </div>
          <Space size={isDesktop ? 14 : 8}>
            <select className="cmp-language" aria-label="Ngôn ngữ / Language / 语言" value={language}
              onChange={(event) => change(event.target.value as Language)}>
              <option value="vi" lang="vi">VI</option>
              <option value="en" lang="en">EN</option>
              <option value="zh-CN" lang="zh-CN">中文</option>
            </select>
            <NotificationCenter
              onEntity={openInternalEntity}
              customerMode={customerPortalMode}
              onOpenPath={openWorkspacePath}
              onViewAll={() => setActiveView("notifications")}
            />
            <Dropdown menu={{ items: accountItems }} placement="bottomRight">
              <button className="account-button" type="button" aria-label={`${getDisplayName(session)} — ${formatRole(session.user.roles?.[0])}`} aria-haspopup="menu"><Avatar icon={<UserOutlined />} />{isDesktop ? <span><strong>{getDisplayName(session)}</strong><small>{formatRole(session.user.roles?.[0])}</small></span> : null}</button>
            </Dropdown>
          </Space>
        </Header>

        <Content className="application-content dashboard-v2">
          {shellBreadcrumbItems.length ? (
            <div className="cmp-shell-breadcrumb">
              <CmpBreadcrumb items={shellBreadcrumbItems} />
            </div>
          ) : null}
          <Suspense fallback={<LoadingSkeleton variant="detail" rows={10} />}>
          {accessQuery.isError && !customerPortalMode ? (
            <Alert
              className="cmp-shell-access-warning"
              showIcon
              type="warning"
              title="Chưa tải được quyền hiệu lực"
              description="Các mục nghiệp vụ có thể tạm thời bị ẩn. Hệ thống vẫn giữ nguyên kiểm soát quyền ở backend; thử tải lại trang khi kết nối ổn định."
            />
          ) : null}
          {activeView === "cap-workspace" && selectedFindingId ? (
            <CertificationCapWorkspace caseId={selectedProjectId} findingId={selectedFindingId}
              customerMode={customerPortalMode} roles={session.user.roles}
              section={selectedCapSection} versionId={selectedCapVersionId}
              onSection={setSelectedCapSection} onVersion={setSelectedCapVersionId} onOpenPath={openWorkspacePath} />
          ) : activeView === "certificate-workspace" && selectedProjectId && selectedCertificateId && !customerPortalMode ? (
            <CertificationCertificateWorkspace caseId={selectedProjectId} certificateId={selectedCertificateId} roles={session.user.roles} onOpenPath={openWorkspacePath} />
          ) : activeView === "decision-workspace" && selectedProjectId && !customerPortalMode ? (
            <CertificationDecisionWorkspace caseId={selectedProjectId} planId={selectedAuditPlanId} reviewId={selectedTechnicalReviewId} section={selectedTechnicalReviewSection} cycleKey={selectedProjectDossierKey} roles={session.user.roles} onOpenPath={openWorkspacePath} />
          ) : activeView === "technical-review-workspace" && selectedProjectId && !customerPortalMode ? (
            <CertificationTechnicalReviewWorkspace caseId={selectedProjectId} planId={selectedAuditPlanId} reviewId={selectedTechnicalReviewId} section={selectedTechnicalReviewSection} cycleKey={selectedProjectDossierKey} roles={session.user.roles} onOpenPath={openWorkspacePath} />
          ) : activeView === "audit-workspace" && selectedProjectId && selectedAuditPlanId && !customerPortalMode ? (
            accessQuery.isLoading ? <LoadingSkeleton variant="detail" rows={12} /> : !canReadCertificationCases ? (
              <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
            ) : (
              <CertificationAuditWorkspace
                key={`${selectedProjectId}:${selectedAuditPlanId}`}
                caseId={selectedProjectId}
                auditId={selectedAuditPlanId}
                roles={session.user.roles}
                section={selectedAuditSection}
                executionView={selectedAuditExecutionView}
                onBack={() => {
                  setActiveView("project-detail");
                  setSelectedAuditPlanId(null);
                  setSelectedAuditSection("overview");
                  setSelectedAuditExecutionView("report");
                  setSelectedProjectWorkspacePath(null);
                  setSelectedProjectArea("progress");
                }}
                onNavigateSection={(nextSection) => setSelectedAuditSection(nextSection)}
                onNavigateExecutionView={(nextView) => setSelectedAuditExecutionView(nextView)}
                onOpenCompatibility={openLegacyProjectWorkspace}
              />
            )
          ) : activeView === "project-detail" && selectedProjectId && !customerPortalMode ? (
            accessQuery.isLoading ? <LoadingSkeleton variant="detail" rows={12} /> : !canReadCertificationCases ? (
              <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
            ) : selectedProjectWorkspacePath ? (
              <CertificationProjectDetailScreen
                initialDossierKey={selectedProjectDossierKey}
                initialWorkspacePath={selectedProjectWorkspacePath}
                programmeAccess={{
                  read: hasPermission("audit_programs.read") && hasRole("ADMIN","STAFF","COORDINATOR","LEAD_AUDITOR","AUDITOR","TECHNICAL_REVIEWER"),
                  manage: hasPermission("audit_programs.manage") && hasRole("ADMIN","COORDINATOR"),
                  readMandays: hasPermission("mandays.read") && hasRole("ADMIN","STAFF","COORDINATOR","TECHNICAL_REVIEWER"),
                  readTeams: hasPermission("audit_teams.read") && hasRole("ADMIN","STAFF","COORDINATOR","LEAD_AUDITOR","AUDITOR","TECHNICAL_REVIEWER"),
                }}
                onOpenAuditWorkspace={(id) => openWorkspacePath(`/certifications/${encodeURIComponent(selectedProjectId)}/audits/${encodeURIComponent(id)}`)}
                onBack={() => {
                  setSelectedProjectWorkspacePath(null);
                  setSelectedProjectArea("overview");
                }}
                projectId={selectedProjectId}
                roles={session.user.roles}
              />
            ) : (
              <CertificationCaseWorkspace
                caseId={selectedProjectId}
                area={selectedProjectArea}
                selectedCycleKey={selectedProjectDossierKey}
                onBack={() => {
                  setActiveView("projects");
                  setSelectedProjectId(null);
                  setSelectedProjectDossierKey(null);
                  setSelectedProjectWorkspacePath(null);
                  setSelectedProjectArea("overview");
                }}
                onNavigateArea={(area) => {
                  setSelectedProjectArea(area);
                  setSelectedProjectWorkspacePath(null);
                }}
                onCycleChange={(cycleKey) => setSelectedProjectDossierKey(cycleKey)}
                onOpenCompatibility={(path) => openWorkspacePath(path, { dossier_key: selectedProjectDossierKey })}
                onOpenAudit={(auditId) => {
                  setSelectedAuditPlanId(auditId);
                  setSelectedAuditSection("overview");
                  setSelectedAuditExecutionView("report");
                  setSelectedProjectWorkspacePath(null);
                  setActiveView("audit-workspace");
                }}
              />
            )
          ) : activeView === "my-tasks" ? (
            <MyTasksScreen
              onOpenPath={openWorkspacePath}
              roles={session.user.roles}
            />
          ) : activeView === "my-calendar" ? (
            <MyCalendarScreen
              loading={workspaceQuery.isLoading}
              error={workspaceQuery.error}
              items={workspaceQuery.data?.calendar_items ?? []}
              onOpenPath={openWorkspacePath}
              onRefresh={() => void workspaceQuery.refetch()}
              refreshing={workspaceQuery.isFetching}
            />
          ) : activeView === "notifications" ? (
            <NotificationsScreen onEntity={openInternalEntity} customerMode={customerPortalMode} onOpenPath={openWorkspacePath} />
          ) : activeView === "delegations" ? (
            <DelegationScreen roles={session.user.roles} />
          ) : activeView === "customers" && customerPortalMode ? (
            <CustomerProfileScreen />
          ) : activeView === "customer-portal-users" && customerPortalMode ? (
            <CustomerPortalUsersScreen />
          ) : activeView === "customers" ? (
            <CustomersScreen
              key={searchCustomerId ?? "customer-list"}
              initialCustomerId={searchCustomerId}
              onOpenProject={(projectId) => {
                setSelectedProjectId(projectId);
                setSelectedProjectDossierKey(null);
                setSelectedProjectWorkspacePath(null);
                setSelectedProjectArea("overview");
                setActiveView("project-detail");
              }}
              roles={session.user.roles}
            />
          ) : activeView === "customer-change-requests" && !customerPortalMode ? (
            <CustomerChangeRequestsScreen />
          ) : activeView === "governance-cases" && customerPortalMode ? (
            <CustomerCasesScreen />
          ) : activeView === "governance-cases" ? (
            <GovernanceCasesScreen />
          ) : activeView === "customer-user-requests" && !customerPortalMode ? (
            <CustomerUserRequestsScreen />
          ) : activeView === "customer-document-requests" && !customerPortalMode ? (
            <CustomerDocumentRequestsScreen />
          ) : activeView === "customer-documents" && customerPortalMode ? (
            <CustomerDocumentsScreen />
          ) : activeView === "applications" && customerPortalMode ? (
            <CustomerApplicationsScreen onOpenCase={(id) => openWorkspacePath("/portal/certifications/" + encodeURIComponent(id))} />
          ) : activeView === "customer-certifications" && customerPortalMode ? (
            <CustomerCertificationsScreen
              selectedCaseId={selectedProjectId}
              onOpenCertificate={(id) => openWorkspacePath("/portal/certificates/" + encodeURIComponent(id))}
              onSelectCase={(caseId) => setSelectedProjectId(caseId)}
            />
          ) : activeView === "applications" ? (
            <CertificationProjectsScreen
              initialReviewId={selectedApplicationReviewId}
              applicationTarget={applicationTarget}
              onTargetConsumed={setApplicationTarget}
              mode="applications"
              onOpenProject={(projectId) => {
                setSelectedProjectId(projectId);
                setSelectedProjectDossierKey(null);
                setSelectedProjectWorkspacePath(null);
                setSelectedProjectArea("overview");
                setActiveView("project-detail");
              }}
            />
          ) : activeView === "projects" || (activeView === "project-detail" && customerPortalMode) ? (
            customerPortalMode ? (
              <CustomerCorrectiveActionsScreen roles={session.user.roles} onOpenPath={openWorkspacePath} />
            ) : (
              <CertificationCaseRegistryPage
                previous={registryState} onRemember={rememberRegistry}
                tasks={workspaceQuery.data?.priority_work_items} onTask={openWorkspacePath}
                authorized={canReadCertificationCases}
                accessPending={accessQuery.isLoading}
                onExit={() => setActiveView("dashboard")}
                onOpenCase={(caseId) => {
                  setSelectedProjectId(caseId);
                  setSelectedProjectDossierKey(null);
                  setSelectedProjectWorkspacePath(null);
                  setSelectedProjectArea("overview");
                  setActiveView("project-detail");
                }}
              />
            )
          ) : activeView === "schedule-resources" && customerPortalMode ? (
            <CustomerAuditScheduleScreen />
          ) : activeView === "schedule-resources" ? (
            <ScheduleResourcesScreen
              initialPlanId={selectedAuditPlanId}
              onOpenProject={(projectId, dossierKey) => {
                setSelectedProjectId(projectId);
                setSelectedProjectDossierKey(dossierKey ?? null);
                setSelectedProjectWorkspacePath(null);
                setSelectedProjectArea("overview");
                setActiveView("project-detail");
              }}
              roles={session.user.roles}
            />
          ) : activeView === "customer-results" && customerPortalMode ? (
            <CustomerResultNotificationsScreen />
          ) : activeView === "certificates" && customerPortalMode ? (
            <CustomerCertificatesScreen key={selectedCertificateId ?? "all"} selectedId={selectedCertificateId} onShowAll={() => setSelectedCertificateId(null)} />
          ) : activeView === "certificates" ? (
            <CertificatesScreen initialCertificateId={selectedCertificateId} roles={session.user.roles} onOpenPath={openWorkspacePath} />
          ) : activeView === "documents" ? (
            <DocumentsScreen
              onOpenProject={(projectId) => {
                setSelectedProjectId(projectId);
                setSelectedProjectWorkspacePath(null);
                setSelectedProjectArea("overview");
                setActiveView("project-detail");
              }}
            />
          ) : activeView === "expert-self" ? (
            <ExpertsScreen roles={session.user.roles} selfService />
          ) : activeView === "experts" ? (
            <ExpertsScreen roles={effectiveAccess.roles} currentUserId={session.user.id} />
          ) : activeView === "reports" ? (
            <ManagementCockpitScreen roles={session.user.roles} />
          ) : activeView === "admin-accounts" ? (
            canManageAccounts ? (
              <SystemAdminScreen
                currentUserId={session.user.id}
                roles={effectiveAccess.roles}
                routeMode
                onOpenUser={(userId) => {
                  setSelectedAccountId(userId);
                  setActiveView("admin-account-overview");
                }}
              />
            ) : <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
          ) : activeView === "admin-roles-permissions" ? (
            canManageAccounts ? <RolesPermissionsScreen /> : <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
          ) : accountDetailSection && selectedAccountId ? (
            canManageAccounts ? (
              <AccountAccessDetailScreen
                userId={selectedAccountId}
                section={accountDetailSection}
                onNavigate={(nextSection) => setActiveView(accountViewBySection[nextSection])}
                onBack={() => {
                  setSelectedAccountId(null);
                  setActiveView("admin-accounts");
                }}
              />
            ) : <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
          ) : configurationSection ? (
            canManageConfiguration ? (
              <ConfigurationRouteScreen
                section={configurationSection}
                onNavigate={(nextSection) => setActiveView(configurationViewBySection[nextSection])}
              />
            ) : <ForbiddenState exit={{ label: "Về tổng quan", onAction: () => setActiveView("dashboard") }} />
          ) : activeView === "system-admin" ? (
            <SystemAdminScreen
              currentUserId={session.user.id}
              roles={session.user.roles}
            />
          ) : !customerPortalMode ? (
            <PersonalDashboardScreen
              error={workspaceQuery.error}
              loading={workspaceQuery.isLoading}
              onOpenPath={openWorkspacePath}
              onRefresh={() => void workspaceQuery.refetch()}
              onViewAllWork={() => setActiveView("my-tasks")}
              onViewCalendar={() => setActiveView("my-calendar")}
              refreshing={workspaceQuery.isFetching}
              workspace={workspaceQuery.data}
            />
          ) : (
            <CustomerPortalDashboardScreen
              onOpenApplications={() => setActiveView("applications")}
              onOpenCertifications={() => setActiveView("customer-certifications")}
              onOpenCertificates={() => setActiveView("certificates")}
              onOpenCorrectiveActions={() => setActiveView("projects")}
              onOpenNotifications={() => setActiveView("notifications")}
              onOpenSchedule={() => setActiveView("schedule-resources")}
            />
          )}
          </Suspense>
        </Content>
      </Layout>

      <Modal className={customerPortalMode ? undefined : "assurance-command-palette"} footer={null} onCancel={() => { setSearchOpen(false); setSearchTerm(""); setSearchCategory("all"); setSearchPage(1); }} open={searchOpen} title={customerPortalMode ? t("Tìm hồ sơ và chứng chỉ") : t("Tìm kiếm toàn hệ thống")} width={720} afterOpenChange={(open) => { if (open) window.setTimeout(() => searchInputRef.current?.focus(), 50); }}>
        <div className="global-search-controls">
          <Input
            maxLength={100} ref={searchInputRef} allowClear aria-label={t("Từ khóa tìm kiếm")} prefix={<SearchOutlined />} size="large"
            onChange={(event) => { setSearchTerm(event.target.value); setSearchPage(1); }}
            placeholder={customerPortalMode ? t("Tìm hồ sơ và chứng chỉ...") : t("Tìm khách hàng, đơn, hồ sơ, chứng chỉ, công việc...")} value={searchTerm}
          />
          {!customerPortalMode ? (
            <select
              aria-label={t("Nhóm dữ liệu")}
              className="global-search-category-select"
              value={searchCategory}
              onChange={(event) => {
                setSearchCategory(event.target.value as GlobalSearchCategory);
                setSearchPage(1);
              }}
            >
              {(Object.keys(globalSearchCategoryLabels) as GlobalSearchCategory[]).map((value) => (
                <option key={value} value={value}>{globalSearchCategoryLabels[value]}</option>
              ))}
            </select>
          ) : null}
        </div>
        <div className="search-result-area">
          {searchTerm.trim().length < 2 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Nhập ít nhất 2 ký tự để tìm kiếm")} />
          ) : customerPortalMode ? (
            portalCases.isLoading || portalCertificates.isLoading ? <LoadingSkeleton variant="list" rows={5} /> : (
              <>
                {portalCases.isError || portalCertificates.isError ? (
                  <Alert showIcon type="warning" title={t("Không tìm kiếm được")} action={<Button onClick={() => {
                    if (portalCases.isError) void portalCases.refetch();
                    if (portalCertificates.isError) void portalCertificates.refetch();
                  }}>{t("Thử lại")}</Button>} />
                ) : null}
                <List dataSource={searchResults} locale={{ emptyText: t("Không có kết quả phù hợp") }}
                  pagination={{ current: searchPage, pageSize: 8, onChange: setSearchPage, hideOnSinglePage: true, showSizeChanger: false }}
                  renderItem={(item) => <List.Item actions={[<Button key="open" onClick={() => {
                    setSearchOpen(false); setSearchTerm(""); setSearchPage(1); openWorkspacePath(item.path);
                  }} size="small">{t("Mở")}</Button>]}>
                    <List.Item.Meta description={item.description} title={<span><Tag>{globalSearchCategoryLabels[item.kind]}</Tag> {item.title}</span>} />
                  </List.Item>} />
              </>
            )
          ) : debouncedSearch !== searchTerm.trim() || globalSearchQuery.isLoading ? (
            <LoadingSkeleton variant="list" rows={5} />
          ) : globalSearchQuery.isError ? (
            <Alert showIcon type="error" title={t("Không tìm kiếm được")} description={getErrorMessage(globalSearchQuery.error)}
              action={<Button onClick={() => void globalSearchQuery.refetch()} size="small">{t("Thử lại")}</Button>} />
          ) : (
            <>
              <div className="global-search-results" role="list" aria-busy={globalSearchQuery.isFetching}>
                {globalSearchQuery.data?.items.length ? globalSearchQuery.data.items.map((item) => (
                  <div className="global-search-result-row" role="listitem" key={item.key}>
                    <div className="global-search-result-meta">
                      <div className="global-search-result-title"><Tag>{globalSearchCategoryLabels[item.type]}</Tag><strong>{item.title}</strong></div>
                      <span className="global-search-result-description">{item.description}</span>
                    </div>
                    <Button onClick={() => openGlobalSearchRecord(item)} size="small">{t("Mở")}</Button>
                  </div>
                )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("Không tìm thấy bản ghi được phép xem. Hãy thử mã hồ sơ hoặc chọn nhóm dữ liệu khác.")} />}
              </div>
              {globalSearchQuery.data ? (
                <div className="global-search-footer">
                  <span role="status">{t(searchCategory === "all" ? "{count} kết quả trong các nhóm được phép xem · tối đa 5 mỗi nhóm" : "{count} kết quả", globalSearchQuery.data.pagination.total)}</span>
                  {searchCategory !== "all" && globalSearchQuery.data.pagination.page_count > 1 ? (
                    <Pagination size="small" current={searchPage} total={globalSearchQuery.data.pagination.total}
                      pageSize={globalSearchQuery.data.pagination.page_size} showSizeChanger={false} onChange={setSearchPage} />
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </Modal>
    </Layout>
  );
}
