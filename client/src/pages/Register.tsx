import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography, Alert, App as AntdApp } from 'antd';
import {
  MailOutlined,
  LockOutlined,
  UserOutlined,
  BankOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  ReadOutlined,
  IdcardOutlined,
} from '@ant-design/icons';
import { Sparkles, CalendarCheck2, Bot, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { RegisterPayload } from '../context/AuthContext';
import type { UserRole } from '../types';
import '../styles/auth.css';

const { Text } = Typography;

interface TabConfig {
  role: UserRole;
  label: string;
  icon: ReactNode;
  accentClass: string;
  alert: { type: 'info' | 'success'; message: string };
  departmentLabel: string;
  departmentPlaceholder: string;
  submitLabel: string;
}

const TABS: TabConfig[] = [
  {
    role: 'student',
    label: 'Student',
    icon: <ReadOutlined />,
    accentClass: 'tab-student',
    alert: { type: 'info', message: 'Fill in your student details below to create your profile.' },
    departmentLabel: 'Department',
    departmentPlaceholder: 'e.g. Computer Science',
    submitLabel: 'Create Student Account',
  },
  {
    role: 'faculty',
    label: 'Faculty',
    icon: <IdcardOutlined />,
    accentClass: 'tab-faculty',
    alert: { type: 'info', message: 'Fill in your faculty details below. Faculty accounts can request and manage bookings for their department.' },
    departmentLabel: 'Department',
    departmentPlaceholder: 'e.g. Mechanical Engineering',
    submitLabel: 'Create Faculty Account',
  },
  {
    role: 'admin',
    label: 'Admin',
    icon: <BankOutlined />,
    accentClass: 'tab-admin',
    alert: { type: 'success', message: "Admin accounts require the institution secret key. Contact your system administrator if you don't have it." },
    departmentLabel: 'Designation',
    departmentPlaceholder: 'e.g. HOD, Lab Admin, IT Administrator',
    submitLabel: 'Create Admin Account',
  },
];

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [loading, setLoading] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('student');
  const [form] = Form.useForm<RegisterPayload>();

  const activeTab = TABS.find((t) => t.role === activeRole)!;

  const handleTabChange = (role: UserRole) => {
    setActiveRole(role);
  };

  const onFinish = async (values: RegisterPayload) => {
    setLoading(true);
    try {
      await register({ ...values, role: activeRole });
      navigate('/');
    } catch (error) {
      const err = error as { response?: { data?: { message?: string } } };
      message.error(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split-page">
      <div className="auth-hero">
        <div className="auth-hero-dots" />
        <div className="auth-hero-content">
          <div className="auth-hero-badge">
            <Sparkles size={14} />
            JOIN THE PLATFORM
          </div>
          <h1 className="auth-hero-title">
            Book campus <span className="auth-hero-highlight">resources</span> without the paperwork
          </h1>
          <p className="auth-hero-subtitle">
            Create your account to check real-time availability, submit booking requests, and let
            our AI assistant recommend the right room, lab, or equipment for you.
          </p>

          <div className="auth-hero-pills">
            <span className="auth-hero-pill"><Building2 size={14} /> Resource Listing</span>
            <span className="auth-hero-pill"><CalendarCheck2 size={14} /> Availability Calendar</span>
            <span className="auth-hero-pill"><Bot size={14} /> AI Booking Assistant</span>
          </div>

          <div className="auth-hero-cards">
            <div className="auth-hero-card">
              <div className="auth-hero-card-icon"><CalendarCheck2 size={18} /></div>
              <div>
                <Text strong className="auth-hero-card-title">Real-time availability</Text>
                <Text className="auth-hero-card-desc">See exactly what's free before you request it.</Text>
              </div>
            </div>
            <div className="auth-hero-card">
              <div className="auth-hero-card-icon"><Bot size={18} /></div>
              <div>
                <Text strong className="auth-hero-card-title">AI-powered recommendations</Text>
                <Text className="auth-hero-card-desc">Get matched to the best resource for your needs.</Text>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-form-inner">
          <div className="role-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.role}
                type="button"
                className={`role-tab ${tab.accentClass} ${activeRole === tab.role ? 'role-tab-active' : ''}`}
                onClick={() => handleTabChange(tab.role)}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          <Alert
            className="role-alert"
            type={activeTab.alert.type}
            showIcon
            title={activeTab.alert.message}
          />

          <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
            <div className="form-section-label">Basic Info</div>
            <Form.Item name="name" rules={[{ required: true, message: 'Please enter your full name' }]}>
              <Input prefix={<UserOutlined />} placeholder="Full name" autoComplete="name" />
            </Form.Item>
            <Form.Item
              name="email"
              rules={[{ required: true, message: 'Please enter your email' }, { type: 'email', message: 'Enter a valid email' }]}
            >
              <Input prefix={<MailOutlined />} placeholder="Email address" autoComplete="email" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, min: 6, message: 'Password must be at least 6 characters' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Password (min 6 chars)" autoComplete="new-password" />
            </Form.Item>

            <div className="form-section-label">{activeTab.label} Details</div>
            <div className="auth-form-row">
              <Form.Item name="department" style={{ flex: 1 }}>
                <Input prefix={<BankOutlined />} placeholder={activeTab.departmentPlaceholder} />
              </Form.Item>
              <Form.Item name="phone" style={{ flex: 1 }}>
                <Input prefix={<PhoneOutlined />} placeholder="Phone (optional)" />
              </Form.Item>
            </div>

            {activeRole === 'admin' && (
              <>
                <div className="form-section-label">Institution Secret Key</div>
                <Form.Item
                  name="adminSecret"
                  rules={[{ required: true, message: 'Admin registration requires the institution secret key' }]}
                >
                  <Input.Password prefix={<SafetyCertificateOutlined />} placeholder="Admin secret key" />
                </Form.Item>
              </>
            )}

            <Form.Item style={{ marginTop: 8 }}>
              <Button type="primary" htmlType="submit" block loading={loading} className={`submit-btn ${activeTab.accentClass}`}>
                {activeTab.submitLabel}
              </Button>
            </Form.Item>
          </Form>

          <div className="auth-footer">
            <Text>Already have an account? <Link to="/login">Sign in here</Link></Text>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
