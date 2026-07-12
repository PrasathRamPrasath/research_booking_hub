import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Popconfirm,
  Space,
  Row,
  Col,
  Upload,
  Avatar,
  App as AntdApp,
} from 'antd';
import type { UploadFile } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  UploadOutlined,
  CalendarOutlined,
  PictureOutlined,
} from '@ant-design/icons';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import type { Resource, ResourceType } from '../types';
import { formatResourceType, resourceStatusColor } from '../utils/format';
import BookingModal from '../components/BookingModal';
import '../styles/resources.css';

const { TextArea } = Input;

const RESOURCE_TYPES: ResourceType[] = [
  'classroom',
  'laboratory',
  'seminar_hall',
  'meeting_room',
  'projector',
  'computer',
  'equipment',
  'other',
];

interface ResourceFormValues {
  name: string;
  type: ResourceType;
  location: string;
  capacity: number;
  description: string;
  amenities: string[];
  status: string;
}

const Resources = () => {
  const { user } = useAuth();
  const { message } = AntdApp.useApp();
  const isAdmin = user?.role === 'admin';

  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<ResourceFormValues>();

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingResource, setBookingResource] = useState<Resource | null>(null);

  const fetchResources = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Resource[]>('/resources', {
        params: { search: search || undefined, type: typeFilter },
      });
      setResources(data);
    } catch {
      message.error('Failed to load resources');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter]);

  const openCreateModal = () => {
    setEditingResource(null);
    form.resetFields();
    setFileList([]);
    setModalOpen(true);
  };

  const openEditModal = (resource: Resource) => {
    setEditingResource(resource);
    form.setFieldsValue({
      name: resource.name,
      type: resource.type,
      location: resource.location,
      capacity: resource.capacity,
      description: resource.description,
      amenities: resource.amenities,
      status: resource.status,
    });
    setFileList([]);
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload = new FormData();
      payload.append('name', values.name);
      payload.append('type', values.type);
      payload.append('location', values.location);
      payload.append('capacity', String(values.capacity));
      payload.append('description', values.description || '');
      payload.append('amenities', (values.amenities || []).join(','));
      if (values.status) payload.append('status', values.status);
      if (fileList[0]?.originFileObj) {
        payload.append('image', fileList[0].originFileObj);
      }

      if (editingResource) {
        await api.put(`/resources/${editingResource._id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        message.success('Resource updated');
      } else {
        await api.post('/resources', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        message.success('Resource created');
      }

      setModalOpen(false);
      fetchResources();
    } catch (error) {
      const err = error as { response?: { data?: { message?: string } }; errorFields?: unknown };
      if (err.errorFields) return;
      message.error(err.response?.data?.message || 'Failed to save resource');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/resources/${id}`);
      message.success('Resource removed');
      fetchResources();
    } catch {
      message.error('Failed to delete resource');
    }
  };

  const openBookingModal = (resource: Resource) => {
    setBookingResource(resource);
    setBookingModalOpen(true);
  };

  const filteredResources = resources.filter((r) =>
    search ? r.name.toLowerCase().includes(search.toLowerCase()) || r.location.toLowerCase().includes(search.toLowerCase()) : true
  );

  const columns = [
    {
      title: '',
      dataIndex: 'image',
      key: 'image',
      width: 56,
      render: (image: string) => (
        <Avatar shape="square" size={44} src={image ? `${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:8000'}${image}` : undefined} icon={<PictureOutlined />} />
      ),
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Resource) => (
        <div>
          <div className="resource-name">{name}</div>
          <div className="resource-location">{record.location}</div>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type: ResourceType) => <Tag>{formatResourceType(type)}</Tag>,
    },
    {
      title: 'Capacity',
      dataIndex: 'capacity',
      key: 'capacity',
      width: 100,
    },
    {
      title: 'Amenities',
      dataIndex: 'amenities',
      key: 'amenities',
      render: (amenities: string[]) => (
        <Space size={[4, 4]} wrap>
          {amenities.slice(0, 3).map((a) => (
            <Tag key={a} color="default">{a}</Tag>
          ))}
          {amenities.length > 3 && <Tag>+{amenities.length - 3}</Tag>}
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: Resource['status']) => <Tag color={resourceStatusColor(status)}>{status.toUpperCase()}</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: isAdmin ? 200 : 120,
      render: (_: unknown, record: Resource) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CalendarOutlined />}
            disabled={record.status !== 'available'}
            onClick={() => openBookingModal(record)}
          >
            Book
          </Button>
          {isAdmin && (
            <>
              <Button size="small" icon={<EditOutlined />} onClick={() => openEditModal(record)} />
              <Popconfirm
                title="Delete this resource?"
                description="This cannot be undone."
                onConfirm={() => handleDelete(record._id)}
                okText="Delete"
                okButtonProps={{ danger: true }}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="resources-page">
      <Row gutter={[12, 12]} justify="space-between" align="middle" className="page-toolbar">
        <Col flex="auto">
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12} md={8}>
              <Input
                placeholder="Search by name or location"
                prefix={<SearchOutlined />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                allowClear
              />
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Select
                placeholder="Filter by type"
                allowClear
                style={{ width: '100%' }}
                value={typeFilter}
                onChange={setTypeFilter}
                options={RESOURCE_TYPES.map((t) => ({ value: t, label: formatResourceType(t) }))}
              />
            </Col>
          </Row>
        </Col>
        {isAdmin && (
          <Col>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
              Add Resource
            </Button>
          </Col>
        )}
      </Row>

      <Table
        rowKey="_id"
        columns={columns}
        dataSource={filteredResources}
        loading={loading}
        pagination={{ pageSize: 8 }}
        scroll={{ x: 800 }}
      />

      <Modal
        title={editingResource ? 'Edit Resource' : 'Add Resource'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        okText={editingResource ? 'Save Changes' : 'Create Resource'}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Please enter a name' }]}>
            <Input placeholder="e.g. Seminar Hall A" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="type" label="Type" rules={[{ required: true, message: 'Please select a type' }]}>
                <Select options={RESOURCE_TYPES.map((t) => ({ value: t, label: formatResourceType(t) }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="capacity" label="Capacity" rules={[{ required: true, message: 'Please enter capacity' }]}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="location" label="Location" rules={[{ required: true, message: 'Please enter a location' }]}>
            <Input placeholder="e.g. Block C, 2nd Floor" />
          </Form.Item>
          <Form.Item name="amenities" label="Amenities">
            <Select mode="tags" placeholder="e.g. Projector, Whiteboard, AC" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <TextArea rows={3} />
          </Form.Item>
          {editingResource && (
            <Form.Item name="status" label="Status">
              <Select
                options={[
                  { value: 'available', label: 'Available' },
                  { value: 'maintenance', label: 'Maintenance' },
                  { value: 'inactive', label: 'Inactive' },
                ]}
              />
            </Form.Item>
          )}
          <Form.Item label="Image">
            <Upload
              listType="picture"
              maxCount={1}
              fileList={fileList}
              beforeUpload={() => false}
              onChange={({ fileList: fl }) => setFileList(fl)}
            >
              <Button icon={<UploadOutlined />}>Upload Image</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      <BookingModal
        open={bookingModalOpen}
        resources={resources}
        presetResource={bookingResource}
        onClose={() => setBookingModalOpen(false)}
        onCreated={fetchResources}
      />
    </div>
  );
};

export default Resources;
