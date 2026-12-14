import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { usePayment } from '../contexts/PaymentContext';
import { 
  Home, 
  DollarSign, 
  TrendingUp, 
  Plus, 
  Eye, 
  Edit,
  MapPin,
  CreditCard,
  Calendar
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { requireSupabase, supabase } from '../lib/supabase';

interface ViewingRequest {
  id: string;
  property_id: string;
  buyer_id: string;
  owner_id: string;
  requested_at: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
}

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { properties } = useProperty();
  const { getTransactionHistory } = usePayment();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() =>
    searchParams.get('tab') === 'transactions' ? 'transactions' : 'overview'
  );
  const [viewingRequests, setViewingRequests] = useState<ViewingRequest[]>([]);
  const userId = user?.id;

  useEffect(() => {
    if (!supabase || !userId) {
      setViewingRequests([]);
      return undefined;
    }

    let active = true;
    const loadViewingRequests = async () => {
      const { data, error } = await requireSupabase()
        .from('viewing_requests')
        .select('id,property_id,buyer_id,owner_id,requested_at,note,status')
        .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`)
        .order('requested_at', { ascending: true });
      if (error) {
        console.error('Could not load viewing requests', error.message);
        toast.error(`Could not load viewing requests: ${error.message}`);
        return;
      }
      if (active) setViewingRequests((data || []) as ViewingRequest[]);
    };

    void loadViewingRequests();
    return () => {
      active = false;
    };
  }, [userId]);

  if (!user) {
    return (
      <div className="min-h-screen bg-light flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-ink mb-4">Access Denied</h2>
          <p className="text-gray-600 mb-4">Please log in to access your dashboard</p>
          <Link to="/login" className="text-gold hover:text-secondary">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const userProperties = properties.filter(property => 
    property.owner.id === user.id || property.agent?.id === user.id
  );
  const transactions = getTransactionHistory(user.id);

  const stats = {
    totalProperties: userProperties.length,
    totalValue: userProperties.reduce((sum, property) => sum + property.price.usd, 0),
    totalTransactions: transactions.length,
    monthlyRevenue: transactions
      .filter(t => {
        const createdAt = new Date(t.createdAt);
        const now = new Date();
        return createdAt.getMonth() === now.getMonth() && createdAt.getFullYear() === now.getFullYear();
      })
      .reduce((sum, t) => sum + t.amount.ngn, 0)
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'properties', label: 'My Properties', icon: Home },
    { id: 'viewings', label: 'Viewings', icon: Calendar },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'analytics', label: 'Analytics', icon: TrendingUp }
  ];

  const updateViewingStatus = async (requestId: string, status: 'accepted' | 'declined') => {
    try {
      const { error } = await requireSupabase()
        .from('viewing_requests')
        .update({ status })
        .eq('id', requestId);
      if (error) {
        toast.error(`Could not update viewing request: ${error.message}`);
        return;
      }
      setViewingRequests((previous) => previous.map((request) =>
        request.id === requestId ? { ...request, status } : request));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update viewing request.');
    }
  };

  return (
    <div className="min-h-screen bg-light">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-ink">
            Welcome back, {user.name}!
          </h1>
          <p className="text-gray-600 mt-2">
            Manage your properties and track your real estate portfolio
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center">
              <div className="p-3 bg-gold/15 rounded-lg">
                <Home className="h-6 w-6 text-gold" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Properties</p>
                <p className="text-2xl font-bold text-ink">{stats.totalProperties}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center">
              <div className="p-3 bg-gold/15 rounded-lg">
                <DollarSign className="h-6 w-6 text-gold" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Portfolio Value</p>
                <p className="text-2xl font-bold text-ink">
                  ${stats.totalValue.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center">
              <div className="p-3 bg-purple-100 rounded-lg">
                <CreditCard className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Transactions</p>
                <p className="text-2xl font-bold text-ink">{stats.totalTransactions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center">
              <div className="p-3 bg-orange-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Monthly Revenue</p>
                <p className="text-2xl font-bold text-ink">
                  ₦{stats.monthlyRevenue.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-md">
          <div className="border-b border-gray-200">
            <nav className="flex space-x-8 px-6">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === tab.id
                        ? 'border-gold text-gold'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="h-5 w-5 mr-2" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-6">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Recent Properties */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-ink">Recent Properties</h3>
                      <Link to="/properties" className="text-gold hover:text-secondary text-sm">
                        View All
                      </Link>
                    </div>
                    <div className="space-y-3">
                      {userProperties.slice(0, 3).map((property) => (
                        <div key={property.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                          <img
                            src={property.images[0]}
                            alt={property.title}
                            className="w-12 h-12 object-cover rounded-md"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-ink truncate">
                              {property.title}
                            </p>
                            <p className="text-sm text-gray-500">
                              ₦{property.price.ngn.toLocaleString()}
                            </p>
                          </div>
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            property.status === 'for-sale'
                              ? 'bg-navy text-white'
                              : 'bg-gold/15 text-navy'
                          }`}>
                            {property.status === 'for-sale' ? 'For Sale' : 'For Rent'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Transactions */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-ink">Recent Transactions</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('transactions')}
                        className="text-gold hover:text-secondary text-sm"
                      >
                        View All
                      </button>
                    </div>
                    <div className="space-y-3">
                      {transactions.slice(0, 3).map((transaction) => (
                        <div key={transaction.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div>
                            <p className="text-sm font-medium text-ink">
                              Booking / deposit
                            </p>
                            <p className="text-sm text-gray-500">
                              {new Date(transaction.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-ink">
                              ₦{transaction.amount.ngn.toLocaleString()}
                            </p>
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              transaction.status === 'completed'
                                ? 'bg-gold/15 text-navy'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {transaction.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div>
                  <h3 className="text-lg font-semibold text-ink mb-4">Quick Actions</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['admin', 'agent', 'seller', 'landlord'].includes(user.role) && (
                      <Link
                        to="/add-property"
                        className="dashboard-quick-action flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gold hover:bg-gold/10 transition-colors"
                      >
                        <Plus className="h-6 w-6 text-gray-400 mr-2" />
                        <span className="text-gray-600">Add New Property</span>
                      </Link>
                    )}
                    <Link
                      to="/properties"
                      className="dashboard-quick-action flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gold hover:bg-gold/10 transition-colors"
                    >
                      <Eye className="h-6 w-6 text-gray-400 mr-2" />
                      <span className="text-gray-600">Browse Properties</span>
                    </Link>
                    <Link
                      to="/properties/map"
                      className="dashboard-quick-action flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gold hover:bg-gold/10 transition-colors"
                    >
                      <TrendingUp className="h-6 w-6 text-gray-400 mr-2" />
                      <span className="text-gray-600">View Map</span>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Properties Tab */}
            {activeTab === 'properties' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-ink">My Properties</h3>
                  {['admin', 'agent', 'seller', 'landlord'].includes(user.role) && (
                    <Link
                      to="/add-property"
                      className="bg-navy text-white px-4 py-2 rounded-md hover:bg-secondary transition-colors flex items-center"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Property
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {userProperties.map((property) => (
                    <div key={property.id} className="bg-gray-50 rounded-lg overflow-hidden">
                      <img
                        src={property.images[0]}
                        alt={property.title}
                        className="w-full h-48 object-cover"
                      />
                      <div className="p-4">
                        <h4 className="font-medium text-ink mb-2">{property.title}</h4>
                        <div className="flex items-center text-gray-600 mb-2">
                          <MapPin className="h-4 w-4 mr-1" />
                          <span className="text-sm">{property.location.address.split(',').pop()?.trim() || property.location.city}, {property.location.city}</span>
                        </div>
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-lg font-bold text-gold">
                            ₦{property.price.ngn.toLocaleString()}
                          </span>
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            property.status === 'for-sale'
                              ? 'bg-navy text-white'
                              : 'bg-gold/15 text-navy'
                          }`}>
                            {property.status === 'for-sale' ? 'For Sale' : 'For Rent'}
                          </span>
                        </div>
                        <div className="flex space-x-2">
                          <Link
                            to={`/property/${property.id}`}
                            className="flex-1 bg-navy text-white py-2 px-3 rounded-md hover:bg-secondary transition-colors text-sm flex items-center justify-center"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Link>
                          <button
                            onClick={() => navigate('/add-property', { state: { propertyId: property.id } })}
                            className="flex-1 border border-gray-300 text-gray-700 py-2 px-3 rounded-md hover:bg-gray-50 transition-colors text-sm flex items-center justify-center"
                          >
                            <Edit className="h-4 w-4 mr-1" />
                            Edit
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {userProperties.length === 0 && (
                  <div className="text-center py-12">
                    <Home className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-ink mb-2">No properties yet</h3>
                    <p className="text-gray-600 mb-4">
                      {['admin', 'agent', 'seller', 'landlord'].includes(user.role)
                        ? 'Start by adding your first property to the platform'
                        : 'Contact an admin to list a property for you'}
                    </p>
                    {['admin', 'agent', 'seller', 'landlord'].includes(user.role) && (
                      <Link
                        to="/add-property"
                        className="bg-navy text-white px-6 py-2 rounded-md hover:bg-secondary transition-colors inline-block"
                      >
                        Add Your First Property
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'viewings' && (
              <section>
                <h3 className="mb-6 text-lg font-semibold text-ink">Viewing Requests</h3>
                {viewingRequests.length ? (
                  <div className="space-y-4">
                    {viewingRequests.map((request) => {
                      const property = properties.find((item) => item.id === request.property_id);
                      const isOwner = request.owner_id === user.id;
                      return (
                        <article key={request.id} className="rounded-lg border border-gray-200 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h4 className="font-semibold text-ink">{property?.title || 'Property listing'}</h4>
                              <p className="mt-1 text-sm text-gray-600">
                                {isOwner ? 'Requested by a buyer' : 'Requested from property owner'}
                              </p>
                              <p className="mt-2 text-sm text-gray-700">
                                {new Date(request.requested_at).toLocaleString()}
                              </p>
                              {request.note && <p className="mt-2 text-sm text-gray-600">{request.note}</p>}
                            </div>
                            <span className="rounded-full bg-light px-3 py-1 text-xs font-medium capitalize text-ink">
                              {request.status}
                            </span>
                          </div>
                          {isOwner && request.status === 'pending' && (
                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                onClick={() => { void updateViewingStatus(request.id, 'accepted'); }}
                                className="rounded-md bg-navy px-3 py-2 text-sm font-medium text-white hover:bg-secondary"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => { void updateViewingStatus(request.id, 'declined'); }}
                                className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-ink hover:bg-light"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg bg-gray-50 p-8 text-center">
                    <Calendar className="mx-auto mb-3 h-10 w-10 text-gray-400" />
                    <p className="font-medium text-ink">No viewing requests yet</p>
                    <p className="mt-1 text-sm text-gray-600">Requests for your listings and properties you want to view will appear here.</p>
                  </div>
                )}
              </section>
            )}

            {/* Transactions Tab */}
            {activeTab === 'transactions' && (
              <div>
                <h3 className="text-lg font-semibold text-ink mb-6">Transaction History</h3>
                
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Paystack Reference
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Property
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Amount
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {transactions.map((transaction) => {
                        const property = properties.find(p => p.id === transaction.propertyId);
                        return (
                          <tr key={transaction.id}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-ink">
                              {transaction.reference}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-ink">
                              {property?.title || 'Unknown Property'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-ink">
                              ₦{transaction.amount.ngn.toLocaleString()}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                                transaction.status === 'completed'
                                  ? 'bg-gold/15 text-navy'
                                  : transaction.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {transaction.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {new Date(transaction.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {transactions.length === 0 && (
                  <div className="text-center py-12">
                    <CreditCard className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-ink mb-2">No transactions yet</h3>
                    <p className="text-gray-600">Your transaction history will appear here</p>
                  </div>
                )}
              </div>
            )}

            {/* Analytics Tab */}
            {activeTab === 'analytics' && (
              <div>
                <h3 className="text-lg font-semibold text-ink mb-6">Analytics & Insights</h3>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gray-50 rounded-lg p-6">
                    <h4 className="font-medium text-ink mb-4">Property Performance</h4>
                    <div className="h-64 flex items-center justify-center text-gray-500">
                      <div className="text-center">
                        <TrendingUp className="h-12 w-12 mx-auto mb-2" />
                        <p>Analytics charts would be displayed here</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-6">
                    <h4 className="font-medium text-ink mb-4">Revenue Trends</h4>
                    <div className="h-64 flex items-center justify-center text-gray-500">
                      <div className="text-center">
                        <DollarSign className="h-12 w-12 mx-auto mb-2" />
                        <p>Revenue charts would be displayed here</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;