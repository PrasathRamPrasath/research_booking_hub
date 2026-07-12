import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Progress, Empty, Spin, Tag, Typography } from 'antd';
import {
  AppstoreOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  FireOutlined,
} from '@ant-design/icons';
import api from '../utils/api';
import type { AnalyticsOverview, BookingStatus } from '../types';
import { formatResourceType, statusColor } from '../utils/format';
import '../styles/analytics.css';

const { Text } = Typography;

const Analytics = () => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data: overview } = await api.get<AnalyticsOverview>('/analytics/overview');
        setData(overview);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="page-spin">
        <Spin size="large" />
      </div>
    );
  }

  const maxBookingCount = Math.max(1, ...data.topResources.map((r) => r.bookingCount));
  const maxTypeCount = Math.max(1, ...data.bookingsByType.map((t) => t.count));
  const maxTrendCount = Math.max(1, ...data.recentTrend.map((t) => t.count));

  return (
    <div className="analytics-page">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic title="Total Resources" value={data.totalResources} prefix={<AppstoreOutlined className="stat-icon stat-icon-blue" />} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic title="Total Bookings" value={data.totalBookings} prefix={<CalendarOutlined className="stat-icon stat-icon-purple" />} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic title="Pending Approval" value={data.statusBreakdown.pending || 0} prefix={<ClockCircleOutlined className="stat-icon stat-icon-amber" />} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="Avg. Approval Turnaround"
              value={data.avgApprovalTurnaroundHours}
              suffix="hrs"
              prefix={<FireOutlined className="stat-icon stat-icon-green" />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="analytics-row">
        <Col xs={24} lg={12}>
          <Card title="Most Utilized Resources" className="analytics-card">
            {data.topResources.length === 0 ? (
              <Empty description="No approved bookings yet" />
            ) : (
              data.topResources.map((r) => (
                <div key={r._id} className="utilization-row">
                  <div className="utilization-label">
                    <Text strong>{r.name}</Text>
                    <Text type="secondary" className="utilization-meta">
                      {formatResourceType(r.type)} · {r.bookingCount} booking{r.bookingCount === 1 ? '' : 's'} · {r.hours.toFixed(1)}h
                    </Text>
                  </div>
                  <Progress percent={Math.round((r.bookingCount / maxBookingCount) * 100)} showInfo={false} strokeColor="#2d2a6e" />
                </div>
              ))
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Bookings by Resource Type" className="analytics-card">
            {data.bookingsByType.length === 0 ? (
              <Empty description="No data yet" />
            ) : (
              data.bookingsByType.map((t) => (
                <div key={t.type} className="utilization-row">
                  <div className="utilization-label">
                    <Text strong>{formatResourceType(t.type)}</Text>
                    <Text type="secondary" className="utilization-meta">{t.count}</Text>
                  </div>
                  <Progress percent={Math.round((t.count / maxTypeCount) * 100)} showInfo={false} strokeColor="#0f766e" />
                </div>
              ))
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="analytics-row">
        <Col xs={24} lg={12}>
          <Card title="Booking Status Breakdown" className="analytics-card">
            <div className="status-breakdown">
              {Object.entries(data.statusBreakdown).map(([status, count]) => (
                <div key={status} className="status-breakdown-item">
                  <Tag color={statusColor(status as BookingStatus)}>{status.toUpperCase()}</Tag>
                  <Text strong>{count}</Text>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Requests — Last 14 Days" className="analytics-card">
            <div className="trend-chart">
              {data.recentTrend.map((t) => (
                <div key={t.date} className="trend-bar-wrapper" title={`${t.date}: ${t.count}`}>
                  <div
                    className="trend-bar"
                    style={{ height: `${Math.max(4, (t.count / maxTrendCount) * 100)}%` }}
                  />
                  <Text type="secondary" className="trend-label">{t.date.slice(5)}</Text>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Analytics;
