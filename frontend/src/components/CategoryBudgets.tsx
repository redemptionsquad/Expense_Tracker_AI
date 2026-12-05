import { useState, useEffect } from 'react';
import { Target, Edit2, Check, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { CategoryDatum } from '../types';

const DEFAULT_BUDGETS: Record<string, number> = {
  'Food & Dining': 10000,
  Groceries: 8000,
  Fuel: 4000,
  Utilities: 5000,
  Shopping: 6000,
  Entertainment: 3000,
  Transport: 4000,
  'Rent/Housing': 20000,
  Miscellaneous: 5000,
};

interface CategoryBudgetsProps {
  categoryData?: CategoryDatum[];
}

const CategoryBudgets = ({ categoryData = [] }: CategoryBudgetsProps) => {
  const [budgets, setBudgets] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('expense_category_budgets');
    return saved ? (JSON.parse(saved) as Record<string, number>) : DEFAULT_BUDGETS;
  });

  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    localStorage.setItem('expense_category_budgets', JSON.stringify(budgets));
  }, [budgets]);

  const handleStartEdit = (category: string, currentBudget: number) => {
    setEditingCategory(category);
    setEditValue(currentBudget.toString());
  };

  const handleSaveEdit = (category: string) => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && parsed >= 0) {
      setBudgets((prev) => ({ ...prev, [category]: parsed }));
    }
    setEditingCategory(null);
  };

  const activeCategories =
    categoryData.length > 0
      ? categoryData.slice(0, 6)
      : Object.keys(DEFAULT_BUDGETS)
          .slice(0, 5)
          .map((cat) => ({ name: cat, value: 0 }));

  return (
    <div className="card-obsidian space-y-4">
      <div className="flex items-center justify-between border-b border-rule pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-credit/30 bg-credit/10 text-credit">
            <Target size={17} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold tracking-tight text-ink">Category budgets</h3>
            <p className="text-[11px] text-ink-soft">Monthly targets and how much is left</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-ink-faint">Editable</span>
      </div>

      <div className="space-y-2.5">
        {activeCategories.map((item) => {
          const categoryName = item.name;
          const spent = item.value || 0;
          const limit = budgets[categoryName] || 5000;
          const pct = Math.min(100, Math.round((spent / limit) * 100));

          let statusBadge = (
            <span className="badge-pill badge-mint text-[10px]">
              <CheckCircle2 size={10} /> On track
            </span>
          );
          let barColor = 'bg-credit';

          if (spent > limit) {
            statusBadge = (
              <span className="badge-pill badge-rose text-[10px]">
                <AlertCircle size={10} /> Over
              </span>
            );
            barColor = 'bg-debit';
          } else if (pct >= 80) {
            statusBadge = (
              <span className="badge-pill badge-amber text-[10px]">
                <AlertTriangle size={10} /> {pct}%
              </span>
            );
            barColor = 'bg-warn';
          }

          return (
            <div key={categoryName} className="space-y-1.5 rounded-[5px] border border-rule bg-paper px-2.5 py-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate">
                  <span className="truncate font-semibold text-ink">{categoryName}</span>
                  {statusBadge}
                </div>

                <div className="flex items-center gap-1.5 font-mono-num">
                  <span className="font-semibold text-ink">₹{spent.toLocaleString('en-IN')}</span>
                  <span className="text-[11px] text-ink-faint">/</span>

                  {editingCategory === categoryName ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="w-16 rounded-[4px] border border-stamp bg-paper-sunken px-1.5 py-0.5 text-xs text-ink outline-none"
                        autoFocus
                      />
                      <button onClick={() => handleSaveEdit(categoryName)} className="p-0.5 text-credit hover:text-ink">
                        <Check size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-ink-faint">
                      <span>₹{limit.toLocaleString('en-IN')}</span>
                      <button
                        onClick={() => handleStartEdit(categoryName, limit)}
                        className="p-0.5 text-ink-faint hover:text-ink"
                        title="Edit budget"
                      >
                        <Edit2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-sunken">
                <div className={`h-full rounded-full ${barColor} transition-all duration-500`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CategoryBudgets;
