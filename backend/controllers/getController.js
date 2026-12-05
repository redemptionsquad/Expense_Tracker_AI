import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const incomeExpression = {
  $sum: { $cond: [{ $gt: ['$amount', 0] }, '$amount', 0] },
};

const expenseExpression = {
  $sum: {
    $cond: [
      { $and: [{ $lt: ['$amount', 0] }, { $ne: ['$category', 'Transfers'] }] },
      { $abs: '$amount' },
      0,
    ],
  },
};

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
      .project({ user: 0 })
      .sort({ date: -1 })
      .toArray();
    res.json(transactions);
  } catch (error) {
    console.error('Failed to fetch transactions:', error.message);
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
    const user = new ObjectId(req.user._id);

    // One round trip, computed in MongoDB instead of loading every transaction
    // into Node. The $match is covered by the { user, date } index.
    const [result] = await Transaction.getCollection()
      .aggregate([
        { $match: { user, date: { $type: 'date' } } },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalIncome: incomeExpression,
                  totalExpense: expenseExpression,
                },
              },
            ],
            categories: [
              { $match: { amount: { $lt: 0 }, category: { $ne: 'Transfers' } } },
              {
                $group: {
                  _id: '$category',
                  value: { $sum: { $abs: '$amount' } },
                },
              },
              { $match: { value: { $gt: 0 } } },
              { $sort: { value: -1 } },
            ],
            daily: [
              {
                $group: {
                  _id: {
                    year: { $year: '$date' },
                    month: { $month: '$date' },
                    day: { $dayOfMonth: '$date' },
                  },
                  income: incomeExpression,
                  expense: expenseExpression,
                },
              },
            ],
            monthlyCategories: [
              { $match: { amount: { $lt: 0 }, category: { $ne: 'Transfers' } } },
              {
                $group: {
                  _id: {
                    year: { $year: '$date' },
                    month: { $month: '$date' },
                    category: '$category',
                  },
                  value: { $sum: { $abs: '$amount' } },
                },
              },
            ],
            monthlyCounts: [
              {
                $group: {
                  _id: {
                    year: { $year: '$date' },
                    month: { $month: '$date' },
                  },
                  transactionCount: { $sum: 1 },
                },
              },
            ],
          },
        },
      ])
      .toArray();

    const totals = result?.totals?.[0] || { totalIncome: 0, totalExpense: 0 };

    const categoryData = (result?.categories || []).map((row) => ({
      name: row._id || 'Others',
      value: Number(Number(row.value).toFixed(2)),
    }));

    const dailyLookup = new Map();
    for (const row of result?.daily || []) {
      dailyLookup.set(`${row._id.year}-${row._id.month}-${row._id.day}`, row);
    }

    const monthlyCategoryMap = {};
    for (const row of result?.monthlyCategories || []) {
      const monthKey = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
      if (!monthlyCategoryMap[monthKey]) monthlyCategoryMap[monthKey] = {};
      const cat = row._id.category || 'Others';
      monthlyCategoryMap[monthKey][cat] = (monthlyCategoryMap[monthKey][cat] || 0) + row.value;
    }

    const monthlyCountMap = {};
    for (const row of result?.monthlyCounts || []) {
      const monthKey = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
      monthlyCountMap[monthKey] = row.transactionCount;
    }

    // Roll daily buckets up into months
    const monthlyBuckets = new Map();
    for (const row of dailyLookup.values()) {
      const key = `${row._id.year}-${row._id.month}`;
      const bucket = monthlyBuckets.get(key) || {
        year: row._id.year,
        month: row._id.month,
        income: 0,
        expense: 0,
      };
      bucket.income += row.income || 0;
      bucket.expense += row.expense || 0;
      monthlyBuckets.set(key, bucket);
    }

    const monthlyData = [...monthlyBuckets.values()]
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .map((row) => {
        const monthKey = `${row.year}-${String(row.month).padStart(2, '0')}`;
        const categories = monthlyCategoryMap[monthKey] || {};
        const monthCategoryData = Object.keys(categories)
          .map((name) => ({ name, value: Number(categories[name].toFixed(2)) }))
          .filter((item) => item.value > 0)
          .sort((a, b) => b.value - a.value);

        const income = Number(row.income.toFixed(2));
        const expense = Number(row.expense.toFixed(2));

        return {
          monthKey,
          name: `${MONTH_NAMES[row.month - 1]} ${row.year}`,
          year: row.year,
          // Keep month zero-based for frontend compatibility with Date#getMonth()
          month: row.month - 1,
          income,
          expense,
          balance: Number((income - expense).toFixed(2)),
          transactionCount: monthlyCountMap[monthKey] || 0,
          categoryData: monthCategoryData,
        };
      });

    const dailyData = {};
    for (const month of monthlyData) {
      const daysInMonth = new Date(month.year, month.month + 1, 0).getDate();
      dailyData[month.name] = Array.from({ length: daysInMonth }, (_, index) => {
        const day = index + 1;
        const row = dailyLookup.get(`${month.year}-${month.month + 1}-${day}`);
        return {
          day,
          name: `${day} ${month.name}`,
          income: row?.income || 0,
          expense: row?.expense || 0,
        };
      });
    }

    // Month-over-Month (MoM) comparison
    let comparison = {
      hasComparison: false,
      currentMonth: monthlyData.length > 0 ? monthlyData[monthlyData.length - 1].name : '',
      previousMonth: '',
      message: 'Upload statements for at least 2 months to unlock Month-over-Month comparison.',
    };

    if (monthlyData.length >= 2) {
      const latest = monthlyData[monthlyData.length - 1];
      const prev = monthlyData[monthlyData.length - 2];

      const expenseChange = latest.expense - prev.expense;
      const expenseChangePct =
        prev.expense > 0 ? Number(((expenseChange / prev.expense) * 100).toFixed(1)) : 0;

      const incomeChange = latest.income - prev.income;
      const incomeChangePct =
        prev.income > 0 ? Number(((incomeChange / prev.income) * 100).toFixed(1)) : 0;

      const balanceChange = latest.balance - prev.balance;

      const latestCatMap = monthlyCategoryMap[latest.monthKey] || {};
      const prevCatMap = monthlyCategoryMap[prev.monthKey] || {};
      const allCategories = Array.from(
        new Set([...Object.keys(latestCatMap), ...Object.keys(prevCatMap)])
      );

      const categoryComparison = allCategories
        .map((cat) => {
          const current = latestCatMap[cat] || 0;
          const previous = prevCatMap[cat] || 0;
          const diff = current - previous;
          const diffPct =
            previous > 0
              ? Number(((diff / previous) * 100).toFixed(1))
              : current > 0
                ? 100
                : 0;

          return {
            category: cat,
            current: Number(current.toFixed(2)),
            previous: Number(previous.toFixed(2)),
            change: Number(diff.toFixed(2)),
            changePct: diffPct,
            increased: diff > 0,
          };
        })
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));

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
        categoryComparison,
      };
    }

    res.status(200).json({
      code: 200,
      totalIncome: Number(Number(totals.totalIncome || 0).toFixed(2)),
      totalExpense: Number(Number(totals.totalExpense || 0).toFixed(2)),
      categoryData,
      monthlyData,
      months: monthlyData,
      dailyData,
      comparison,
    });
  } catch (error) {
    console.error('Failed to load dashboard data:', error.message);
    res.status(500).json({ code: 500, error: 'Failed to load dashboard data' });
  }
};
