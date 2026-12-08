import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Cpu } from 'lucide-react';

export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1020] text-slate-200">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#176BC0] text-white shadow-glow animate-pulse">
          <Cpu className="h-6 w-6" />
        </div>
        <p className="mt-4 text-sm font-medium text-slate-400">
          Verifying instructor session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
