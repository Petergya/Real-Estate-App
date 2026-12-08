import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

interface LoginLocationState {
  from?: { pathname?: string } | string;
  message?: string;
}

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { login, signInWithGoogle, sendPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState | null;
  const from = typeof state?.from === 'string' ? state.from : state?.from?.pathname;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !password) {
      setErrorMessage('Enter your email address and password.');
      return;
    }
    setIsSubmitting(true);
    try {
      await login(email, password);
      toast.success('Signed in successfully.');
      navigate(from || '/dashboard', { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign in.';
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const redirectPath = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
        ? from
        : '/';
      await signInWithGoogle(redirectPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setErrorMessage(message);
      toast.error(message);
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Enter a valid email address before requesting a password reset.');
      return;
    }
    setErrorMessage('');
    try {
      await sendPasswordReset(email);
      toast.success('If the address is registered, a password reset link has been sent.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not send a password reset link.';
      setErrorMessage(message);
      toast.error(message);
    }
  };

  return (
    <main className="min-h-screen bg-light flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex justify-center"><Building2 className="h-12 w-12 text-primary" /></div>
        <h1 className="mt-6 text-center text-3xl font-bold text-ink">Sign in</h1>
        <p className="mt-2 text-center text-sm text-gray-600">
          Or <Link to="/register" className="font-medium text-primary hover:text-accent">create an account</Link>
        </p>
      </div>

      <div className="mt-8 mx-auto w-full max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          {state?.message && <p role="status" className="mb-5 text-sm text-primary">{state.message}</p>}
          {errorMessage && <p role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-3 font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span aria-hidden="true" className="font-bold text-primary">G</span>
            Continue with Google
          </button>
          <div className="mb-5 flex items-center gap-3 text-xs text-gray-500">
            <span className="h-px flex-1 bg-gray-200" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-gray-200" />
          </div>
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email address</label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setErrorMessage(''); }}
                  className="block w-full rounded-md border border-gray-300 py-2 pl-10 pr-3 focus:border-primary focus:outline-none focus:ring-primary"
                  placeholder="Enter your email"
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setErrorMessage(''); }}
                  className="block w-full rounded-md border border-gray-300 py-2 pl-10 pr-10 focus:border-primary focus:outline-none focus:ring-primary"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-2.5 text-gray-500 hover:text-primary"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isSubmitting} className="w-full rounded-md bg-navy px-4 py-3 font-medium text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={handlePasswordReset}
              className="w-full text-sm font-medium text-primary hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Forgot your password?
            </button>
          </form>
        </div>
      </div>
    </main>
  );
};

export default Login;
