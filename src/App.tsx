import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { PaymentProvider } from './contexts/PaymentContext';
import { PropertyProvider } from './contexts/PropertyContext';
import AboutUs from './pages/AboutUs';
import AddProperty from './pages/AddProperty';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';
import AdminRegister from './pages/AdminRegister';
import Contact from './pages/Contact';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Login from './pages/Login';
import Media from './pages/Media';
import Messages from './pages/Messages';
import NewsUpdates from './pages/NewsUpdates';
import Payment from './pages/Payment';
import PaymentResult from './pages/PaymentResult';
import Privacy from './pages/Privacy';
import Profile from './pages/Profile';
import Properties from './pages/Properties';
import PropertiesMap from './pages/PropertiesMap';
import PropertyDetails from './pages/PropertyDetails';
import PropertyLocationPage from './pages/PropertyLocationPage';
import PropertyTypePage from './pages/PropertyTypePage';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import Schedule from './pages/schedule';
import Terms from './pages/Terms';

function SiteLayout() {
  return (
    <>
      <Navbar />
      <main className="pt-16">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function RouteTransition({ children }: { children: ReactNode }) {
  const location = useLocation();

  return (
    <div key={location.pathname} className="app-route-enter">
      {children}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <PropertyProvider>
        <NotificationProvider>
          <PaymentProvider>
            <BrowserRouter>
              <Toaster position="top-right" />
              <RouteTransition>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/signup" element={<Register />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/login" element={<AdminLogin />} />
                  <Route path="/admin/register" element={<AdminRegister />} />
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />
                  <Route element={<SiteLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/properties" element={<Properties />} />
                    <Route path="/properties/map" element={<PropertiesMap />} />
                    <Route path="/properties/type/:type" element={<PropertyTypePage />} />
                    <Route path="/properties/location/:city" element={<PropertyLocationPage />} />
                    <Route path="/property/:id" element={<PropertyDetails />} />
                    <Route path="/about" element={<AboutUs />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/news" element={<NewsUpdates />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/schedule" element={<ProtectedRoute><Schedule /></ProtectedRoute>} />
                    <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                    <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
                    <Route path="/media" element={<ProtectedRoute><Media /></ProtectedRoute>} />
                    <Route path="/add-property" element={<ProtectedRoute><AddProperty /></ProtectedRoute>} />
                    <Route path="/payment/:propertyId" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
                    <Route path="/payment/result" element={<ProtectedRoute><PaymentResult /></ProtectedRoute>} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </RouteTransition>
            </BrowserRouter>
          </PaymentProvider>
        </NotificationProvider>
      </PropertyProvider>
    </AuthProvider>
  );
}

export default App;
