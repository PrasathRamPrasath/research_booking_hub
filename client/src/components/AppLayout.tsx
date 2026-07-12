import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DashboardOutlined,
  AppstoreOutlined,
  CalendarOutlined,
  ScheduleOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
  RobotOutlined,
  BarChartOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import Navbar from './Navbar';
import { useAuth } from '../context/AuthContext';

const { Sider, Content } = Layout;

interface AppLayoutProps {
  children: ReactNode;
}

interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
  roles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { key: '/', label: 'Dashboard', icon: <DashboardOutlined /> },
  { key: '/resources', label: 'Resources', icon: <AppstoreOutlined /> },
  { key: '/bookings', label: 'Booking Requests', icon: <CalendarOutlined /> },
  { key: '/calendar', label: 'Availability Calendar', icon: <ScheduleOutlined /> },
  { key: '/approvals', label: 'Approval Workflow', icon: <CheckCircleOutlined />, roles: ['admin'] },
  { key: '/history', label: 'Booking History', icon: <HistoryOutlined /> },
  { key: '/ai-assistant', label: 'AI Booking Assistant', icon: <RobotOutlined /> },
  { key: '/analytics', label: 'Analytics', icon: <BarChartOutlined />, roles: ['admin'] },
  { key: '/directory', label: 'User Directory', icon: <TeamOutlined />, roles: ['admin', 'faculty'] },
];

const AppLayout = ({ children }: AppLayoutProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const visibleItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.role))),
    [user]
  );

  const menuItems: MenuProps['items'] = visibleItems.map((item) => ({
    key: item.key,
    icon: item.icon,
    label: item.label,
  }));

  const pageTitle = visibleItems.find((item) => item.key === location.pathname)?.label || 'Resource Booking Hub';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={230}
        breakpoint="lg"
        onBreakpoint={(broken) => setCollapsed(broken)}
        className="app-sider"
      >
        <div className="app-logo">
          <span className="app-logo-mark">RBH</span>
          {!collapsed && <span className="app-logo-text">Resource Booking Hub</span>}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          className="app-sider-menu"
        />
      </Sider>
      <Layout>
        <Navbar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} title={pageTitle} />
        <Content className="app-content">{children}</Content>
      </Layout>
    </Layout>
  );
};

export default AppLayout;
