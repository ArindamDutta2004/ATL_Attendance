import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Lock,
  Moon,
  Shield,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { attendanceService, authService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { resolveImageUrl } from '../utils/formatters';

interface SystemStatus {
  database: { connected: boolean; state: string };
  photoStorage: { provider: string; cloudinaryConfigured: boolean };
  ai: { provider: string; configured: boolean; model: string };
  totalSessions: number;
  appVersion: string;
}

export function Settings() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // System status
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  useEffect(() => {
    authService
      .getSystemStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile(name.trim(), profileFile);
      setUser(updated);
      setProfileFile(null);
      showToast('Instructor profile updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update profile'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to change password'), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleBackupExport = async (type: 'pdf' | 'excel') => {
    setExporting(type);
    try {
      await attendanceService.downloadExport(type);
      showToast(`Backup exported as ${type.toUpperCase()}`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Backup export failed'), 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your instructor profile, security, workspace theme, and backups.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <User className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-semibold">Instructor Profile</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="flex items-center gap-4">
              {user?.profileImage ? (
                <img
                  src={resolveImageUrl(user.profileImage)}
                  alt={user.name}
                  className="h-16 w-16 rounded-2xl object-cover border border-[#233452]"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#176BC0] text-xl font-bold text-white">
                  {(user?.name || 'AD')
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}
              <div>
                <label className="cursor-pointer rounded-xl border border-slate-300 dark:border-[#233452] px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#10192B]">
                  <span>{profileFile ? profileFile.name : 'Change Profile Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProfileFile(e.target.files?.[0] || null)}
                  />
                </label>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Single authorized instructor account
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Username
              </label>
              <input
                type="text"
                value={user?.username || 'ArindamATL'}
                disabled
                className="uiverse-input opacity-70 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Instructor Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="uiverse-input"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="uiverse-glow-btn rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </SpotlightCard>

        {/* Security */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <Lock className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold">Security &amp; Password</h2>
          </div>

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="uiverse-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="uiverse-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="uiverse-input"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="uiverse-glow-btn rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingPassword ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </SpotlightCard>

        {/* Appearance */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#233452] pb-3.5">
            {theme === 'dark' ? (
              <Moon className="h-5 w-5 text-violet-400" />
            ) : (
              <Sun className="h-5 w-5 text-amber-400" />
            )}
            <h2 className="text-base font-semibold">Appearance</h2>
          </div>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Choose your preferred workspace theme. Dark Navy is the default ATL TRACKER theme.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 rounded-2xl border p-4 text-sm font-semibold transition ${
                theme === 'dark'
                  ? 'border-[#176BC0] bg-[#176BC0]/20 text-white shadow-glow'
                  : 'border-slate-200 dark:border-[#233452]'
              }`}
            >
              <Moon className="h-4 w-4 text-sky-400" />
              <span>Dark Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 rounded-2xl border p-4 text-sm font-semibold transition ${
                theme === 'light'
                  ? 'border-[#176BC0] bg-[#176BC0]/15 text-sky-700'
                  : 'border-slate-200 dark:border-[#233452]'
              }`}
            >
              <Sun className="h-4 w-4 text-amber-400" />
              <span>Light Mode</span>
            </button>
          </div>
        </SpotlightCard>

        {/* Data Management */}
        <SpotlightCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#233452] pb-3.5">
            <Shield className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-semibold">Data Management &amp; System Status</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] px-3.5 py-2.5">
              <span className="flex items-center gap-2 font-medium">
                <Database className="h-4 w-4 text-sky-400" />
                MongoDB Atlas
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  status?.database.connected ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {status?.database.state || 'Checking...'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] px-3.5 py-2.5">
              <span className="flex items-center gap-2 font-medium">
                <ImageIcon className="h-4 w-4 text-cyan-400" />
                Photo Storage
              </span>
              <span className="font-semibold text-slate-300">
                {status?.photoStorage.provider || 'Checking...'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B] px-3.5 py-2.5">
              <span className="flex items-center gap-2 font-medium">
                <Sparkles className="h-4 w-4 text-violet-400" />
                AI Engine
              </span>
              <span className="font-semibold text-slate-300">
                {status?.ai.configured
                  ? `${status.ai.provider} (${status.ai.model})`
                  : 'Not configured'}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => handleBackupExport('excel')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-500 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{exporting === 'excel' ? 'Exporting...' : 'Export Full Excel Backup'}</span>
            </button>
            <button
              onClick={() => handleBackupExport('pdf')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>{exporting === 'pdf' ? 'Exporting...' : 'Export Full PDF Backup'}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            ATL TRACKER – Instructor Workspace v{status?.appVersion || '1.0.0'} • Total Saved Sessions:{' '}
            {status?.totalSessions ?? 0}
          </p>
        </SpotlightCard>
      </div>
    </div>
  );
}
