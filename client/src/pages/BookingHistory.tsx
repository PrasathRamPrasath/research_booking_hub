import { useEffect, useState } from 'react';
import { Table, Tag, Select, Row, Col, Typography, App as AntdApp } from 'antd';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import type { Booking } from '../types';
import { formatResourceType, statusColor, resourceName, userName, resourceTypeOf } from '../utils/format';
import '../styles/history.css';

const BookingHistory = () => {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<Booking[]>('/bookings/history');
        setBookings(data);
      } catch {
        message.error('Failed to load booking history');
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = statusFilter ? bookings.filter((b) => b.status === statusFilter) : bookings;

  const columns = [
    ...(isAdmin
      ? [
          {
            title: 'User',
            key: 'user',
            render: (_: unknown, record: Booking) => userName(record.user),
          },
        ]
      : []),
    {
      title: 'Resource',
      key: 'resource',
      render: (_: unknown, record: Booking) => (
        <div>
          <div className="resource-name">{resourceName(record.resource)}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {formatResourceType(resourceTypeOf(record.resource))}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      render: (date: string) => new Date(date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }),
    },
    {
      title: 'Time',
      key: 'time',
      render: (_: unknown, record: Booking) => `${record.startTime} – ${record.endTime}`,
    },
    {
      title: 'Purpose',
      dataIndex: 'purpose',
      key: 'purpose',
      ellipsis: true,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: Booking['status']) => <Tag color={statusColor(status)}>{status.toUpperCase()}</Tag>,
    },
    {
      title: 'Note',
      dataIndex: 'reviewNote',
      key: 'reviewNote',
      ellipsis: true,
      render: (note: string) => note || '—',
    },
  ];

  return (
    <div className="history-page">
      <Row className="page-toolbar">
        <Col xs={24} sm={10} md={6}>
          <Select
            placeholder="Filter by status"
            allowClear
            style={{ width: '100%' }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'completed', label: 'Completed' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </Col>
      </Row>
      <Table rowKey="_id" columns={columns} dataSource={filtered} loading={loading} pagination={{ pageSize: 10 }} scroll={{ x: 800 }} />
    </div>
  );
};

export default BookingHistory;
