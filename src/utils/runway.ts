import { BankAccount, RecurringItem, Transaction } from '../types/finance';

export interface RunwayResult {
  days: number;
  progress: number;
  dailySafe: number;
  dailyBurnRate: number;
  daysToNextPaycheck: number;
  nextPaycheck?: string;
  canSurviveUntilPaycheck: boolean;
  leftoverAtPaycheck: number;
  deficitAtPaycheck: number;
}

export function getRunway({
  transactions,
  recurringItems,
  accountMap,
  currency,
  includedTotalBalance,
  customDaysToSalary = null,
}: {
  transactions: Transaction[];
  recurringItems: RecurringItem[];
  accountMap: Map<string, BankAccount>;
  currency: string;
  includedTotalBalance: number;
  customDaysToSalary?: number | null;
}): RunwayResult {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const monthPrefix = `${y}-${m}`;
  const todayStart = new Date(y, now.getMonth(), now.getDate()).getTime();
  const daysElapsed = Math.max(1, now.getDate());

  let monthExpenses = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date || !tx.date.startsWith(monthPrefix)) continue;
    const acc = accountMap.get(tx.accountId);
    if ((acc?.currency || 'USD') !== currency) continue;
    monthExpenses += tx.amount + (tx.fee || 0);
  }

  const dailyBurnRate = monthExpenses / daysElapsed;
  const availableFunds = Math.max(0, includedTotalBalance);
  const days =
    dailyBurnRate <= 0
      ? availableFunds > 0
        ? 9999
        : 0
      : Math.floor(availableFunds / dailyBurnRate);

  const nextIncome = recurringItems
    .filter((r) => {
      if (r.type !== 'income' || !r.active) return false;
      const acc = accountMap.get(r.accountId);
      return (acc?.currency || 'USD') === currency;
    })
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];

  let autoDaysToPaycheck: number | null = null;
  let nextPaycheckLabel: string | undefined;
  if (nextIncome) {
    const nextDateObj = new Date(`${nextIncome.nextDueDate}T00:00:00`);
    if (!isNaN(nextDateObj.getTime())) {
      autoDaysToPaycheck = Math.max(
        1,
        Math.ceil((nextDateObj.getTime() - todayStart) / 86400_000)
      );
      nextPaycheckLabel = nextDateObj
        .toLocaleDateString('es-US', { day: 'numeric', month: 'short' })
        .replace('.', '');
    }
  }

  const daysToNextPaycheck = customDaysToSalary ?? autoDaysToPaycheck ?? 15;
  const dailySafe = availableFunds / Math.max(1, daysToNextPaycheck);
  const progress = Math.min(1, days / Math.max(1, daysToNextPaycheck));

  return {
    days,
    progress,
    dailySafe,
    dailyBurnRate,
    daysToNextPaycheck,
    nextPaycheck: nextPaycheckLabel,
    canSurviveUntilPaycheck: days >= daysToNextPaycheck,
    leftoverAtPaycheck: Math.max(0, availableFunds - dailyBurnRate * daysToNextPaycheck),
    deficitAtPaycheck: Math.max(0, dailyBurnRate * daysToNextPaycheck - availableFunds),
  };
}
