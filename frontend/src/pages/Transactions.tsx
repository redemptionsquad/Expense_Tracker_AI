import { useState, useMemo, lazy, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { getTransactions, updateTransactionCategory, clearAllTransactions } from '../api';
import {
  Receipt,
  Upload,
  Search,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Calendar,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
} from 'lucide-react';
import type { LayoutOutletContext, Transaction } from '../types';

const UploadModal = lazy(() => import('../components/UploadModal'));

const CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Fuel',
  'Utilities',
  'Recharges',
  'Gas',
  'Transfers/Income',
  'Bank Charges',
  'Shopping',
  'Entertainment',
  'Medical Expenses',
  'Education',
  'Rent/Housing',
  'Investments',
  'Insurance',
  'Personal Care',
  'Cash Withdrawal',
  'Donations',
  'Taxes',
  'Loans',
  'Travel',
  'Pets',
  'Miscellaneous',
  'Others',
];

const inr = (value: number) =>
  Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const EngineBadge = ({ source }: { source?: string }) => (
  <span
    className={`badge-pill text-[10px] ${source === 'ai' ? 'badge-cyan' : 'badge-mint'}`}
    title={source === 'ai' ? 'Categorised by the AI engine' : 'Categorised by rule matching'}
  >
    {source === 'ai' ? 'AI' : 'Rule'}
  </span>
);

const ReviewBadge = ({
  needsReview,
  confidence,
}: {
  needsReview?: boolean;
  confidence?: number;
}) => (
  <span className={`badge-pill text-[10px] ${needsReview ? 'badge-amber' : 'badge-mint'}`}>
    {needsReview ? (
      <>
        <AlertTriangle size={11} /> Review
      </>
    ) : (
      <>
        <CheckCircle2 size={11} />
        {typeof confidence === 'number' ? `${confidence}%` : 'Verified'}
      </>
    )}
  </span>
);

