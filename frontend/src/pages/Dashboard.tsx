import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOutletContext, Link } from 'react-router-dom';
import { getDashboardData } from '../api';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  TrendingUp,
  Receipt,
  Upload,
  ShieldCheck,
  ChevronRight,
  Calendar,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  FileUp,
} from 'lucide-react';
import AIInsightsCard from '../components/AIInsightsCard';
import CategoryBudgets from '../components/CategoryBudgets';
import RecurringSubscriptions from '../components/RecurringSubscriptions';
import type { LayoutOutletContext, CategoryComparisonItem, MonthlyDatum } from '../types';

const COLORS = ['#203FB8', '#1C6B4A', '#B23A2C', '#8F600E', '#5A3F96', '#0F6E8C', '#A8457A', '#41504A'];

const money = (value?: number) =>
  `₹${Math.round(value ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const signedMoney = (value?: number) => {
  const v = value ?? 0;
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}₹${Math.abs(Math.round(v)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomPieTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="rounded-[5px] border border-rule-strong bg-paper-raised p-2.5 text-xs shadow-sheet">
        <p className="mb-1 flex items-center gap-2 font-semibold text-ink">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: data.color || data.payload?.fill }} />
          {data.name}
        </p>
        <p className="text-ink-soft">
          Amount{' '}
          <span className="font-mono-num font-semibold text-ink">
            ₹{Number(data.value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
        </p>
      </div>
    );
  }
  return null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomBarTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const incomeEntry = payload.find((p: any) => p.dataKey === 'income');
    const expenseEntry = payload.find((p: any) => p.dataKey === 'expense');
    const income = incomeEntry ? Number(incomeEntry.value) : 0;
    const expense = expenseEntry ? Number(expenseEntry.value) : 0;
    const net = income - expense;

    return (
      <div className="min-w-[180px] rounded-[5px] border border-rule-strong bg-paper-raised p-2.5 text-xs shadow-sheet">
        <p className="mb-1.5 border-b border-rule pb-1 font-semibold text-ink">{label}</p>
        {payload.map((entry: any, idx: number) => (
          <p key={idx} className="flex items-center justify-between gap-4 py-0.5">
            <span className="flex items-center gap-1.5 font-medium" style={{ color: entry.color }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-mono-num font-semibold text-ink">
              ₹{Number(entry.value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </p>
        ))}
        <div className="mt-1.5 flex items-center justify-between border-t border-rule pt-1.5 font-mono-num">
          <span className="text-[11px] text-ink-soft">Net</span>
          <span className={`text-xs font-semibold ${net >= 0 ? 'text-credit' : 'text-debit'}`}>
            {net >= 0 ? '+' : ''}₹{net.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

const Dashboard = () => {
  const outletContext = useOutletContext<LayoutOutletContext | null>();
  const openUploadModal = outletContext?.openUploadModal;

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('ALL');
  const [showAllMoMCategories, setShowAllMoMCategories] = useState(false);
  const [uploadToast, setUploadToast] = useState('');

  const {
    data = {
      totalIncome: 0,
      totalExpense: 0,
      categoryData: [],
      monthlyData: [],
      months: [],
      insights: [],
      recurringExpenses: [],
    },
    isLoading,
  } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboardData(),
  });

  useEffect(() => {
    const message = window.sessionStorage.getItem('expenseai_last_upload_message');
    if (message) {
      setUploadToast(message);
      window.sessionStorage.removeItem('expenseai_last_upload_message');
    }
  }, [data.monthlyData?.length]);

  const months = useMemo<MonthlyDatum[]>(() => {
    return data.months || data.monthlyData || [];
  }, [data]);

  const activeMetrics = useMemo(() => {
    if (selectedMonthKey === 'ALL' || months.length === 0) {
      return {
        income: data.totalIncome,
        expense: data.totalExpense,
        categories: data.categoryData || [],
        label: 'All recorded history',
        isAllTime: true,
      };
    }

    const curMonth = months.find((m) => m.monthKey === selectedMonthKey);
    if (curMonth) {
      return {
        income: curMonth.income || 0,
        expense: curMonth.expense || 0,
        categories: curMonth.categoryData || [],
        label: curMonth.name,
        isAllTime: false,
      };
    }

    return {
      income: data.totalIncome,
      expense: data.totalExpense,
      categories: data.categoryData || [],
      label: 'All recorded history',
      isAllTime: true,
    };
  }, [selectedMonthKey, months, data]);

  const momData = useMemo(() => {
    if (months.length < 2) {
      return {
        hasComparison: false,
        message: 'Import statements for at least two months to unlock the month-over-month comparison.',
      };
    }

    let current: MonthlyDatum;
    let previous: MonthlyDatum;

    if (selectedMonthKey === 'ALL') {
      current = months[months.length - 1];
      previous = months[months.length - 2];
    } else {
      const idx = months.findIndex((m) => m.monthKey === selectedMonthKey);
      if (idx > 0) {
        current = months[idx];
        previous = months[idx - 1];
      } else {
        return {
          hasComparison: false,
          currentMonth: months[0].name,
          message: `This is your earliest recorded month (${months[0].name}). Pick a later month to compare it with the one before.`,
        };
      }
    }

    const expenseChange = (current.expense || 0) - (previous.expense || 0);
    const expenseChangePct =
      previous.expense && previous.expense > 0
        ? Number(((expenseChange / previous.expense) * 100).toFixed(1))
        : 0;

    const incomeChange = (current.income || 0) - (previous.income || 0);
    const incomeChangePct =
      previous.income && previous.income > 0
        ? Number(((incomeChange / previous.income) * 100).toFixed(1))
        : 0;

    const curBalance = (current.income || 0) - (current.expense || 0);
    const prevBalance = (previous.income || 0) - (previous.expense || 0);
    const balanceChange = curBalance - prevBalance;

    const curCatMap = new Map((current.categoryData || []).map((c) => [c.name, c.value]));
    const prevCatMap = new Map((previous.categoryData || []).map((c) => [c.name, c.value]));

    const allCatNames = Array.from(new Set([...curCatMap.keys(), ...prevCatMap.keys()]));
    const categoryComparison: CategoryComparisonItem[] = allCatNames
      .map((cat) => {
        const cVal = curCatMap.get(cat) || 0;
        const pVal = prevCatMap.get(cat) || 0;
        const diff = cVal - pVal;
        const pct = pVal > 0 ? Number(((diff / pVal) * 100).toFixed(1)) : cVal > 0 ? 100 : 0;
        return {
          category: cat,
          current: cVal,
          previous: pVal,
          change: diff,
          changePct: pct,
          increased: diff > 0,
        };
      })
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

    return {
      hasComparison: true,
      currentMonth: current.name,
      previousMonth: previous.name,
      currentExpense: current.expense,
      previousExpense: previous.expense,
      expenseChange,
      expenseChangePct,
      currentIncome: current.income,
      previousIncome: previous.income,
      incomeChange,
      incomeChangePct,
      currentBalance: curBalance,
      previousBalance: prevBalance,
      balanceChange,
      categoryComparison,
    };
  }, [months, selectedMonthKey]);

  const momStats = momData.hasComparison
    ? [
        {
          label: 'Monthly spending',
          current: money(momData.currentExpense),
          valueTone: 'text-ink',
          previous: money(momData.previousExpense),
          diff: signedMoney(momData.expenseChange),
          pct: `${momData.expenseChangePct}%`,
          diffTone: (momData.expenseChange ?? 0) <= 0 ? 'text-credit' : 'text-debit',
        },
        {
          label: 'Monthly income',
          current: money(momData.currentIncome),
          valueTone: 'text-credit',
          previous: money(momData.previousIncome),
          diff: signedMoney(momData.incomeChange),
          pct: `${momData.incomeChangePct}%`,
          diffTone: (momData.incomeChange ?? 0) >= 0 ? 'text-credit' : 'text-warn',
        },
        {
          label: 'Net surplus',
          current: money(momData.currentBalance),
          valueTone: 'text-ink',
          previous: money(momData.previousBalance),
          diff: signedMoney(momData.balanceChange),
          pct: '',
          diffTone: (momData.balanceChange ?? 0) >= 0 ? 'text-credit' : 'text-debit',
        },
      ]
    : [];

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-rule-strong border-t-stamp" />
        <p className="text-xs font-semibold text-ink-soft">Reading your statements…</p>
      </div>
    );
  }

  const { income, expense, categories } = activeMetrics;
  const balance = income - expense;
  const savingsRate = income > 0 ? Math.max(0, Math.round((balance / income) * 100)) : 0;

  const isEmptyLedger = months.length === 0 && (data.totalExpense || 0) === 0 && (data.totalIncome || 0) === 0;

  if (isEmptyLedger) {
    return (
      <div className="space-y-5">
        {uploadToast && (
          <div className="rounded-[5px] border border-credit/30 bg-credit/5 px-3 py-2 text-sm text-credit">
            {uploadToast}
          </div>
        )}
        <div className="card-obsidian overflow-hidden p-0">
          <div className="border-b border-rule bg-paper-sunken px-5 py-4">
            <p className="text-[11px] font-semibold text-ink-faint">First-time setup</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
              Upload your first statement
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Import a bank PDF, CSV, or Excel file. ExpenseAI will categorize transactions and keep
              every month in your permanent ledger.
            </p>
          </div>
          <div className="grid gap-4 p-5 md:grid-cols-3">
            {[
              {
                step: '1',
                title: 'Choose a statement',
                body: 'HDFC, ICICI, SBI, Indian Bank, Axis, or Kotak.',
              },
              {
                step: '2',
                title: 'Import once',
                body: 'Password PDFs are supported. Duplicates are skipped automatically.',
              },
              {
                step: '3',
                title: 'Review the ledger',
                body: 'Fix categories, compare months, and set budgets.',
              },
            ].map((item) => (
              <div key={item.step} className="rounded-[5px] border border-rule bg-paper p-4">
                <div className="mb-2 flex h-7 w-7 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-xs font-bold text-stamp">
                  {item.step}
                </div>
                <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-rule px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-ink-soft">
              <FileUp size={15} className="text-stamp" />
              Your history stays forever. New uploads merge instead of replacing.
            </div>
            {openUploadModal && (
              <button onClick={openUploadModal} className="btn-emerald px-4 py-2 text-xs font-semibold">
                <Upload size={14} />
                Upload first statement
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {uploadToast && (
        <div className="rounded-[5px] border border-credit/30 bg-credit/5 px-3 py-2 text-sm text-credit">
          {uploadToast}
        </div>
      )}

      {/* Period strip */}
      <div className="card-obsidian flex flex-col justify-between gap-3 p-3 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2 text-xs">
          <Calendar size={15} className="shrink-0 text-ink-faint" />
          <span className="whitespace-nowrap font-semibold text-ink-soft">Statement period</span>
          <span className="badge-pill badge-teal whitespace-nowrap font-mono-num text-[11px]">
            {months.length} {months.length === 1 ? 'month' : 'months'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSelectedMonthKey('ALL')}
            className={`rounded-[5px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedMonthKey === 'ALL'
                ? 'border-stamp bg-stamp/10 text-stamp'
                : 'border-transparent text-ink-soft hover:bg-paper-sunken hover:text-ink'
            }`}
          >
            All time ({data.monthlyData?.length || 0})
          </button>

          {months.map((m) => (
            <button
              key={m.monthKey || m.name}
              onClick={() => setSelectedMonthKey(m.monthKey || m.name)}
              className={`rounded-[5px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedMonthKey === (m.monthKey || m.name)
                  ? 'border-stamp bg-stamp/10 text-stamp'
                  : 'border-transparent text-ink-soft hover:bg-paper-sunken hover:text-ink'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {/* KPI summary strip — statement header, not four floating cards */}
      <div className="card-obsidian overflow-hidden p-0">
        <div className="grid grid-cols-1 divide-y divide-rule sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {/* Net balance */}
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-faint">
                {activeMetrics.isAllTime ? 'Net balance' : `${activeMetrics.label} net`}
              </span>
              <Wallet size={15} className="text-ink-faint" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-ink">
              ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className={`badge-pill text-[11px] ${balance >= 0 ? 'badge-mint' : 'badge-rose'}`}>
                {balance >= 0 ? 'Surplus' : 'Deficit'}
              </span>
              <span className="text-[11px] text-ink-faint">
                {activeMetrics.isAllTime ? 'Net cash flow' : 'Month cash flow'}
              </span>
            </div>
          </div>

          {/* Income */}
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-faint">
                {activeMetrics.isAllTime ? 'Inflow (credits)' : `${activeMetrics.label} inflow`}
              </span>
              <ArrowUpRight size={15} className="text-credit" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-credit">
              ₹{income.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              {momData.hasComparison && (
                <span
                  className={`badge-pill flex items-center gap-1 text-[11px] ${
                    (momData.incomeChange ?? 0) >= 0 ? 'badge-mint' : 'badge-amber'
                  }`}
                >
                  <TrendingUp size={11} />
                  {(momData.incomeChange ?? 0) >= 0 ? '+' : ''}
                  {momData.incomeChangePct}% vs {momData.previousMonth}
                </span>
              )}
              {!momData.hasComparison && <span className="badge-pill badge-teal text-[11px]">Credits</span>}
            </div>
          </div>

          {/* Expenses */}
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-faint">
                {activeMetrics.isAllTime ? 'Outflow (debits)' : `${activeMetrics.label} debits`}
              </span>
              <ArrowDownRight size={15} className="text-debit" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-debit">
              ₹{expense.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              {momData.hasComparison && (
                <span
                  className={`badge-pill flex items-center gap-1 text-[11px] ${
                    (momData.expenseChange ?? 0) <= 0 ? 'badge-mint' : 'badge-rose'
                  }`}
                  title={`₹${Math.abs(momData.expenseChange ?? 0).toLocaleString('en-IN')} difference`}
                >
                  {(momData.expenseChange ?? 0) <= 0 ? (
                    <>
                      <ArrowDownRight size={11} /> {Math.abs(momData.expenseChangePct ?? 0)}% less
                    </>
                  ) : (
                    <>
                      <ArrowUpRight size={11} /> +{momData.expenseChangePct}% more
                    </>
                  )}
                </span>
              )}
              {!momData.hasComparison && <span className="badge-pill badge-rose text-[11px]">Debits</span>}
            </div>
          </div>

          {/* Savings rate */}
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-faint">Savings rate</span>
              <TrendingUp size={15} className="text-stamp" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold tracking-tight text-ink">{savingsRate}%</div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-paper-sunken">
              <div
                className="h-full rounded-full bg-stamp transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, savingsRate))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Month-over-month */}
      <div className="card-obsidian space-y-5 p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-rule pb-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-stamp">
              <SlidersHorizontal size={17} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-bold tracking-tight text-ink">Month over month</h3>
                {momData.hasComparison && (
                  <span className="badge-pill badge-teal text-[11px]">
                    {momData.previousMonth} <ArrowRight size={10} className="mx-0.5 inline" /> {momData.currentMonth}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-soft">
                How spending, income, and category habits moved against the previous month.
              </p>
            </div>
          </div>

          {months.length >= 2 && (
            <div className="hidden shrink-0 whitespace-nowrap text-right font-mono-num text-xs xl:block">
              <span className="block text-[11px] text-ink-faint">Comparing</span>
              <span className="font-semibold text-ink">
                {momData.previousMonth || 'Prior'} vs {momData.currentMonth || 'Current'}
              </span>
            </div>
          )}
        </div>

        {momData.hasComparison ? (
          <div className="space-y-5">
            <div className="overflow-hidden rounded-[5px] border border-rule">
              <table className="w-full table-fixed border-collapse text-xs">
                <thead>
                  <tr className="bg-paper-sunken">
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-ink-faint">
                      Measure
                    </th>
                    <th className="w-[20%] px-3 py-2 text-right text-[11px] font-semibold text-ink-faint">
                      {momData.previousMonth}
                    </th>
                    <th className="w-[20%] px-3 py-2 text-right text-[11px] font-semibold text-ink-faint">
                      {momData.currentMonth}
                    </th>
                    <th className="w-[24%] px-3 py-2 text-right text-[11px] font-semibold text-ink-faint">
                      Difference
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {momStats.map((stat) => (
                    <tr key={stat.label} className="border-t border-rule bg-paper">
                      <td className="px-3 py-2.5">
                        <span className="block truncate font-semibold text-ink">{stat.label}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num text-ink-soft">
                        {stat.previous}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono-num font-bold ${stat.valueTone}`}
                      >
                        {stat.current}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num">
                        <span className={`block font-semibold ${stat.diffTone}`}>{stat.diff}</span>
                        {stat.pct && (
                          <span className="block text-[10px] text-ink-faint">{stat.pct}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Category shifts */}
            {momData.categoryComparison && momData.categoryComparison.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display text-sm font-bold text-ink">Category shifts</h4>
                    <p className="text-[11px] text-ink-soft">
                      {momData.currentMonth} vs {momData.previousMonth}, by category
                    </p>
                  </div>
                  {momData.categoryComparison.length > 4 && (
                    <button
                      onClick={() => setShowAllMoMCategories(!showAllMoMCategories)}
                      className="flex items-center gap-1 text-xs font-semibold text-stamp hover:text-stamp-deep"
                    >
                      <span>{showAllMoMCategories ? 'Show less' : `View all (${momData.categoryComparison.length})`}</span>
                      {showAllMoMCategories ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {(showAllMoMCategories ? momData.categoryComparison : momData.categoryComparison.slice(0, 4)).map(
                    (catItem) => (
                      <div
                        key={catItem.category}
                        className="flex items-center justify-between gap-3 rounded-[5px] border border-rule bg-paper px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="block truncate text-xs font-semibold text-ink">
                            {catItem.category}
                          </span>
                          <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-ink-soft">
                            <span className="shrink-0">₹{catItem.previous.toLocaleString('en-IN')}</span>
                            <span className="shrink-0 text-ink-faint">→</span>
                            <span className="truncate font-semibold text-ink">
                              ₹{catItem.current.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1 font-mono-num">
                          <span
                            className={`text-xs font-semibold ${
                              catItem.change > 0 ? 'text-debit' : 'text-credit'
                            }`}
                          >
                            {signedMoney(catItem.change)}
                          </span>
                          <span
                            className={`badge-pill text-[10px] ${
                              catItem.change > 0 ? 'badge-rose' : 'badge-mint'
                            }`}
                          >
                            {catItem.change > 0 ? '+' : ''}
                            {catItem.changePct}%
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2 rounded-[5px] border border-dashed border-rule-strong bg-paper p-6 text-center">
            <Receipt size={28} className="mx-auto mb-1 text-ink-faint" />
            <h4 className="font-display text-sm font-bold text-ink">No comparison yet</h4>
            <p className="mx-auto max-w-md text-xs text-ink-soft">
              {momData.message ||
                'Import statements for at least two months and the comparison appears automatically.'}
            </p>
            {openUploadModal && (
              <button onClick={openUploadModal} className="btn-surface mt-2 inline-flex px-3.5 py-2 text-xs">
                <Upload size={14} />
                <span>Import another statement</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card-obsidian flex flex-col justify-between lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-ink">Spending by category</h3>
              <p className="text-xs text-ink-soft">
                {activeMetrics.isAllTime ? 'All recorded debits' : `Distribution for ${activeMetrics.label}`}
              </p>
            </div>
            <span className="badge-pill badge-teal text-[11px]">{categories.length} categories</span>
          </div>

          {categories.length > 0 ? (
            <div className="space-y-4">
              <div className="relative flex h-64 items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categories} cx="50%" cy="50%" innerRadius={65} outerRadius={95} paddingAngle={2} dataKey="value">
                      {categories.map((_entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                          stroke="var(--paper-raised)"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold text-ink-faint">Debits</span>
                  <span className="font-mono-num text-sm font-bold text-ink">
                    ₹{expense > 1000 ? `${(expense / 1000).toFixed(1)}k` : expense.toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-rule pt-2">
                {categories.slice(0, 6).map((cat, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-[5px] border border-rule bg-paper px-2 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="truncate font-medium text-ink-soft">{cat.name}</span>
                    </div>
                    <span className="font-mono-num font-semibold text-ink">
                      ₹{cat.value >= 1000 ? `${(cat.value / 1000).toFixed(1)}k` : cat.value.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center p-6 text-center text-ink-soft">
              <Receipt size={32} className="mb-2 text-ink-faint" />
              <p className="text-sm font-semibold text-ink">No expenses recorded</p>
              <p className="mt-1 text-xs">Import a CSV or PDF statement to see the breakdown.</p>
            </div>
          )}
        </div>

        <div className="card-obsidian flex flex-col justify-between lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-ink">Inflow vs outflow</h3>
              <p className="text-xs text-ink-soft">Month by month, credits against debits</p>
            </div>
            <span className="badge-pill badge-teal text-[11px]">{months.length} months</span>
          </div>

          {months.length > 0 ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="var(--rule)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--ink-faint)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="var(--ink-faint)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val: number) => (val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`)}
                  />
                  <Tooltip content={<CustomBarTooltip />} />
                  <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }} iconSize={8} />
                  <Bar dataKey="income" name="Inflow" fill="#203FB8" radius={[2, 2, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" name="Outflow" fill="#B23A2C" radius={[2, 2, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center p-6 text-center text-ink-soft">
              <TrendingUp size={32} className="mb-2 text-ink-faint" />
              <p className="text-sm font-semibold text-ink">No monthly trend yet</p>
              <p className="mt-1 text-xs">Import statements to build the cash-flow comparison.</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-1">
          <AIInsightsCard
            insights={data.insights || []}
            topMerchant={data.topMerchant || undefined}
            highestCategory={data.highestCategory || undefined}
            totalExpense={expense}
          />
        </div>
        <div className="xl:col-span-1">
          <CategoryBudgets categoryData={categories} />
        </div>
        <div className="xl:col-span-1">
          <RecurringSubscriptions recurringExpenses={data.recurringExpenses || []} />
        </div>
      </div>

      {/* Ledger banner */}
      <div className="card-obsidian flex flex-col items-center justify-between gap-4 p-5 sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-stamp">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h4 className="font-display text-sm font-bold text-ink">The full ledger, every month</h4>
            <p className="text-xs text-ink-soft">
              Review, filter, fix categories, and check confidence for every stored entry.
            </p>
          </div>
        </div>

        <Link to="/transactions" className="btn-surface flex whitespace-nowrap px-4 py-2 text-xs">
          <span>Open ledger</span>
          <ChevronRight size={14} />
        </Link>
      </div>
    </div>
  );
};

export default Dashboard;
