import { formatMoney } from '../constants/currencies';
import { GoalContribution, SavingsGoal } from '../types/finance';

export interface GoalDisplayMetrics {
  ratio: number;
  perWeek?: string;
  dueDate?: string;
  status?: 'on_track' | 'behind' | 'done';
}

function getGoalStartMs(goal: SavingsGoal, contributions: GoalContribution[], todayMs: number): number {
  let minMs = Infinity;
  const match = /^goal-(\d{10,})$/.exec(goal.id);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      const d = new Date(parsed);
      minMs = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    }
  }
  for (const gc of contributions) {
    if (gc.goalId === goal.id && gc.date) {
      const cMs = new Date(`${gc.date}T00:00:00`).getTime();
      if (!isNaN(cMs) && cMs < minMs) {
        minMs = cMs;
      }
    }
  }
  return Number.isFinite(minMs) ? minMs : todayMs;
}

export function computeGoalMetrics(
  goal: SavingsGoal,
  contributions: GoalContribution[],
  currency: string,
  mask: (formatted: string) => string
): GoalDisplayMetrics {
  const ratio = goal.targetAmount > 0 ? Math.min(1, goal.savedAmount / goal.targetAmount) : 0;
  const isDone = goal.targetAmount > 0 && goal.savedAmount >= goal.targetAmount;

  const dateStr = goal.targetDate || goal.deadline;
  if (!dateStr) {
    return {
      ratio,
      status: isDone ? 'done' : undefined,
    };
  }

  const targetDateObj = new Date(`${dateStr}T00:00:00`);
  if (isNaN(targetDateObj.getTime())) {
    return {
      ratio,
      status: isDone ? 'done' : undefined,
    };
  }

  const dueDate = targetDateObj
    .toLocaleDateString('es-US', { day: 'numeric', month: 'short' })
    .replace('.', '');

  if (isDone) {
    return {
      ratio: 1,
      dueDate,
      status: 'done',
    };
  }

  const now = new Date();
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMs = targetDateObj.getTime();
  const msLeft = targetMs - todayMs;
  const weeksRemaining = Math.max(1, msLeft / (7 * 86400_000));
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const perWeek = mask(formatMoney(remaining / weeksRemaining, currency));

  let status: 'on_track' | 'behind' = 'on_track';
  if (targetMs <= todayMs) {
    status = 'behind';
  } else {
    const startMs = getGoalStartMs(goal, contributions, todayMs);
    const totalMs = targetMs - startMs;
    const elapsedMs = Math.max(0, todayMs - startMs);
    if (totalMs > 0 && elapsedMs > 0) {
      const expectedSaved = goal.targetAmount * Math.min(1, elapsedMs / totalMs);
      if (goal.savedAmount + 0.01 < expectedSaved) {
        status = 'behind';
      }
    }
  }

  return {
    ratio,
    perWeek,
    dueDate,
    status,
  };
}
