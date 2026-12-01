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
  $sum: { $cond: [{ $and: [{ $lt: ['$amount', 0] }, { $ne: ['$category', 'Transfers'] }] }, { $abs: '$amount' }, 0] },
};

export const getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.getCollection()
      .find({ user: new ObjectId(req.user._id) })
      .project({ user: 0 })
      .sort({ date: -1 })
      .toArray();
    res.json(transactions);
  } catch (error) {
    console.error('Failed to fetch transactions:', error.message);
    res.status(500).json({ code: 500, error: 'Failed to fetch transactions' });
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
            // Monthly totals are the sum of the daily buckets below, so the
            // aggregation does not scan the ledger a second time for them.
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
          },
        },
      ])
      .toArray();

    const totals = result?.totals?.[0] || { totalIncome: 0, totalExpense: 0 };

    const categoryData = (result?.categories || []).map((row) => ({
      name: row._id || 'Others',
      value: row.value,
    }));

    const dailyLookup = new Map();
    for (const row of result?.daily || []) {
      dailyLookup.set(`${row._id.year}-${row._id.month}-${row._id.day}`, row);
    }

    // Roll the daily buckets up into months. Summing the same expressions per
    // day and adding them gives exactly the per-month aggregate, in the same
    // ascending order the old $group produced.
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

    // Keep `month` zero-based for compatibility with the existing frontend
    // contract (the old implementation used Date#getMonth()).
    const monthlyData = [...monthlyBuckets.values()]
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .map((row) => ({
        name: `${MONTH_NAMES[row.month - 1]} ${row.year}`,
        year: row.year,
        month: row.month - 1,
        income: row.income,
        expense: row.expense,
      }));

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

    res.status(200).json({
      code: 200,
      totalIncome: totals.totalIncome,
      totalExpense: totals.totalExpense,
      categoryData,
      monthlyData,
      dailyData,
    });
  } catch (error) {
    console.error('Failed to load dashboard data:', error.message);
    res.status(500).json({ code: 500, error: 'Failed to load dashboard data' });
  }
};
