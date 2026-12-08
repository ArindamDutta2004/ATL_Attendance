import { useEffect, useState, useRef } from 'react';
import { Bell, Menu, Cpu, Clock, CheckCircle2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getIstTimeInfo, resolveImageUrl } from '../../utils/formatters';
import { attendanceService } from '../../services/atlService';
import type { ClassSession } from '../../types';

interface HeaderProps {
  onOpenSidebar: () => void;
}

export function Header({ onOpenSidebar }: HeaderProps) {
  const { user } = useAuth();
  const [istInfo, setIstInfo] = useState(() => getIstTimeInfo());
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentSessions, setRecentSessions] = useState<ClassSession[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setIstInfo(getIstTimeInfo());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const res = await attendanceService.getSummary();
        setRecentSessions(res.recentActivity || []);
      } catch {
        // Ignore silent fetch error in notification bell
      }
    }
  };

  const initials = (user?.name || 'Arindam Dutta')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 dark:border-[#1E2E4A] bg-white/90 dark:bg-[#0B1020]/90 px-4 sm:px-6 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="rounded-xl border border-slate-200 dark:border-[#233452] p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#17243A] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Mobile Brand */}
        <div className="flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#176BC0] text-white">
            <Cpu className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-wide text-slate-900 dark:text-white">
            ATL TRACKER
          </span>
        </div>

        {/* Desktop IST Clock Pill */}
        <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] px-3.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
          <Clock className="h-3.5 w-3.5 text-sky-500" />
          <span className="font-medium">{istInfo.formattedDate}</span>
          <span className="text-slate-400">•</span>
          <span className="font-semibold text-sky-600 dark:text-sky-400">
            {istInfo.formattedTime} IST
          </span>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-3">
        <Link
          to="/ai"
          className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-600 dark:text-violet-300 transition hover:bg-violet-500/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>ATL AI</span>
        </Link>

        {/* Notifications */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={toggleNotifications}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] text-slate-600 dark:text-slate-300 hover:border-[#176BC0] hover:text-[#176BC0] dark:hover:text-white transition"
            aria-label="Recent activity notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-[#233452] bg-white dark:bg-[#17243A] p-4 shadow-2xl z-40">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#233452]">
                <h4 className="text-sm font-semibold">Recent Saved Sessions</h4>
                <Link
                  to="/records"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-medium text-sky-500 hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
                {recentSessions.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    No sessions recorded yet.
                  </p>
                ) : (
                  recentSessions.slice(0, 4).map((s) => (
                    <Link
                      key={s._id}
                      to={`/records?id=${s._id}`}
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-[#10192B] transition"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">
                          #{s.serialNumber} • {s.className} {s.section}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {s.todaysTopic}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <Link
          to="/settings"
          className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] py-1 pl-1.5 pr-3 hover:border-[#176BC0] transition"
        >
          {user?.profileImage ? (
            <img
              src={resolveImageUrl(user.profileImage)}
              alt={user.name}
              className="h-7 w-7 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#176BC0] text-xs font-bold text-white">
              {initials}
            </div>
          )}
          <div className="hidden sm:block text-left leading-tight">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {user?.name || 'Arindam Dutta'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              @{user?.username || 'ArindamATL'}
            </p>
          </div>
        </Link>
      </div>
    </header>
  );
}
