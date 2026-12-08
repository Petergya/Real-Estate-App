import React from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

const AdminRegister: React.FC = () => (
  <div className="min-h-screen bg-warm-ivory flex items-center justify-center px-4">
    <div className="max-w-md text-center">
      <Shield className="h-14 w-14 text-soft-gold mx-auto mb-5" />
      <h1 className="text-2xl font-bold text-deep-emerald mb-3">Admin access is restricted</h1>
      <p className="text-charcoal mb-6">
        Administrator accounts cannot register themselves. An existing administrator must invite you by email before you can sign in.
      </p>
      <div className="flex flex-col items-center gap-3">
        <Link to="/admin/login" className="inline-flex rounded-md bg-primary px-5 py-3 font-medium text-white hover:bg-dark-green">
          Admin Sign In
        </Link>
        <Link to="/" className="text-sm font-medium text-deep-emerald hover:text-primary">Return to Home</Link>
      </div>
    </div>
  </div>
);

export default AdminRegister;