const Transactions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [internalUploadOpen, setInternalUploadOpen] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  const outletContext = useOutletContext<LayoutOutletContext | null>();
  const openUploadModal = outletContext?.openUploadModal || (() => setInternalUploadOpen(true));
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => getTransactions(),
  });

  const categoryMutation = useMutation({
    mutationFn: ({ id, category }: { id: string; category: string }) =>
      updateTransactionCategory(id, category),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      console.error('Failed to update category', error);
    },
  });

  const clearMutation = useMutation({
    mutationFn: clearAllTransactions,
    onSuccess: () => {
      setShowClearModal(false);
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      console.error('Failed to clear transactions', error);
    },
  });

  const handleCategoryChange = (id: string, newCategory: string) => {
    categoryMutation.mutate({ id, category: newCategory });
  };

  const handleUploadSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  // Extract distinct chronological months from transactions
  const availableMonths = useMemo(() => {
    const monthMap = new Map<string, string>();
    transactions.forEach((t) => {
      const d = new Date(t.date);
      if (!isNaN(d.getTime())) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${d.toLocaleString('en-US', { month: 'short' })} ${d.getFullYear()}`;
        monthMap.set(key, label);
      }
    });
    return Array.from(monthMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, label]) => ({ key, label }));
  }, [transactions]);

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((t) => {
        const matchesSearch =
          t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.amount.toString().includes(searchTerm) ||
          (t.category && t.category.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesCategory = selectedCategory === 'ALL' || t.category === selectedCategory;
        const matchesSource =
          selectedSource === 'ALL' ||
          (selectedSource === 'ai' && t.categorizationSource === 'ai') ||
          (selectedSource === 'rule' && t.categorizationSource !== 'ai');

        const matchesReview = !needsReviewOnly || t.needsReview;

        const matchesMonth =
          selectedMonth === 'ALL' ||
          (() => {
            const d = new Date(t.date);
            if (isNaN(d.getTime())) return false;
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            return key === selectedMonth;
          })();

        return matchesSearch && matchesCategory && matchesSource && matchesReview && matchesMonth;
      }),
    [transactions, searchTerm, selectedCategory, selectedSource, needsReviewOnly, selectedMonth]
  );

  const reviewCount = transactions.filter((t) => t.needsReview).length;

  const sortedTransactions = useMemo<Transaction[]>(
    () =>
      [...filteredTransactions].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [filteredTransactions]
  );

  const totals = useMemo(() => {
    let credits = 0;
    let debits = 0;
    filteredTransactions.forEach((t) => {
      if (t.amount >= 0) credits += t.amount;
      else debits += Math.abs(t.amount);
    });
    return { credits, debits, net: credits - debits };
  }, [filteredTransactions]);

  const hasActiveFilters =
    Boolean(searchTerm) ||
    selectedCategory !== 'ALL' ||
    selectedSource !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    needsReviewOnly;

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('ALL');
    setSelectedSource('ALL');
    setSelectedMonth('ALL');
    setNeedsReviewOnly(false);
  };

  return (
    <div className="space-y-5">
      {/* Filter sheet */}
      <div className="card-obsidian space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Filter size={14} className="text-ink-faint" />
            <span>Narrow the ledger</span>
            <span className="badge-pill badge-teal font-mono-num text-[10px]">
              {transactions.length} entries
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reviewCount > 0 && (
              <button
                onClick={() => setNeedsReviewOnly(!needsReviewOnly)}
                className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  needsReviewOnly
                    ? 'border-warn bg-warn/15 text-warn'
                    : 'border-warn/30 bg-warn/5 text-warn hover:bg-warn/10'
                }`}
              >
                <AlertTriangle size={13} />
                <span>{reviewCount} to review</span>
              </button>
            )}

            {transactions.length > 0 && (
              <button
                onClick={() => setShowClearModal(true)}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-debit/30 bg-debit/5 px-2.5 py-1.5 text-[11px] font-semibold text-debit transition-colors hover:bg-debit/10"
                title="Clear all stored transactions"
              >
                <Trash2 size={13} />
                <span>Reset data</span>
              </button>
            )}

            <button className="btn-emerald px-3 py-1.5 text-[11px]" onClick={openUploadModal}>
              <Upload size={14} />
              <span>Import</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-12">
          <div className="relative col-span-2 sm:col-span-4">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-faint">
              <Search size={15} />
            </div>
            <input
              type="text"
              placeholder="Search description, merchant, or amount"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-faint"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full cursor-pointer rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2 text-xs text-ink outline-none"
            >
              <option value="ALL">All months ({availableMonths.length})</option>
              {availableMonths.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full cursor-pointer rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2 text-xs text-ink outline-none"
            >
              <option value="ALL">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="w-full cursor-pointer rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2 text-xs text-ink outline-none"
            >
              <option value="ALL">All engines</option>
              <option value="ai">AI engine</option>
              <option value="rule">Rule engine</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2.5 text-xs text-ink-soft">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Showing{' '}
              <strong className="font-mono-num font-semibold text-ink">
                {filteredTransactions.length}
              </strong>{' '}
              of {transactions.length}
            </span>
            {selectedMonth !== 'ALL' && (
              <span className="badge-pill badge-teal inline-flex items-center gap-1 text-[10px]">
                <Calendar size={10} />
                {availableMonths.find((m) => m.key === selectedMonth)?.label}
              </span>
            )}
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stamp hover:text-stamp-deep"
            >
              <X size={12} />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Ledger sheet */}
      <div className="card-obsidian overflow-hidden p-0">
        {/* Running totals strip */}
        {filteredTransactions.length > 0 && (
          <div className="grid grid-cols-3 divide-x divide-rule border-b border-rule-strong bg-paper-sunken">
            <div className="px-4 py-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold text-ink-faint">
                <ArrowUpRight size={11} className="text-credit" /> Credits
              </span>
              <span className="mt-0.5 block font-mono-num text-sm font-bold text-credit">
                ₹{inr(totals.credits)}
              </span>
            </div>
            <div className="px-4 py-2.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold text-ink-faint">
                <ArrowDownRight size={11} className="text-debit" /> Debits
              </span>
              <span className="mt-0.5 block font-mono-num text-sm font-bold text-debit">
                ₹{inr(totals.debits)}
              </span>
            </div>
            <div className="px-4 py-2.5">
              <span className="block text-[10px] font-semibold text-ink-faint">Net movement</span>
              <span
                className={`mt-0.5 block font-mono-num text-sm font-bold ${
                  totals.net >= 0 ? 'text-ink' : 'text-debit'
                }`}
              >
                {totals.net >= 0 ? '+' : '−'}₹{inr(totals.net)}
              </span>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center text-xs font-semibold text-ink-soft">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-rule-strong border-t-stamp" />
            Reading the ledger…
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Receipt size={38} className="mb-3 text-ink-faint" />
            <h3 className="font-display text-base font-bold text-ink">Nothing on this page</h3>
            <p className="mt-1 max-w-sm text-xs text-ink-soft">
              {transactions.length === 0
                ? 'Import a PDF or CSV statement and the entries land here permanently.'
                : 'No entries match the current filters. Widen the search or clear them.'}
            </p>
            {transactions.length === 0 ? (
              <button className="btn-emerald mt-4 px-4 py-2 text-xs" onClick={openUploadModal}>
                <Upload size={14} />
                <span>Import statement</span>
              </button>
            ) : (
              <button className="btn-surface mt-4 px-4 py-2 text-xs" onClick={resetFilters}>
                <X size={14} />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Wide: ruled ledger table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="table-modern table-fixed">
                <thead>
                  <tr>
                    <th className="w-[92px]">Date</th>
                    <th>Particulars</th>
                    <th className="w-[118px] text-right">Amount</th>
                    <th className="w-[168px]">Category</th>
                    <th className="w-[74px]">Engine</th>
                    <th className="w-[112px]">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedTransactions.map((t) => (
                    <tr key={t._id}>
                      <td className="whitespace-nowrap font-mono-num text-[11px] font-medium text-ink-soft">
                        {formatDate(t.date)}
                      </td>

                      <td className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink" title={t.description}>
                          {t.description}
                        </p>
                      </td>

                      <td className="whitespace-nowrap text-right">
                        <span
                          className={`font-mono-num text-[13px] font-bold ${
                            t.amount >= 0 ? 'text-credit' : 'text-ink'
                          }`}
                        >
                          {t.amount >= 0 ? '+' : '−'}₹{inr(t.amount)}
                        </span>
                      </td>

                      <td>
                        <select
                          value={t.category}
                          onChange={(e) => handleCategoryChange(t._id, e.target.value)}
                          className="select-pill w-full"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="whitespace-nowrap">
                        <EngineBadge source={t.categorizationSource} />
                      </td>

                      <td className="whitespace-nowrap">
                        <ReviewBadge needsReview={t.needsReview} confidence={t.confidence} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Narrow: stacked ledger rows */}
            <div className="divide-y divide-rule lg:hidden">
              {sortedTransactions.map((t) => (
                <div key={t._id} className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{t.description}</p>
                      <p className="mt-0.5 font-mono-num text-[11px] text-ink-faint">
                        {formatDate(t.date)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono-num text-[13px] font-bold ${
                        t.amount >= 0 ? 'text-credit' : 'text-ink'
                      }`}
                    >
                      {t.amount >= 0 ? '+' : '−'}₹{inr(t.amount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={t.category}
                      onChange={(e) => handleCategoryChange(t._id, e.target.value)}
                      className="select-pill min-w-0 flex-1"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <EngineBadge source={t.categorizationSource} />
                      <ReviewBadge needsReview={t.needsReview} confidence={t.confidence} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Reset confirmation */}
      {showClearModal && (
        <div className="modal-overlay">
          <div className="modal-card space-y-4">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <div className="flex items-center gap-2.5 text-debit">
                <Trash2 size={19} />
                <h3 className="font-display text-base font-bold text-ink">Delete the whole ledger?</h3>
              </div>
              <button
                onClick={() => setShowClearModal(false)}
                className="rounded-[5px] p-1.5 text-ink-faint transition-colors hover:bg-paper-sunken hover:text-ink"
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-ink-soft">
              All{' '}
              <strong className="font-mono-num font-semibold text-ink">{transactions.length}</strong>{' '}
              stored transactions, across every month, will be permanently removed. Statements must be
              imported again to rebuild the analytics.
            </p>

            <div className="flex items-center justify-end gap-2.5 border-t border-rule pt-3">
              <button
                onClick={() => setShowClearModal(false)}
                className="btn-surface px-4 py-2 text-xs"
                disabled={clearMutation.isPending}
              >
                Keep the data
              </button>
              <button
                onClick={() => clearMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-debit bg-debit px-4 py-2 text-xs font-semibold text-paper-raised transition-colors hover:bg-[#9A2F23] disabled:opacity-55"
                disabled={clearMutation.isPending}
              >
                {clearMutation.isPending ? 'Deleting…' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <UploadModal
          isOpen={internalUploadOpen}
          onClose={() => setInternalUploadOpen(false)}
          onUploadSuccess={handleUploadSuccess}
        />
      </Suspense>
    </div>
  );
};

export default Transactions;
