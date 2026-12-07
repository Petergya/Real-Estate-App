import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { Shield, Mail, Lock, Eye, EyeOff } from 'lucide-react';

const AdminLogin: React.FC = () => {
  const { loginAsAdmin, isLoading } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: 'admin@habixaproperties.com',
    password: 'admin',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await loginAsAdmin(formData.email, formData.password);
      toast.success('Admin login successful!');
      navigate('/admin');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Admin sign-in failed.');
    }
  };

  return (
    <div className="min-h-screen bg-warm-ivory flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="p-4 bg-deep-emerald rounded-xl">
            <Shield className="h-12 w-12 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold text-deep-emerald">Admin Sign In</h2>
        <p className="mt-2 text-center text-sm text-muted-grey">
          <Link to="/login" className="font-medium text-primary hover:text-deep-emerald">User Login</Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white border border-light-border py-8 px-6 sm:px-10 rounded-xl shadow-xl">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-error-red/10 border border-error-red/30 text-error-red px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-charcoal">Admin Email</label>
              <div className="mt-1 relative">
                <Mail className="absolute left-3 top-2.5 h-5 w-5 text-muted-grey" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="block w-full pl-10 pr-3 py-2 bg-white border border-light-border rounded-lg text-charcoal placeholder-muted-grey focus:outline-none focus:ring-2 focus:ring-fresh-emerald focus:border-transparent"
                  placeholder="admin@habixaproperties.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-charcoal">Password</label>
              <div className="mt-1 relative">
                <Lock className="absolute left-3 top-2.5 h-5 w-5 text-muted-grey" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  className="block w-full pl-10 pr-10 py-2 bg-white border border-light-border rounded-lg text-charcoal placeholder-muted-grey focus:outline-none focus:ring-2 focus:ring-fresh-emerald focus:border-transparent"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted-grey hover:text-deep-emerald"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 bg-primary hover:bg-dark-green text-white font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-fresh-emerald focus:ring-offset-warm-ivory disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-grey">
            Local demo only: <span className="text-charcoal">admin@habixaproperties.com</span> / <span className="text-charcoal">admin</span>
          </p>
          <p className="mt-2 text-center text-xs text-deep-emerald">
            Demo data is stored in this browser and is not secure for production.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
