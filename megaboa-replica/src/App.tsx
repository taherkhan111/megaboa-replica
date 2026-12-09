import { Suspense, lazy, type ComponentType } from "react";
import { Navigate, Outlet, createBrowserRouter } from "react-router-dom";
import { useAuth } from "./store/auth";
import AppShell from "./components/AppShell";
import { Spinner } from "./components/ui";
import { useTranslation } from "react-i18next";

/**
 * Route-level code splitting: every page is its own chunk. The fallback
 * keeps the shell/chrome in place while the chunk loads.
 */
function lazyRoute<P extends object>(loader: () => Promise<{ default: ComponentType<P> }>) {
  const Page = lazy(loader);
  return function LazyPage(props: P) {
    return (
      <Suspense
        fallback={
          <div style={{ display: "grid", placeItems: "center", minHeight: "45vh" }}>
            <Spinner />
          </div>
        }
      >
        <Page {...props} />
      </Suspense>
    );
  };
}

const LoginPage = lazyRoute(() => import("./pages/LoginPage"));
const OnboardingPage = lazyRoute(() => import("./pages/OnboardingPage"));
const ChooseBusinessPage = lazyRoute(() => import("./pages/ChooseBusinessPage"));
const HomePage = lazyRoute(() => import("./pages/HomePage"));
const PerformancePage = lazyRoute(() => import("./pages/PerformancePage"));
const ReviewsPage = lazyRoute(() => import("./pages/ReviewsPage"));
const SendPage = lazyRoute(() => import("./pages/SendPage"));
const ContactsPage = lazyRoute(() => import("./pages/ContactsPage"));
const TemplatesPage = lazyRoute(() => import("./pages/TemplatesPage"));
const ReviewLinkPage = lazyRoute(() => import("./pages/ReviewLinkPage"));
const ReviewLinkPreview = lazyRoute(() => import("./pages/ReviewLinkPreview"));
const WidgetsPage = lazyRoute(() => import("./pages/WidgetsPage"));
const EmployeesPage = lazyRoute(() => import("./pages/EmployeesPage"));
const LeaderboardPage = lazyRoute(() => import("./pages/LeaderboardPage"));
const LeaderboardPreview = lazyRoute(() => import("./pages/LeaderboardPreview"));
const OptInPage = lazyRoute(() => import("./pages/OptInPage"));
const OptInPreview = lazyRoute(() => import("./pages/OptInPreview"));
const MapsRankingPage = lazyRoute(() => import("./pages/MapsRankingPage"));
const AiRankingPage = lazyRoute(() => import("./pages/AiRankingPage"));
const ProfilePage = lazyRoute(() => import("./pages/ProfilePage"));
const WebsitePage = lazyRoute(() => import("./pages/WebsitePage"));
const WebsitePreviewPage = lazyRoute(() => import("./pages/WebsitePreviewPage"));
const SocialPage = lazyRoute(() => import("./pages/SocialPage"));
const AiAgentPage = lazyRoute(() => import("./pages/AiAgentPage"));
const ChatPage = lazyRoute(() => import("./pages/ChatPage"));
const SectionPlaceholder = lazyRoute(() => import("./pages/SectionPlaceholder"));
const SettingsLayout = lazyRoute(() => import("./pages/settings/SettingsLayout"));
const LimitsPage = lazyRoute(() => import("./pages/settings/LimitsPage"));
const LocationsPage = lazyRoute(() => import("./pages/settings/LocationsPage"));
const BillingPage = lazyRoute(() => import("./pages/settings/BillingPage"));
const AccountPage = lazyRoute(() => import("./pages/settings/AccountPage"));
const QrCodePage = lazyRoute(() => import("./pages/settings/QrCodePage"));
const IntegrationsPage = lazyRoute(() => import("./pages/settings/IntegrationsPage"));
const NotificationsPage = lazyRoute(() => import("./pages/settings/NotificationsPage"));
const HistoryPage = lazyRoute(() => import("./pages/settings/HistoryPage"));
const AutomatePage = lazyRoute(() => import("./pages/settings/AutomatePage"));
const BackupPage = lazyRoute(() => import("./pages/settings/BackupPage"));
const TeamPage = lazyRoute(() => import("./pages/settings/TeamPage"));
const LocationReconciliationPage = lazyRoute(
  () => import("./pages/settings/LocationReconciliationPage"),
);

