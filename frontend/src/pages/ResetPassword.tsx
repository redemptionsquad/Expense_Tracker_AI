import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { resetPassword } from '../api';
import { ApiError } from '../types';

const ResetPassword = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = useMemo(() => params.get('token') || '', [params]);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) {
      setError('Missing reset token.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await resetPassword(token, password);
      setMessage(result.message);
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="w-full max-w-md rounded-[6px] border border-rule-strong bg-paper-raised p-6 shadow-sheet">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound size={18} className="text-stamp" />
          <h1 className="font-display text-2xl font-bold text-ink">Choose a new password</h1>
        </div>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <input
            type="password"
            className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2.5 text-sm text-ink"
            placeholder="New password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
          {error && <p className="text-xs text-debit">{error}</p>}
          {message && <p className="text-xs text-credit">{message}</p>}
          <button
            type="submit"
            disabled={busy || !token}
            className="btn-emerald w-full justify-center py-2.5 text-sm font-semibold"
          >
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </form>
        <Link to="/login" className="mt-4 inline-block text-xs font-semibold text-ink-soft">
          Back to sign in
        </Link>
      </div>
    </div>
  );
};

export default ResetPassword;
