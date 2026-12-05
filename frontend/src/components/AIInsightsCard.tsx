import { AlertTriangle, CheckCircle2, Building2, Lightbulb, ShieldAlert } from 'lucide-react';
import type { InsightItem } from '../types';

interface MerchantStat {
  name: string;
  amount: number;
}

interface CategoryStat {
  name: string;
  value: number;
}

interface AIInsightsCardProps {
  insights?: InsightItem[];
  topMerchant?: MerchantStat;
  highestCategory?: CategoryStat;
  totalExpense?: number;
}

const AIInsightsCard = ({
  insights = [],
  topMerchant,
  highestCategory,
}: AIInsightsCardProps) => {
  return (
    <div className="card-obsidian">
      <div className="mb-4 flex items-center justify-between border-b border-rule pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-stamp">
            <Lightbulb size={17} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold tracking-tight text-ink">What the numbers say</h3>
            <p className="text-[11px] text-ink-soft">Automatic notes from this period's activity</p>
          </div>
        </div>
        <span className="badge-pill badge-teal text-[10px]">Auto</span>
      </div>

      <div className="space-y-2.5">
        {insights.length > 0 ? (
          insights.map((item, idx) => {
            let icon = <Lightbulb size={15} className="text-warn" />;
            let rowClass = 'border-rule bg-paper';

            if (item.type === 'warning') {
              icon = <AlertTriangle size={15} className="text-warn" />;
              rowClass = 'border-warn/30 bg-warn/5';
            } else if (item.type === 'danger') {
              icon = <ShieldAlert size={15} className="text-debit" />;
              rowClass = 'border-debit/30 bg-debit/5';
            } else if (item.type === 'success') {
              icon = <CheckCircle2 size={15} className="text-credit" />;
              rowClass = 'border-credit/30 bg-credit/5';
            } else if (item.type === 'info') {
              icon = <Building2 size={15} className="text-stamp" />;
              rowClass = 'border-stamp/30 bg-stamp/5';
            }

            return (
              <div key={idx} className={`flex items-start gap-2.5 rounded-[5px] border px-3 py-2.5 ${rowClass}`}>
                <div className="mt-0.5 shrink-0">{icon}</div>
                <div>
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">{item.message}</p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-[5px] border border-dashed border-rule-strong bg-paper px-4 py-6 text-center text-xs text-ink-soft">
            <Lightbulb size={22} className="text-ink-faint" />
            <p>Import a statement to see notes about your spending.</p>
          </div>
        )}
      </div>

      {(topMerchant || highestCategory) && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-rule pt-3 text-xs">
          {topMerchant && (
            <div className="rounded-[5px] border border-rule bg-paper px-2.5 py-2">
              <span className="block text-[10px] font-semibold text-ink-faint">Top merchant</span>
              <span className="mt-0.5 block truncate font-semibold text-ink">{topMerchant.name}</span>
              <span className="font-mono-num text-[11px] font-semibold text-credit">
                ₹{topMerchant.amount.toLocaleString('en-IN')}
              </span>
            </div>
          )}
          {highestCategory && (
            <div className="rounded-[5px] border border-rule bg-paper px-2.5 py-2">
              <span className="block text-[10px] font-semibold text-ink-faint">Largest category</span>
              <span className="mt-0.5 block truncate font-semibold text-ink">{highestCategory.name}</span>
              <span className="font-mono-num text-[11px] font-semibold text-debit">
                ₹{highestCategory.value.toLocaleString('en-IN')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIInsightsCard;
