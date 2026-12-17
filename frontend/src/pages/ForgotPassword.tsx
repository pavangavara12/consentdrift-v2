import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../api';

export const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.forgotPassword(email.trim().toLowerCase());
      setDeliveryMode(res.delivery_mode);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Failed to submit password reset request.');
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
          <h1 className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7]">Reset password</h1>
          <p className="mt-1 text-xs text-[#777F76]">
            Enter your registered email address to receive reset instructions.
          </p>

          {submitted ? (
            <div className="mt-6 space-y-4">
              <div className="p-3.5 rounded-[8px] bg-[#438A63]/10 border border-[#438A63]/25 text-[#438A63] text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block">Request processed</span>
                  <span className="text-[#202720] dark:text-[#F0EFE7] mt-0.5 block">
                    {deliveryMode === 'dev_console'
                      ? 'Development mode: check the backend server console for the reset link.'
                      : 'If that email is registered, reset instructions have been sent.'}
                  </span>
                </div>
              </div>
              <Link
                to="/login"
                className="w-full py-2.5 px-4 rounded-[8px] border border-[#E8E7DE] dark:border-[#2A322B] text-center text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F7F6F0] block transition"
              >
                Back to sign in
              </Link>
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
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                  Email address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm focus:outline-none focus:border-[#174D32] transition"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-sm font-medium transition flex items-center justify-center gap-2"
              >
                {loading ? 'Sending...' : 'Send reset link'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
              <div className="text-center">
                <Link to="/login" className="text-xs text-[#777F76] hover:text-[#202720]">
                  Return to sign in
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
