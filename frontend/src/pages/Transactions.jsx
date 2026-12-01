import { memo, useCallback, useMemo, useState, lazy, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { getTransactions, updateTransactionCategory, recategorizeTransactions, bulkUpdateTransactionCategory } from '../api';
import { CATEGORIES } from '../constants/categories';
import { Receipt, Upload, Search, CheckCircle2, AlertTriangle, Share2 } from 'lucide-react';

const UploadModal = lazy(() => import('../components/UploadModal'));

const getSourceLabel = (source) => {
  if (source === 'ai') return '🤖 AI Engine';
  if (source === 'user_correction') return '✏️ User Correction';
  return '⚙️ Rule Engine';
};

/**
 * Extract a counterparty name from a bank narration for grouping.
 * Handles HDFC UPI formats (UPI-NAME-VPA, UPI/DR/ref/NAME/..., IFSC/NAME/VPA)
 * and falls back to the first meaningful words of the description.
 */
const extractCounterparty = (description) => {
  if (!description) return 'Unknown';
  const d = String(description).trim();

  // HDFC hyphen style: UPI-K MURUGAN-Q936476193@YBL-...
  const m1 = d.match(/^UPI-([^-]+)-/);
  if (m1) return m1[1].trim();

  // HDFC slash style: UPI/DR/ref/NAME/bank/...
  const m2 = d.match(/^UPI\/[A-Z]+\/[^/]+\/([^/]+)\//);
  if (m2) return m2[1].trim();

  // IFSC-prefixed: BARB0THULAI/NAME/XXXXX/VPA@bank/UPI/...
  const m3 = d.match(/^[A-Z0-9]{8,14}\/([^/]+)\//);
  if (m3) return m3[1].trim();

  // ATM withdrawals
  if (/^(NWD|ATW)-/i.test(d)) return 'ATM Withdrawal';

  // POS / card transactions
  if (/^(POS|DEBIT CARD|CARD PURCHASE)/i.test(d)) return 'Card / POS';

  // Bank markup / charges
  if (/DCINTLPOST|MARKUP|SERVICE CHARGE|GST|PENALTY/i.test(d)) return 'Bank Charges';

  // Fallback: first 2-3 meaningful words
  const words = d.split(/\s+/).filter((w) => w.length > 1);
  return words.slice(0, 3).join(' ');
};

const groupTransactionsByCounterparty = (transactions) => {
  const groups = new Map();
  for (const tx of transactions) {
    const cp = extractCounterparty(tx.description);
    if (!groups.has(cp)) groups.set(cp, []);
    groups.get(cp).push(tx);
  }
  return Array.from(groups.entries())
    .map(([counterparty, items]) => ({
      counterparty,
      count: items.length,
      total: items.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
      categories: [...new Set(items.map((t) => t.category).filter(Boolean))],
      transactions: items,
    }))
    .sort((a, b) => b.count - a.count);
};

/**
 * A single ledger row. Memoized so changing one category (or typing in the
 * search box) only re-renders the rows that actually changed instead of the
 * whole table.
 */
const TransactionRow = memo(({ transaction, isUpdating, onCategoryChange }) => {
  const amount = Number(transaction.amount) || 0;
  const categoryOptions =
    transaction.category && !CATEGORIES.includes(transaction.category)
      ? [...CATEGORIES, transaction.category]
      : CATEGORIES;

  return (
    <tr>
      <td className="whitespace-nowrap font-medium text-slate-400 text-xs">
        {new Date(transaction.date).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })}
      </td>

      <td className="max-w-[280px]">
        <p className="font-semibold text-white truncate text-xs" title={transaction.description}>
          {transaction.description}
        </p>
      </td>

      <td className="whitespace-nowrap font-extrabold text-sm font-mono-num">
        {amount >= 0 ? (
          <span className="text-emerald-400">+₹{Math.abs(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        ) : (
          <span className="text-rose-400">-₹{Math.abs(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        )}
      </td>

      <td>
        <select
          value={transaction.category || 'Others'}
          onChange={(event) => onCategoryChange(transaction._id, event.target.value)}
          disabled={isUpdating}
          aria-label={`Category for ${transaction.description}`}
          className="select-pill disabled:opacity-60"
        >
          {categoryOptions.map((category) => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
      </td>

      <td className="whitespace-nowrap">
        <span className={`badge-pill text-[11px] ${transaction.categorizationSource === 'ai' ? 'badge-cyan' : 'badge-mint'}`}>
          {getSourceLabel(transaction.categorizationSource)}
        </span>
      </td>

      <td className="whitespace-nowrap">
        <span className={`badge-pill ${transaction.needsReview ? 'badge-amber' : 'badge-mint'}`}>
          {transaction.needsReview ? (
            <>
              <AlertTriangle size={12} /> Needs Review
            </>
          ) : (
            <>
              <CheckCircle2 size={12} /> {typeof transaction.confidence === 'number' ? `${transaction.confidence}% Confidence` : 'Verified'}
            </>
          )}
        </span>
      </td>
    </tr>
  );
});

TransactionRow.displayName = 'TransactionRow';

const Transactions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [internalUploadOpen, setInternalUploadOpen] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [notice, setNotice] = useState('');
  const [recategorizeStage, setRecategorizeStage] = useState('idle');
  const [previewChanges, setPreviewChanges] = useState([]);
  const [previewSummary, setPreviewSummary] = useState({});
  const [groupByCounterparty, setGroupByCounterparty] = useState(false);
  // Per-counterparty bulk selection: { [counterparty]: category }. Keeping it
  // keyed per group stops picking a category in one group from hijacking the
  // pending selection of another.
  const [groupCategories, setGroupCategories] = useState({});

  const outletContext = useOutletContext();
  const openUploadModal = outletContext?.openUploadModal || (() => setInternalUploadOpen(true));
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['transactions'],
    queryFn: getTransactions,
  });

  const categoryMutation = useMutation({
    mutationFn: ({ id, category }) => updateTransactionCategory(id, category),
    onMutate: async ({ id, category }) => {
      setUpdateError('');
      await queryClient.cancelQueries({ queryKey: ['transactions'] });
      const previous = queryClient.getQueryData(['transactions']);

      // Optimistic update: the select reflects the change immediately and is
      // rolled back if the API rejects it.
      queryClient.setQueryData(['transactions'], (current = []) =>
        current.map((transaction) =>
          transaction._id === id
            ? {
                ...transaction,
                category,
                confidence: 100,
                needsReview: false,
                categorizationSource: 'user_correction',
              }
            : transaction
        )
      );

      return { previous };
    },
    onError: (mutationError, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['transactions'], context.previous);
      }
      setUpdateError(
        mutationError.response?.data?.error || mutationError.message || 'Failed to update the category.'
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const recategorizeMutation = useMutation({
    mutationFn: ({ mode }) => recategorizeTransactions({ mode }),
    onMutate: () => {
      setUpdateError('');
    },
    onError: (mutationError) => {
      setUpdateError(
        mutationError.response?.data?.error || mutationError.message || 'Recategorization failed.'
      );
      setRecategorizeStage('idle');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: ({ ids, category }) => bulkUpdateTransactionCategory(ids, category),
    onMutate: () => {
      setUpdateError('');
    },
    onError: (mutationError) => {
      setUpdateError(
        mutationError.response?.data?.error || mutationError.message || 'Bulk category update failed.'
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setGroupCategories({});
    },
  });

  const { mutate: mutateCategory } = categoryMutation;
  const handleCategoryChange = useCallback(
    (id, newCategory) => {
      mutateCategory({ id, category: newCategory });
    },
    [mutateCategory]
  );

  const handleUploadSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleRecategorizePreview = async () => {
    setUpdateError('');
    setNotice('');
    try {
      const data = await recategorizeMutation.mutateAsync({ mode: 'preview' });
      const changes = Array.isArray(data?.changes) ? data.changes : [];

      if (changes.length === 0) {
        setRecategorizeStage('idle');
        setPreviewChanges([]);
        setPreviewSummary({});
        setNotice('All transactions are already up to date — nothing to recategorize.');
        return;
      }

      setPreviewChanges(changes);
      setPreviewSummary(data?.changesByCategory && typeof data.changesByCategory === 'object'
        ? data.changesByCategory
        : {});
      setRecategorizeStage('preview');
    } catch {
      // Error handled by mutation onError
    }
  };

  const handleRecategorizeConfirm = async () => {
    setUpdateError('');
    try {
      const data = await recategorizeMutation.mutateAsync({ mode: 'apply' });
      const applied = Array.isArray(data?.changes) ? data.changes.length : 0;
      setRecategorizeStage('idle');
      setPreviewChanges([]);
      setPreviewSummary({});
      setNotice(`Recategorized ${applied} transaction${applied === 1 ? '' : 's'}.`);
    } catch {
      // Error handled by mutation onError
    }
  };

  const handleCancelRecategorize = () => {
    setRecategorizeStage('idle');
    setPreviewChanges([]);
    setPreviewSummary({});
  };

  const handleBulkApply = async (group) => {
    const category = groupCategories[group.counterparty];
    if (!category || group.transactions.length === 0) return;
    setUpdateError('');
    try {
      await bulkMutation.mutateAsync({
        ids: group.transactions.map((transaction) => String(transaction._id)),
        category,
      });
    } catch {
      // Error handled by mutation onError
    }
  };

  const filteredTransactions = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return transactions
      .filter((transaction) => {
        const description = String(transaction.description || '').toLowerCase();
        const category = String(transaction.category || '').toLowerCase();
        const amount = Number(transaction.amount);
        const amountText = Number.isFinite(amount) ? String(amount) : '';

        const matchesSearch =
          !search ||
          description.includes(search) ||
          amountText.includes(search) ||
          category.includes(search);

        const matchesCategory =
          selectedCategory === 'ALL' || transaction.category === selectedCategory;

        const matchesSource =
          selectedSource === 'ALL' ||
          (selectedSource === 'ai' && transaction.categorizationSource === 'ai') ||
          (selectedSource === 'rule' && transaction.categorizationSource !== 'ai');

        const matchesReview = !needsReviewOnly || transaction.needsReview;

        return matchesSearch && matchesCategory && matchesSource && matchesReview;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, searchTerm, selectedCategory, selectedSource, needsReviewOnly]);

  // Groups respect the active search/filters, so the grouped view never shows
  // rows the table would have hidden.
  const groupedTransactions = useMemo(() => {
    if (!groupByCounterparty) return [];
    return groupTransactionsByCounterparty(filteredTransactions);
  }, [filteredTransactions, groupByCounterparty]);

  const viewType = useMemo(() => {
    if (isLoading) return 'loading';
    if (isError) return 'error';
    if (groupByCounterparty && groupedTransactions.length > 0) return 'grouped';
    if (filteredTransactions.length === 0) return 'empty';
    return 'table';
  }, [isLoading, isError, groupByCounterparty, groupedTransactions, filteredTransactions.length]);

  const reviewCount = useMemo(
    () => transactions.reduce((count, transaction) => (transaction.needsReview ? count + 1 : count), 0),
    [transactions]
  );

  const hasActiveFilters = Boolean(
    searchTerm || selectedCategory !== 'ALL' || selectedSource !== 'ALL' || needsReviewOnly
  );

  return (
    <div className="space-y-6">

      {/* Header & Upload Statement trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Transaction Ledger</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            View, search, and verify AI-categorized bank transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {reviewCount > 0 && (
            <button
              type="button"
              onClick={() => setNeedsReviewOnly(!needsReviewOnly)}
              className={`text-xs px-3 py-2 rounded-xl font-semibold border flex items-center gap-1.5 transition-all ${
                needsReviewOnly
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900 text-amber-400 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <AlertTriangle size={14} />
              <span>{reviewCount} Needs Review</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRecategorizePreview}
            disabled={recategorizeMutation.isPending}
            className={`text-xs px-3 py-2.5 rounded-xl font-semibold border flex items-center gap-1.5 transition-all disabled:opacity-60 ${recategorizeStage === 'idle' ? 'bg-slate-900 text-emerald-400 border-slate-800 hover:bg-slate-800' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'}`}
          >
            <Receipt size={14} />
            <span>{recategorizeMutation.isPending ? 'Recategorizing...' : 'Recategorize All'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGroupByCounterparty((prev) => !prev)}
            aria-pressed={groupByCounterparty}
            className={`text-xs px-3 py-2.5 rounded-xl font-semibold border flex items-center gap-1.5 transition-all ${
              groupByCounterparty
                ? 'bg-slate-900 text-emerald-400 border-slate-800 hover:bg-slate-800'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800'
            }`}
          >
            <Share2 size={14} />
            <span>{groupByCounterparty ? 'Ungroup' : 'Group by Counterparty'}</span>
          </button>

          <button type="button" className="btn-emerald text-xs py-2.5 px-4" onClick={openUploadModal}>
            <Upload size={16} />
            <span>Upload Statement</span>
          </button>
        </div>
      </div>

      {/* Recategorize preview / confirm dialog */}
      {recategorizeStage === 'preview' && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
            <Receipt size={16} />
            <span>Preview Recategorization</span>
          </div>
          <p className="text-xs text-emerald-200">
            {previewChanges.length} transaction(s) would be recategorized.
            {Boolean(previewSummary.Transfers) && (
              <span className="text-emerald-300 ml-2">
                (New &quot;Transfers&quot; category will be used)
              </span>
            )}
          </p>

          {previewChanges.length > 0 && (
            <div className="max-h-48 overflow-y-auto p-2 bg-slate-900/50 rounded-lg border border-slate-800/50 text-xs space-y-1">
              {previewChanges.slice(0, 15).map((change) => (
                <div key={change.id} className="flex justify-between items-start gap-2">
                  <div className="flex-1 truncate">
                    <span className="text-slate-300 truncate">{change.description}</span>
                    <span className="text-[10px] text-slate-500 ml-1">({change.oldCategory} → <span className="text-emerald-300 font-semibold">{change.newCategory}</span>)</span>
                  </div>
                  <span className="text-emerald-400 font-semibold">{change.confidence}%</span>
                </div>
              ))}
              {previewChanges.length > 15 && (
                <div className="text-[10px] text-slate-500 text-center">
                  … and {previewChanges.length - 15} more
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-emerald-500/30">
            <button
              type="button"
              onClick={handleCancelRecategorize}
              className="text-xs px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRecategorizeConfirm}
              disabled={recategorizeMutation.isPending || previewChanges.length === 0}
              className="text-xs px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold transition-colors disabled:opacity-50"
            >
              Apply Changes
            </button>
          </div>
        </div>
      )}

      {/* Review Prompt Banner for uncategorized transactions */}
      {reviewCount > 0 && !needsReviewOnly && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <AlertTriangle size={16} className="text-amber-400 shrink-0" />
            <span>
              <strong>{reviewCount}</strong> {reviewCount === 1 ? 'transaction' : 'transactions'} did not match any category bucket. Please select a category for {reviewCount === 1 ? 'it' : 'them'} below.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNeedsReviewOnly(true)}
            className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold border border-amber-500/40 transition-colors shrink-0 cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {/* Category update error */}
      {updateError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} />
            {updateError}
          </span>
          <button
            type="button"
            onClick={() => setUpdateError('')}
            className="font-semibold text-rose-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Successful recategorization / nothing-to-do notice */}
      {notice && (
        <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={14} />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="font-semibold text-emerald-200 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Control Bar: Search & Filters */}
      <div className="card-obsidian p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">

          {/* Search Input */}
          <div className="sm:col-span-6 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-subtle)]">
              <Search size={16} />
            </div>
            <input
              type="text"
              placeholder="Search description, merchant, or amount..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              aria-label="Search transactions"
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Category Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              aria-label="Filter by category"
              className="w-full py-2 px-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-white outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Categories ({CATEGORIES.length})</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>

          {/* Categorization Source Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedSource}
              onChange={(event) => setSelectedSource(event.target.value)}
              aria-label="Filter by categorization source"
              className="w-full py-2 px-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-white outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Sources (AI & Rules)</option>
              <option value="ai">🤖 AI Engine</option>
              <option value="rule">⚙️ Rule Engine</option>
            </select>
          </div>

        </div>

        {/* Results summary pill */}
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
          <span>Showing <strong className="text-white">{filteredTransactions.length}</strong> of {transactions.length} total entries</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('ALL');
                setSelectedSource('ALL');
                setNeedsReviewOnly(false);
              }}
              className="text-emerald-400 hover:underline font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Modern Data Table or Grouped Counterparty View */}
      <div className="card-obsidian p-0 overflow-hidden">
        {viewType === 'loading' ? (
          <div className="p-12 text-center text-xs font-semibold text-[var(--text-muted)] flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-[3px] border-slate-700 border-t-emerald-400 rounded-full animate-spin" />
            Loading transaction history...
          </div>
        ) : viewType === 'error' ? (
          <div role="alert" className="p-12 text-center flex flex-col items-center justify-center text-[var(--text-muted)]">
            <AlertTriangle size={36} className="text-rose-400 mb-3" />
            <h3 className="text-base font-bold text-slate-200">Could not load your transactions</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1 mb-4">
              {error?.message || 'The server did not respond. Check that the backend is running.'}
            </p>
            <button type="button" className="btn-surface text-xs py-2 px-4" onClick={() => refetch()}>
              Retry
            </button>
          </div>
        ) : viewType === 'grouped' ? (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-200">Grouped by Counterparty</h3>
              <span className="text-[10px] text-slate-500">{groupedTransactions.length} groups</span>
            </div>
            {groupedTransactions.map((group) => {
              const selectedCategory = groupCategories[group.counterparty] || '';
              return (
                <div key={group.counterparty} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/50">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm truncate w-48">{group.counterparty}</span>
                      <span className="text-xs text-slate-500 bg-slate-800/50 px-2 py-0.5 rounded">
                        {group.count} transactions
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-emerald-400">
                      ₹{Math.abs(group.total).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      value={selectedCategory}
                      onChange={(event) => {
                        const value = event.target.value;
                        setGroupCategories((previous) => ({
                          ...previous,
                          [group.counterparty]: value,
                        }));
                      }}
                      aria-label={`Bulk category for ${group.counterparty}`}
                      className="w-full py-1.5 px-2 bg-slate-900/80 border border-slate-700 rounded-lg text-[10px] text-white outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">Select category</option>
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleBulkApply(group)}
                      disabled={bulkMutation.isPending || !selectedCategory}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                        selectedCategory && !bulkMutation.isPending
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-white'
                          : 'bg-slate-800 text-slate-500 border border-slate-700'
                      }`}
                    >
                      Apply
                    </button>
                  </div>
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {group.transactions.map((tx) => {
                      const amount = Number(tx.amount) || 0;
                      return (
                        <div key={tx._id} className="flex items-center gap-2 p-1.5 bg-slate-900/40 rounded-lg border border-slate-800/30 text-xs whitespace-nowrap">
                          <span className="text-slate-400 truncate w-32" title={tx.description}>
                            {tx.description}
                          </span>
                          <span className={`font-mono-num ${amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {amount >= 0 ? '+' : '-'}₹{Math.abs(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                          <span className={`badge-pill text-[9px] ${tx.categorizationSource === 'ai' ? 'badge-cyan' : 'badge-mint'}`}>
                            {tx.category || 'Others'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : viewType === 'empty' ? (
          <div className="p-12 text-center flex flex-col items-center justify-center text-[var(--text-muted)]">
            <Receipt size={42} className="text-slate-600 mb-3" />
            <h3 className="text-base font-bold text-slate-200">No transactions found</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1 mb-4">
              {transactions.length === 0
                ? 'Upload a bank statement (PDF, CSV, or Excel) to populate your transactions ledger.'
                : 'No entries match your search criteria or filters.'}
            </p>
            {transactions.length === 0 && (
              <button type="button" className="btn-emerald text-xs py-2 px-4" onClick={openUploadModal}>
                <Upload size={14} />
                Upload Statement
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Category</th>
                  <th>Engine</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((transaction) => (
                  <TransactionRow
                    key={transaction._id}
                    transaction={transaction}
                    isUpdating={
                      categoryMutation.isPending &&
                      categoryMutation.variables?.id === transaction._id
                    }
                    onCategoryChange={handleCategoryChange}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
