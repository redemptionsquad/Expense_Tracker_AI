export interface User {
  _id: string;
  name: string;
  email: string;
  token?: string;
  code?: number;
  aiEnabled?: boolean;
  privacyAcceptedAt?: string | null;
  lastUploadAt?: string | null;
}

export interface Transaction {
  _id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  categorizationSource?: 'ai' | 'rule' | string;
  needsReview?: boolean;
  confidence?: number;
}

export interface CategoryDatum {
  name: string;
  value: number;
}

export interface MonthlyDatum {
  name: string;
  monthKey?: string;
  year?: number;
  month?: number;
  expense: number;
  income: number;
  balance?: number;
  transactionCount?: number;
  categoryData?: CategoryDatum[];
}

export interface CategoryComparisonItem {
  category: string;
  current: number;
  previous: number;
  change: number;
  changePct: number;
  increased: boolean;
}

export interface MonthComparison {
  hasComparison: boolean;
  currentMonth: string;
  previousMonth: string;
  currentMonthKey?: string;
  previousMonthKey?: string;
  currentExpense?: number;
  previousExpense?: number;
  expenseChange?: number;
  expenseChangePct?: number;
  currentIncome?: number;
  previousIncome?: number;
  incomeChange?: number;
  incomeChangePct?: number;
  currentBalance?: number;
  previousBalance?: number;
  balanceChange?: number;
  categoryComparison?: CategoryComparisonItem[];
  message?: string;
}

export interface DashboardData {
  totalIncome: number;
  totalExpense: number;
  categoryData: CategoryDatum[];
  monthlyData: MonthlyDatum[];
  months?: MonthlyDatum[];
  comparison?: MonthComparison;
  insights?: InsightItem[];
  topMerchant?: { name: string; amount: number } | null;
  highestCategory?: { name: string; value: number } | null;
  recurringExpenses?: RecurringItem[];
}

export interface ApiErrorBody {
  message?: string;
  error?: string;
  details?: string;
  code?: number;
}

export class ApiError extends Error {
  response: { status: number; data: ApiErrorBody };

  constructor(message: string, status: number, data: ApiErrorBody = {}) {
    super(message);
    this.name = 'ApiError';
    this.response = { status, data };
  }
}

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, acceptPrivacy?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

export interface LayoutOutletContext {
  openUploadModal: () => void;
}

export interface InsightItem {
  type?: 'warning' | 'danger' | 'success' | string;
  title: string;
  message: string;
}

export interface RecurringItem {
  id: string;
  name: string;
  amount: number;
  category: string;
  cycle: string;
}
