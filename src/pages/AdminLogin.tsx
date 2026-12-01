import React from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

const AdminLogin: React.FC = () => (
  <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
    <div className="max-w-md text-center">
      <Shield className="mx-auto mb-5 h-14 w-14 text-gold" />
      <h1 className="mb-3 text-2xl font-bold text-white">Admin sign-in is unavailable</h1>
      <p className="mb-6 text-slate-300">Administrative accounts and tools are disabled in this frontend demo.</p>
      <Link to="/" className="inline-flex rounded-md bg-gold px-5 py-3 font-medium text-navy hover:bg-gold-hover">
        Return to Home
      </Link>
    </div>
  </div>
);

export default AdminLogin;
