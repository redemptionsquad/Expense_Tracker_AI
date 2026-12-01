import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOutletContext, Link } from 'react-router-dom';
import { getDashboardData } from '../api';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { ArrowUpRight, ArrowDownRight, Wallet, TrendingUp, Sparkles, Receipt, Upload, ShieldCheck, ChevronRight } from 'lucide-react';

const COLORS = ['#10B981', '#06B6D4', '#6366F1', '#8B5CF6', '#F59E0B', '#EC4899', '#3B82F6', '#F43F5E'];

const CustomPieTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    // With <Cell fill> Recharts exposes the colour on the nested payload; the
    // top-level `color` is not always populated.
    const color = data.payload?.fill || data.color;
    return (
      <div className="bg-slate-900/95 border border-slate-700/80 p-3 rounded-xl shadow-xl backdrop-blur-md text-xs">
        <p className="font-bold text-white mb-1 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
          {data.name}
        </p>
        <p className="text-[var(--text-muted)]">
          Amount: <span className="font-semibold text-emerald-400">₹{Number(data.value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
        </p>
      </div>
    );
  }
  return null;
};

const CustomBarTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900/95 border border-slate-700/80 p-3 rounded-xl shadow-xl backdrop-blur-md text-xs">
        <p className="font-bold text-slate-300 mb-1">{label}</p>
        {payload.map((entry, idx) => (
          <p key={idx} className="text-xs flex items-center justify-between gap-4 py-0.5">
            <span style={{ color: entry.color }} className="font-medium">{entry.name}:</span>
            <span className="font-bold text-white">₹{Number(entry.value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const Dashboard = () => {
  const outletContext = useOutletContext();
  const openUploadModal = outletContext?.openUploadModal;

  const {
    data = { totalIncome: 0, totalExpense: 0, categoryData: [], monthlyData: [], dailyData: {} },
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboardData
  });

  const [selectedPeriod, setSelectedPeriod] = useState('');

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="w-10 h-10 border-4 border-slate-800 border-t-emerald-400 rounded-full animate-spin" />
        <p className="text-xs font-semibold text-[var(--text-muted)]">Fetching financial metrics...</p>
      </div>
    );
  }

  const totalIncome = Number(data.totalIncome) || 0;
  const totalExpense = Number(data.totalExpense) || 0;
  const categoryData = Array.isArray(data.categoryData) ? data.categoryData : [];
  const monthlyData = Array.isArray(data.monthlyData) ? data.monthlyData : [];
  const dailyData = data.dailyData && typeof data.dailyData === 'object' ? data.dailyData : {};
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((balance / totalIncome) * 100)) : 0;

  const latestMonth = monthlyData.length > 0 ? monthlyData[monthlyData.length - 1].name : '';
  const years = [...new Set(monthlyData.map(m => m.year))].sort((a, b) => a - b);
  const isMonthOption = value => monthlyData.some(m => m.name === value);
  const isYearOption = value => value.startsWith('year:') && years.includes(Number(value.slice(5)));
  const activePeriod = (isMonthOption(selectedPeriod) || isYearOption(selectedPeriod)) ? selectedPeriod : latestMonth;
  const isYearView = activePeriod.startsWith('year:');
  const activeYear = isYearView ? Number(activePeriod.slice(5)) : null;
  const chartData = isYearView
    ? monthlyData.filter(m => m.year === activeYear)
    : (dailyData[activePeriod] || []);

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Financial Overview</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Summary of statement analytics and category distribution
          </p>
        </div>

        {openUploadModal && (
          <button onClick={openUploadModal} className="btn-emerald self-start sm:self-auto text-xs py-2.5 px-4">
            <Upload size={16} />
            <span>Upload New Statement</span>
          </button>
        )}
      </div>

      {/* Load failure banner — without this the cards silently render as ₹0 */}
      {isError && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-rose-200">
            <ArrowDownRight size={16} className="text-rose-400 shrink-0" />
            {error?.message || 'Could not load your dashboard data. The figures below may be incomplete.'}
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold border border-rose-500/40 transition-colors shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Balance Card */}
        <div className="card-obsidian stat-widget">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total Balance</span>
            <div className="stat-icon-wrapper bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Wallet size={20} />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight font-mono-num">
              ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <span className={`badge-pill text-[11px] ${balance >= 0 ? 'badge-mint' : 'badge-rose'}`}>
                {balance >= 0 ? 'Surplus' : 'Deficit'}
              </span>
              <span className="text-[11px] text-[var(--text-subtle)]">Net Cash Flow</span>
            </div>
          </div>
        </div>

        {/* Total Income Card */}
        <div className="card-obsidian stat-widget">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total Income</span>
            <div className="stat-icon-wrapper bg-teal-500/10 text-teal-400 border border-teal-500/20">
              <ArrowUpRight size={20} />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-extrabold text-teal-400 tracking-tight font-mono-num">
              ₹{totalIncome.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="badge-pill badge-mint text-[11px]">
                <TrendingUp size={12} /> Credits
              </span>
              <span className="text-[11px] text-[var(--text-subtle)]">Total Inflow</span>
            </div>
          </div>
        </div>

        {/* Total Expenses Card */}
        <div className="card-obsidian stat-widget">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total Expenses</span>
            <div className="stat-icon-wrapper bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <ArrowDownRight size={20} />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-extrabold text-rose-400 tracking-tight font-mono-num">
              ₹{totalExpense.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="badge-pill badge-rose text-[11px]">Debits</span>
              <span className="text-[11px] text-[var(--text-subtle)]">Total Outflow</span>
            </div>
          </div>
        </div>

        {/* Net Savings Rate Card */}
        <div className="card-obsidian stat-widget">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Savings Rate</span>
            <div className="stat-icon-wrapper bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Sparkles size={20} />
            </div>
          </div>
          <div>
            <div className="text-2xl lg:text-3xl font-extrabold text-cyan-300 tracking-tight font-mono-num">
              {savingsRate}%
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 mt-3 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-teal-500 to-cyan-400 h-1.5 rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(100, Math.max(0, savingsRate))}%` }} 
              />
            </div>
          </div>
        </div>

      </div>

      {/* Analytics Grid: Category Donut & Cash Flow Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Expenses by Category */}
        <div className="lg:col-span-6 card-obsidian flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Expenses by Category</h3>
              <p className="text-xs text-[var(--text-muted)]">Visual breakdown of tagged debits</p>
            </div>
            <span className="text-[11px] font-semibold text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              {categoryData.length} Categories
            </span>
          </div>

          {categoryData.length > 0 ? (
            <div className="space-y-4">
              <div className="h-64 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={95}
                      paddingAngle={1}
                      dataKey="value"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={COLORS[index % COLORS.length]} 
                          stroke="none"
                          strokeWidth={0}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomPieTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center Stats */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] uppercase font-bold text-[var(--text-subtle)]">Total</span>
                  <span className="text-sm font-extrabold text-white">
                    ₹{totalExpense > 1000 ? `${(totalExpense/1000).toFixed(1)}k` : totalExpense.toFixed(0)}
                  </span>
                </div>
              </div>

              {/* Category Pills Breakdown Legend */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
                {categoryData.slice(0, 4).map((cat, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800 text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="text-slate-300 truncate font-medium">{cat.name}</span>
                    </div>
                    <span className="font-bold text-white">₹{Number(cat.value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[var(--text-muted)]">
              <Receipt size={36} className="text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No expense records found</p>
              <p className="text-xs mt-1">Upload a CSV, PDF, or Excel statement to generate analytics</p>
              {openUploadModal && (
                <button onClick={openUploadModal} className="btn-emerald text-xs py-2 px-4 mt-4">
                  <Upload size={14} />
                  Upload Statement
                </button>
              )}
            </div>
          )}
        </div>

        {/* Monthly Cash Flow Overview */}
        <div className="lg:col-span-6 card-obsidian flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Monthly Overview</h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isYearView
                  ? `Monthly expense distribution for ${activeYear}`
                  : 'Daily expense distribution for the selected month'}
              </p>
            </div>
            {monthlyData.length > 0 && (
              <select
                value={activePeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                aria-label="Select month or year"
                className="py-1.5 px-3 bg-teal-500/10 border border-teal-500/20 rounded-full text-[11px] font-semibold text-teal-300 outline-none focus:border-teal-400 cursor-pointer"
              >
                <optgroup label="Months">
                  {monthlyData.map(month => (
                    <option key={month.name} value={month.name} className="bg-slate-900 text-white">
                      {month.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Years">
                  {years.map(year => (
                    <option key={`year-${year}`} value={`year:${year}`} className="bg-slate-900 text-white">
                      Yearly Overview ({year})
                    </option>
                  ))}
                </optgroup>
              </select>
            )}
          </div>

          {chartData.length > 0 ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="var(--text-subtle)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    interval={isYearView ? 0 : 2}
                    tickFormatter={(val) => val.split(' ')[0]}
                  />
                  <YAxis 
                    stroke="var(--text-subtle)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(val) => val >= 1000 ? `₹${(val/1000).toFixed(0)}k` : `₹${val}`}
                  />
                  <Tooltip content={<CustomBarTooltip />} />
                  <Bar 
                    dataKey="expense" 
                    name="Expense" 
                    fill="#10B981" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[var(--text-muted)]">
              <TrendingUp size={36} className="text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">
                {isYearView ? 'No monthly trends recorded' : 'No daily trends recorded'}
              </p>
              <p className="text-xs mt-1">
                {isYearView
                  ? 'Upload statements to generate monthly cash flow bars'
                  : 'Upload statements to generate daily cash flow bars'}
              </p>
              {openUploadModal && (
                <button onClick={openUploadModal} className="btn-emerald text-xs py-2 px-4 mt-4">
                  <Upload size={14} />
                  Upload Statement
                </button>
              )}
            </div>
          )}
        </div>

      </div>

      {/* AI Intelligence Footer Banner */}
      <div className="card-obsidian bg-gradient-to-r from-slate-900 via-teal-950/30 to-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Review Categorized Transactions</h4>
            <p className="text-xs text-[var(--text-muted)]">
              Inspect AI & Rule categorization confidence tags across all uploaded bank statements.
            </p>
          </div>
        </div>

        <Link to="/transactions" className="btn-surface text-xs font-semibold py-2 px-4 whitespace-nowrap flex items-center gap-1.5">
          <span>Manage Transactions</span>
          <ChevronRight size={14} />
        </Link>
      </div>

    </div>
  );
};

export default Dashboard;
