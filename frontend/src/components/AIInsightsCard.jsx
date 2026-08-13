import React from 'react';
import { Sparkles, TrendingUp, AlertTriangle, CheckCircle2, Building2, Lightbulb, ShieldAlert } from 'lucide-react';

const AIInsightsCard = ({ insights = [], topMerchant, highestCategory, totalExpense }) => {
  return (
    <div className="card-obsidian bg-gradient-to-br from-slate-900 via-[#101728] to-slate-900 border border-teal-500/25 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-0 right-0 w-48 h-48 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-400 border border-teal-500/30 flex items-center justify-center">
            <Sparkles size={18} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">AI Smart Financial Insights</h3>
            <p className="text-[11px] text-[var(--text-muted)]">Real-time automated spend analysis & tips</p>
          </div>
        </div>
        <span className="badge-pill badge-teal text-[10px]">
          🤖 Real-time Engine
        </span>
      </div>

      {/* Insight Bullet Cards */}
      <div className="space-y-3">
        {insights.length > 0 ? (
          insights.map((item, idx) => {
            let icon = <Lightbulb size={16} className="text-amber-400" />;
            let borderClass = 'border-slate-800/80 bg-slate-900/60';

            if (item.type === 'warning') {
              icon = <AlertTriangle size={16} className="text-amber-400" />;
              borderClass = 'border-amber-500/30 bg-amber-500/5';
            } else if (item.type === 'danger') {
              icon = <ShieldAlert size={16} className="text-rose-400" />;
              borderClass = 'border-rose-500/30 bg-rose-500/5';
            } else if (item.type === 'success') {
              icon = <CheckCircle2 size={16} className="text-emerald-400" />;
              borderClass = 'border-emerald-500/30 bg-emerald-500/5';
            } else if (item.type === 'info') {
              icon = <Building2 size={16} className="text-teal-400" />;
              borderClass = 'border-teal-500/30 bg-teal-500/5';
            }

            return (
              <div key={idx} className={`p-3 rounded-xl border ${borderClass} flex items-start gap-3 transition-all`}>
                <div className="mt-0.5 shrink-0">{icon}</div>
                <div>
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                    {item.message}
                  </p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-4 text-center text-xs text-[var(--text-muted)] flex flex-col items-center gap-2">
            <Sparkles size={24} className="text-slate-600" />
            <p>Upload bank statements to generate personalized AI spending insights.</p>
          </div>
        )}
      </div>

      {/* Highlights summary bar */}
      {(topMerchant || highestCategory) && (
        <div className="mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
          {topMerchant && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-[var(--text-subtle)] block uppercase font-bold">Top Merchant</span>
              <span className="font-bold text-white truncate block mt-0.5">{topMerchant.name}</span>
              <span className="text-[11px] text-teal-400 font-mono-num font-semibold">₹{topMerchant.amount.toLocaleString('en-IN')}</span>
            </div>
          )}
          {highestCategory && (
            <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-[var(--text-subtle)] block uppercase font-bold">Largest Category</span>
              <span className="font-bold text-white truncate block mt-0.5">{highestCategory.name}</span>
              <span className="text-[11px] text-emerald-400 font-mono-num font-semibold">₹{highestCategory.value.toLocaleString('en-IN')}</span>
            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default AIInsightsCard;
