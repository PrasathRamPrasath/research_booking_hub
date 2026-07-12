import { useEffect, useRef, useState } from 'react';
import { Card, Input, Button, Typography, Avatar, Row, Col, DatePicker, TimePicker, InputNumber, Tag, App as AntdApp } from 'antd';
import { SendOutlined, RobotOutlined, UserOutlined, CalendarOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import type { AiChatMessage, AiSuggestion, Resource } from '../types';
import { formatResourceType } from '../utils/format';
import BookingModal from '../components/BookingModal';
import '../styles/ai.css';

const { Text, Title } = Typography;
const { RangePicker } = TimePicker;

const AIAssistant = () => {
  const { user } = useAuth();
  const { message: toast } = AntdApp.useApp();
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      role: 'assistant',
      content: `Hi ${user?.name?.split(' ')[0] || ''}! Tell me what you need — e.g. "a lab for 25 people tomorrow afternoon with computers" — and I'll recommend the best available resource.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [date, setDate] = useState<Dayjs | null>(null);
  const [timeRange, setTimeRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [attendees, setAttendees] = useState<number | null>(null);

  const [resources, setResources] = useState<Resource[]>([]);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingResource, setBookingResource] = useState<Resource | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<Resource[]>('/resources').then((res) => setResources(res.data));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMessage: AiChatMessage = { role: 'user', content: input.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSending(true);

    try {
      const { data } = await api.post<{ reply: string; suggestions: AiSuggestion[] }>('/ai/assistant', {
        message: userMessage.content,
        date: date ? date.format('YYYY-MM-DD') : undefined,
        startTime: timeRange ? timeRange[0].format('HH:mm') : undefined,
        endTime: timeRange ? timeRange[1].format('HH:mm') : undefined,
        attendees: attendees || undefined,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply, suggestions: data.suggestions }]);
    } catch {
      toast.error('AI assistant is unavailable right now. Please try again.');
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I ran into an issue processing that request. Please try again.' }]);
    } finally {
      setSending(false);
    }
  };

  const openBookingFor = (suggestion: AiSuggestion) => {
    const full = resources.find((r) => r._id === suggestion._id);
    if (!full) {
      toast.error('This resource is no longer available');
      return;
    }
    setBookingResource(full);
    setBookingModalOpen(true);
  };

  return (
    <div className="ai-page">
      <Card className="ai-filters-card">
        <Title level={5} style={{ marginBottom: 12 }}>Refine your request (optional)</Title>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={8}>
            <DatePicker style={{ width: '100%' }} placeholder="Date" value={date} onChange={setDate} disabledDate={(d) => d.isBefore(dayjs().startOf('day'))} />
          </Col>
          <Col xs={24} sm={10}>
            <RangePicker style={{ width: '100%' }} format="HH:mm" placeholder={['Start', 'End']} value={timeRange} onChange={(v) => setTimeRange(v as [Dayjs, Dayjs] | null)} />
          </Col>
          <Col xs={24} sm={6}>
            <InputNumber style={{ width: '100%' }} min={1} placeholder="Attendees" value={attendees} onChange={setAttendees} />
          </Col>
        </Row>
      </Card>

      <Card className="ai-chat-card" styles={{ body: { display: 'flex', flexDirection: 'column', height: '100%', padding: 0 } }}>
        <div className="ai-chat-messages" ref={scrollRef}>
          {messages.map((msg, idx) => (
            <div key={idx} className={`ai-message ai-message-${msg.role}`}>
              <Avatar
                className="ai-message-avatar"
                icon={msg.role === 'assistant' ? <RobotOutlined /> : <UserOutlined />}
                style={{ backgroundColor: msg.role === 'assistant' ? '#2d2a6e' : '#94a3b8' }}
              />
              <div className="ai-message-bubble">
                <Text>{msg.content}</Text>
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="ai-suggestions">
                    {msg.suggestions.map((s) => (
                      <div key={s._id} className="ai-suggestion-card">
                        <div className="ai-suggestion-info">
                          <Text strong>{s.name}</Text>
                          <div>
                            <Tag color="blue">{formatResourceType(s.type)}</Tag>
                            <Text type="secondary" style={{ fontSize: 12 }}>{s.location} · cap. {s.capacity}</Text>
                          </div>
                        </div>
                        <Button size="small" type="primary" icon={<CalendarOutlined />} onClick={() => openBookingFor(s)}>
                          Book Now
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="ai-chat-input">
          <Input
            size="large"
            placeholder="Describe what you need..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPressEnter={handleSend}
            disabled={sending}
          />
          <Button type="primary" size="large" icon={<SendOutlined />} onClick={handleSend} loading={sending}>
            Send
          </Button>
        </div>
      </Card>

      <BookingModal
        open={bookingModalOpen}
        resources={resources}
        presetResource={bookingResource}
        onClose={() => setBookingModalOpen(false)}
        onCreated={() => toast.success('Booking request submitted')}
      />
    </div>
  );
};

export default AIAssistant;
