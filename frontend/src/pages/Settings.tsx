import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Download,
  KeyRound,
  Trash2,
  Bot,
  FileWarning,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  changePassword,
  deleteAccount,
  exportTransactionsCsv,
  updatePreferences,
} from '../api';
import { ApiError } from '../types';

const Settings = () => {
  const { user, setUser, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [aiEnabled, setAiEnabled] = useState(user?.aiEnabled === true);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const flash = (text: string) => {
    setMessage(text);
    setError('');
  };

  const fail = (err: unknown, fallback: string) => {
    setMessage('');
    setError(err instanceof ApiError ? err.message : fallback);
  };

  const handleAcceptPrivacy = async () => {
    setPrivacyBusy(true);
    try {
      const updated = await updatePreferences({ acceptPrivacy: true });
      setUser(updated);
      flash('Privacy notice accepted.');
    } catch (err) {
      fail(err, 'Could not save privacy preference.');
    } finally {
      setPrivacyBusy(false);
    }
  };

  const handleToggleAi = async () => {
    const next = !aiEnabled;
    setAiBusy(true);
    try {
      const updated = await updatePreferences({ aiEnabled: next });
      setAiEnabled(updated.aiEnabled === true);
      setUser(updated);
      flash(
        next
          ? 'AI assist is on. Statement text may be sent to LLM providers when rules are unsure.'
          : 'AI assist is off. Only local rules will categorize transactions.',
      );
      await refreshUser();
    } catch (err) {
      fail(err, 'Could not update AI preference.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleExport = async () => {
    setExportBusy(true);
    try {
      const blob = await exportTransactionsCsv();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `expenseai-export-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      flash('CSV export downloaded.');
    } catch (err) {
      fail(err, 'Could not export transactions.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordBusy(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      flash(result.message);
    } catch (err) {
      fail(err, 'Could not change password.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!window.confirm('Delete your account and all transactions permanently?')) {
      return;
    }
    setDeleteBusy(true);
    try {
      await deleteAccount(deletePassword);
      await logout();
      navigate('/register');
    } catch (err) {
      fail(err, 'Could not delete account.');
      setDeleteBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Privacy, AI controls, export, and account security for {user?.email}
        </p>
      </div>

      {message && (
        <div className="rounded-[5px] border border-credit/30 bg-credit/5 px-3 py-2 text-sm text-credit">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-[5px] border border-debit/30 bg-debit/5 px-3 py-2 text-sm text-debit">
          {error}
        </div>
      )}

      <section className="card-obsidian space-y-3">
        <div className="flex items-center gap-2.5 border-b border-rule pb-3">
          <Shield size={17} className="text-stamp" />
          <div>
            <h2 className="text-sm font-bold text-ink">Privacy notice</h2>
            <p className="text-[11px] text-ink-soft">
              Your statements stay in your account. Optional AI may send merchant narrations to
              third-party LLM APIs for categorization only.
            </p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-ink-soft">
          We store transactions you import, learn from category corrections you make, and never sell
          your bank data. Password-protected PDFs are unlocked only for parsing and are not kept on
          disk after upload.
        </p>
        {user?.privacyAcceptedAt ? (
          <p className="text-xs font-semibold text-credit">
            Accepted {new Date(user.privacyAcceptedAt).toLocaleString()}
          </p>
        ) : (
          <button
            onClick={() => void handleAcceptPrivacy()}
            disabled={privacyBusy}
            className="btn-emerald px-4 py-2 text-xs font-semibold"
          >
            {privacyBusy ? 'Saving…' : 'I understand and accept'}
          </button>
        )}
      </section>

      <section className="card-obsidian space-y-3">
        <div className="flex items-center gap-2.5 border-b border-rule pb-3">
          <Bot size={17} className="text-stamp" />
          <div>
            <h2 className="text-sm font-bold text-ink">AI categorization</h2>
            <p className="text-[11px] text-ink-soft">
              Off by default. Turn on only if you want LLM help for unknown merchants.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">{aiEnabled ? 'AI assist is on' : 'AI assist is off'}</p>
            <p className="text-[11px] text-ink-soft">
              {aiEnabled
                ? 'Unfamiliar narrations may be sent to configured LLM providers.'
                : 'Only local rules and your corrections will categorize uploads.'}
            </p>
          </div>
          <button
            onClick={() => void handleToggleAi()}
            disabled={aiBusy}
            className={`rounded-[5px] border px-3 py-1.5 text-xs font-semibold ${
              aiEnabled
                ? 'border-credit/40 bg-credit/10 text-credit'
                : 'border-rule-strong bg-paper-sunken text-ink-soft'
            }`}
          >
            {aiBusy ? 'Updating…' : aiEnabled ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      </section>

      <section className="card-obsidian space-y-3">
        <div className="flex items-center gap-2.5 border-b border-rule pb-3">
          <Download size={17} className="text-stamp" />
          <div>
            <h2 className="text-sm font-bold text-ink">Export data</h2>
            <p className="text-[11px] text-ink-soft">Download your full ledger as CSV.</p>
          </div>
        </div>
        <button
          onClick={() => void handleExport()}
          disabled={exportBusy}
          className="btn-emerald px-4 py-2 text-xs font-semibold"
        >
          {exportBusy ? 'Preparing…' : 'Download CSV export'}
        </button>
      </section>

      <section className="card-obsidian space-y-3">
        <div className="flex items-center gap-2.5 border-b border-rule pb-3">
          <KeyRound size={17} className="text-stamp" />
          <div>
            <h2 className="text-sm font-bold text-ink">Change password</h2>
            <p className="text-[11px] text-ink-soft">Use at least 8 characters.</p>
          </div>
        </div>
        <form className="space-y-3" onSubmit={handleChangePassword}>
          <input
            type="password"
            className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2.5 text-sm text-ink"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <input
            type="password"
            className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2.5 text-sm text-ink"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            required
          />
          <button type="submit" disabled={passwordBusy} className="btn-emerald px-4 py-2 text-xs font-semibold">
            {passwordBusy ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </section>

      <section className="card-obsidian space-y-3 border-debit/20">
        <div className="flex items-center gap-2.5 border-b border-rule pb-3">
          <Trash2 size={17} className="text-debit" />
          <div>
            <h2 className="text-sm font-bold text-ink">Delete account</h2>
            <p className="text-[11px] text-ink-soft">
              Permanently removes your account, transactions, and learned categories.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-[5px] border border-warn/30 bg-warn/5 px-3 py-2 text-xs text-ink-soft">
          <FileWarning size={14} className="mt-0.5 shrink-0 text-warn" />
          This cannot be undone. Export your CSV first if you want a backup.
        </div>
        <form className="space-y-3" onSubmit={handleDeleteAccount}>
          <input
            type="password"
            className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2.5 text-sm text-ink"
            placeholder="Confirm with your password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={deleteBusy}
            className="rounded-[5px] border border-debit/40 bg-debit/10 px-3 py-2 text-xs font-semibold text-debit"
          >
            {deleteBusy ? 'Deleting…' : 'Delete my account'}
          </button>
        </form>
      </section>
    </div>
  );
};

export default Settings;
