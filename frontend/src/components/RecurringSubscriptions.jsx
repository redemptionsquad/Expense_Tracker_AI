import React from 'react';
import { RefreshCw, ShieldCheck, Zap, ArrowUpRight, CheckCircle2 } from 'lucide-react';

const DEFAULT_RECURRING = [
  { id: '1', name: 'Netflix Premium', amount: 649, category: 'Entertainment', cycle: 'Monthly' },
  { id: '2', name: 'Airtel Broadband', amount: 1199, category: 'Utilities', cycle: 'Monthly' },
  { id: '3', name: 'Spotify Individual', amount: 119, category: 'Entertainment', cycle: 'Monthly' },
  { id: '4', name: 'AWS Cloud Hosting', amount: 1450, category: 'Services', cycle: 'Monthly' },
];

const RecurringSubscriptions = ({ recurringExpenses = [] }) => {
  const displayList = recurringExpenses.length > 0 
    ? recurringExpenses 
    : DEFAULT_RECURRING;

  const totalMonthlyBurn = displayList.reduce((acc, item) => acc + (item.amount || 0), 0);

  return (
    <div className="card-obsidian space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center">
            <RefreshCw size={18} className="spin-slow" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Recurring Subscriptions</h3>
            <p className="text-[11px] text-[var(--text-muted)]">Fixed recurring debits & monthly burn rate</p>
          </div>
        </div>

        <div className="text-right font-mono-num">
          <span className="text-[10px] text-[var(--text-subtle)] block uppercase font-bold">Fixed Burn Rate</span>
          <span className="text-xs font-bold text-cyan-300">
            ₹{totalMonthlyBurn.toLocaleString('en-IN')}/mo
          </span>
        </div>
      </div>

      {/* Subscription Cards List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {displayList.slice(0, 4).map((sub) => (
          <div key={sub.id || sub.name} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-cyan-400 text-xs font-bold shrink-0">
                <Zap size={14} />
              </div>
              <div className="overflow-hidden">
                <p className="font-semibold text-xs text-white truncate">{sub.name}</p>
                <p className="text-[10px] text-[var(--text-subtle)] truncate">{sub.category || 'Subscription'}</p>
              </div>
            </div>

            <div className="text-right font-mono-num shrink-0 pl-2">
              <p className="font-bold text-xs text-white">₹{sub.amount.toLocaleString('en-IN')}</p>
              <span className="text-[9px] text-teal-400 font-semibold uppercase">Auto-Debit</span>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Footer */}
      <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span className="flex items-center gap-1 text-[11px]">
          <ShieldCheck size={14} className="text-emerald-400" />
          {displayList.length} Active Subscriptions Detected
        </span>
        <span className="text-[11px] font-semibold text-cyan-400">
          Monthly Auto-Pay
        </span>
      </div>
    </div>
  );
};

export default RecurringSubscriptions;
