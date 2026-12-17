import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Shield, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../api';

export const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError('Missing reset token in URL.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password must be at least 8 characters and include letters and numbers.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.resetPassword(token, newPassword);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] dark:bg-[#121613] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="inline-flex items-center gap-2.5 mb-8">
          <div className="bg-[#174D32] p-1.5 rounded-[8px] text-white">
            <Shield className="w-4 h-4" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[#202720] dark:text-[#F0EFE7]">
            ConsentDrift
          </span>
        </Link>

        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] p-7">
          <h1 className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7]">Set new password</h1>
          <p className="mt-1 text-xs text-[#777F76]">
            Choose a strong password for your account.
          </p>

          {success ? (
            <div className="mt-6 p-3.5 rounded-[8px] bg-[#438A63]/10 border border-[#438A63]/25 text-[#438A63] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password updated. Redirecting to sign in...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div className="p-3 rounded-[8px] bg-[#BD5148]/10 border border-[#BD5148]/25 text-[#BD5148] text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 pr-10 text-sm focus:outline-none focus:border-[#174D32]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777F76]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                  Confirm new password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm focus:outline-none focus:border-[#174D32]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-sm font-medium transition"
              >
                {loading ? 'Updating...' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
