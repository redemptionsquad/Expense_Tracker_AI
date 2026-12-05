import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import { MongoClient, ObjectId } from 'mongodb';

const USER_ID = process.argv[2];
const MODE = process.argv[3] || 'seed';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db('expense_analyzer');
const col = db.collection('transactions');
const user = new ObjectId(USER_ID);

if (MODE === 'clear') {
  const res = await col.deleteMany({ user });
  console.log('cleared', res.deletedCount);
  await client.close();
  process.exit(0);
}

const rows = [
  // October 2023
  ['2023-10-01', 'Salary credit - Acme Systems', 85000, 'Transfers/Income', 'rule', 96, false],
  ['2023-10-02', 'SWIGGY FOOD ORDER', -450.5, 'Food & Dining', 'rule', 94, false],
  ['2023-10-03', 'RENT PAYMENT - LANDLORD', -22000, 'Rent/Housing', 'rule', 97, false],
  ['2023-10-05', 'AMAZON ORDER', -1200, 'Shopping', 'rule', 92, false],
  ['2023-10-06', 'UBER RIDE', -350, 'Transport', 'rule', 91, false],
  ['2023-10-08', 'BIGBASKET GROCERY', -3480.25, 'Groceries', 'rule', 90, false],
  ['2023-10-10', 'INDIAN OIL PETROL', -2000, 'Fuel', 'rule', 95, false],
  ['2023-10-11', 'AIRTEL POSTPAID', -799, 'Recharges', 'rule', 93, false],
  ['2023-10-13', 'ZOMATO ORDER', -640.75, 'Food & Dining', 'rule', 92, false],
  ['2023-10-15', 'ELECTRICITY BILL - BESCOM', -1500, 'Utilities', 'rule', 96, false],
  ['2023-10-17', 'APOLLO PHARMACY', -860, 'Medical Expenses', 'rule', 88, false],
  ['2023-10-19', 'NETFLIX SUBSCRIPTION', -649, 'Entertainment', 'rule', 97, false],
  ['2023-10-20', 'PVR CINEMAS', -800, 'Entertainment', 'rule', 90, false],
  ['2023-10-22', 'CROMA ELECTRONICS', -6400, 'Shopping', 'ai', 72, false],
  ['2023-10-24', 'ATM CASH WITHDRAWAL', -5000, 'Cash Withdrawal', 'rule', 94, false],
  ['2023-10-26', 'HDFC LIFE PREMIUM', -3400, 'Insurance', 'rule', 89, false],
  ['2023-10-28', 'FLIPKART SHOPPING', -4500, 'Shopping', 'rule', 91, false],
  ['2023-10-29', 'UNKNOWN STORE POS 4482', -500, 'Others', 'ai', 41, true],
  ['2023-10-30', 'MUTUAL FUND SIP', -10000, 'Investments', 'rule', 95, false],
  // November 2023
  ['2023-11-01', 'Salary credit - Acme Systems', 92000, 'Transfers/Income', 'rule', 96, false],
  ['2023-11-02', 'RENT PAYMENT - LANDLORD', -22000, 'Rent/Housing', 'rule', 97, false],
  ['2023-11-03', 'SWIGGY FOOD ORDER', -1280.4, 'Food & Dining', 'rule', 94, false],
  ['2023-11-05', 'ZEPTO GROCERY', -2240.8, 'Groceries', 'rule', 90, false],
  ['2023-11-06', 'UBER RIDE', -520, 'Transport', 'rule', 91, false],
  ['2023-11-08', 'HP PETROL PUMP', -2650, 'Fuel', 'rule', 95, false],
  ['2023-11-09', 'JIO RECHARGE', -349, 'Recharges', 'rule', 93, false],
  ['2023-11-11', 'MYNTRA ORDER', -3890, 'Shopping', 'rule', 91, false],
  ['2023-11-12', 'ZOMATO ORDER', -1420.6, 'Food & Dining', 'rule', 92, false],
  ['2023-11-14', 'BESCOM ELECTRICITY', -1830, 'Utilities', 'rule', 96, false],
  ['2023-11-16', 'PRACTO CONSULT', -1200, 'Medical Expenses', 'ai', 68, false],
  ['2023-11-18', 'SPOTIFY INDIVIDUAL', -119, 'Entertainment', 'rule', 97, false],
  ['2023-11-19', 'BOOKMYSHOW TICKETS', -1760, 'Entertainment', 'rule', 90, false],
  ['2023-11-21', 'RELIANCE DIGITAL', -12900, 'Shopping', 'ai', 64, true],
  ['2023-11-23', 'AXIS BLUE TRAVEL', -6400, 'Travel', 'rule', 87, false],
  ['2023-11-25', 'ATM CASH WITHDRAWAL', -3000, 'Cash Withdrawal', 'rule', 94, false],
  ['2023-11-27', 'MUTUAL FUND SIP', -10000, 'Investments', 'rule', 95, false],
  ['2023-11-28', 'SQ*CORNER CAFE', -480, 'Others', 'ai', 38, true],
];

const docs = rows.map(([date, description, amount, category, source, confidence, needsReview]) => ({
  user,
  date: new Date(date),
  description,
  amount,
  category,
  confidence,
  needsReview,
  categorizationSource: source,
}));

await col.deleteMany({ user });
await col.insertMany(docs);
console.log('seeded', docs.length);
await client.close();
