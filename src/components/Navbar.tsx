import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { Home, Search, User, Menu, X, Building2, LogOut, Settings, Map, Info, Mail, MessageSquare, Image, Newspaper } from 'lucide-react';
import NotificationCenter from './NotificationCenter';

const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Signed out successfully.');
      navigate('/login');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign out.');
    } finally {
      setIsProfileMenuOpen(false);
    }
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-light-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 group">
            <Building2 className="h-8 w-8 text-deep-emerald group-hover:text-fresh-emerald transition-colors" />
            <span className="text-xl font-bold text-deep-emerald">Habixa Properties</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            <Link to="/" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              Home
            </Link>
            <Link to="/properties" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              Properties
            </Link>
            <Link to="/properties/map" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              Map
            </Link>
            <Link to="/news" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              News
            </Link>
            <Link to="/about" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              About
            </Link>
            <Link to="/contact" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
              Contact
            </Link>
            {user && (
              <Link to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
                {user.role === 'admin' ? 'Admin' : 'Dashboard'}
              </Link>
            )}
            {user && (
              <Link to="/messages" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
                Messages
              </Link>
            )}
            {user && (
              <Link to="/media" className="px-4 py-2 rounded-lg text-deep-emerald/80 hover:text-deep-emerald hover:bg-pale-emerald transition-colors font-medium">
                Media
              </Link>
            )}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <NotificationCenter />
            {user ? (
              <div className="flex items-center gap-3">
                <div className="relative">
                  <button
                    onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-deep-emerald hover:bg-pale-emerald transition-colors"
                  >
                    {user.avatar
                      ? <img src={user.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                      : <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center"><User className="h-4 w-4 text-gold" /></div>}
                    <span className="font-medium max-w-[120px] truncate">{user.name}</span>
                  </button>
                  {isProfileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg py-2 z-50 border border-gray-200 overflow-hidden">
                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-charcoal hover:bg-pale-emerald hover:text-deep-emerald transition-colors"
                        onClick={() => setIsProfileMenuOpen(false)}
                      >
                        <Settings className="h-4 w-4 text-gray-500" />
                        Profile Settings
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3 py-2 font-medium text-deep-emerald/80 hover:bg-pale-emerald"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-primary px-4 py-2 font-medium text-white hover:bg-dark-green"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 rounded-lg text-deep-emerald hover:bg-pale-emerald transition-colors"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden py-4 border-t border-light-border bg-white">
            <div className="flex flex-col gap-1">
              <Link to="/" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald">
                <Home className="h-4 w-4" />
                <span>Home</span>
              </Link>
              <Link to="/properties" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                <Search className="h-4 w-4" />
                <span>Properties</span>
              </Link>
              <Link to="/properties/map" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                <Map className="h-4 w-4" />
                <span>Map View</span>
              </Link>
              <Link to="/news" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                <Newspaper className="h-4 w-4" />
                <span>News & Updates</span>
              </Link>
              <Link to="/about" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                <Info className="h-4 w-4" />
                <span>About Us</span>
              </Link>
              <Link to="/contact" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                <Mail className="h-4 w-4" />
                <span>Contact</span>
              </Link>
              {user && (
                <Link to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                  <User className="h-4 w-4" />
                  <span>{user.role === 'admin' ? 'Admin Dashboard' : 'Dashboard'}</span>
                </Link>
              )}
              {user && (
                <Link to="/messages" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                  <MessageSquare className="h-4 w-4" />
                  <span>Messages</span>
                </Link>
              )}
              {user && (
                <Link to="/media" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                  <Image className="h-4 w-4" />
                  <span>Media</span>
                </Link>
              )}
              {user ? (
                <>
                  <div className="flex items-center gap-3 px-4 py-3 border-t border-light-border">
                    {user.avatar
                      ? <img src={user.avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
                      : <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gold/20"><User className="h-4 w-4 text-gold" /></div>}
                    <span className="font-medium text-deep-emerald">{user.name}</span>
                  </div>
                  <Link to="/profile" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                    <Settings className="h-4 w-4" />
                    <span>Profile</span>
                  </Link>
                  <button onClick={() => { handleLogout(); setIsMenuOpen(false); }} className="flex items-center gap-2 px-4 py-3 rounded-lg text-left text-deep-emerald hover:bg-pale-emerald">
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="flex items-center gap-2 px-4 py-3 rounded-lg text-deep-emerald hover:bg-pale-emerald" onClick={() => setIsMenuOpen(false)}>
                    Login
                  </Link>
                  <Link to="/register" className="mx-4 mt-2 py-3 rounded-lg bg-primary text-white text-center hover:bg-dark-green transition-colors" onClick={() => setIsMenuOpen(false)}>
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;