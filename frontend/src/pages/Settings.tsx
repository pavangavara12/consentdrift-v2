import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Sun, Moon, Trash2, KeyRound, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api';
import { PageHeader, FormInput, ConfirmDialog } from '../components/ui';

export const Settings: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const [exporting, setExporting] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({ full_name: fullName.trim(), phone: phone.trim() });
      await refreshUser();
      showToast('Profile updated.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      showToast('Password must be 8+ chars with letters and numbers.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to change password.', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const data = await api.exportAccountJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consentdrift_export_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Account data exported.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmPhrase !== 'DELETE MY ACCOUNT' || !deletePassword) {
      showToast("Enter your password and type 'DELETE MY ACCOUNT'.", 'error');
      return;
    }
    setDeleting(true);
    try {
      await api.deleteAccount(deletePassword, confirmPhrase);
      await logout();
      navigate('/');
    } catch (err: any) {
      showToast(err.message || 'Account deletion failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 pb-10">
      <PageHeader
        title="Settings"
        description="Manage your profile, security, interface preferences, and data exports."
      />

      {/* Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <UserIcon className="w-4 h-4 text-[#174D32] dark:text-[#A8B9A4]" />
          Profile
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <FormInput label="Email Address" value={user?.email || ''} disabled className="opacity-70" />
          <FormInput label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Theme Preferences */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium">Preferences</h2>
          <p className="text-xs text-[#777F76] mt-0.5">Select your preferred interface theme.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-medium border transition ${
              theme === 'light'
                ? 'bg-[#EDE8D9] border-[#174D32] text-[#174D32]'
                : 'border-[#E8E7DE] dark:border-[#2A322B] text-[#777F76]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Ivory Light
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-medium border transition ${
              theme === 'dark'
                ? 'bg-[#174D32]/30 border-[#A8B9A4] text-[#A8B9A4]'
                : 'border-[#E8E7DE] dark:border-[#2A322B] text-[#777F76]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>
      </div>

      {/* Security */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <KeyRound className="w-4 h-4 text-[#174D32] dark:text-[#A8B9A4]" />
          Security &amp; Password
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormInput label="Current Password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          <FormInput label="New Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          <FormInput label="Confirm Password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPwd}
            className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium disabled:opacity-50 transition"
          >
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Data Export */}
      <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium">Data Export</h2>
          <p className="text-xs text-[#777F76] mt-0.5">
            Download your consents, evidence, analyses, and clarification drafts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0] transition"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export JSON'}
          </button>
          <a
            href={api.getAccountReportPdfUrl()}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-xs font-medium hover:bg-[#F7F6F0] transition"
          >
            <Download className="w-3.5 h-3.5" />
            Audit PDF
          </a>
        </div>
      </div>

      {/* Account Deletion */}
      <div className="bg-white dark:bg-[#181D19] border border-[#BD5148]/30 rounded-[10px] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[#BD5148]">
          <Trash2 className="w-4 h-4" />
          Account Deletion
        </div>
        <p className="text-xs text-[#777F76]">
          Permanently remove your account and all stored consent baselines, evidence, analyses, and drafts.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput label="Current Password" type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
          <FormInput label="Type DELETE MY ACCOUNT" value={confirmPhrase} onChange={(e) => setConfirmPhrase(e.target.value)} placeholder="DELETE MY ACCOUNT" />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="px-4 py-2 rounded-[8px] bg-[#BD5148] hover:opacity-90 text-white text-xs font-medium transition"
          >
            Delete Account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Permanently Delete Account"
        description="This action cannot be undone. All your consents, evidence, analyses, alerts, and drafts will be permanently erased."
        confirmLabel="Permanently Delete"
        danger
        loading={deleting}
      />
    </div>
  );
};
