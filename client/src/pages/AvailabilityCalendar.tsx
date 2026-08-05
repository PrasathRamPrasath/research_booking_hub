import { useCallback, useEffect, useState } from 'react';
import { Row, Col, Select, Calendar, Badge, Card, List, Typography, Empty, Spin } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import api from '../utils/api';
import { getSocket } from '../utils/socket';
import type { Resource } from '../types';
import { formatResourceType } from '../utils/format';
import '../styles/calendar.css';

const { Text } = Typography;

interface ScheduleEntry {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  status: 'pending' | 'approved';
  purpose: string;
  user: { name: string } | string;
}

const AvailabilityCalendar = () => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [resourceId, setResourceId] = useState<string | undefined>();
  const [panelDate, setPanelDate] = useState<Dayjs>(dayjs());
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadResources = async () => {
      const { data } = await api.get<Resource[]>('/resources');
      setResources(data);
      if (data.length > 0) setResourceId(data[0]._id);
    };
    loadResources();
  }, []);

  const loadSchedule = useCallback(async () => {
    if (!resourceId) return;
    setLoading(true);
    try {
      const { data } = await api.get<ScheduleEntry[]>('/bookings/schedule', {
        params: { resource: resourceId, month: panelDate.format('YYYY-MM') },
      });
      setSchedule(data);
    } finally {
      setLoading(false);
    }
  }, [resourceId, panelDate]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleBookingUpdate = (payload: { resourceId: string }) => {
      if (payload.resourceId === resourceId) {
        loadSchedule();
      }
    };

    socket.on('booking:updated', handleBookingUpdate);
    return () => {
      socket.off('booking:updated', handleBookingUpdate);
    };
  }, [resourceId, loadSchedule]);

  const bookingsForDate = (date: Dayjs) =>
    schedule.filter((entry) => dayjs(entry.date).isSame(date, 'day'));

  const selectedResource = resources.find((r) => r._id === resourceId);
  const dayBookings = bookingsForDate(selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="calendar-page">
      <Row gutter={[16, 16]}>
        <Col xs={24} md={16}>
          <Card
            title="Availability Calendar"
            extra={
              <Select
                style={{ width: 260 }}
                placeholder="Select a resource"
                value={resourceId}
                onChange={setResourceId}
                showSearch
                optionFilterProp="label"
                options={resources.map((r) => ({ value: r._id, label: `${r.name} (${formatResourceType(r.type)})` }))}
              />
            }
          >
            <Spin spinning={loading}>
              <Calendar
                value={selectedDate}
                onSelect={setSelectedDate}
                onPanelChange={setPanelDate}
                locale={{ lang: { fieldDateFormat: 'MMMM D, YYYY' } }}
                cellRender={(current, info) => {
                  if (info.type !== 'date') return null;
                  const dayEntries = bookingsForDate(current);
                  if (dayEntries.length === 0) return null;
                  return (
                    <ul className="calendar-badges">
                      {dayEntries.slice(0, 3).map((entry) => (
                        <li key={entry._id}>
                          <Badge
                            status={entry.status === 'approved' ? 'success' : 'warning'}
                            text={`${entry.startTime}-${entry.endTime}`}
                          />
                        </li>
                      ))}
                      {dayEntries.length > 3 && <li><Text type="secondary">+{dayEntries.length - 3} more</Text></li>}
                    </ul>
                  );
                }}
              />
            </Spin>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card title={selectedDate.format('dddd, MMMM D, YYYY')} className="calendar-day-card">
            {!selectedResource ? (
              <Empty description="Select a resource" />
            ) : dayBookings.length === 0 ? (
              <Empty description="No bookings — fully available" />
            ) : (
              <List
                dataSource={dayBookings}
                renderItem={(entry) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <span>
                          {entry.startTime} – {entry.endTime}{' '}
                          <Badge
                            status={entry.status === 'approved' ? 'success' : 'warning'}
                            text={entry.status}
                          />
                        </span>
                      }
                      description={
                        <>
                          <Text type="secondary">{entry.purpose}</Text>
                          <br />
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Booked by {typeof entry.user === 'object' && entry.user !== null ? entry.user.name : 'a user'}
                          </Text>
                        </>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default AvailabilityCalendar;
