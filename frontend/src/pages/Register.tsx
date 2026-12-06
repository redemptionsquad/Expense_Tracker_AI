import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
import { ApiError } from '../types';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!acceptPrivacy) {
      setError('Please accept the privacy notice to create an account.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setIsLoading(true);
    try {
      await register(name, email, password, acceptPrivacy);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.response.data.error || 'Could not create the account. Check your details and try again.');
      } else {
        setError('Could not create the account. Check your details and try again.');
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
              Start your own ledger in a minute.
            </h2>

            <ul className="space-y-3 text-xs">
              <li className="flex items-start gap-2.5">
                <Check size={15} className="mt-0.5 shrink-0 text-[#7ec8a4]" />
                <span className="text-paper-raised/85">Drop in a PDF or CSV from any major bank.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={15} className="mt-0.5 shrink-0 text-[#7ec8a4]" />
                <span className="text-paper-raised/85">Rules categorise first; AI handles the rest.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check size={15} className="mt-0.5 shrink-0 text-[#7ec8a4]" />
                <span className="text-paper-raised/85">Compare month over month, entry by entry.</span>
              </li>
            </ul>
          </div>

          <div className="flex items-center justify-between border-t border-paper-raised/15 pt-3 text-[11px] text-paper-raised/50">
            <span>Free to start</span>
            <span>No card required</span>
          </div>
        </div>

        {/* Create account */}
        <div className="flex flex-col justify-center bg-paper-raised p-8 md:col-span-7 md:p-10">
          <div className="mb-6">
            <h3 className="font-display text-2xl font-bold tracking-tight text-ink">Create account</h3>
            <p className="mt-1 text-xs text-ink-soft">
              Set up a workspace for your statements.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-[5px] border border-debit/30 bg-debit/10 px-3 py-2.5 text-xs font-medium text-debit animate-fadeIn">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Full name</label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-faint">
                  <User size={16} />
                </div>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint"
                />
              </div>
            </div>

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

            <label className="flex items-start gap-2 rounded-[5px] border border-rule bg-paper px-3 py-2.5 text-[11px] leading-relaxed text-ink-soft">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={acceptPrivacy}
                onChange={(e) => setAcceptPrivacy(e.target.checked)}
              />
              <span>
                I understand statements stay in my account, AI is off by default, and optional AI may
                send merchant text to LLM providers only when I turn it on in Settings.
              </span>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-emerald mt-2 w-full justify-center py-2.5 text-sm font-semibold"
            >
              {isLoading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-paper-raised/40 border-t-paper-raised" />
              ) : (
                <>
                  <span>Create account</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="mt-7 text-center text-xs text-ink-soft">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-stamp hover:text-stamp-deep">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
