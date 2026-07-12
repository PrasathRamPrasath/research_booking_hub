import { useEffect, useState } from 'react';
import { Table, Input, Select, Row, Col, Tag, Avatar, Typography, App as AntdApp } from 'antd';
import { SearchOutlined, UserOutlined } from '@ant-design/icons';
import api from '../utils/api';
import type { User, UserRole } from '../types';
import '../styles/directory.css';

const roleColor: Record<UserRole, string> = {
  student: 'blue',
  faculty: 'cyan',
  admin: 'green',
};

const Directory = () => {
  const { message } = AntdApp.useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | undefined>();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<User[]>('/users');
        setUsers(data);
      } catch {
        message.error('Failed to load user directory');
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = users.filter((u) => {
    const matchesSearch = search
      ? u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())
      : true;
    const matchesRole = roleFilter ? u.role === roleFilter : true;
    return matchesSearch && matchesRole;
  });

  const columns = [
    {
      title: 'Name',
      key: 'name',
      render: (_: unknown, record: User) => (
        <div className="directory-name-cell">
          <Avatar icon={<UserOutlined />} size={32} />
          <div>
            <div className="resource-name">{record.name}</div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{record.email}</Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: UserRole) => <Tag color={roleColor[role]}>{role.toUpperCase()}</Tag>,
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: (department: string) => department || '—',
    },
    {
      title: 'Phone',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone: string) => phone || '—',
    },
  ];

  return (
    <div className="directory-page">
      <Row gutter={[12, 12]} className="page-toolbar">
        <Col xs={24} sm={12} md={8}>
          <Input
            placeholder="Search by name or email"
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
          />
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Select
            placeholder="Filter by role"
            allowClear
            style={{ width: '100%' }}
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: 'student', label: 'Student' },
              { value: 'faculty', label: 'Faculty' },
              { value: 'admin', label: 'Admin' },
            ]}
          />
        </Col>
      </Row>

      <Table rowKey="_id" columns={columns} dataSource={filtered} loading={loading} pagination={{ pageSize: 10 }} scroll={{ x: 700 }} />
    </div>
  );
};

export default Directory;
