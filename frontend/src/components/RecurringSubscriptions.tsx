import { RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import type { RecurringItem } from '../types';

const DEFAULT_RECURRING: RecurringItem[] = [
  { id: '1', name: 'Netflix Premium', amount: 649, category: 'Entertainment', cycle: 'Monthly' },
  { id: '2', name: 'Airtel Broadband', amount: 1199, category: 'Utilities', cycle: 'Monthly' },
  { id: '3', name: 'Spotify Individual', amount: 119, category: 'Entertainment', cycle: 'Monthly' },
  { id: '4', name: 'AWS Cloud Hosting', amount: 1450, category: 'Services', cycle: 'Monthly' },
];

interface RecurringSubscriptionsProps {
  recurringExpenses?: RecurringItem[];
}

const RecurringSubscriptions = ({ recurringExpenses = [] }: RecurringSubscriptionsProps) => {
  const displayList = recurringExpenses.length > 0 ? recurringExpenses : DEFAULT_RECURRING;

  const totalMonthlyBurn = displayList.reduce((acc, item) => acc + (item.amount || 0), 0);

  return (
    <div className="card-obsidian space-y-4">
      <div className="flex items-center justify-between border-b border-rule pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-stamp">
            <RefreshCw size={16} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold tracking-tight text-ink">Recurring debits</h3>
            <p className="text-[11px] text-ink-soft">Fixed monthly commitments</p>
          </div>
        </div>

        <div className="text-right font-mono-num">
          <span className="block text-[10px] font-semibold text-ink-faint">Fixed burn</span>
          <span className="text-xs font-bold text-stamp">₹{totalMonthlyBurn.toLocaleString('en-IN')}/mo</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {displayList.slice(0, 4).map((sub) => (
          <div
            key={sub.id || sub.name}
            className="flex items-center justify-between rounded-[5px] border border-rule bg-paper px-2.5 py-2"
          >
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] bg-paper-sunken text-stamp">
                <Zap size={13} />
              </div>
              <div className="overflow-hidden">
                <p className="truncate text-xs font-semibold text-ink">{sub.name}</p>
                <p className="truncate text-[10px] text-ink-faint">{sub.category || 'Subscription'}</p>
              </div>
            </div>

            <div className="shrink-0 pl-2 text-right font-mono-num">
              <p className="text-xs font-bold text-ink">₹{sub.amount.toLocaleString('en-IN')}</p>
              <span className="text-[9px] font-semibold text-ink-faint">Auto-debit</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-rule pt-2 text-xs text-ink-soft">
        <span className="flex items-center gap-1 text-[11px]">
          <ShieldCheck size={13} className="text-credit" />
          {displayList.length} active
        </span>
        <span className="text-[11px] font-semibold text-ink-faint">Monthly auto-pay</span>
      </div>
    </div>
  );
};

export default RecurringSubscriptions;
