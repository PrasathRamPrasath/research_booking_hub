import { useEffect, useState } from 'react';
import { Table, Button, Tag, Popconfirm, Space, Modal, Input, Typography, App as AntdApp } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import type { Booking } from '../types';
import { formatResourceType, resourceName, userName, resourceTypeOf, userRoleOf } from '../utils/format';
import '../styles/approvals.css';

const { TextArea } = Input;

const Approvals = () => {
  const { message, notification: toast } = AntdApp.useApp();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPending = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Booking[]>('/bookings/pending');
      setBookings(data);
    } catch {
      message.error('Failed to load pending requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();

    const socket = getSocket();
    if (!socket) return;

    const handleNewBooking = (incoming: Booking) => {
      setBookings((prev) => (prev.some((b) => b._id === incoming._id) ? prev : [...prev, incoming]));
      toast.info({
        title: 'New booking request',
        description: `${userName(incoming.user)} requested ${resourceName(incoming.resource)}`,
        placement: 'topRight',
        duration: 5,
      });
    };

    socket.on('booking:new', handleNewBooking);
    return () => {
      socket.off('booking:new', handleNewBooking);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApprove = async (id: string) => {
    try {
      await api.put(`/bookings/${id}/approve`);
      message.success('Booking approved');
      fetchPending();
    } catch (error) {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || 'Failed to approve booking');
    }
  };

  const openReject = (booking: Booking) => {
    setRejectTarget(booking);
    setReviewNote('');
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      await api.put(`/bookings/${rejectTarget._id}/reject`, { reviewNote });
      message.success('Booking rejected');
      setRejectTarget(null);
      fetchPending();
    } catch {
      message.error('Failed to reject booking');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Requester',
      key: 'user',
      render: (_: unknown, record: Booking) => (
        <div>
          <div className="resource-name">{userName(record.user)}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {userRoleOf(record.user)}
          </Typography.Text>
        </div>
      ),
    },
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
      title: 'Actions',
      key: 'actions',
      width: 200,
      render: (_: unknown, record: Booking) => (
        <Space>
          <Popconfirm title="Approve this booking?" onConfirm={() => handleApprove(record._id)} okText="Approve">
            <Button size="small" type="primary" icon={<CheckOutlined />}>Approve</Button>
          </Popconfirm>
          <Button size="small" danger icon={<CloseOutlined />} onClick={() => openReject(record)}>Reject</Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="approvals-page">
      <div className="approvals-summary">
        <Tag color="gold">{bookings.length} pending request{bookings.length === 1 ? '' : 's'}</Tag>
      </div>

      <Table rowKey="_id" columns={columns} dataSource={bookings} loading={loading} pagination={{ pageSize: 8 }} scroll={{ x: 900 }} />

      <Modal
        title="Reject Booking Request"
        open={!!rejectTarget}
        onCancel={() => setRejectTarget(null)}
        onOk={handleReject}
        okText="Reject Request"
        okButtonProps={{ danger: true, loading: submitting }}
      >
        <p>Provide a reason for rejecting this booking request (optional but recommended).</p>
        <TextArea rows={3} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="e.g. Resource reserved for maintenance that day" />
      </Modal>
    </div>
  );
};

export default Approvals;
