import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, List, Tag, Typography, Spin, Empty } from 'antd';
import {
  AppstoreOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import type { Booking, Resource } from '../types';
import { statusColor, formatResourceType, resourceName, resourceTypeOf } from '../utils/format';
import '../styles/dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [resourcesRes, bookingsRes] = await Promise.all([
          api.get<Resource[]>('/resources'),
          isAdmin ? api.get<Booking[]>('/bookings') : api.get<Booking[]>('/bookings/mine'),
        ]);
        setResources(resourcesRes.data);
        setBookings(bookingsRes.data);

        if (isAdmin) {
          const { data } = await api.get<Booking[]>('/bookings/pending');
          setPendingCount(data.length);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="page-spin">
        <Spin size="large" />
      </div>
    );
  }

  const availableResources = resources.filter((r) => r.status === 'available').length;
  const upcomingCount = bookings.filter((b) => b.status === 'approved' && new Date(b.date) >= new Date(new Date().toDateString())).length;
  const myPendingCount = bookings.filter((b) => b.status === 'pending').length;
  const recent = [...bookings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);

  return (
    <div className="dashboard-page">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" onClick={() => navigate('/resources')}>
            <Statistic
              title="Available Resources"
              value={availableResources}
              suffix={`/ ${resources.length}`}
              prefix={<AppstoreOutlined className="stat-icon stat-icon-blue" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" onClick={() => navigate('/bookings')}>
            <Statistic
              title={isAdmin ? 'Total Bookings' : 'My Bookings'}
              value={bookings.length}
              prefix={<CalendarOutlined className="stat-icon stat-icon-purple" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" onClick={() => navigate(isAdmin ? '/approvals' : '/bookings')}>
            <Statistic
              title={isAdmin ? 'Pending Approvals' : 'My Pending Requests'}
              value={isAdmin ? pendingCount : myPendingCount}
              prefix={<ClockCircleOutlined className="stat-icon stat-icon-amber" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card" onClick={() => navigate('/calendar')}>
            <Statistic
              title="Upcoming Approved"
              value={upcomingCount}
              prefix={<CheckCircleOutlined className="stat-icon stat-icon-green" />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="Recent Activity"
        className="recent-activity-card"
        styles={{ body: { paddingTop: 8 } }}
      >
        {recent.length === 0 ? (
          <Empty description="No bookings yet" />
        ) : (
          <List
            itemLayout="horizontal"
            dataSource={recent}
            renderItem={(booking) => (
              <List.Item>
                <List.Item.Meta
                  title={
                    <div className="activity-title">
                      <span>{resourceName(booking.resource)}</span>
                      <Tag color={statusColor(booking.status)}>{booking.status.toUpperCase()}</Tag>
                    </div>
                  }
                  description={
                    <Typography.Text type="secondary">
                      {formatResourceType(resourceTypeOf(booking.resource))} ·{' '}
                      {new Date(booking.date).toLocaleDateString()} · {booking.startTime}–{booking.endTime}
                    </Typography.Text>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
};

export default Dashboard;
