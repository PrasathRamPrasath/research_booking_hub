import { useEffect, useState } from 'react';
import { Modal, Form, Select, DatePicker, TimePicker, InputNumber, Input, Alert, Tag, Button, App as AntdApp } from 'antd';
import { ThunderboltOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import api from '../utils/api';
import type { Resource } from '../types';
import { formatResourceType } from '../utils/format';

const { TextArea } = Input;
const { RangePicker } = TimePicker;

interface AvailabilitySlot {
  startTime: string;
  endTime: string;
  status: string;
}

interface ConflictSuggestion {
  resource: string;
  resourceName: string;
  date: string;
  startTime: string;
  endTime: string;
}

interface AlternativeResource {
  _id: string;
  name: string;
  type: string;
  location: string;
  capacity: number;
}

interface ConflictInfo {
  message: string;
  suggestion: ConflictSuggestion | null;
  alternativeResources: AlternativeResource[];
}

interface BookingModalProps {
  open: boolean;
  resources: Resource[];
  presetResource?: Resource | null;
  onClose: () => void;
  onCreated: () => void;
}

interface BookingFormValues {
  resource: string;
  date: Dayjs;
  timeRange: [Dayjs, Dayjs];
  purpose: string;
  attendees: number;
}

const BookingModal = ({ open, resources, presetResource, onClose, onCreated }: BookingModalProps) => {
  const [form] = Form.useForm<BookingFormValues>();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);
  const [busySlots, setBusySlots] = useState<AvailabilitySlot[]>([]);
  const [conflictInfo, setConflictInfo] = useState<ConflictInfo | null>(null);

  const selectedResourceId = Form.useWatch('resource', form);
  const selectedDate = Form.useWatch('date', form);

  useEffect(() => {
    if (open) {
      form.resetFields();
      if (presetResource) {
        form.setFieldsValue({ resource: presetResource._id });
      }
      setConflictInfo(null);
    }
  }, [open, presetResource, form]);

  useEffect(() => {
    const loadAvailability = async () => {
      if (!selectedResourceId || !selectedDate) {
        setBusySlots([]);
        return;
      }
      try {
        const { data } = await api.get<AvailabilitySlot[]>('/bookings/availability', {
          params: { resource: selectedResourceId, date: selectedDate.format('YYYY-MM-DD') },
        });
        setBusySlots(data);
      } catch {
        setBusySlots([]);
      }
    };
    loadAvailability();
  }, [selectedResourceId, selectedDate]);

  const selectedResource = resources.find((r) => r._id === selectedResourceId);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      setConflictInfo(null);

      await api.post('/bookings', {
        resource: values.resource,
        date: values.date.format('YYYY-MM-DD'),
        startTime: values.timeRange[0].format('HH:mm'),
        endTime: values.timeRange[1].format('HH:mm'),
        purpose: values.purpose,
        attendees: values.attendees || 1,
      });

      message.success('Booking request submitted for approval');
      onCreated();
      onClose();
    } catch (error) {
      const err = error as {
        response?: {
          status?: number;
          data?: { message?: string; suggestion?: ConflictSuggestion | null; alternativeResources?: AlternativeResource[] };
        };
        errorFields?: unknown;
      };
      if (err.errorFields) return;
      if (err.response?.status === 409) {
        setConflictInfo({
          message: err.response.data?.message || 'This slot conflicts with an existing booking',
          suggestion: err.response.data?.suggestion || null,
          alternativeResources: err.response.data?.alternativeResources || [],
        });
      } else {
        message.error(err.response?.data?.message || 'Failed to submit booking request');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applySuggestedSlot = (suggestion: ConflictSuggestion) => {
    form.setFieldsValue({
      date: dayjs(suggestion.date),
      timeRange: [dayjs(suggestion.startTime, 'HH:mm'), dayjs(suggestion.endTime, 'HH:mm')],
    });
    setConflictInfo(null);
  };

  const applyAlternativeResource = (resource: AlternativeResource) => {
    form.setFieldsValue({ resource: resource._id });
    setConflictInfo(null);
  };

  return (
    <Modal
      title="New Booking Request"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={submitting}
      okText="Submit Request"
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="resource" label="Resource" rules={[{ required: true, message: 'Please select a resource' }]}>
          <Select
            placeholder="Select a resource"
            disabled={!!presetResource}
            showSearch
            optionFilterProp="label"
            options={resources
              .filter((r) => r.status === 'available')
              .map((r) => ({
                value: r._id,
                label: `${r.name} — ${formatResourceType(r.type)} (cap. ${r.capacity})`,
              }))}
          />
        </Form.Item>

        {selectedResource && (
          <div className="booking-resource-hint">
            <Tag color="blue">{formatResourceType(selectedResource.type)}</Tag>
            <span>{selectedResource.location}</span>
            <span>· capacity {selectedResource.capacity}</span>
          </div>
        )}

        <Form.Item name="date" label="Date" rules={[{ required: true, message: 'Please select a date' }]}>
          <DatePicker style={{ width: '100%' }} disabledDate={(d) => d.isBefore(dayjs().startOf('day'))} />
        </Form.Item>

        <Form.Item name="timeRange" label="Time" rules={[{ required: true, message: 'Please select a time range' }]}>
          <RangePicker format="HH:mm" style={{ width: '100%' }} />
        </Form.Item>

        {busySlots.length > 0 && (
          <div className="busy-slots">
            <span className="busy-slots-label">Already booked on this date:</span>
            {busySlots.map((slot, idx) => (
              <Tag key={idx} color={slot.status === 'approved' ? 'red' : 'gold'}>
                {slot.startTime}–{slot.endTime}
              </Tag>
            ))}
          </div>
        )}

        <Form.Item name="attendees" label="Attendees" rules={[{ required: true, message: 'Please enter number of attendees' }]}>
          <InputNumber min={1} max={selectedResource?.capacity} style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item name="purpose" label="Purpose" rules={[{ required: true, message: 'Please describe the purpose of booking' }]}>
          <TextArea rows={3} placeholder="e.g. Weekly lab session for CS301" />
        </Form.Item>

        {conflictInfo && (
          <div className="conflict-panel">
            <Alert type="error" showIcon title={conflictInfo.message} style={{ marginBottom: 12 }} />

            {conflictInfo.suggestion && (
              <div className="conflict-suggestion-row">
                <span className="conflict-suggestion-label">Next free slot on this resource:</span>
                <Button
                  size="small"
                  icon={<ThunderboltOutlined />}
                  onClick={() => applySuggestedSlot(conflictInfo.suggestion!)}
                >
                  {dayjs(conflictInfo.suggestion.date).format('MMM D')} · {conflictInfo.suggestion.startTime}–{conflictInfo.suggestion.endTime}
                </Button>
              </div>
            )}

            {conflictInfo.alternativeResources.length > 0 && (
              <div className="conflict-suggestion-row">
                <span className="conflict-suggestion-label">Or try a different resource (same time):</span>
                <div className="conflict-alt-list">
                  {conflictInfo.alternativeResources.map((alt) => (
                    <Tag
                      key={alt._id}
                      color="blue"
                      className="conflict-alt-tag"
                      onClick={() => applyAlternativeResource(alt)}
                    >
                      {alt.name} (cap. {alt.capacity})
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Form>
    </Modal>
  );
};

export default BookingModal;
