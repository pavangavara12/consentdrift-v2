import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Shield, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Unable to sign in.');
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
          <div>
            <span className="text-[15px] font-semibold tracking-tight text-[#202720] dark:text-[#F0EFE7] block leading-none">
              ConsentDrift
            </span>
            <span className="text-[10px] text-[#777F76] block mt-0.5 leading-none">
              Privacy Intelligence
            </span>
          </div>
        </Link>

        <div className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] p-7">
          <h1 className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7]">Sign in</h1>
          <p className="mt-1 text-xs text-[#777F76]">
            Access your consent baselines, evidence, and privacy alerts.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="p-3 rounded-[8px] bg-[#BD5148]/10 border border-[#BD5148]/25 text-[#BD5148] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs text-[#174D32] dark:text-[#A8B9A4] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 pr-10 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777F76] hover:text-[#202720]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-sm font-medium transition flex items-center justify-center gap-2"
            >
              {loading ? 'Signing in...' : 'Sign in'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-[#777F76]">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-[#174D32] dark:text-[#A8B9A4] font-medium hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
};
