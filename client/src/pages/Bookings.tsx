import { useEffect, useState } from 'react';
import { Table, Button, Tag, Popconfirm, Typography, App as AntdApp } from 'antd';
import { PlusOutlined, StopOutlined } from '@ant-design/icons';
import api from '../utils/api';
import type { Booking, Resource } from '../types';
import { formatResourceType, statusColor, resourceName, resourceTypeOf } from '../utils/format';
import BookingModal from '../components/BookingModal';
import '../styles/bookings.css';

const Bookings = () => {
  const { message } = AntdApp.useApp();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bookingsRes, resourcesRes] = await Promise.all([
        api.get<Booking[]>('/bookings/mine'),
        api.get<Resource[]>('/resources'),
      ]);
      setBookings(bookingsRes.data);
      setResources(resourcesRes.data);
    } catch {
      message.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancel = async (id: string) => {
    try {
      await api.put(`/bookings/${id}/cancel`);
      message.success('Booking cancelled');
      fetchData();
    } catch (error) {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || 'Failed to cancel booking');
    }
  };

  const activeBookings = bookings.filter((b) => ['pending', 'approved'].includes(b.status));

  const columns = [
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
      title: 'Attendees',
      dataIndex: 'attendees',
      key: 'attendees',
      width: 100,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: Booking['status']) => <Tag color={statusColor(status)}>{status.toUpperCase()}</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: unknown, record: Booking) =>
        ['pending', 'approved'].includes(record.status) ? (
          <Popconfirm title="Cancel this booking?" onConfirm={() => handleCancel(record._id)} okText="Yes, cancel" okButtonProps={{ danger: true }}>
            <Button size="small" danger icon={<StopOutlined />}>Cancel</Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div className="bookings-page">
      <div className="page-toolbar-single">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          New Booking Request
        </Button>
      </div>

      <Table rowKey="_id" columns={columns} dataSource={activeBookings} loading={loading} pagination={{ pageSize: 8 }} scroll={{ x: 800 }} />

      <BookingModal
        open={modalOpen}
        resources={resources}
        presetResource={null}
        onClose={() => setModalOpen(false)}
        onCreated={fetchData}
      />
    </div>
  );
};

export default Bookings;
