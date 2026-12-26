import { InstallmentDebt, Transaction } from '../types/finance';
import { localDateKey } from './dates';
import { formatDayShort } from './formatters';
import { roundMoney2 } from './sharedLoans';

export type InstallmentSortMode = 'date' | 'platform' | 'installment' | 'remaining';

export interface InstallmentViewPrefs {
  platformFilter: string;
  sortBy: InstallmentSortMode;
}

export interface InstallmentPaymentLogEntry {
  id: string;
  debtId: string;
  title: string;
  platform: string;
  amount: number;
  date: string;
  txId?: string;
}

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function parseDateParts(dateStr?: string | null): [number, number, number] | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return [parts[0], parts[1], parts[2]];
}

function formatYmd(year: number, month0: number, day: number): string {
  const d = new Date(year, month0, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

/** Suma meses conservando el día original o ajustando al último día en meses cortos (31 ene → 28/29 feb). */
export function addMonthsClamped(
  year: number,
  month0: number,
  day: number,
  monthsToAdd: number
): string {
  const totalMonths = year * 12 + month0 + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth0 = ((totalMonths % 12) + 12) % 12;
  const lastDayOfMonth = new Date(targetYear, targetMonth0 + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfMonth);
  return formatYmd(targetYear, targetMonth0, clampedDay);
}

export function getAdjacentMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = (monthKey || '').split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth0 = ((totalMonths % 12) + 12) % 12;
  return `${targetYear}-${String(targetMonth0 + 1).padStart(2, '0')}`;
}

export function getSpanishMonthName(monthKey: string): string {
  const mStr = (monthKey || '').split('-')[1];
  const m = parseInt(mStr, 10);
  if (!Number.isFinite(m) || m < 1 || m > 12) return monthKey;
  return MONTH_NAMES_ES[m - 1];
}

/** Fecha exacta de la cuota número `installmentNumber` (1-indexed) partiendo de `firstDueDate`. */
export function getInstallmentDueDate(
  debt: Pick<InstallmentDebt, 'firstDueDate' | 'frequency'>,
  installmentNumber: number
): string | null {
  const parsed = parseDateParts(debt.firstDueDate);
  if (!parsed || installmentNumber < 1) return null;
  const [y, m, d] = parsed;
  const offset = installmentNumber - 1;
  const freq = debt.frequency || 'monthly';

  if (freq === 'monthly') {
    return addMonthsClamped(y, m - 1, d, offset);
  }
  if (freq === 'biweekly') {
    return formatYmd(y, m - 1, d + offset * 14);
  }
  return formatYmd(y, m - 1, d + offset * 7);
}

/** Fecha de la próxima cuota pendiente (cuota número `installmentsPaid + 1`). */
export function getNextDueDate(
  debt: Pick<
    InstallmentDebt,
    'firstDueDate' | 'frequency' | 'installmentsPaid' | 'installmentsTotal' | 'remainingBalance'
  >
): string | null {
  const total = debt.installmentsTotal || 0;
  const paid = debt.installmentsPaid || 0;
  if (debt.remainingBalance <= 0.005) return null;
  if (total > 0 && paid >= total) return null;
  return getInstallmentDueDate(debt, paid + 1);
}

/** Todas las fechas programadas del plan que caen en el mes `YYYY-MM`. */
export function getDueDatesInMonth(
  debt: Pick<InstallmentDebt, 'firstDueDate' | 'frequency' | 'installmentsTotal'>,
  monthKey: string
): string[] {
  const total = Math.max(1, debt.installmentsTotal || 1);
  const dates: string[] = [];
  for (let n = 1; n <= total; n++) {
    const due = getInstallmentDueDate(debt, n);
    if (due && due.slice(0, 7) === monthKey) {
      dates.push(due);
    }
  }
  return dates;
}

/** Cuenta cuotas totales, pagadas y pendientes de un plan que corresponden a `monthKey` (`YYYY-MM`). */
export function getMonthInstallmentStats(
  debt: Pick<InstallmentDebt, 'firstDueDate' | 'frequency' | 'installmentsTotal' | 'installmentsPaid'>,
  monthKey: string
): { totalInMonth: number; paidInMonth: number; pendingInMonth: number } {
  const total = Math.max(1, debt.installmentsTotal || 1);
  const paid = Math.max(0, debt.installmentsPaid || 0);
  let totalInMonth = 0;
  let paidInMonth = 0;
  for (let n = 1; n <= total; n++) {
    const due = getInstallmentDueDate(debt, n);
    if (due && due.slice(0, 7) === monthKey) {
      totalInMonth++;
      if (n <= paid) paidInMonth++;
    }
  }
  return {
    totalInMonth,
    paidInMonth,
    pendingInMonth: Math.max(0, totalInMonth - paidInMonth),
  };
}

/** Próximas fechas proyectadas para el formulario de creación/edición (saltando las ya pagadas). */
export function calculateProjectedDates(
  firstDateStr: string,
  freq: 'monthly' | 'biweekly' | 'weekly',
  totalInst: number,
  paidInst: number
): { installmentNumber: number; dateStr: string; label: string }[] {
  const parsed = parseDateParts(firstDateStr);
  if (!parsed) return [];
  const total = Math.max(0, totalInst);
  const paid = Math.max(0, paidInst);
  const projected: { installmentNumber: number; dateStr: string; label: string }[] = [];

  for (let n = paid + 1; n <= total; n++) {
    const dateStr = getInstallmentDueDate({ firstDueDate: firstDateStr, frequency: freq }, n);
    if (!dateStr) continue;
    const label = formatDayShort(dateStr);
    projected.push({ installmentNumber: n, dateStr, label });
  }
  return projected;
}

export interface GroupedInstallmentItem {
  debt: InstallmentDebt;
  nextDueDate: string | null;
  isOverdue: boolean;
  monthNote?: string;
  sectionDueAmount: number;
}

export interface InstallmentsViewData {
  platformChips: Array<{ platform: string; count: number }>;
  totalPlatformCount: number;
  filteredDebts: InstallmentDebt[];
  filteredActiveCount: number;
  filteredRemainingTotal: number;
  thisMonthKey: string;
  nextMonthKey: string;
  thisMonthLabel: string;
  nextMonthLabel: string;
  thisMonth: { items: GroupedInstallmentItem[]; totalDue: number };
  nextMonth: { items: GroupedInstallmentItem[]; totalDue: number };
  later: { items: GroupedInstallmentItem[]; totalDue: number };
  completed: InstallmentDebt[];
  paidThisMonth: { count: number; totalAmount: number };
  allThisMonthPaid: boolean;
}

function isDebtCompleted(debt: InstallmentDebt): boolean {
  return (
    debt.remainingBalance <= 0.005 ||
    (debt.installmentsTotal > 0 && debt.installmentsPaid >= debt.installmentsTotal)
  );
}

function compareGroupedItems(
  a: GroupedInstallmentItem,
  b: GroupedInstallmentItem,
  sortBy: InstallmentSortMode
): number {
  const dateCmp = () => {
    if (a.nextDueDate && b.nextDueDate) {
      const cmp = a.nextDueDate.localeCompare(b.nextDueDate);
      if (cmp !== 0) return cmp;
    } else if (a.nextDueDate && !b.nextDueDate) {
      return -1;
    } else if (!a.nextDueDate && b.nextDueDate) {
      return 1;
    }
    return a.debt.remainingBalance - b.debt.remainingBalance;
  };

  if (sortBy === 'platform') {
    const pCmp = a.debt.platform.localeCompare(b.debt.platform, 'es', { sensitivity: 'base' });
    if (pCmp !== 0) return pCmp;
    return dateCmp();
  }
  if (sortBy === 'installment') {
    const diff = (b.debt.minimumPayment || 0) - (a.debt.minimumPayment || 0);
    if (Math.abs(diff) > 0.001) return diff;
    return dateCmp();
  }
  if (sortBy === 'remaining') {
    const diff = b.debt.remainingBalance - a.debt.remainingBalance;
    if (Math.abs(diff) > 0.001) return diff;
    return dateCmp();
  }
  return dateCmp();
}

export function buildInstallmentsView(params: {
  debts: InstallmentDebt[];
  paymentLog?: InstallmentPaymentLogEntry[];
  transactions?: Transaction[];
  platformFilter: string;
  sortBy: InstallmentSortMode;
  todayStr?: string;
}): InstallmentsViewData {
  const {
    debts,
    paymentLog = [],
    transactions = [],
    platformFilter,
    sortBy,
    todayStr = localDateKey(),
  } = params;

  const thisMonthKey = todayStr.slice(0, 7);
  const nextMonthKey = getAdjacentMonthKey(thisMonthKey, 1);
  const thisMonthLabel = getSpanishMonthName(thisMonthKey);
  const nextMonthLabel = getSpanishMonthName(nextMonthKey);

  const platformCountMap = new Map<string, number>();
  for (const d of debts) {
    const plat = (d.platform || 'Otro').trim() || 'Otro';
    platformCountMap.set(plat, (platformCountMap.get(plat) || 0) + 1);
  }
  const platformChips = Array.from(platformCountMap.entries())
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => a.platform.localeCompare(b.platform, 'es', { sensitivity: 'base' }));

  const normFilter = platformFilter && platformFilter !== 'ALL' ? platformFilter : 'ALL';
  const hasFilterMatch = normFilter !== 'ALL' && platformChips.some((p) => p.platform === normFilter);
  const effectiveFilter = hasFilterMatch ? normFilter : 'ALL';
  const filteredDebts =
    effectiveFilter === 'ALL'
      ? debts
      : debts.filter((d) => ((d.platform || 'Otro').trim() || 'Otro') === effectiveFilter);

  const thisMonthItems: GroupedInstallmentItem[] = [];
  const nextMonthItems: GroupedInstallmentItem[] = [];
  const laterItems: GroupedInstallmentItem[] = [];
  const completed: InstallmentDebt[] = [];

  for (const debt of filteredDebts) {
    if (isDebtCompleted(debt)) {
      completed.push(debt);
      continue;
    }

    const nextDue = getNextDueDate(debt);
    const totalInst = Math.max(1, debt.installmentsTotal || 1);
    const paidInst = Math.max(0, debt.installmentsPaid || 0);
    const unitPay =
      debt.minimumPayment > 0
        ? debt.minimumPayment
        : roundMoney2(debt.totalAmount / totalInst);

    if (nextDue && nextDue.slice(0, 7) <= thisMonthKey) {
      let pendingDueCount = 0;
      for (let n = paidInst + 1; n <= totalInst; n++) {
        const dStr = getInstallmentDueDate(debt, n);
        if (dStr && dStr.slice(0, 7) <= thisMonthKey) pendingDueCount++;
      }
      const sectionDueAmount = roundMoney2(
        Math.min(debt.remainingBalance, unitPay * Math.max(1, pendingDueCount))
      );
      const monthStats = getMonthInstallmentStats(debt, thisMonthKey);
      let monthNote: string | undefined;
      if (monthStats.totalInMonth >= 2) {
        monthNote =
          monthStats.paidInMonth > 0
            ? `${monthStats.totalInMonth} cuotas este mes · ${monthStats.paidInMonth} pagada${monthStats.paidInMonth > 1 ? 's' : ''}`
            : `${monthStats.totalInMonth} cuotas este mes`;
      }
      thisMonthItems.push({
        debt,
        nextDueDate: nextDue,
        isOverdue: nextDue < todayStr,
        monthNote,
        sectionDueAmount,
      });
    } else if (nextDue && nextDue.slice(0, 7) === nextMonthKey) {
      const nextStats = getMonthInstallmentStats(debt, nextMonthKey);
      const sectionDueAmount = roundMoney2(
        Math.min(debt.remainingBalance, unitPay * Math.max(1, nextStats.pendingInMonth))
      );
      nextMonthItems.push({
        debt,
        nextDueDate: nextDue,
        isOverdue: false,
        sectionDueAmount,
      });
    } else {
      laterItems.push({
        debt,
        nextDueDate: nextDue,
        isOverdue: false,
        sectionDueAmount: roundMoney2(Math.min(debt.remainingBalance, unitPay)),
      });
    }
  }

  thisMonthItems.sort((a, b) => compareGroupedItems(a, b, sortBy));
  nextMonthItems.sort((a, b) => compareGroupedItems(a, b, sortBy));
  laterItems.sort((a, b) => compareGroupedItems(a, b, sortBy));

  const thisMonthTotal = roundMoney2(thisMonthItems.reduce((s, x) => s + x.sectionDueAmount, 0));
  const nextMonthTotal = roundMoney2(nextMonthItems.reduce((s, x) => s + x.sectionDueAmount, 0));
  const laterTotal = roundMoney2(laterItems.reduce((s, x) => s + x.sectionDueAmount, 0));

  const filteredDebtIds = new Set(filteredDebts.map((d) => d.id));
  const debtByDescMap = new Map<string, InstallmentDebt>();
  for (const d of debts) {
    debtByDescMap.set(`Pago cuota: ${d.title} (${d.platform})`.toLowerCase(), d);
  }

  const loggedMonthEntries = paymentLog.filter((lp) => {
    if (!lp.date || lp.date.slice(0, 7) !== thisMonthKey) return false;
    if (!filteredDebtIds.has(lp.debtId)) return false;
    return true;
  });

  const loggedTxIds = new Set(
    paymentLog.map((lp) => lp.txId).filter((id): id is string => Boolean(id))
  );

  // Respaldo para abonos viejos guardados antes del registro dedicado de cuotas
  let paidCount = loggedMonthEntries.length;
  let paidTotal = roundMoney2(loggedMonthEntries.reduce((s, lp) => s + (lp.amount || 0), 0));

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date || tx.date.slice(0, 7) !== thisMonthKey) continue;
    if (!tx.description || !tx.description.startsWith('Pago cuota: ')) continue;
    if (loggedTxIds.has(tx.id)) continue;
    const matchedDebt = debtByDescMap.get(tx.description.toLowerCase());
    if (matchedDebt && !filteredDebtIds.has(matchedDebt.id)) continue;
    if (!matchedDebt && normFilter !== 'ALL') {
      if (!tx.description.toLowerCase().includes(`(${normFilter.toLowerCase()})`)) continue;
    }
    const alreadyCovered = loggedMonthEntries.some(
      (lp) =>
        matchedDebt &&
        lp.debtId === matchedDebt.id &&
        lp.date === tx.date &&
        Math.abs(lp.amount - tx.amount) < 0.01
    );
    if (alreadyCovered) continue;
    paidCount++;
    paidTotal = roundMoney2(paidTotal + tx.amount);
  }

  const activeFiltered = filteredDebts.filter((d) => !isDebtCompleted(d));
  const filteredRemainingTotal = roundMoney2(
    activeFiltered.reduce((s, d) => s + d.remainingBalance, 0)
  );

  return {
    platformChips,
    totalPlatformCount: debts.length,
    filteredDebts,
    filteredActiveCount: activeFiltered.length,
    filteredRemainingTotal,
    thisMonthKey,
    nextMonthKey,
    thisMonthLabel,
    nextMonthLabel,
    thisMonth: { items: thisMonthItems, totalDue: thisMonthTotal },
    nextMonth: { items: nextMonthItems, totalDue: nextMonthTotal },
    later: { items: laterItems, totalDue: laterTotal },
    completed,
    paidThisMonth: { count: paidCount, totalAmount: paidTotal },
    allThisMonthPaid: thisMonthItems.length === 0 && nextMonthItems.length > 0,
  };
}
