import React, { useState, useEffect } from 'react';
import { Target, Edit2, Check, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';

const DEFAULT_BUDGETS = {
  'Food & Dining': 10000,
  'Groceries': 8000,
  'Fuel': 4000,
  'Utilities': 5000,
  'Shopping': 6000,
  'Entertainment': 3000,
  'Transport': 4000,
  'Rent/Housing': 20000,
  'Miscellaneous': 5000
};

const CategoryBudgets = ({ categoryData = [] }) => {
  const [budgets, setBudgets] = useState(() => {
    const saved = localStorage.getItem('expense_category_budgets');
    return saved ? JSON.parse(saved) : DEFAULT_BUDGETS;
  });

  const [editingCategory, setEditingCategory] = useState(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    localStorage.setItem('expense_category_budgets', JSON.stringify(budgets));
  }, [budgets]);

  const handleStartEdit = (category, currentBudget) => {
    setEditingCategory(category);
    setEditValue(currentBudget.toString());
  };

  const handleSaveEdit = (category) => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && parsed >= 0) {
      setBudgets(prev => ({ ...prev, [category]: parsed }));
    }
    setEditingCategory(null);
  };

  // Combine categoryData (actual spend) with budgets
  const activeCategories = categoryData.length > 0 
    ? categoryData.slice(0, 6)
    : Object.keys(DEFAULT_BUDGETS).slice(0, 5).map(cat => ({ name: cat, value: 0 }));

  return (
    <div className="card-obsidian space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
            <Target size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Category Budget Limits</h3>
            <p className="text-[11px] text-[var(--text-muted)]">Monthly budget targets & spending progress</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-emerald-400">
          Target Tracking
        </span>
      </div>

      {/* Progress Bars List */}
      <div className="space-y-3.5">
        {activeCategories.map((item) => {
          const categoryName = item.name;
          const spent = item.value || 0;
          const limit = budgets[categoryName] || 5000;
          const pct = Math.min(100, Math.round((spent / limit) * 100));

          let statusBadge = (
            <span className="badge-pill badge-mint text-[10px]">
              <CheckCircle2 size={10} /> On Track
            </span>
          );
          let barGradient = 'from-teal-500 to-emerald-400';

          if (spent > limit) {
            statusBadge = (
              <span className="badge-pill badge-rose text-[10px]">
                <AlertCircle size={10} /> Over Budget
              </span>
            );
            barGradient = 'from-rose-600 to-rose-400';
          } else if (pct >= 80) {
            statusBadge = (
              <span className="badge-pill badge-amber text-[10px]">
                <AlertTriangle size={10} /> {pct}% Reached
              </span>
            );
            barGradient = 'from-amber-500 to-amber-400';
          }

          return (
            <div key={categoryName} className="space-y-1.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-slate-200 truncate">{categoryName}</span>
                  {statusBadge}
                </div>

                <div className="flex items-center gap-2 font-mono-num">
                  <span className="font-bold text-white">
                    ₹{spent.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[var(--text-subtle)] text-[11px]">/</span>

                  {editingCategory === categoryName ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="w-16 px-1.5 py-0.5 bg-slate-800 border border-emerald-500 text-xs text-white rounded outline-none"
                        autoFocus
                      />
                      <button 
                        onClick={() => handleSaveEdit(categoryName)}
                        className="text-emerald-400 hover:text-white p-0.5"
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-[var(--text-muted)]">
                      <span>₹{limit.toLocaleString('en-IN')}</span>
                      <button 
                        onClick={() => handleStartEdit(categoryName, limit)}
                        className="text-slate-500 hover:text-slate-300 p-0.5 cursor-pointer"
                        title="Edit Target Budget"
                      >
                        <Edit2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Progress Bar Container */}
              <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden relative">
                <div 
                  className={`h-full bg-gradient-to-r ${barGradient} transition-all duration-500 rounded-full`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CategoryBudgets;
