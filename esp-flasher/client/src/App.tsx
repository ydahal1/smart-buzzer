import { useEffect, useState } from "react";
import { App as AntApp, ConfigProvider, theme } from "antd";
import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { FlashHistoryPage } from "./pages/FlashHistoryPage";
import { SavedHubsPage } from "./pages/SavedHubsPage";
import { SavedPodsPage } from "./pages/SavedPodsPage";

export default function App() {
  const [pathname, setPathname] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (path: string) => {
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
    setPathname(path);
  };

  const page = pathname === "/hubs"
    ? <SavedHubsPage />
    : pathname === "/pods"
      ? <SavedPodsPage />
    : pathname === "/history"
      ? <FlashHistoryPage />
      : <Dashboard />;

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: "#39d0b7",
          colorInfo: "#4f8cff",
          colorBgBase: "#07111f",
          colorBgContainer: "#101d2d",
          colorBorderSecondary: "rgba(255,255,255,.08)",
          borderRadius: 10,
          fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        },
      }}
    >
      <AntApp><AppShell pathname={pathname} navigate={navigate}>{page}</AppShell></AntApp>
    </ConfigProvider>
  );
}
