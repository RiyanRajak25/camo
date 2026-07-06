// CampusMobility - Mappls Integrated Version 1.0.1
import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { db } from './firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { NotificationManager } from './components/shared/NotificationManager';
import { initNativeApp, requestNativePermissions, isNative } from './services/nativeService';
import { SplashScreen } from './components/shared/SplashScreen';
import { CallProvider } from './contexts/CallContext';
import { CallOverlay } from './components/shared/CallOverlay';
import { VehicleCategoriesProvider } from './contexts/VehicleCategoriesContext';

// Eagerly loaded Rider components for instant navigation
import RiderHome from './components/rider/RiderHome';
import ActiveTrip from './components/rider/ActiveTrip';
import { Profile } from './components/shared/Profile';
import { TripHistory } from './hooks/TripHistory';
import SupportTickets from './components/shared/SupportTickets';
import RideSharing from './components/rider/RideSharing';

// Lazy load other components to save bundle size
const Login = React.lazy(() => import('./components/auth/Login'));
const DriverDashboard = React.lazy(() => import('./components/driver/DriverDashboard'));
const DriverScheduledRides = React.lazy(() => import('./components/driver/DriverScheduledRides'));
const DriverActiveRide = React.lazy(() => import('./components/driver/DriverActiveRide'));
const Wallet = React.lazy(() => import('./components/shared/Wallet').then(m => ({ default: m.Wallet })));
const SecureManagementConsole = React.lazy(() => import('./components/admin/SecureManagementConsole'));
const HoneypotAdminPanel = React.lazy(() => import('./components/admin/HoneypotAdminPanel'));
const DriverOnboarding = React.lazy(() => import('./components/driver/DriverOnboarding'));
const PhoneNumberPrompt = React.lazy(() => import('./components/auth/PhoneNumberPrompt'));
const MapScreen = React.lazy(() => import('./components/rider/MapScreen'));
const CampusAssistant = React.lazy(() => import('./components/shared/CampusAssistant'));
const PrivacyPolicy = React.lazy(() => import('./components/shared/PrivacyPolicy'));

import { MaintenanceScreen } from './components/shared/MaintenanceScreen';
import { useSystemConfig } from './hooks/useSystemConfig';
import BottomNav from './components/shared/BottomNav';
const SubscriptionPanel = React.lazy(() => import('./components/rider/SubscriptionPanel'));

import { useLocation } from 'react-router-dom';

