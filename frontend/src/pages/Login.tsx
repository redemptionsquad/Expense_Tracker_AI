import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { ApiError } from '../types';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.response.data.error || 'Those details did not match. Check your email and password.');
      } else {
        setError('Those details did not match. Check your email and password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4 sm:p-6 lg:p-8">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[6px] border border-rule-strong shadow-sheet md:grid-cols-12">
        {/* Passbook cover */}
        <div className="relative flex flex-col justify-between bg-ink p-8 text-paper-raised md:col-span-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[5px] border border-paper-raised/30 bg-paper-raised font-display text-base font-extrabold text-ink">
              ₹
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight">ExpenseAI</span>
          </div>

          <div className="my-8">
            <h2 className="mb-4 font-display text-2xl font-bold leading-tight tracking-tight">
              Every statement, read like a ledger.
            </h2>

            <div className="rounded-[5px] border border-paper-raised/20">
              <div className="flex items-baseline justify-between border-b border-paper-raised/15 px-3 py-2 font-mono text-[10px] font-medium text-paper-raised/50">
                <span>Specimen statement</span>
                <span>Nov 2026</span>
              </div>
              <ul className="divide-y divide-paper-raised/10 font-mono text-xs">
                <li className="flex items-center justify-between px-3 py-2">
                  <span className="text-paper-raised/80">Salary credit</span>
                  <span className="tabular-nums text-[#7ec8a4]">+ 85,000.00</span>
                </li>
                <li className="flex items-center justify-between px-3 py-2">
                  <span className="text-paper-raised/80">Rent</span>
                  <span className="tabular-nums text-[#e8a59b]">− 22,000.00</span>
                </li>
                <li className="flex items-center justify-between px-3 py-2">
                  <span className="text-paper-raised/80">Groceries</span>
                  <span className="tabular-nums text-[#e8a59b]">− 6,480.50</span>
                </li>
                <li className="flex items-center justify-between border-t border-paper-raised/20 px-3 py-2">
                  <span className="font-semibold text-paper-raised">Net</span>
                  <span className="font-semibold tabular-nums text-paper-raised">+ 56,519.50</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-paper-raised/15 pt-3 text-[11px] text-paper-raised/50">
            <span>CSV, PDF, Excel</span>
            <span>Rule-first, AI-assisted</span>
          </div>
        </div>

        {/* Sign in */}
        <div className="flex flex-col justify-center bg-paper-raised p-8 md:col-span-7 md:p-10">
          <div className="mb-6">
            <h3 className="font-display text-2xl font-bold tracking-tight text-ink">Sign in</h3>
            <p className="mt-1 text-xs text-ink-soft">
              Open your workspace to review this month's statement.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-[5px] border border-debit/30 bg-debit/10 px-3 py-2.5 text-xs font-medium text-debit animate-fadeIn">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Email</label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-faint">
                  <Mail size={16} />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Password</label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-faint">
                  <Lock size={16} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-ink-faint"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-ink-faint hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-[11px] font-semibold text-stamp hover:text-stamp-deep">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-emerald mt-2 w-full justify-center py-2.5 text-sm font-semibold"
            >
              {isLoading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-paper-raised/40 border-t-paper-raised" />
              ) : (
                <>
                  <span>Open workspace</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="mt-7 text-center text-xs text-ink-soft">
            No account yet?{' '}
            <Link to="/register" className="font-semibold text-stamp hover:text-stamp-deep">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
