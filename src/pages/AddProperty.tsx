import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import PropertyForm from '../components/PropertyForm';
import { ArrowLeft } from 'lucide-react';
import { useProperty } from '../contexts/PropertyContext';

interface AddPropertyLocationState {
  propertyId?: string;
}

const AddProperty: React.FC = () => {
  const { user } = useAuth();
  const { getProperty, isLoading } = useProperty();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as AddPropertyLocationState | null;
  const editProperty = state?.propertyId ? getProperty(state.propertyId) : undefined;
  const canManageListings = user && ['admin', 'agent', 'seller', 'landlord'].includes(user.role);

  if (state?.propertyId && isLoading) {
    return <div className="min-h-screen bg-light p-8 text-center text-gray-600">Loading property details...</div>;
  }

  if (!user || !canManageListings) {
    return (
      <div className="min-h-screen bg-light flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-ink mb-4">Access Denied</h2>
          <p className="text-gray-600 mb-2">
            Sign in with an administrator, agent, or seller account to manage listings.
          </p>
          {!user && (
            <button
              onClick={() => navigate('/login')}
              className="text-gold hover:text-secondary"
            >
              Go to Login
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center text-gold hover:text-secondary transition-colors mb-4"
          >
            <ArrowLeft className="h-5 w-5 mr-1" />
            Back to Dashboard
          </button>
          <h1 className="text-3xl font-bold text-ink">{editProperty ? 'Edit Property' : 'Add New Property'}</h1>
          <p className="text-gray-600 mt-2">
            List your property and reach thousands of potential buyers and renters
          </p>
        </div>

        {/* Property Form */}
        {state?.propertyId && !editProperty ? (
          <div className="rounded-lg bg-white p-8 text-center text-gray-600">This property could not be found.</div>
        ) : editProperty && user.role !== 'admin' && editProperty.owner.id !== user.id ? (
          <div className="rounded-lg bg-white p-8 text-center text-gray-600">You can only edit listings you own.</div>
        ) : (
          <PropertyForm editProperty={editProperty} />
        )}
      </div>
    </div>
  );
};

export default AddProperty;