import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import { forgotPassword } from '../api';
import { ApiError } from '../types';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [resetPath, setResetPath] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    setResetPath('');
    try {
      const result = await forgotPassword(email);
      setMessage(result.message);
      if (result.resetPath) {
        setResetPath(result.resetPath);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start password reset.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-[6px] border border-rule-strong bg-paper-raised p-6 shadow-sheet">
        <Link to="/login" className="mb-4 inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
          <ArrowLeft size={14} /> Back to sign in
        </Link>
        <h1 className="font-display text-2xl font-bold text-ink">Reset password</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Enter your account email. If it exists, we will prepare a reset link.
        </p>

        <form className="mt-5 space-y-3" onSubmit={handleSubmit}>
          <label className="block text-xs font-semibold text-ink-soft">Email</label>
          <div className="relative">
            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              type="email"
              className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken py-2.5 pl-9 pr-3 text-sm text-ink"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-xs text-debit">{error}</p>}
          {message && <p className="text-xs text-credit">{message}</p>}
          {resetPath && (
            <p className="rounded-[5px] border border-stamp/30 bg-stamp/5 px-3 py-2 text-xs text-ink">
              Local reset link:{' '}
              <Link className="font-semibold text-stamp underline" to={resetPath}>
                continue here
              </Link>
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-emerald w-full justify-center py-2.5 text-sm font-semibold">
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ForgotPassword;
