import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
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
import MediaDemo from './pages/MediaDemo';
import Messages from './pages/Messages';
import Payment from './pages/Payment';
import Privacy from './pages/Privacy';
import Profile from './pages/Profile';
import Properties from './pages/Properties';
import PropertiesMap from './pages/PropertiesMap';
import PropertyDetails from './pages/PropertyDetails';
import PropertyTypePage from './pages/PropertyTypePage';
import Register from './pages/Register';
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

function App() {
  return (
    <AuthProvider>
      <PropertyProvider>
        <NotificationProvider>
          <PaymentProvider>
            <BrowserRouter>
              <Toaster position="top-right" />
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/signup" element={<Register />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin/register" element={<AdminRegister />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route element={<SiteLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/properties" element={<Properties />} />
                  <Route path="/properties/map" element={<PropertiesMap />} />
                  <Route path="/properties/type/:type" element={<PropertyTypePage />} />
                  <Route path="/property/:id" element={<PropertyDetails />} />
                  <Route path="/about" element={<AboutUs />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/media-demo" element={<MediaDemo />} />
                  <Route path="/schedule" element={<ProtectedRoute><Schedule /></ProtectedRoute>} />
                  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
                  <Route path="/add-property" element={<ProtectedRoute><AddProperty /></ProtectedRoute>} />
                  <Route path="/payment/:propertyId" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </PaymentProvider>
        </NotificationProvider>
      </PropertyProvider>
    </AuthProvider>
  );
}

export default App;
