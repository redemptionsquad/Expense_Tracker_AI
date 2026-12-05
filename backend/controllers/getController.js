import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';

export const getTransactions = async (req, res) => {
  try {
    const query = { user: new ObjectId(req.user._id) };
    
    // Optional month filtering, e.g., ?month=2023-10
    if (req.query.month && typeof req.query.month === 'string') {
      const [year, month] = req.query.month.split('-').map(Number);
      if (year && month) {
        const startOfMonth = new Date(year, month - 1, 1);
        const endOfMonth = new Date(year, month, 1);
        query.date = { $gte: startOfMonth, $lt: endOfMonth };
      }
    }

    const transactions = await Transaction.getCollection()
      .find(query)
      .sort({ date: -1 })
      .toArray();
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ code: 500, error: 'Failed to fetch transactions' });
  }
};

export const clearTransactions = async (req, res) => {
  try {
    await Transaction.getCollection().deleteMany({ user: new ObjectId(req.user._id) });
    res.json({ code: 200, message: 'All transactions cleared successfully' });
  } catch (error) {
    res.status(500).json({ code: 500, error: 'Failed to clear transactions' });
  }
};

export const getDashboardData = async (req, res) => {
  try {
    const transactions = await Transaction.getCollection()
      .find({ user: new ObjectId(req.user._id) })
      .sort({ date: 1 })
      .toArray();
    
    let totalIncome = 0;
    let totalExpense = 0;
    const overallCategoryMap = {};
    const monthlyDataMap = {};

    transactions.forEach(t => {
      const d = new Date(t.date);
      if (isNaN(d.getTime())) return;

      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const monthKey = `${year}-${String(month).padStart(2, '0')}`;
      const monthName = `${d.toLocaleString('en-US', { month: 'short' })} ${year}`;

      if (!monthlyDataMap[monthKey]) {
        monthlyDataMap[monthKey] = {
          monthKey,
          name: monthName,
          year,
          month,
          income: 0,
          expense: 0,
          categories: {},
          transactionCount: 0
        };
      }

      const mData = monthlyDataMap[monthKey];
      mData.transactionCount += 1;

      const amount = Number(t.amount) || 0;
      if (amount > 0) {
        totalIncome += amount;
        mData.income += amount;
      } else {
        const absAmount = Math.abs(amount);
        totalExpense += absAmount;
        mData.expense += absAmount;

        const category = t.category || 'Others';
        if (!overallCategoryMap[category]) overallCategoryMap[category] = 0;
        overallCategoryMap[category] += absAmount;

        if (!mData.categories[category]) mData.categories[category] = 0;
        mData.categories[category] += absAmount;
      }
    });

    const categoryData = Object.keys(overallCategoryMap)
      .map(name => ({ name, value: Number(overallCategoryMap[name].toFixed(2)) }))
      .filter(item => item.value > 0)
      .sort((a, b) => b.value - a.value);

    const sortedMonthKeys = Object.keys(monthlyDataMap).sort();

    const monthlyData = sortedMonthKeys.map(key => {
      const m = monthlyDataMap[key];
      const monthCategoryData = Object.keys(m.categories)
        .map(name => ({ name, value: Number(m.categories[name].toFixed(2)) }))
        .filter(item => item.value > 0)
        .sort((a, b) => b.value - a.value);

      return {
        monthKey: m.monthKey,
        name: m.name,
        year: m.year,
        month: m.month,
        income: Number(m.income.toFixed(2)),
        expense: Number(m.expense.toFixed(2)),
        balance: Number((m.income - m.expense).toFixed(2)),
        transactionCount: m.transactionCount,
        categoryData: monthCategoryData
      };
    });

    // Month-over-Month (MoM) comparison
    let comparison = {
      hasComparison: false,
      currentMonth: monthlyData.length > 0 ? monthlyData[monthlyData.length - 1].name : '',
      previousMonth: '',
      message: 'Upload statements for at least 2 months to unlock Month-over-Month comparison.'
    };

    if (monthlyData.length >= 2) {
      const latest = monthlyData[monthlyData.length - 1];
      const prev = monthlyData[monthlyData.length - 2];

      const expenseChange = latest.expense - prev.expense;
      const expenseChangePct = prev.expense > 0 
        ? Number(((expenseChange / prev.expense) * 100).toFixed(1))
        : 0;

      const incomeChange = latest.income - prev.income;
      const incomeChangePct = prev.income > 0
        ? Number(((incomeChange / prev.income) * 100).toFixed(1))
        : 0;

      const balanceChange = latest.balance - prev.balance;

      const latestCatMap = monthlyDataMap[latest.monthKey].categories;
      const prevCatMap = monthlyDataMap[prev.monthKey].categories;
      const allCategories = Array.from(new Set([...Object.keys(latestCatMap), ...Object.keys(prevCatMap)]));

      const categoryComparison = allCategories.map(cat => {
        const current = latestCatMap[cat] || 0;
        const previous = prevCatMap[cat] || 0;
        const diff = current - previous;
        const diffPct = previous > 0 
          ? Number(((diff / previous) * 100).toFixed(1))
          : (current > 0 ? 100 : 0);

        return {
          category: cat,
          current: Number(current.toFixed(2)),
          previous: Number(previous.toFixed(2)),
          change: Number(diff.toFixed(2)),
          changePct: diffPct,
          increased: diff > 0
        };
      }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

      comparison = {
        hasComparison: true,
        currentMonth: latest.name,
        previousMonth: prev.name,
        currentMonthKey: latest.monthKey,
        previousMonthKey: prev.monthKey,
        currentExpense: latest.expense,
        previousExpense: prev.expense,
        expenseChange: Number(expenseChange.toFixed(2)),
        expenseChangePct,
        currentIncome: latest.income,
        previousIncome: prev.income,
        incomeChange: Number(incomeChange.toFixed(2)),
        incomeChangePct,
        currentBalance: latest.balance,
        previousBalance: prev.balance,
        balanceChange: Number(balanceChange.toFixed(2)),
        categoryComparison
      };
    }

    res.status(200).json({
      code: 200,
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      categoryData,
      monthlyData,
      months: monthlyData,
      comparison
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ code: 500, error: 'Failed to load dashboard data' });
  }
};
