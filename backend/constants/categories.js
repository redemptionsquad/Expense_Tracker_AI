// Canonical category list shared by API validation and the frontend.
// Keep this in sync with bank_parser/categorizer.py and
// frontend/src/pages/Transactions.jsx until the taxonomy is moved to a
// single shared JSON file.
export const CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Fuel',
  'Utilities',
  'Recharges',
  'Gas',
  'Transfers/Income',
  'Transfers',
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
  'Others',
];

export const CATEGORY_SET = new Set(CATEGORIES);