function AppContent() {
  const { user, profile, loading: authLoading, isAuthReady, needsPhoneNumber } = useAuth();
  const { config, loading: configLoading } = useSystemConfig();
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [isDbConnected, setIsDbConnected] = useState<boolean | null>(null);
  const location = useLocation();

  // --- Global Theme Management ---
  useEffect(() => {
    const applyTheme = () => {
      const isLight = localStorage.getItem('theme') === 'light';
      if (isLight) {
        document.documentElement.classList.add('theme-light');
      } else {
        document.documentElement.classList.remove('theme-light');
      }
    };

    // Apply on mount
    applyTheme();

    // Listen for theme changes from other components (Profile)
    window.addEventListener('theme-change', applyTheme);
    return () => window.removeEventListener('theme-change', applyTheme);
  }, []);

  useEffect(() => {
    // Initialize native features if running on Android/iOS
    if (isNative) {
      initNativeApp();
      requestNativePermissions();
    }
    
    // Assume DB is connected unless a real error occurs in AuthContext/Services
    setIsDbConnected(true);

    // Sequence the loading:
    // 1. Mandatory 400ms for a snappy load transition
    // 2. But don't wait forever for auth/config to be 'false' if they are stuck
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 400);

    // Safeguard: Force loading state to false after 6 seconds total
    const fallbackTimer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 6000);

    return () => {
      clearTimeout(timer);
      clearTimeout(fallbackTimer);
    };
  }, []);

  // Cache the user's role in localStorage so that on next launch we can
  // immediately route to the correct screen even if Firestore is slow/down.
  useEffect(() => {
    if (profile?.role) {
      localStorage.setItem('cached_user_role', profile.role);
    }
  }, [profile?.role]);

  // The cached role lets us show DriverDashboard even before Firestore
  // returns the profile (prevents stuck-on-splash when quota is exceeded).
  const cachedRole = localStorage.getItem('cached_user_role');

  // Update effective loading state based on actual loading AND the splash timer
  useEffect(() => {
    // We only hide the initial screen once:
    // When (3s splash is done AND auth/config are ready) OR after our safeguard timeout
    if (!showSplash && !authLoading && !configLoading && isAuthReady) {
      setIsInitialLoading(false);
    }
  }, [showSplash, authLoading, configLoading, isAuthReady]);

  const isMaintenanceActive = config?.maintenanceMode && 
                              profile?.role !== 'admin' && 
                              location.pathname !== '/login';

  const showBottomNav = user && 
                       profile?.role !== 'driver' && 
                       !['/login', '/map', '/active-trip', '/driver-onboarding', '/management-console-v1-secure', '/admin'].includes(location.pathname);

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-50 font-sans selection:bg-emerald-500/30 overflow-x-hidden">
      {isDbConnected === false && (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-red-500 text-white text-[10px] py-1 px-4 pt-[calc(var(--sat)+4px)] text-center font-black uppercase tracking-[0.2em] shadow-lg">
          Database connection issue. Check FIREBASE_DATABASE_ID.
        </div>
      )}

      {config?.maintenanceMode && profile?.role === 'admin' && (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-amber-500 text-black text-[10px] py-1 px-4 pt-[calc(var(--sat)+4px)] text-center font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2 shadow-lg">
          <span>⚠️ Maintenance Mode ACTIVE</span>
        </div>
      )}

      <AnimatePresence mode="wait">
        {isInitialLoading ? (
          <SplashScreen key="splash" />
        ) : isMaintenanceActive ? (
          <MaintenanceScreen key="maintenance" />
        ) : (
          <motion.div 
            key="app-main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="h-full w-full"
          >
            <React.Suspense fallback={<div className="fixed inset-0 bg-zinc-950" />}>
              <NotificationManager>
                {needsPhoneNumber && <PhoneNumberPrompt />}
                
                <AnimatePresence mode="wait">
                  <motion.div
                    key={location.pathname}
                    initial={{ opacity: 0, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.99 }}
                    transition={{ 
                      duration: 0.15, 
                      ease: 'easeInOut' 
                    }}
                    className="h-full w-full"
                  >
                    <Routes location={location}>
                      <Route 
                        path="/login" 
                        element={!user ? <Login /> : <Navigate to="/" replace />} 
                      />
                      
                      <Route
                        path="/"
                        element={
                          user ? (
                            (profile?.role || cachedRole) === 'driver' ? <DriverDashboard /> : <RiderHome />
                          ) : (
                            <Navigate to="/login" replace />
                          )
                        }
                      />

                      <Route
                        path="/profile"
                        element={user ? <Profile /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/wallet"
                        element={user ? <Wallet /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/history"
                        element={user ? <TripHistory /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/support"
                        element={user ? <SupportTickets /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/assistant"
                        element={user ? <CampusAssistant /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/driver-onboarding"
                        element={user ? <DriverOnboarding /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/scheduled-rides"
                        element={user && (profile?.role || cachedRole) === 'driver' ? <DriverScheduledRides /> : <Navigate to="/" replace />}
                      />

                      <Route
                        path="/active-ride"
                        element={user && (profile?.role || cachedRole) === 'driver' ? <DriverActiveRide /> : <Navigate to="/" replace />}
                      />

                      <Route
                        path="/active-trip"
                        element={user ? <ActiveTrip /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/ride-sharing"
                        element={user ? <RideSharing /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/map"
                        element={user ? <MapScreen /> : <Navigate to="/login" replace />}
                      />

                      <Route
                        path="/management-console-v1-secure"
                        element={user && (profile?.role || cachedRole) === 'admin' ? <SecureManagementConsole /> : <Navigate to="/" replace />}
                      />

                      <Route
                        path="/admin"
                        element={<HoneypotAdminPanel />}
                      />

                      <Route
                        path="/privacy"
                        element={<PrivacyPolicy />}
                      />

                      <Route
                        path="/subscription"
                        element={user ? <SubscriptionPanel /> : <Navigate to="/login" replace />}
                      />

                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </motion.div>
                </AnimatePresence>

                {showBottomNav && <BottomNav />}
              </NotificationManager>
            </React.Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <VehicleCategoriesProvider>
          <CallProvider>
            <Router>
              <AppContent />
              <CallOverlay />
            </Router>
          </CallProvider>
        </VehicleCategoriesProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
