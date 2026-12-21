import React, { useMemo } from 'react';
import { Receipt } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { formatMoneyWhole, shortName, signed } from '../utils/formatters';
import { SmartIcon } from './BrandIcon';
import { BottomSheet } from '../ui/blocks';
import { Button, IconTile } from '../ui/components';
import { MonthSummary, usePrivacy } from '../ui/features';
import { useGame } from '../game/GameContext';
import { XpStrip } from '../ui/game';

const MONTH_NAMES_LOWER = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function getPreviousYearMonth(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (!y || !m) return ym;
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthNameLower(ym: string): string {
  const parts = ym.split('-');
  const m = parseInt(parts[1] || '1', 10) - 1;
  return MONTH_NAMES_LOWER[m] || ym;
}

interface MonthSummarySheetProps {
  visible: boolean;
  yearMonth: string;
  onClose: () => void;
  onViewDetail?: () => void;
}

export function MonthSummarySheet({
  visible,
  yearMonth,
  onClose,
  onViewDetail,
}: MonthSummarySheetProps) {
  const {
    accounts,
    transactions,
    categoryMap,
    savingsGoals,
    goalContributions,
    userProfile,
    isOtherPersonAccount,
    isOwnSavingsAccount,
  } = useFinance();
  const { mask } = usePrivacy();
  const { xpThisMonth, level } = useGame();
  const cur = userProfile.currency || 'USD';

  const summary = useMemo(() => {
    const balanceIds = new Set(
      accounts
        .filter((a) => !isOtherPersonAccount(a) && !isOwnSavingsAccount(a))
        .map((a) => a.id)
    );

    const monthTxs = transactions.filter(
      (t) => t.date && t.date.startsWith(yearMonth) && balanceIds.has(t.accountId)
    );

    const income = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);

    const expense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount + (t.fee || 0), 0);

    const net = income - expense;

    const catTotals = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.type === 'expense') {
        catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) || 0) + tx.amount);
        if (tx.fee && tx.fee > 0) {
          catTotals.set('fee-auto', (catTotals.get('fee-auto') || 0) + tx.fee);
        }
      }
    }

    const topCategories = Array.from(catTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([catId, total]) => {
        if (catId === 'fee-auto') {
          return {
            label: 'Comisiones',
            amount: mask(formatMoneyWhole(total, cur)),
            tile: <IconTile icon={Receipt} tone="danger" />,
          };
        }
        const cat = categoryMap.get(catId);
        return {
          label: shortName(cat?.name || 'General').split('/')[0].trim(),
          amount: mask(formatMoneyWhole(total, cur)),
          tile: <SmartIcon iconName={cat?.icon} color={cat?.color} />,
        };
      });

    const prevYM = getPreviousYearMonth(yearMonth);
    const antTotal = monthTxs
      .filter((t) => t.type === 'expense' && (t.isAntExpense || t.categoryId === 'cat-ant'))
      .reduce((s, t) => s + t.amount, 0);

    const prevAntTotal = transactions
      .filter(
        (t) =>
          t.date &&
          t.date.startsWith(prevYM) &&
          balanceIds.has(t.accountId) &&
          t.type === 'expense' &&
          (t.isAntExpense || t.categoryId === 'cat-ant')
      )
      .reduce((s, t) => s + t.amount, 0);

    const changePct =
      prevAntTotal > 0
        ? Math.round(((antTotal - prevAntTotal) / prevAntTotal) * 100)
        : antTotal > 0
        ? 100
        : 0;

    const goalMap = new Map(savingsGoals.map((g) => [g.id, g]));
    const contribByGoal = new Map<string, number>();
    for (const gc of goalContributions) {
      if (gc.date && gc.date.startsWith(yearMonth) && gc.amount > 0) {
        contribByGoal.set(gc.goalId, (contribByGoal.get(gc.goalId) || 0) + gc.amount);
      }
    }

    const goals = Array.from(contribByGoal.entries())
      .map(([goalId, added]) => {
        const g = goalMap.get(goalId);
        if (!g) return null;
        return {
          title: g.title,
          added: mask(formatMoneyWhole(added, cur)),
        };
      })
      .filter((x): x is { title: string; added: string } => x !== null);

    return {
      income: mask(formatMoneyWhole(income, cur)),
      expense: mask(formatMoneyWhole(expense, cur)),
      net: mask(signed(net, formatMoneyWhole(Math.abs(net), cur))),
      netPositive: net >= 0,
      topCategories,
      ant: {
        total: mask(formatMoneyWhole(antTotal, cur)),
        changePct,
      },
      goals: goals.length > 0 ? goals : undefined,
    };
  }, [
    accounts,
    transactions,
    categoryMap,
    savingsGoals,
    goalContributions,
    yearMonth,
    cur,
    mask,
    isOtherPersonAccount,
    isOwnSavingsAccount,
  ]);

  if (!visible) return null;

  const monthName = getMonthNameLower(yearMonth);

  return (
    <BottomSheet
      visible={visible}
      title={`Tu ${monthName} en resumen`}
      onClose={onClose}
      footer={
        onViewDetail ? (
          <Button label="Ver detalle" height={56} onPress={onViewDetail} />
        ) : undefined
      }
    >
      <MonthSummary
        income={summary.income}
        expense={summary.expense}
        net={summary.net}
        netPositive={summary.netPositive}
        topCategories={summary.topCategories}
        ant={summary.ant}
        goals={summary.goals}
      />
      <XpStrip text={`+${xpThisMonth} XP este mes · Nivel ${level.level}`} />
    </BottomSheet>
  );
}
