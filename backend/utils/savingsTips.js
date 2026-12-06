/**
 * Personalized, auto-generated savings tips from THIS user's ledger.
 * Rule-based (no LLM): merchants, frequency, MoM shifts, habits.
 */

const DISCRETIONARY = new Set([
  'Food & Dining',
  'Shopping',
  'Entertainment',
  'Travel',
  'Personal Care',
  'Recharges',
  'Groceries',
]);

const FOOD_HINT =
  /swiggy|zomato|blinkit|zepto|dominos|pizza|cafe|starbucks|mcdonald|kfc|burger|dunzo|eatsure|magicpin/i;
const SHOP_HINT =
  /amazon|flipkart|myntra|ajio|meesho|nykaa|tatacliq|snapdeal|shopify/i;
const RIDE_HINT = /uber|ola|rapido|namma|metro|irctc|redbus/i;
const SUB_HINT =
  /netflix|spotify|prime|hotstar|disney|youtube|apple\.com\/bill|google\s*one|adobe|microsoft|notion|canva|chatgpt|openai|cursor|gym|cult\.fit|fitternity/i;

const moneyIn = (n) =>
  `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const merchantKey = (description = '') => {
  const raw = String(description).trim();
  return raw.split(/[-\/|]/)[0].trim().slice(0, 40) || 'Unknown';
};

const monthKeyOf = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * @param {object} opts
 */
export function buildSavingsTips({
  comparison,
  categoryData = [],
  recurringExpenses = [],
  topMerchant = null,
  totalIncome = 0,
  totalExpense = 0,
  recentDebits = [],
  latestMonthKey = null,
}) {
  const tips = [];
  let potentialSavings = 0;
  const seen = new Set();

  const pushTip = (tip) => {
    if (!tip?.id || seen.has(tip.id)) return;
    seen.add(tip.id);
    tips.push({
      personalized: true,
      source: tip.source || 'user-ledger',
      ...tip,
    });
    if (tip.monthlySaveEstimate > 0) {
      potentialSavings += tip.monthlySaveEstimate;
    }
  };

  // ---- Build per-user merchant profile from their own debits ----
  const merchantMap = new Map();
  let weekendSpend = 0;
  let weekdaySpend = 0;
  let foodHits = 0;
  let foodSpend = 0;
  let shopHits = 0;
  let shopSpend = 0;
  let rideHits = 0;
  let rideSpend = 0;
  let subHits = 0;
  let subSpend = 0;
  let smallTapCount = 0;
  let smallTapSpend = 0;

  for (const row of recentDebits) {
    const amount = Math.abs(Number(row.amount) || 0);
    if (amount <= 0) continue;
    const category = row.category || 'Others';
    const name = merchantKey(row.description);
    const key = name.toLowerCase();
    const mk = monthKeyOf(row.date);
    const inLatest = !latestMonthKey || mk === latestMonthKey;

    const entry = merchantMap.get(key) || {
      name,
      amount: 0,
      count: 0,
      category,
      latestAmount: 0,
      latestCount: 0,
    };
    entry.amount += amount;
    entry.count += 1;
    if (inLatest) {
      entry.latestAmount += amount;
      entry.latestCount += 1;
    }
    merchantMap.set(key, entry);

    const day = row.date instanceof Date ? row.date.getDay() : new Date(row.date).getDay();
    if (day === 0 || day === 6) weekendSpend += amount;
    else weekdaySpend += amount;

    const blob = `${name} ${category}`;
    if (FOOD_HINT.test(blob) || category === 'Food & Dining') {
      foodHits += 1;
      foodSpend += amount;
    }
    if (SHOP_HINT.test(blob) || category === 'Shopping') {
      shopHits += 1;
      shopSpend += amount;
    }
    if (RIDE_HINT.test(blob) || category === 'Transport') {
      rideHits += 1;
      rideSpend += amount;
    }
    if (SUB_HINT.test(blob) || category === 'Entertainment') {
      if (SUB_HINT.test(name)) {
        subHits += 1;
        subSpend += amount;
      }
    }
    if (amount > 0 && amount <= 300 && DISCRETIONARY.has(category)) {
      smallTapCount += 1;
      smallTapSpend += amount;
    }
  }

  const merchants = [...merchantMap.values()].sort(
    (a, b) => b.latestAmount - a.latestAmount || b.amount - a.amount,
  );
  const frequentMerchants = merchants
    .filter((m) => m.count >= 3)
    .sort((a, b) => b.count - a.count || b.amount - a.amount);

  // 1) Auto: user's own rising categories (MoM)
  if (comparison?.hasComparison && Array.isArray(comparison.categoryComparison)) {
    for (const row of comparison.categoryComparison
      .filter((r) => r.increased && r.change > 200)
      .slice(0, 4)) {
      const cut = Number((row.change * 0.25).toFixed(0));
      if (cut < 50) continue;
      pushTip({
        id: `auto-mom-${row.category}`,
        priority: row.change > 2000 ? 'high' : 'medium',
        title: `Your ${row.category} jumped`,
        message: `Based on your ledger, ${row.category} rose ${moneyIn(row.change)} vs ${comparison.previousMonth} (${moneyIn(row.previous)} → ${moneyIn(row.current)}).`,
        action: `Soft cap next month at ${moneyIn(Math.max(0, row.current - cut))} to claw back ~${moneyIn(cut)}.`,
        category: row.category,
        monthlySaveEstimate: cut,
        source: 'month-over-month',
      });
    }
  }

  // 2) Auto: this user's top frequent merchants (habit drip)
  for (const m of frequentMerchants.slice(0, 3)) {
    if (m.latestAmount < 500 && m.amount < 800) continue;
    const base = m.latestAmount > 0 ? m.latestAmount : m.amount;
    const cut = Number((base * 0.2).toFixed(0));
    if (cut < 80) continue;
    pushTip({
      id: `auto-merchant-${m.name.toLowerCase()}`,
      priority: m.count >= 6 || base > 5000 ? 'high' : 'medium',
      title: `You pay ${m.name} often`,
      message: `${m.name} appears ${m.count} times in your recent statements (~${moneyIn(base)} in the latest window). That pattern is unique to your ledger.`,
      action: `Skip 1 in 5 visits / orders → about ${moneyIn(cut)} saved next month.`,
      category: m.category,
      monthlySaveEstimate: cut,
      source: 'merchant-habit',
    });
  }

  // 3) Auto: food-delivery pattern for THIS user
  if (foodHits >= 4 && foodSpend >= 1200) {
    const cut = Number((foodSpend * 0.2).toFixed(0));
    pushTip({
      id: 'auto-food-delivery',
      priority: foodSpend > 6000 ? 'high' : 'medium',
      title: 'Your food orders add up',
      message: `We counted ${foodHits} food/dining hits totaling ${moneyIn(foodSpend)} on your statements.`,
      action: `Cook or batch 2 orders/week less → ~${moneyIn(cut)} / month.`,
      category: 'Food & Dining',
      monthlySaveEstimate: cut,
      source: 'food-pattern',
    });
  }

  // 4) Auto: shopping habit
  if (shopHits >= 3 && shopSpend >= 2000) {
    const cut = Number((shopSpend * 0.15).toFixed(0));
    pushTip({
      id: 'auto-shopping',
      priority: shopSpend > 8000 ? 'high' : 'medium',
      title: 'Shopping is a big slice for you',
      message: `${shopHits} shopping-like payments ≈ ${moneyIn(shopSpend)} in your recent activity.`,
      action: `48-hour cart wait rule → target ~${moneyIn(cut)} less next month.`,
      category: 'Shopping',
      monthlySaveEstimate: cut,
      source: 'shopping-pattern',
    });
  }

  // 5) Auto: rides
  if (rideHits >= 5 && rideSpend >= 800) {
    const cut = Number((rideSpend * 0.25).toFixed(0));
    pushTip({
      id: 'auto-rides',
      priority: 'medium',
      title: 'Ride apps show up a lot',
      message: `${rideHits} ride/transit taps ≈ ${moneyIn(rideSpend)} on your ledger.`,
      action: `Metro/bus or shared rides 2× week → ~${moneyIn(cut)} potential.`,
      category: 'Transport',
      monthlySaveEstimate: cut,
      source: 'transport-pattern',
    });
  }

  // 6) Auto: small UPI taps (death by a thousand cuts)
  if (smallTapCount >= 8 && smallTapSpend >= 800) {
    const cut = Number((smallTapSpend * 0.3).toFixed(0));
    pushTip({
      id: 'auto-small-taps',
      priority: 'medium',
      title: 'Small UPI taps add up for you',
      message: `${smallTapCount} payments under ₹300 total ${moneyIn(smallTapSpend)}. That drip is from your own history.`,
      action: `Bundle small spends / skip impulse taps → ~${moneyIn(cut)}.`,
      category: null,
      monthlySaveEstimate: cut,
      source: 'micro-spend',
    });
  }

  // 7) Auto: weekend vs weekday imbalance
  const totalWd = weekendSpend + weekdaySpend;
  if (totalWd > 3000 && weekendSpend / totalWd > 0.4) {
    const cut = Number((weekendSpend * 0.15).toFixed(0));
    pushTip({
      id: 'auto-weekend',
      priority: 'low',
      title: 'Weekends spend more for you',
      message: `${moneyIn(weekendSpend)} of recent spend falls on Sat/Sun (${Math.round((weekendSpend / totalWd) * 100)}%).`,
      action: `Set a weekend cash cap of ${moneyIn(weekendSpend * 0.85)} → save ~${moneyIn(cut)}.`,
      category: null,
      monthlySaveEstimate: cut,
      source: 'weekend-pattern',
    });
  }

  // 8) Named subscriptions from THIS user's merchants
  const userSubs = merchants.filter((m) => SUB_HINT.test(m.name));
  if (userSubs.length > 0) {
    const burn = userSubs.reduce((s, m) => s + (m.latestAmount || m.amount), 0);
    const names = userSubs
      .slice(0, 3)
      .map((m) => m.name)
      .join(', ');
    const cut = Number(Math.max(burn * 0.35, userSubs[0].amount * 0.5).toFixed(0));
    pushTip({
      id: 'auto-subscriptions',
      priority: 'high',
      title: 'Subscriptions we spotted for you',
      message: `Your ledger shows: ${names}${userSubs.length > 3 ? '…' : ''} (~${moneyIn(burn)}).`,
      action: `Cancel or share one plan you barely use → often ${moneyIn(cut)}+/month.`,
      category: 'Entertainment',
      monthlySaveEstimate: cut,
      source: 'subscriptions',
    });
  } else if (recurringExpenses.length >= 2) {
    const burn = recurringExpenses
      .slice(0, 4)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const names = recurringExpenses
      .slice(0, 3)
      .map((i) => i.name)
      .join(', ');
    const cut = Number((burn * 0.15).toFixed(0));
    pushTip({
      id: 'auto-recurring',
      priority: 'medium',
      title: 'Repeating payments on your account',
      message: `Looks recurring for you: ${names} (~${moneyIn(burn)}).`,
      action: `Review each once — unused ones free ~${moneyIn(Math.max(cut, 99))}.`,
      category: null,
      monthlySaveEstimate: Math.max(cut, 99),
      source: 'recurring',
    });
  }

  // 9) Discretionary category share of THIS user's expense
  const discTotal = categoryData
    .filter((c) => DISCRETIONARY.has(c.name))
    .reduce((s, c) => s + (Number(c.value) || 0), 0);
  if (totalExpense > 0 && discTotal / totalExpense > 0.35 && discTotal > 3000) {
    const cut = Number((discTotal * 0.12).toFixed(0));
    pushTip({
      id: 'auto-discretionary-share',
      priority: 'medium',
      title: 'Flexible spend is high for you',
      message: `${Math.round((discTotal / totalExpense) * 100)}% of your expenses (${moneyIn(discTotal)}) sit in flexible categories.`,
      action: `Trim that slice by ~12% → about ${moneyIn(cut)}.`,
      category: null,
      monthlySaveEstimate: cut,
      source: 'discretionary-share',
    });
  }

  // 10) Fallback top merchant if nothing habit-like fired
  if (topMerchant?.amount > 2000 && !seen.has(`auto-merchant-${topMerchant.name.toLowerCase()}`)) {
    const cut = Number((topMerchant.amount * 0.1).toFixed(0));
    pushTip({
      id: 'auto-top-merchant',
      priority: 'low',
      title: `Biggest payee: ${topMerchant.name}`,
      message: `On your statements, ${topMerchant.name} is #1 at ~${moneyIn(topMerchant.amount)}.`,
      action: `Cap at ${moneyIn(topMerchant.amount * 0.9)} next month (~${moneyIn(cut)}).`,
      category: null,
      monthlySaveEstimate: cut,
      source: 'top-merchant',
    });
  }

  // 11) Personalized savings-rate goal from THEIR income/expense
  if (totalIncome > 0) {
    const surplus = totalIncome - totalExpense;
    const rate = (surplus / totalIncome) * 100;
    if (rate < 10) {
      const target = Number((totalIncome * 0.1).toFixed(0));
      const gap = Math.max(0, target - surplus);
      pushTip({
        id: 'auto-savings-rate',
        priority: 'high',
        title: 'Your savings rate is thin',
        message: `From your totals: income ${moneyIn(totalIncome)}, expense ${moneyIn(totalExpense)} → ${rate.toFixed(0)}% surplus.`,
        action:
          gap > 0
            ? `Aim for ${moneyIn(target)} saved (10%). Gap ≈ ${moneyIn(gap)} — use the tips above that name your merchants.`
            : 'You are close to 10% — lock a payday auto-transfer.',
        category: null,
        monthlySaveEstimate: gap > 0 ? Number(gap.toFixed(0)) : 0,
        source: 'savings-rate',
      });
    }
  }

  if (tips.length === 0) {
    pushTip({
      id: 'auto-need-data',
      priority: 'low',
      title: 'Import more of your history',
      message:
        'Tips are built only from your statements. Add another month so we can auto-suggest from your merchants and category shifts.',
      action: 'Use Import on a recent bank PDF/CSV.',
      category: null,
      monthlySaveEstimate: 0,
      source: 'onboarding',
    });
  }

  const rank = { high: 0, medium: 1, low: 2 };
  tips.sort(
    (a, b) =>
      (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9) ||
      (b.monthlySaveEstimate || 0) - (a.monthlySaveEstimate || 0),
  );

  // Avoid double-counting overlapping estimates in the headline number
  const uniqueEstimate = tips
    .slice(0, 5)
    .reduce((sum, t) => sum + (Number(t.monthlySaveEstimate) || 0), 0);

  return {
    savingsTips: tips.slice(0, 7),
    potentialMonthlySavings: Number(
      Math.min(potentialSavings, uniqueEstimate || potentialSavings).toFixed(0),
    ),
    tipProfile: {
      merchantsTracked: merchants.length,
      frequentMerchants: frequentMerchants.length,
      foodHits,
      shopHits,
      personalized: true,
    },
  };
}
