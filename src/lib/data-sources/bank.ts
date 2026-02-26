// lib/data-sources/bank.js
// Parses uploaded bank JSON and builds a context summary for the AI.
// Data never leaves the browser except as a summarized context string.

export function buildBankContext(customerData) {
  if (!customerData) return null;

  const { accounts = [], transactions = [], bills = [], subscriptions = [], creditCards = [], preferences = {} } = customerData;

  // Compute totals
  const totalBalance = accounts
    .filter(a => a.type !== 'credit')
    .reduce((sum, a) => sum + (a.currentBalance || 0), 0);

  const recentTxns = transactions.slice(0, 200); // last 200 for context
  const totalSpend = recentTxns.filter(t => t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0);
  const totalIncome = recentTxns.filter(t => t.amount > 0).reduce((sum, t) => sum + t.amount, 0);

  // Category breakdown
  const categoryMap: Record<string, number> = {};
  recentTxns.filter(t => t.amount < 0).forEach(t => {
    const cat = t.category || 'Uncategorized';
    categoryMap[cat] = (categoryMap[cat] || 0) + Math.abs(t.amount);
  });
  const topCategories = Object.entries(categoryMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, amount]) => ({ name, amount: Math.round(amount) }));

  // Recent transactions sample (for specific queries)
  const txnSample = transactions.slice(0, 50).map(t => ({
    date: t.postedAt?.slice(0, 10),
    merchant: t.merchantName || t.description,
    amount: t.amount,
    category: t.category,
  }));

  // Bills due soon
  const now = new Date();
  const billsDue = bills
    .filter(b => b.status !== 'paid')
    .map(b => ({ name: b.name, amount: b.amount, dueDate: b.dueDate }))
    .slice(0, 10);

  // Credit utilization
  const creditSummary = creditCards.map(cc => ({
    name: cc.name || cc.accountId,
    utilization: Math.round((cc.utilization || 0) * 100),
    limit: cc.limit,
    balance: cc.statementBalance,
  }));

  return {
    source: 'bank',
    summary: {
      totalBalance: Math.round(totalBalance),
      totalSpend: Math.round(totalSpend),
      totalIncome: Math.round(totalIncome),
      accountCount: accounts.length,
      transactionCount: transactions.length,
    },
    accounts: accounts.map(a => ({ name: a.name, type: a.type, balance: Math.round(a.currentBalance) })),
    topCategories,
    recentTransactions: txnSample,
    billsDue,
    subscriptions: subscriptions.slice(0, 10).map(s => ({ name: s.name, amount: s.amount, frequency: s.frequency })),
    creditCards: creditSummary,
    preferences,
  };
}

export function formatBankContextForPrompt(bankContext) {
  if (!bankContext) return '';
  const b = bankContext;
  return `## Bank / Financial Data
Total balance: $${b.summary.totalBalance.toLocaleString()}
Recent spend: $${b.summary.totalSpend.toLocaleString()} | Income: $${b.summary.totalIncome.toLocaleString()}
Accounts: ${b.accounts.map(a => `${a.name} (${a.type}): $${a.balance.toLocaleString()}`).join(', ')}
Top spending categories: ${b.topCategories.map(c => `${c.name} $${c.amount.toLocaleString()}`).join(', ')}
Bills due: ${b.billsDue.length > 0 ? b.billsDue.map(bill => `${bill.name} $${bill.amount} due ${bill.dueDate}`).join('; ') : 'None'}
Active subscriptions: ${b.subscriptions.map(s => `${s.name} $${s.amount}`).join(', ')}
Credit cards: ${b.creditCards.map(cc => `${cc.name} ${cc.utilization}% utilized`).join(', ')}
Recent transactions (sample of ${b.recentTransactions.length}):
${b.recentTransactions.slice(0, 20).map(t => `  ${t.date} | ${t.merchant} | $${t.amount} | ${t.category}`).join('\n')}`;
}
