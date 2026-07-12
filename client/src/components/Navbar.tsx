import { useEffect, useState } from 'react';
import { Layout, Button, Avatar, Dropdown, Badge, Typography, List, Popover, Empty, App as AntdApp } from 'antd';
import type { MenuProps } from 'antd';
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
  LogoutOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import type { AppNotification } from '../types';

const { Header } = Layout;
const { Text } = Typography;

interface NavbarProps {
  collapsed: boolean;
  onToggle: () => void;
  title: string;
}

const Navbar = ({ collapsed, onToggle, title }: NavbarProps) => {
  const { user, logout } = useAuth();
  const { notification: toast } = AntdApp.useApp();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const { data } = await api.get<AppNotification[]>('/notifications');
        setNotifications(data);
      } catch {
        // silently ignore — notifications are non-critical
      }
    };
    fetchNotifications();

    const socket = getSocket();
    if (!socket) return;

    const handleNewNotification = (incoming: AppNotification) => {
      setNotifications((prev) => [incoming, ...prev]);
      toast.info({
        title: 'New notification',
        description: incoming.message,
        placement: 'topRight',
        duration: 5,
      });
    };

    socket.on('notification:new', handleNewNotification);
    return () => {
      socket.off('notification:new', handleNewNotification);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // no-op
    }
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      label: (
        <div>
          <Text strong>{user?.name}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{user?.email}</Text>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'logout',
      label: 'Logout',
      icon: <LogoutOutlined />,
      onClick: logout,
    },
  ];

  const notificationContent = (
    <div style={{ width: 320, maxHeight: 360, overflowY: 'auto' }}>
      {notifications.length === 0 ? (
        <Empty description="No notifications" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <List
          size="small"
          dataSource={notifications}
          renderItem={(item) => (
            <List.Item style={{ background: item.read ? 'transparent' : '#f0f4ff', padding: '10px 8px' }}>
              <div>
                <Text style={{ fontSize: 13 }}>{item.message}</Text>
                <br />
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
              </div>
            </List.Item>
          )}
        />
      )}
    </div>
  );

  return (
    <Header className="app-header">
      <div className="app-header-left">
        <Button
          type="text"
          icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={onToggle}
          className="collapse-toggle"
        />
        <Text className="app-header-title">{title}</Text>
      </div>
      <div className="app-header-right">
        <Popover
          content={notificationContent}
          title="Notifications"
          trigger="click"
          placement="bottomRight"
          onOpenChange={(open) => {
            if (open) markAllRead();
          }}
        >
          <Badge count={unreadCount} size="small">
            <Button type="text" icon={<BellOutlined />} shape="circle" />
          </Badge>
        </Popover>
        <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
          <div className="app-header-user">
            <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#2d2a6e' }} />
            <div className="app-header-user-info">
              <Text strong style={{ fontSize: 13 }}>{user?.name}</Text>
              <Text type="secondary" style={{ fontSize: 11, textTransform: 'capitalize' }}>{user?.role}</Text>
            </div>
          </div>
        </Dropdown>
      </div>
    </Header>
  );
};

export default Navbar;