/** Requires a session; sends unauthenticated users to /login. */
function RequireSession() {
  const session = useAuth((s) => s.session);
  if (!session) return <Navigate to="/login" replace />;
  if (!session.token) return <Navigate to="/login" replace />; // pre-API session → re-auth
  return <Outlet />;
}

/** Session + business; routes the user through onboarding / business picker as needed. */
function RequireBusiness() {
  const { session, businesses, activeBusinessId } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!session.token) return <Navigate to="/login" replace />;
  if (businesses.length === 0) return <Navigate to="/onboarding" replace />;
  if (!activeBusinessId) return <Navigate to="/choose-business" replace />;
  return <Outlet />;
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <SectionPlaceholder title={t("common.pageNotFound")} phase="—" description={t("common.pageNotFoundDesc")} />
  );
}


export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/preview/review-link", element: <ReviewLinkPreview /> },
  { path: "/preview/optin", element: <OptInPreview /> },
  { path: "/preview/leaderboard", element: <LeaderboardPreview /> },
  { path: "/preview/website", element: <WebsitePreviewPage /> },
  {
    element: <RequireSession />,
    children: [
      { path: "/onboarding", element: <OnboardingPage /> },
      { path: "/choose-business", element: <ChooseBusinessPage /> },
    ],
  },
  {
    element: <RequireBusiness />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/", element: <Navigate to="/home" replace /> },
          { path: "/home", element: <HomePage /> },
          { path: "/reviews", element: <ReviewsPage /> },
          { path: "/reputation/dashboard", element: <PerformancePage /> },
          { path: "/reputation/link", element: <ReviewLinkPage /> },
          { path: "/reputation/send", element: <SendPage /> },
          { path: "/reputation/contacts", element: <ContactsPage /> },
          { path: "/reputation/templates", element: <TemplatesPage /> },
          { path: "/reputation/opt-in", element: <OptInPage /> },
          { path: "/reputation/employees", element: <EmployeesPage /> },
          { path: "/reputation/employees/:id", element: <EmployeesPage /> },
          { path: "/reputation/leaderboard", element: <LeaderboardPage /> },
          { path: "/visibility/maps-ranking", element: <MapsRankingPage /> },
          { path: "/visibility/ai-ranking", element: <AiRankingPage /> },
          { path: "/visibility/profile", element: <ProfilePage /> },
          { path: "/visibility/website", element: <WebsitePage /> },
          { path: "/visibility/widgets", element: <WidgetsPage /> },
          { path: "/social", element: <SocialPage /> },
          { path: "/ai-agent", element: <AiAgentPage /> },
          { path: "/ai-agent/:agent", element: <AiAgentPage /> },
          { path: "/chat", element: <ChatPage /> },
          { path: "/chat/conversation/:id", element: <ChatPage /> },
          {
            path: "/settings",
            element: <SettingsLayout />,
            children: [
              { index: true, element: <Navigate to="/settings/limits" replace /> },
              { path: "limits", element: <LimitsPage /> },
              { path: "locations", element: <LocationsPage /> },
              { path: "billing", element: <BillingPage /> },
              { path: "account", element: <AccountPage /> },
              { path: "qr-code", element: <QrCodePage /> },
              { path: "integrations", element: <IntegrationsPage /> },
              { path: "notifications", element: <NotificationsPage /> },
              { path: "history", element: <HistoryPage /> },
              { path: "automate", element: <AutomatePage /> },
              { path: "backup", element: <BackupPage /> },
              { path: "team", element: <TeamPage /> },
            ],
          },
          { path: "/location-reconciliation", element: <LocationReconciliationPage /> },
          { path: "*", element: <NotFound /> },
        ],
      },
    ],
  },
]);
