import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Register: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }

    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() || undefined,
      });
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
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
          <h1 className="font-serif text-2xl text-[#202720] dark:text-[#F0EFE7]">Create account</h1>
          <p className="mt-1 text-xs text-[#777F76]">
            Begin tracking your consent baselines and privacy notices.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="p-3 rounded-[8px] bg-[#BD5148]/10 border border-[#BD5148]/25 text-[#BD5148] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="full-name" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Full name
              </label>
              <input
                id="full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Johnson"
                className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Phone <span className="text-[#777F76] font-normal">(optional)</span>
              </label>
              <input
                id="reg-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 0100"
                className="w-full bg-white dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] px-3.5 py-2 text-sm text-[#202720] dark:text-[#F0EFE7] placeholder-[#777F76] focus:outline-none focus:border-[#174D32] transition"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 chars, letters & numbers"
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
              {loading ? 'Creating account...' : 'Create account'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-[#777F76]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#174D32] dark:text-[#A8B9A4] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
