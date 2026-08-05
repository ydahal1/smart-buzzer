import type { MouseEvent, ReactNode } from "react";
import { Layout, Space, Typography } from "antd";
import { ApiOutlined, HistoryOutlined, HomeOutlined, RadarChartOutlined, SafetyCertificateFilled, ThunderboltFilled } from "@ant-design/icons";

const { Content } = Layout;
const { Text } = Typography;

const links = [
  { path: "/", label: "Flash Devices", icon: <HomeOutlined /> },
  { path: "/hubs", label: "Saved HUBs", icon: <ApiOutlined /> },
  { path: "/pods", label: "Saved PODs", icon: <RadarChartOutlined /> },
  { path: "/history", label: "Flash History", icon: <HistoryOutlined /> },
];

interface Props {
  pathname: string;
  navigate: (path: string) => void;
  children: ReactNode;
}

export function AppShell({ pathname, navigate, children }: Props) {
  const handleNavigation = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    event.preventDefault();
    navigate(path);
  };

  return (
    <Layout className="app-shell">
      <header className="topbar">
        <a className="brand-link" href="/" onClick={(event) => handleNavigation(event, "/")}>
          <div className="brand-mark"><ThunderboltFilled /></div>
          <div className="brand-copy"><strong>SMART BUZZER</strong><span>DEVICE PROVISIONING</span></div>
        </a>
        <nav className="main-nav" aria-label="Primary navigation">
          {links.map((link) => (
            <a
              key={link.path}
              href={link.path}
              className={pathname === link.path ? "active" : ""}
              onClick={(event) => handleNavigation(event, link.path)}
            >
              {link.icon}<span>{link.label}</span>
            </a>
          ))}
        </nav>
        <Space className="secure-label"><SafetyCertificateFilled /><Text>Local USB flashing</Text></Space>
      </header>
      <Content><main className="dashboard">{children}</main></Content>
    </Layout>
  );
}
