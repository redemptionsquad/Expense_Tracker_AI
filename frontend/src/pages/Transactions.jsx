import { useMemo, useState, lazy, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { getTransactions, updateTransactionCategory } from '../api';
import { CATEGORIES } from '../constants/categories';
import { Receipt, Upload, Search, CheckCircle2, AlertTriangle } from 'lucide-react';

const UploadModal = lazy(() => import('../components/UploadModal'));

const getSourceLabel = (source) => {
  if (source === 'ai') return '🤖 AI Engine';
  if (source === 'user_correction') return '✏️ User Correction';
  return '⚙️ Rule Engine';
};

const Transactions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [internalUploadOpen, setInternalUploadOpen] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const outletContext = useOutletContext();
  const openUploadModal = outletContext?.openUploadModal || (() => setInternalUploadOpen(true));
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading } = useQuery({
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
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['transactions'], context.previous);
      }
      setUpdateError(
        error.response?.data?.error || error.message || 'Failed to update the category.'
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleCategoryChange = (id, newCategory) => {
    categoryMutation.mutate({ id, category: newCategory });
  };

  const handleUploadSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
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

  const reviewCount = useMemo(
    () => transactions.filter((transaction) => transaction.needsReview).length,
    [transactions]
  );

  const hasActiveFilters =
    searchTerm || selectedCategory !== 'ALL' || selectedSource !== 'ALL' || needsReviewOnly;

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

        <div className="flex items-center gap-3">
          {reviewCount > 0 && (
            <button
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

          <button className="btn-emerald text-xs py-2.5 px-4" onClick={openUploadModal}>
            <Upload size={16} />
            <span>Upload Statement</span>
          </button>
        </div>
      </div>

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
            onClick={() => setNeedsReviewOnly(true)}
            className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold border border-amber-500/40 transition-colors shrink-0 cursor-pointer"
          >
            Review Now
          </button>
        </div>
      )}

      {/* Category update error */}
      {updateError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} />
            {updateError}
          </span>
          <button
            onClick={() => setUpdateError('')}
            className="font-semibold text-rose-200 hover:text-white"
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

      {/* Modern Data Table */}
      <div className="card-obsidian p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs font-semibold text-[var(--text-muted)] flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-slate-700 border-t-emerald-400 rounded-full animate-spin" />
            Loading transaction history...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center text-[var(--text-muted)]">
            <Receipt size={42} className="text-slate-600 mb-3" />
            <h3 className="text-base font-bold text-slate-200">No transactions found</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1 mb-4">
              {transactions.length === 0
                ? 'Upload a bank statement (PDF, CSV, or Excel) to populate your transactions ledger.'
                : 'No entries match your search criteria or filters.'}
            </p>
            {transactions.length === 0 && (
              <button className="btn-emerald text-xs py-2 px-4" onClick={openUploadModal}>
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
                {filteredTransactions.map((transaction) => {
                  const amount = Number(transaction.amount) || 0;
                  const isUpdating =
                    categoryMutation.isPending &&
                    categoryMutation.variables?.id === transaction._id;
                  const categoryOptions =
                    transaction.category && !CATEGORIES.includes(transaction.category)
                      ? [...CATEGORIES, transaction.category]
                      : CATEGORIES;

                  return (
                    <tr key={transaction._id}>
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
                          onChange={(event) => handleCategoryChange(transaction._id, event.target.value)}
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
                })}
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
