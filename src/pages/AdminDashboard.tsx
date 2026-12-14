import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { usePayment } from '../contexts/PaymentContext';
import {
  Users,
  Home,
  DollarSign,
  Settings,
  Shield,
  CheckCircle,
  XCircle,
  Eye,
  Trash2,
  Plus,
  BarChart3,
  MessageSquare,
  LogOut,
  LayoutDashboard,
  FileText,
  Filter,
  Edit,
  Bell,
  Activity
} from 'lucide-react';
import PropertyForm from '../components/PropertyForm';
import AnnouncementManager from '../components/AnnouncementManager';
import type { Property } from '../contexts/PropertyContext';
import { useNotification, Notification } from '../contexts/NotificationContext';
import toast from 'react-hot-toast';
import { requireSupabase, supabase } from '../lib/supabase';

type ManagedUserRole = 'buyer' | 'seller' | 'agent' | 'landlord' | 'admin';

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: ManagedUserRole;
  status: 'active' | 'invited' | 'suspended';
}

interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  user: string;
  status: 'open' | 'in_progress' | 'resolved';
  date: string;
}

const AdminDashboard: React.FC = () => {
  const { user, activityLogs, logout, deleteAccount } = useAuth();
  const { properties, deleteProperty, getProperty, updateProperty } = useProperty();
  const { getAllTransactions } = usePayment();
  const { addNotification } = useNotification();
  const [activeTab, setActiveTab] = useState('overview');
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [propertyFilter, setPropertyFilter] = useState<string>('all');
  const [transactionFilter, setTransactionFilter] = useState<string>('all');
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');

  // Notification form state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifType, setNotifType] = useState<Notification['type']>('system');
  const [notifRole, setNotifRole] = useState<'all' | 'admin' | 'user'>('all');
  const [notifStatus, setNotifStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  useEffect(() => {
    if (!supabase || user?.role !== 'admin') return undefined;
    let active = true;
    const loadManagedData = async () => {
      const client = requireSupabase();
      const { data: users, error: usersError } = await client
        .from('profiles')
        .select('id,email,full_name,role,account_status,is_verified')
        .order('created_at', { ascending: false });
      if (usersError) {
        console.error('Could not load admin user records', usersError.message);
      } else if (active) {
        setManagedUsers((users || []).map((managedUser) => ({
          id: managedUser.id,
          name: managedUser.full_name || managedUser.email,
          email: managedUser.email,
          role: managedUser.role as ManagedUserRole,
          status: !managedUser.is_verified ? 'invited' : managedUser.account_status,
        })));
      }

      const { data: tickets, error: ticketsError } = await client
        .from('support_tickets')
        .select('id,user_id,subject,message,status,created_at')
        .order('created_at', { ascending: false });
      if (ticketsError) {
        console.error('Could not load support tickets', ticketsError.message);
      } else if (active) {
        const userIds = Array.from(new Set((tickets || []).map((ticket) => ticket.user_id)));
        const { data: ticketUsers, error: ticketUsersError } = userIds.length
          ? await client.from('profiles').select('id,email').in('id', userIds)
          : { data: [], error: null };
        if (ticketUsersError) {
          console.error('Could not load support ticket contacts', ticketUsersError.message);
        } else {
          const emails = new Map((ticketUsers || []).map((ticketUser) => [ticketUser.id, ticketUser.email]));
          setSupportTickets((tickets || []).map((ticket) => ({
            id: ticket.id,
            subject: ticket.subject,
            message: ticket.message,
            user: emails.get(ticket.user_id) || 'Deleted account',
            status: ticket.status,
            date: ticket.created_at,
          })));
        }
      }
    };

    void loadManagedData();
    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  const navigate = useNavigate();
  const allTransactions = getAllTransactions();

  const userSessions = React.useMemo(() => {
    const sessions = new Map<string, { name: string; email: string; role: string; lastLogin: string | null; lastLogout: string | null }>();

    managedUsers.forEach(u => {
      sessions.set(u.email, { name: u.name, email: u.email, role: u.role, lastLogin: null, lastLogout: null });
    });

    // Activity logs are prepended (newest first). First time we see an event type, it's the latest one!
    activityLogs.forEach(log => {
      if (!sessions.has(log.userEmail)) {
        sessions.set(log.userEmail, {
          name: log.userName,
          email: log.userEmail,
          role: log.userRole,
          lastLogin: null,
          lastLogout: null
        });
      }

      const s = sessions.get(log.userEmail)!;
      if (!s.lastLogin && (log.action === 'login' || log.action === 'register')) {
        s.lastLogin = log.timestamp;
      }
      if (!s.lastLogout && log.action === 'logout') {
        s.lastLogout = log.timestamp;
      }
    });

    return Array.from(sessions.values());
  }, [activityLogs, managedUsers]);

  const stats = {
    totalUsers: managedUsers.length,
    totalProperties: properties.length,
    totalTransactions: allTransactions.length,
    totalRevenueNgn: allTransactions.reduce((sum, t) => sum + (t.status === 'completed' ? t.amount.ngn : 0), 0),
    pendingApprovals: properties.filter(p => p.approvalStatus === 'pending').length,
    activeListings: properties.filter(p => p.status === 'for-sale' || p.status === 'for-rent').length,
    houses: properties.filter(p => p.type === 'house').length,
    apartments: properties.filter(p => p.type === 'apartment').length,
    land: properties.filter(p => p.type === 'land').length,
    commercial: properties.filter(p => p.type === 'commercial').length,
  };

  const filteredProperties = propertyFilter === 'all'
    ? properties
    : properties.filter(p => p.type === propertyFilter);

  const filteredTransactions = transactionFilter === 'all'
    ? allTransactions
    : allTransactions.filter(t => t.status === transactionFilter);

  const revenueByMonth = React.useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const total = allTransactions
        .filter((transaction) => {
          const created = new Date(transaction.createdAt);
          return transaction.status === 'completed'
            && created.getFullYear() === monthDate.getFullYear()
            && created.getMonth() === monthDate.getMonth();
        })
        .reduce((sum, transaction) => sum + transaction.amount.ngn, 0);
      return { label: monthDate.toLocaleDateString(undefined, { month: 'short' }), total };
    });
  }, [allTransactions]);
  const userGrowthByMonth = React.useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const total = activityLogs.filter((log) => {
        const created = new Date(log.timestamp);
        return log.action === 'register'
          && created.getFullYear() === monthDate.getFullYear()
          && created.getMonth() === monthDate.getMonth();
      }).length;
      return { label: monthDate.toLocaleDateString(undefined, { month: 'short' }), total };
    });
  }, [activityLogs]);

  const downloadCsv = (filename: string, rows: string[][]) => {
    const content = rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportProperties = () => {
    downloadCsv('habixa-properties.csv', [
      ['ID', 'Title', 'Type', 'Listing', 'Approval', 'Availability', 'City', 'Price NGN', 'Deposit NGN', 'Owner'],
      ...properties.map((property) => [
        property.id,
        property.title,
        property.type,
        property.status,
        property.approvalStatus || 'approved',
        property.availabilityStatus,
        property.location.city,
        String(property.price.ngn),
        String(property.paymentAmountNgn || ''),
        property.owner.name,
      ]),
    ]);
  };

  const exportTransactions = (months: number, label: string) => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    const rows = allTransactions
      .filter((transaction) => new Date(transaction.createdAt) >= cutoff)
      .map((transaction) => [
        transaction.id,
        transaction.reference,
        transaction.propertyId || '',
        String(transaction.amount.ngn),
        transaction.status,
        transaction.createdAt,
      ]);
    downloadCsv(`habixa-${label}-transactions.csv`, [
      ['ID', 'Paystack Reference', 'Property ID', 'Amount NGN', 'Status', 'Created At'],
      ...rows,
    ]);
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'Properties', icon: Home },
    { id: 'announcements', label: 'News & Updates', icon: FileText },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: DollarSign },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'support', label: 'Support', icon: MessageSquare },
    { id: 'activity', label: 'Activity Logs', icon: Activity },
    { id: 'notifications', label: 'Broadcast', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handlePropertyAction = (propertyId: string, action: 'approve' | 'reject' | 'delete') => {
    const operation = action === 'delete'
      ? deleteProperty(propertyId)
      : updateProperty(propertyId, { approvalStatus: action === 'approve' ? 'approved' : 'rejected' });
    void operation.then(() => {
      toast.success(action === 'delete' ? 'Property deleted.' : `Property ${action === 'approve' ? 'approved' : 'rejected'}.`);
    }).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : 'Could not update the property.');
    });
  };

  const updateUserRole = async (userId: string, role: ManagedUserRole) => {
    const { error } = await requireSupabase()
      .from('profiles')
      .update({ role })
      .eq('id', userId);
    if (error) {
      toast.error(`Could not update the user role: ${error.message}`);
      return;
    }
    setManagedUsers(prev => prev.map(u => (u.id === userId ? { ...u, role } : u)));
  };

  const deleteUser = async (userId: string) => {
    if (window.confirm('Are you sure you want to delete this user account?')) {
      try {
        await deleteAccount(userId);
        setManagedUsers(prev => prev.filter(u => u.id !== userId));
        toast.success('User account deleted.');
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not delete the user account.');
      }
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-warm-ivory flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          <Shield className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-deep-emerald mb-4">Access Denied</h2>
          <p className="text-slate-400 mb-6">You don&apos;t have permission to access this page. Sign in with an admin account.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/admin/login"
              className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-dark-green font-medium text-center"
            >
              Admin Sign In
            </Link>
          </div>
          <p className="mt-6 text-sm text-slate-500">
            Regular user?{' '}
            <Link to="/login" className="text-primary hover:text-deep-emerald">User Login</Link>
          </p>
        </div>
      </div>
    );
  }

  const toggleUserStatus = async (userId: string) => {
    const target = managedUsers.find((managedUser) => managedUser.id === userId);
    if (!target) return;
    if (target.status === 'invited') {
      toast.error('This administrator must accept the invitation before account controls are available.');
      return;
    }
    const nextStatus = target.status === 'suspended' ? 'active' : 'suspended';
    const { error } = await requireSupabase()
      .from('profiles')
      .update({ account_status: nextStatus })
      .eq('id', userId);
    if (error) {
      toast.error(`Could not update account status: ${error.message}`);
      return;
    }
    setManagedUsers(prev => prev.map(u =>
      u.id === userId ? { ...u, status: nextStatus } : u
    ));
  };

  const updateSupportTicket = async (ticketId: string, status: SupportTicket['status']) => {
    const { error } = await requireSupabase()
      .from('support_tickets')
      .update({ status })
      .eq('id', ticketId);
    if (error) {
      toast.error(`Could not update the support request: ${error.message}`);
      return;
    }
    setSupportTickets((previous) => previous.map((ticket) => ticket.id === ticketId ? { ...ticket, status } : ticket));
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const { error } = await requireSupabase().functions.invoke('admin-invite-user', {
      body: { email: inviteEmail.trim(), name: inviteName.trim() },
    });
    if (error) {
      toast.error(`Could not invite administrator: ${error.message}`);
      return;
    }
    toast.success('Administrator invitation sent.');
    setInviteEmail('');
    setInviteName('');
    const { data, error: loadError } = await requireSupabase()
      .from('profiles')
      .select('id,email,full_name,role,account_status,is_verified')
      .order('created_at', { ascending: false });
    if (loadError) toast.error(`Invitation succeeded, but the user list could not refresh: ${loadError.message}`);
    else setManagedUsers((data || []).map((managedUser) => ({
      id: managedUser.id,
      name: managedUser.full_name || managedUser.email,
      email: managedUser.email,
      role: managedUser.role as ManagedUserRole,
      status: !managedUser.is_verified ? 'invited' : managedUser.account_status,
    })));
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not sign out.');
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;

    try {
      await addNotification({
        title: notifTitle,
        message: notifMessage,
        type: notifType,
        targetRole: notifRole
      });
      setNotifStatus('success');
      setNotifTitle('');
      setNotifMessage('');
      setTimeout(() => setNotifStatus('idle'), 3000);
    } catch (error) {
      console.error('Notification broadcast failed', error);
      setNotifStatus('error');
      setTimeout(() => setNotifStatus('idle'), 3000);
    }
  };

  return (
    <div className="admin-dashboard min-h-screen w-full overflow-x-hidden bg-warm-ivory flex">
      {/* Sidebar - Admin-specific dark layout */}
      <aside className="w-16 shrink-0 bg-deep-emerald border-r border-light-border flex flex-col md:w-64">
        <div className="p-3 border-b border-slate-700 md:p-6">
          <div className="flex items-center justify-center space-x-2 md:justify-start">
            <Shield className="h-8 w-8 text-soft-gold" />
            <span className="hidden text-xl font-bold text-white md:inline">Admin Panel</span>
          </div>
          <p className="mt-1 hidden text-xs text-slate-400 md:block">Habixa Properties</p>
        </div>

        <div className="px-2 py-3 md:px-4">
          <button
            onClick={() => { setEditingProperty(null); setActiveTab('add-property'); }}
            title="Add Property"
            aria-label="Add Property"
            className="w-full flex items-center justify-center px-2 py-2.5 bg-primary hover:bg-dark-green text-white rounded-lg text-sm font-medium md:px-4"
          >
            <Plus className="h-5 w-5 md:mr-2" />
            <span className="hidden md:inline">Add Property</span>
          </button>
        </div>
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto md:p-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                title={tab.label}
                aria-label={tab.label}
                className={`w-full flex items-center justify-center px-2 py-3 rounded-lg text-sm font-medium transition-colors md:justify-start md:px-4 ${
                  activeTab === tab.id
                    ? 'bg-primary text-white'
                    : 'text-slate-400 hover:bg-slate-700 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 md:mr-3" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2 border-t border-slate-700 md:p-4">
          <div className="flex items-center justify-center px-1 py-2 mb-3 md:justify-start md:px-4">
            <div className="w-8 h-8 bg-navy rounded-full flex items-center justify-center text-white text-sm font-bold">
              {user.name?.charAt(0) || 'A'}
            </div>
            <div className="hidden ml-3 min-w-0 md:block">
              <p className="text-sm font-medium text-white truncate">{user.name}</p>
              <p className="text-xs text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <Link
            to="/"
            title="View Site"
            aria-label="View Site"
            className="flex items-center justify-center px-2 py-2 text-slate-400 hover:text-white text-sm md:justify-start md:px-4"
          >
            <LayoutDashboard className="h-4 w-4 md:mr-2" />
            <span className="hidden md:inline">View Site</span>
          </Link>
          <button
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="w-full flex items-center justify-center px-2 py-2 text-soft-gold hover:text-white text-sm md:justify-start md:px-4"
          >
            <LogOut className="h-4 w-4 md:mr-2" />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1 overflow-auto">
        <div className="p-4 sm:p-6 lg:p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white">
              {tabs.find(t => t.id === activeTab)?.label || 'Admin Dashboard'}
            </h1>
            <p className="text-slate-400 mt-1">
              {activeTab === 'overview' && 'Platform overview and key metrics'}
              {activeTab === 'add-property' && (editingProperty ? 'Edit property details' : 'Add a new property listing')}
              {activeTab === 'properties' && 'Manage all property listings'}
              {activeTab === 'announcements' && 'Create, edit, and publish News & Updates'}
              {activeTab === 'users' && 'User accounts and roles'}
              {activeTab === 'activity' && 'Real-time user logins, signups, and logouts'}
              {activeTab === 'transactions' && 'Payment and transaction history'}
              {activeTab === 'reports' && 'Analytics and reports'}
              {activeTab === 'support' && 'Support tickets and feedback'}
              {activeTab === 'settings' && 'Platform configuration'}
            </p>
          </div>

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                  <Users className="h-8 w-8 text-gold mb-3" />
                  <p className="text-slate-400 text-sm">Total Users</p>
                  <p className="text-2xl font-bold text-white mt-1">{stats.totalUsers.toLocaleString()}</p>
                </div>
                <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                  <Home className="h-8 w-8 text-emerald-400 mb-3" />
                  <p className="text-slate-400 text-sm">Properties</p>
                  <p className="text-2xl font-bold text-white mt-1">{stats.totalProperties}</p>
                </div>
                <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                  <DollarSign className="h-8 w-8 text-amber-400 mb-3" />
                  <p className="text-slate-400 text-sm">Revenue</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    ₦{stats.totalRevenueNgn.toLocaleString()}
                  </p>
                </div>
                <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                  <CheckCircle className="h-8 w-8 text-lime-400 mb-3" />
                  <p className="text-slate-400 text-sm">Active Listings</p>
                  <p className="text-2xl font-bold text-white mt-1">{stats.activeListings}</p>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                {/* Property by type */}
<div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-white">Properties by Type</h3>
                      <button
                        onClick={() => { setEditingProperty(null); setActiveTab('add-property'); }}
                        className="text-sm text-gold hover:text-gold flex items-center"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Add Property
                      </button>
                    </div>
                  <div className="space-y-3">
                    {[
                      { label: 'Houses', count: stats.houses, color: 'bg-gold/100' },
                      { label: 'Apartments', count: stats.apartments, color: 'bg-emerald-500' },
                      { label: 'Land', count: stats.land, color: 'bg-amber-500' },
                      { label: 'Commercial', count: stats.commercial, color: 'bg-lime-500' },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-slate-300">{item.label}</span>
                          <span className="text-white font-medium">{item.count}</span>
                        </div>
                        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${item.color} rounded-full`}
                            style={{ width: `${stats.totalProperties ? (item.count / stats.totalProperties) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent activity & system health */}
                <div className="space-y-6">
                  <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
                    <div className="space-y-3">
                      {activityLogs.slice(0, 3).map((log) => {
                        const activityText = log.action === 'login'
                          ? `${log.userName} signed in`
                          : log.action === 'register'
                            ? `${log.userName} registered`
                            : `${log.userName} signed out`;
                        return (
                          <div key={log.id} className="flex items-center space-x-3 p-3 rounded-lg bg-slate-700/50">
                            <div className="rounded-lg bg-gold/20 p-2"><Activity className="h-4 w-4 text-gold" /></div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-white">{activityText}</p>
                              <p className="text-xs text-slate-400">{new Date(log.timestamp).toLocaleString()}</p>
                            </div>
                          </div>
                        );
                      })}
                      {activityLogs.length === 0 && <p className="text-sm text-slate-400">No account activity recorded.</p>}
                    </div>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => { setEditingProperty(null); setActiveTab('add-property'); }}
                        className="flex items-center p-3 rounded-lg bg-slate-700/50 hover:bg-gold/20 border border-slate-600 hover:border-gold/50 text-left transition-colors"
                      >
                        <Plus className="h-5 w-5 text-gold mr-2" />
                        <span className="text-sm text-white">Add Property</span>
                      </button>
                      <button
                        onClick={() => setActiveTab('properties')}
                        className="flex items-center p-3 rounded-lg bg-slate-700/50 hover:bg-slate-600 border border-slate-600 text-left transition-colors"
                      >
                        <Home className="h-5 w-5 text-slate-400 mr-2" />
                        <span className="text-sm text-white">Manage Properties</span>
                      </button>
                      <button
                        onClick={() => setActiveTab('users')}
                        className="flex items-center p-3 rounded-lg bg-slate-700/50 hover:bg-slate-600 border border-slate-600 text-left transition-colors"
                      >
                        <Users className="h-5 w-5 text-slate-400 mr-2" />
                        <span className="text-sm text-white">Manage Users</span>
                      </button>
                      <Link
                        to="/properties/map"
                        className="flex items-center p-3 rounded-lg bg-slate-700/50 hover:bg-slate-600 border border-slate-600 text-left transition-colors"
                      >
                        <LayoutDashboard className="h-5 w-5 text-slate-400 mr-2" />
                        <span className="text-sm text-white">View Map</span>
                      </Link>
                    </div>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                    <h3 className="text-lg font-semibold text-white mb-4">System Health</h3>
                    <div className="space-y-3">
                      {[
                        {
                          label: 'Supabase',
                          status: supabase ? 'Configured' : 'Not configured',
                          ok: Boolean(supabase),
                        },
                        {
                          label: 'Paystack',
                          status: supabase ? 'Edge function required' : 'Unavailable',
                          ok: false,
                        },
                        {
                          label: 'Email verification',
                          status: supabase ? 'Supabase Auth settings' : 'Unavailable',
                          ok: false,
                        },
                      ].map((s) => (
                        <div key={s.label} className="flex justify-between items-center">
                          <span className="text-slate-300">{s.label}</span>
                          <div className="flex items-center">
                            <div className={`w-2 h-2 rounded-full mr-2 ${s.ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                            <span className={`text-sm font-medium ${s.ok ? 'text-emerald-400' : 'text-amber-400'}`}>{s.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Add Property Tab */}
          {activeTab === 'add-property' && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-white">
                    {editingProperty ? 'Edit Property' : 'Add New Property'}
                  </h3>
                  {editingProperty && (
                    <button
                      onClick={() => { setEditingProperty(null); setActiveTab('properties'); }}
                      className="text-sm text-slate-400 hover:text-white"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <div className="bg-white rounded-lg p-6 max-h-[70vh] overflow-y-auto">
                  <PropertyForm
                    editProperty={editingProperty || undefined}
                    onClose={() => { setEditingProperty(null); setActiveTab('properties'); }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* News & Updates Tab */}
          {activeTab === 'announcements' && (
            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
              <AnnouncementManager />
            </div>
          )}

          {/* Properties Tab */}
          {activeTab === 'properties' && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="p-6 border-b border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Filter className="h-5 w-5 text-slate-400" />
                  <select
                    value={propertyFilter}
                    onChange={(e) => setPropertyFilter(e.target.value)}
                    className="bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2 text-sm"
                  >
                    <option value="all">All Types</option>
                    <option value="house">Houses</option>
                    <option value="apartment">Apartments</option>
                    <option value="land">Land</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setEditingProperty(null); setActiveTab('add-property'); }}
                    className="inline-flex items-center px-4 py-2 bg-primary text-white rounded-lg hover:bg-dark-green text-sm font-medium"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Property
                  </button>
                  <button onClick={exportProperties} className="inline-flex items-center px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 text-sm font-medium">
                    Export
                  </button>
                </div>
              </div>
              <div className="hidden overflow-x-auto xl:block">
                <table className="min-w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Property</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Type</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Owner</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Price</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {filteredProperties.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-700/30">
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <img src={p.images[0]} alt="" className="w-12 h-12 object-cover rounded-lg mr-3" />
                            <div>
                              <p className="text-sm font-medium text-white">{p.title}</p>
                              <p className="text-xs text-slate-400">{p.location.city}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-300 capitalize">{p.type}</td>
                        <td className="px-6 py-4 text-sm text-slate-300">{p.owner.name}</td>
                        <td className="px-6 py-4 text-sm font-medium text-white">
                          ${p.price.usd.toLocaleString()}
                          <span className="text-xs text-slate-400 font-normal block mt-1">₦{p.price.ngn.toLocaleString()}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 text-xs rounded-full ${p.status === 'for-sale' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-primary/20 text-deep-emerald'}`}>
                            {p.status === 'for-sale' ? 'Sale' : 'Rent'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1">
                            <Link to={`/property/${p.id}`} className="p-2 text-slate-400 hover:text-white rounded" title="View"><Eye className="h-4 w-4" /></Link>
                            <button
                              onClick={() => { setEditingProperty(getProperty(p.id) || p); setActiveTab('add-property'); }}
                              className="p-2 text-gold hover:text-gold rounded"
                              title="Edit"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            {p.approvalStatus === 'pending' && (
                              <>
                                <button onClick={() => handlePropertyAction(p.id, 'approve')} className="p-2 text-emerald-400 hover:text-emerald-300 rounded" title="Approve"><CheckCircle className="h-4 w-4" /></button>
                                <button onClick={() => handlePropertyAction(p.id, 'reject')} className="p-2 text-amber-400 hover:text-amber-300 rounded" title="Reject"><XCircle className="h-4 w-4" /></button>
                              </>
                            )}
                            <button onClick={() => handlePropertyAction(p.id, 'delete')} className="p-2 text-red-400 hover:text-red-300 rounded" title="Delete"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-4 p-4 xl:hidden">
                {filteredProperties.map((p) => (
                  <article key={p.id} className="rounded-lg border border-slate-700 bg-slate-900 p-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <img src={p.images[0]} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20" />
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words text-sm font-medium text-white">{p.title}</h3>
                        <p className="mt-1 text-xs text-slate-400">{p.location.city}</p>
                        <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs ${p.status === 'for-sale' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-primary/20 text-deep-emerald'}`}>
                          {p.status === 'for-sale' ? 'Sale' : 'Rent'}
                        </span>
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-xs text-slate-400">Type</dt>
                        <dd className="truncate capitalize text-charcoal">{p.type}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-slate-400">Owner</dt>
                        <dd className="truncate text-charcoal">{p.owner.name}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-400">Price</dt>
                        <dd className="text-charcoal">${p.price.usd.toLocaleString()}</dd>
                        <dd className="text-xs text-slate-400">₦{p.price.ngn.toLocaleString()}</dd>
                      </div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/property/${p.id}`} className="rounded bg-slate-700 px-3 py-2 text-xs text-white hover:bg-slate-600">View</Link>
                      <button
                        onClick={() => { setEditingProperty(getProperty(p.id) || p); setActiveTab('add-property'); }}
                        className="rounded bg-slate-700 px-3 py-2 text-xs text-gold hover:bg-slate-600"
                      >
                        Edit
                      </button>
                      {p.approvalStatus === 'pending' && (
                        <>
                          <button onClick={() => handlePropertyAction(p.id, 'approve')} className="rounded bg-slate-700 px-3 py-2 text-xs text-emerald-400 hover:bg-slate-600">Approve</button>
                          <button onClick={() => handlePropertyAction(p.id, 'reject')} className="rounded bg-slate-700 px-3 py-2 text-xs text-amber-400 hover:bg-slate-600">Reject</button>
                        </>
                      )}
                      <button onClick={() => handlePropertyAction(p.id, 'delete')} className="rounded bg-slate-700 px-3 py-2 text-xs text-red-400 hover:bg-slate-600">Delete</button>
                    </div>
                  </article>
                ))}
                {filteredProperties.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-400">No properties match this filter.</p>
                )}
              </div>
            </div>
          )}

          {/* Users Tab */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h4 className="font-medium text-white mb-3">Invite Admin</h4>
                <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Name (optional)"
                    value={inviteName}
                    onChange={e => setInviteName(e.target.value)}
                    className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-gold"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={inviteEmail}
                    onChange={e => setInviteEmail(e.target.value)}
                    required
                    className="px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-gold"
                  />
                  <button type="submit" className="px-4 py-2 bg-navy text-white rounded-lg hover:bg-secondary">
                    Send Invite
                  </button>
                </form>
              </div>

              <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                <table className="min-w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">User</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Email</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Role</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {managedUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-700/30">
                        <td className="px-6 py-4 text-sm font-medium text-white">{u.name}</td>
                        <td className="px-6 py-4 text-sm text-slate-400">{u.email}</td>
                        <td className="px-6 py-4">
                          <select
                            value={u.role}
                            onChange={e => updateUserRole(u.id, e.target.value as ManagedUserRole)}
                            className="px-2 py-1 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                          >
                            <option value="buyer">Buyer</option>
                            <option value="seller">Seller</option>
                            <option value="agent">Agent</option>
                            <option value="landlord">Landlord</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            u.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' :
                            u.status === 'invited' ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'
                          }`}>
                            {u.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-3">
                            {u.role !== 'admin' && (
                              <button onClick={() => updateUserRole(u.id, 'admin')} className="text-xs text-gold hover:text-gold">Make Admin</button>
                            )}
                            {u.status !== 'invited' && (
                              <button onClick={() => { void toggleUserStatus(u.id); }} className="text-xs text-amber-400 hover:text-amber-300">
                                {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                              </button>
                            )}
                            <button onClick={() => deleteUser(u.id)} className="text-xs text-red-400 hover:text-red-300">
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Transactions Tab */}
          {activeTab === 'transactions' && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="p-6 border-b border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <select
                  value={transactionFilter}
                  onChange={(e) => setTransactionFilter(e.target.value)}
                  className="bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2 text-sm"
                >
                  <option value="all">All Status</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
                <button className="px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 text-sm">Export</button>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-slate-700/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">ID</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Property</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Amount</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {filteredTransactions.length > 0 ? (
                      filteredTransactions.map((t) => {
                        const prop = properties.find(p => p.id === t.propertyId);
                        return (
                          <tr key={t.id} className="hover:bg-slate-700/30">
                            <td className="px-6 py-4 text-sm font-mono text-slate-300">#{t.id.slice(-8)}</td>
                            <td className="px-6 py-4 text-sm text-white">{prop?.title || 'Unknown'}</td>
                            <td className="px-6 py-4 text-sm font-medium text-white">
                              ₦{t.amount.ngn.toLocaleString()}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                                t.status === 'pending' ? 'bg-amber-500/20 text-amber-400' : 'bg-red-500/20 text-red-400'
                              }`}>{t.status}</span>
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-400">{new Date(t.createdAt).toLocaleDateString()}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                          <DollarSign className="h-12 w-12 mx-auto mb-2 opacity-50" />
                          <p>No transactions yet</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Reports Tab */}
          {activeTab === 'reports' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                  <BarChart3 className="h-5 w-5 mr-2 text-gold" />
                  Revenue Report
                </h3>
                <div className="h-64 rounded-lg bg-slate-700/50 border border-slate-600 p-4">
                  <div className="flex h-full items-end justify-around gap-3">
                    {revenueByMonth.map((month) => (
                      <div key={month.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                        <span className="text-xs text-slate-300">₦{month.total.toLocaleString()}</span>
                        <div
                          className="w-full max-w-12 rounded-t bg-gold"
                          style={{ height: `${Math.max(4, (month.total / Math.max(1, ...revenueByMonth.map((item) => item.total))) * 70)}%` }}
                        />
                        <span className="text-xs text-slate-400">{month.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                  <FileText className="h-5 w-5 mr-2 text-gold" />
                  User Growth
                </h3>
                <div className="h-64 rounded-lg bg-slate-700/50 border border-slate-600 p-4">
                  <div className="flex h-full items-end justify-around gap-3">
                    {userGrowthByMonth.map((month) => (
                      <div key={month.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                        <span className="text-xs text-slate-300">{month.total}</span>
                        <div
                          className="w-full max-w-12 rounded-t bg-emerald-500"
                          style={{ height: `${Math.max(4, (month.total / Math.max(1, ...userGrowthByMonth.map((item) => item.total))) * 70)}%` }}
                        />
                        <span className="text-xs text-slate-400">{month.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="lg:col-span-2 bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-white mb-4">Generate Report</h3>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => exportTransactions(1, 'monthly')} className="px-4 py-2 bg-navy text-white rounded-lg hover:bg-secondary">Monthly Report</button>
                  <button onClick={() => exportTransactions(3, 'quarterly')} className="px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600">Quarterly Report</button>
                  <button onClick={() => exportTransactions(12, 'yearly')} className="px-4 py-2 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600">Yearly Report</button>
                </div>
              </div>
            </div>
          )}

          {/* Support Tab */}
          {activeTab === 'support' && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <table className="min-w-full">
                <thead className="bg-slate-700/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Subject</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Message</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">User</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {supportTickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-700/30">
                      <td className="px-6 py-4 text-sm font-medium text-white">{t.subject}</td>
                      <td className="max-w-sm px-6 py-4 text-sm text-slate-300">{t.message}</td>
                      <td className="px-6 py-4 text-sm text-slate-400">{t.user}</td>
                      <td className="px-6 py-4">
                        <select
                          value={t.status}
                          onChange={(event) => void updateSupportTicket(t.id, event.target.value as SupportTicket['status'])}
                          className="rounded bg-slate-700 px-2 py-1 text-xs text-white"
                          aria-label={`Update status for ${t.subject}`}
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In progress</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-400">{new Date(t.date).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* User Sessions / Activity Logs Tab */}
          {activeTab === 'activity' && (
            <div className="space-y-6">
              {/* Stats Card */}
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <div className="flex items-center">
                  <div className="p-3 bg-gold/100/20 rounded-lg mr-4">
                    <Users className="h-6 w-6 text-gold" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Total App Users</h3>
                    <p className="text-2xl font-bold text-gold mt-1">{userSessions.length} Tracked Accounts</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                <div className="p-6 border-b border-slate-700">
                  <h3 className="text-lg font-semibold text-white flex items-center">
                    <Activity className="h-5 w-5 mr-2 text-gold" />
                    User Access Records
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-slate-700/50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">User</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Email</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Role</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Last Login Time</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Last Logout Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                      {userSessions.length > 0 ? (
                        userSessions.map((session) => (
                          <tr key={session.email} className="hover:bg-slate-700/30">
                            <td className="px-6 py-4 text-sm font-medium text-white">{session.name}</td>
                            <td className="px-6 py-4 text-sm text-slate-400">{session.email}</td>
                            <td className="px-6 py-4">
                              <span className="px-2 py-1 text-xs rounded border border-slate-600 bg-slate-700 text-slate-300 capitalize">
                                {session.role}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-emerald-400 font-medium">
                              {session.lastLogin ? new Date(session.lastLogin).toLocaleString() : <span className="text-slate-500">Never</span>}
                            </td>
                            <td className="px-6 py-4 text-sm text-amber-400 font-medium">
                              {session.lastLogout ? new Date(session.lastLogout).toLocaleString() : <span className="text-slate-500">Never</span>}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                            <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No user sessions recorded yet.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Broadcast Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="max-w-2xl bg-slate-800 rounded-xl p-6 border border-slate-700">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Broadcast Notification</h3>
                  <p className="text-sm text-slate-400 mt-1">Send a notification to specific user roles across the platform.</p>
                </div>
                <Bell className="h-10 w-10 text-gold opacity-20" />
              </div>

              {notifStatus === 'success' && (
                <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center text-emerald-400">
                  <CheckCircle className="h-5 w-5 mr-2 flex-shrink-0" />
                  <p className="text-sm">Notification broadcasted successfully!</p>
                </div>
              )}

              {notifStatus === 'error' && (
                <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center text-red-400">
                  <XCircle className="h-5 w-5 mr-2 flex-shrink-0" />
                  <p className="text-sm">Failed to send notification. Please try again.</p>
                </div>
              )}

              <form onSubmit={handleSendNotification} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Target Audience</label>
                  <select
                    value={notifRole}
                    onChange={(e) => {
                      const role = e.target.value;
                      if (role === 'all' || role === 'admin' || role === 'user') setNotifRole(role);
                    }}
                    className="w-full px-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-gold"
                  >
                    <option value="all">All Users (Admins & Regular)</option>
                    <option value="admin">Administrators Only</option>
                    <option value="user">Regular Users Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Notification Type</label>
                  <select
                    value={notifType}
                    onChange={(e) => {
                      const type = e.target.value;
                      if (type === 'system' || type === 'message' || type === 'payment' || type === 'property') {
                        setNotifType(type);
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-gold"
                  >
                    <option value="system">System Update / Alert</option>
                    <option value="message">Message / Announcement</option>
                    <option value="payment">Payment / Financial</option>
                    <option value="property">Property / Listing</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="E.g., Scheduled Maintenance Downtime"
                    className="w-full px-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-gold"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Message Detail</label>
                  <textarea
                    required
                    rows={4}
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    placeholder="Enter the detailed body of the notification here..."
                    className="w-full px-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-gold resize-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center px-4 py-3 bg-navy text-white rounded-lg hover:bg-secondary font-medium transition-colors"
                  >
                    Broadcast Notification
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-2xl">
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h4 className="font-medium text-white mb-4">Payment Configuration</h4>
                <div className="grid gap-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Service Fee %</label>
                    <input type="number" defaultValue="3" className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white" />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Agent Commission %</label>
                    <input type="number" defaultValue="10" className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white" />
                  </div>
                </div>
              </div>
              <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
                <h4 className="font-medium text-white mb-4">Exchange Rate</h4>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">USD to NGN</label>
                  <input type="number" defaultValue="1600" className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white" />
                </div>
              </div>
              <button className="px-6 py-2 bg-navy text-white rounded-lg hover:bg-secondary">
                Save Settings
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
