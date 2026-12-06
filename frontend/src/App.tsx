import { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import type { ApiError, LayoutOutletContext } from './types';
import './index.css';

// The upload dialog is only needed after a user action, so keep it (and its
// dependency tree) out of the initial bundle.
const UploadModal = lazy(() => import('./components/UploadModal'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Settings = lazy(() => import('./pages/Settings'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60_000,
      // Retry transient failures once, but never retry 4xx responses such as
      // an expired session or a validation error.
      retry: (failureCount, error) => {
        const status = (error as ApiError | undefined)?.response?.status;
        if (status && status < 500) return false;
        return failureCount < 1;
      },
    },
  },
});

const Layout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const handleUploadSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const outletContext: LayoutOutletContext = {
    openUploadModal: () => setIsUploadOpen(true),
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper md:flex-row">
      <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenUpload={() => setIsUploadOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet context={outletContext} />
        </main>
      </div>

      <Suspense fallback={null}>
        <UploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onUploadSuccess={handleUploadSuccess}
        />
      </Suspense>
    </div>
  );
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <Suspense
            fallback={
              <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper text-ink">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-rule-strong border-t-stamp"></div>
                <p className="text-sm font-semibold text-ink-soft">Opening your ledger…</p>
              </div>
            }
          >
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Routes>
          </Suspense>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
