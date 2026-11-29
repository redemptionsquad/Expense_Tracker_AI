import React, { useState, lazy, Suspense } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { getTransactions, updateTransactionCategory } from '../api';
import { Receipt, Upload, Search, Filter, Sparkles, CheckCircle2, AlertTriangle, ArrowUpDown, Tag } from 'lucide-react';

const UploadModal = lazy(() => import('../components/UploadModal'));

const CATEGORIES = [
  'Food & Dining', 'Groceries', 'Transport', 'Fuel', 'Utilities', 'Recharges', 
  'Gas', 'Transfers/Income', 'Bank Charges', 'Shopping', 'Entertainment', 
  'Medical Expenses', 'Education', 'Rent/Housing', 'Investments', 'Insurance', 
  'Personal Care', 'Cash Withdrawal', 'Donations', 'Taxes', 'Loans', 'Travel', 
  'Pets', 'Miscellaneous', 'Others'
];

const Transactions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [internalUploadOpen, setInternalUploadOpen] = useState(false);

  const outletContext = useOutletContext();
  const openUploadModal = outletContext?.openUploadModal || (() => setInternalUploadOpen(true));
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: getTransactions,
  });

  const categoryMutation = useMutation({
    mutationFn: ({ id, category }) => updateTransactionCategory(id, category),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => {
      console.error('Failed to update category', error);
    }
  });

  const handleCategoryChange = (id, newCategory) => {
    categoryMutation.mutate({ id, category: newCategory });
  };

  const handleUploadSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  // Filter transactions
  const filteredTransactions = transactions.filter(t => {
    const matchesSearch = 
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.amount.toString().includes(searchTerm) ||
      (t.category && t.category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'ALL' || t.category === selectedCategory;
    const matchesSource = selectedSource === 'ALL' || 
      (selectedSource === 'ai' && t.categorizationSource === 'ai') ||
      (selectedSource === 'rule' && t.categorizationSource !== 'ai');

    const matchesReview = !needsReviewOnly || t.needsReview;

    return matchesSearch && matchesCategory && matchesSource && matchesReview;
  });

  const reviewCount = transactions.filter(t => t.needsReview).length;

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
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Category Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full py-2 px-3 bg-slate-900/80 border border-slate-800 rounded-xl text-xs text-white outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Categories ({CATEGORIES.length})</option>
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Categorization Source Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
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
          {(searchTerm || selectedCategory !== 'ALL' || selectedSource !== 'ALL' || needsReviewOnly) && (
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
                ? 'Upload a bank statement (PDF or CSV) to populate your transactions ledger.' 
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
                {[...filteredTransactions]
                  .sort((a, b) => new Date(b.date) - new Date(a.date))
                  .map((t) => (
                    <tr key={t._id}>
                      <td className="whitespace-nowrap font-medium text-slate-400 text-xs">
                        {new Date(t.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>

                      <td className="max-w-[280px]">
                        <p className="font-semibold text-white truncate text-xs" title={t.description}>
                          {t.description}
                        </p>
                      </td>

                      <td className="whitespace-nowrap font-extrabold text-sm font-mono-num">
                        {t.amount >= 0 ? (
                          <span className="text-emerald-400">+₹{Math.abs(t.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        ) : (
                          <span className="text-rose-400">-₹{Math.abs(t.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        )}
                      </td>

                      <td>
                        <select
                          value={t.category}
                          onChange={(e) => handleCategoryChange(t._id, e.target.value)}
                          className="select-pill"
                        >
                          {CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>

                      <td className="whitespace-nowrap">
                        <span className={`badge-pill text-[11px] ${t.categorizationSource === 'ai' ? 'badge-cyan' : 'badge-mint'}`}>
                          {t.categorizationSource === 'ai' ? '🤖 AI Engine' : '⚙️ Rule Rules'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap">
                        <span className={`badge-pill ${t.needsReview ? 'badge-amber' : 'badge-mint'}`}>
                          {t.needsReview ? (
                            <>
                              <AlertTriangle size={12} /> Needs Review
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={12} /> {typeof t.confidence === 'number' ? `${t.confidence}% Confidence` : 'Verified'}
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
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
