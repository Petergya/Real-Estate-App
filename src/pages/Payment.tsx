import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProperty } from '../contexts/PropertyContext';

const Payment: React.FC = () => {
  const { propertyId = '' } = useParams<{ propertyId: string }>();
  const property = useProperty().getProperty(propertyId);

  return (
    <div className="min-h-screen bg-light py-12">
      <div className="mx-auto max-w-xl rounded-xl bg-white p-8 text-center shadow-sm">
        <h1 className="mb-3 text-2xl font-bold text-ink">Payments are unavailable in demo mode</h1>
        <p className="mb-6 text-gray-600">
          No payment will be initiated or processed from this demo.
          {property ? ` The selected property is ${property.title}.` : ''}
        </p>
        <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
          Browse Properties
        </Link>
      </div>
    </div>
  );
};

export default Payment;
