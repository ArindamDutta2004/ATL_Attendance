import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  CalendarDays,
  BookOpenCheck,
  Images,
  TrendingUp,
  Sparkles,
  Settings,
  Cpu,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Attendance', to: '/attendance', icon: ClipboardCheck },
  { label: 'Calendar', to: '/calendar', icon: CalendarDays },
  { label: 'Class Records', to: '/records', icon: BookOpenCheck },
  { label: 'Photo Gallery', to: '/gallery', icon: Images },
  { label: 'Progress', to: '/progress', icon: TrendingUp },
  { label: 'ATL AI Assistant', to: '/ai', icon: Sparkles },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { logout } = useAuth();
  const { showToast } = useToast();

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Signed out securely', 'info');
    } catch {
      showToast('Logout failed', 'error');
    }
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#10192B] border-r border-slate-200 dark:border-[#1E2E4A]">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200 dark:border-[#1E2E4A]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#176BC0] text-white shadow-glow">
            <Cpu className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide text-slate-900 dark:text-white">
              ATL TRACKER
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Instructor Hub
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-[#176BC0] text-white shadow-[0_0_20px_rgba(23,107,192,0.45)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#17243A] hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-sky-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Sign Out */}
      <div className="border-t border-slate-200 dark:border-[#1E2E4A] p-3">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (~225px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[225px] lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-[240px] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
