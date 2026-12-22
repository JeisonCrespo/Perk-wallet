/**
 * Perk Wallet — estado de la capa de juego para las pantallas.
 *
 * Va DENTRO de FinanceProvider (usa useFinance) y dentro de AppearanceProvider:
 *   <ThemeProvider><AppearanceProvider><FinanceProvider><GameProvider>…
 *
 * Qué hace solo (sin tocar otras pantallas):
 * - Revisar tu día: +20 XP la primera vez que se abre la app cada día (desde el segundo día de uso).
 * - Un usuario nuevo empieza en nivel 1 con 0 XP.
 * - Misiones: cuando una misión de hoy se cumple, suma su XP una vez.
 * - "Cero gastos hormiga": se premia al día siguiente si ayer hubo actividad y ningún gasto hormiga.
 * - Crear meta / crear presupuesto / meta completada / cuota terminada / escudo de crédito:
 *   se detectan mirando los datos, no hace falta llamar nada.
 *
 * Lo que SÍ hay que conectar en FinanceContext (ver PERKS_GEMINI.md, Parte 3):
 *   awardXp('register', tx.id)                 → en addTransaction (solo movimientos a mano)
 *   awardXp('pay_on_time', `${id}:${fecha}`)   → en confirmRecurringItem si se confirma en su fecha o antes
 *   awardXp('goal_contribution', idAbono)      → al abonar a una meta (delta > 0)
 *   awardXp('backup', hoy)                     → en performSilentBackup y al exportar respaldo
 *   awardXp('privacy_used', hoy)               → en setPrivacyMode(true)
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAppearance } from '../ui/appearance';
import { awardXp, loadXpEvents, onXp, setGameEnabled } from './engine';
import {
  BADGES,
  XP_RULES,
  addDays,
  badgeProgress,
  currentStreak,
  hoursLeftToday,
  levelFromXp,
  missionState,
  nextReward,
  pickMissions,
  rewardsBetween,
  todayKey,
  type Badge,
  type BadgeId,
  type DayStats,
  type LevelInfo,
  type LevelReward,
  type MissionDef,
  type MissionState,
  type XpEvent,
} from './rules';

export type MissionView = MissionDef & { state: MissionState };
export type BadgeView = Badge & { progress: number; earned: boolean };
export type XpGain = { id: number; xp: number; label: string };
export type LevelUp = { from: number; to: number; rewards: LevelReward[] };

type GameCtx = {
  enabled: boolean;
  loaded: boolean;
  events: XpEvent[];
  level: LevelInfo;
  streak: number;
  missions: MissionView[];
  missionsDone: number;
  hoursLeft: number;
  badges: BadgeView[];
  earnedCount: number;
  next: LevelReward | null;
  /** XP ganado hoy y este mes (para el cierre de mes). */
  xpToday: number;
  xpThisMonth: number;
  /** Último "+10 XP" (para un aviso pequeño). Se limpia solo. */
  lastGain: XpGain | null;
  /** Se llena al subir de nivel: mostrar LevelUpSheet y luego llamar dismissLevelUp(). */
  levelUp: LevelUp | null;
  dismissLevelUp: () => void;
  /** Para usar desde una pantalla si hace falta. */
  award: typeof awardXp;
};

const EMPTY_LEVEL = levelFromXp(0);

const Ctx = createContext<GameCtx | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const finance = useFinance();
  const { appearance } = useAppearance();
  const enabled = appearance.gameEnabled;

  const [events, setEvents] = useState<XpEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [lastGain, setLastGain] = useState<XpGain | null>(null);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  const gainId = useRef(0);
  const today = todayKey();

  useEffect(() => {
    setGameEnabled(enabled);
  }, [enabled]);

  // Cargar historial y escuchar nuevos puntos
  useEffect(() => {
    let alive = true;
    loadXpEvents().then((rows) => {
      if (!alive) return;
      setEvents(rows);
      setLoaded(true);
    });
    const off = onXp((e) => {
      setEvents((prev) => {
        const before = levelFromXp(sumXp(prev)).level;
        const next = [...prev, e];
        const after = levelFromXp(sumXp(next)).level;
        if (after > before) setLevelUp({ from: before, to: after, rewards: rewardsBetween(before, after) });
        return next;
      });
      if (e.xp > 0) {
        gainId.current += 1;
        setLastGain({ id: gainId.current, xp: e.xp, label: XP_RULES[e.kind].label });
      }
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  // Ocultar el "+XP" después de 2,5 s
  useEffect(() => {
    if (!lastGain) return;
    const t = setTimeout(() => setLastGain(null), 2500);
    return () => clearTimeout(t);
  }, [lastGain]);

  /* ── Datos del día ── */
  const stats: DayStats = useMemo(() => {
    const txs = finance.transactions ?? [];
    // Acepta también la fecha UTC mientras la app no use fechas locales en todas partes (Parte 1, paso de fechas).
    const utcToday = new Date().toISOString().slice(0, 10);
    const isToday = (d: string) => d === today || d === utcToday;
    const txToday = txs.filter((t) => isToday(t.date) && t.type !== 'transfer').length;
    const antToday = txs.filter((t) => isToday(t.date) && t.isAntExpense).length;
    const dueToday = (finance.recurringItems ?? []).filter(
      (r) => r.active && r.nextDueDate <= utcToday && r.nextDueDate <= today && !(r.postponedUntil && r.postponedUntil > today)
    ).length;
    const confirmedToday = events.filter((e) => e.kind === 'pay_on_time' && e.day === today).length;
    const goalContributionsToday =
      (finance.goalContributions ?? []).filter((g) => isToday(g.date)).length +
      events.filter((e) => e.kind === 'goal_contribution' && e.day === today).length;
    const last = finance.lastDriveBackupAt ? new Date(finance.lastDriveBackupAt) : null;
    const daysSinceBackup = last ? daysBetween(todayKey(last), today) : null;
    return {
      txToday,
      antToday,
      dueToday,
      confirmedToday,
      goalsCount: (finance.savingsGoals ?? []).length,
      goalContributionsToday,
      daysSinceBackup,
    };
  }, [finance.transactions, finance.recurringItems, finance.goalContributions, finance.savingsGoals, finance.lastDriveBackupAt, events, today]);

  const missions: MissionView[] = useMemo(
    () => pickMissions(stats).map((m) => ({ ...m, state: missionState(m.id, stats) })),
    [stats]
  );

  /* ── Premios automáticos ── */

  // Revisar tu día: desde el segundo día de uso (un usuario nuevo empieza en 0 XP).
  // Ya no hay bono de bienvenida: el primer punto se gana registrando algo.
  const usedBefore = events.some((e) => e.day < today);
  useEffect(() => {
    if (!loaded || !enabled) return;
    if (usedBefore) void awardXp('daily_checkin', today);
    // Misión "cero gastos hormiga" de ayer
    const y = addDays(today, -1);
    const txs = finance.transactions ?? [];
    const activeYesterday = txs.some((t) => t.date === y);
    const antYesterday = txs.some((t) => t.date === y && t.isAntExpense);
    if (activeYesterday && !antYesterday) void awardXp('mission', `${y}:no_ant`, 30);
  }, [loaded, enabled, today, finance.transactions, usedBefore]);

  // Misiones cumplidas hoy
  useEffect(() => {
    if (!loaded || !enabled) return;
    for (const m of missions) {
      if (m.state === 'done') void awardXp('mission', `${today}:${m.id}`, m.xp);
    }
  }, [loaded, enabled, missions, today]);

  // Metas, presupuestos, cuotas y tarjetas
  useEffect(() => {
    if (!loaded || !enabled) return;
    for (const g of finance.savingsGoals ?? []) {
      void awardXp('create_goal', g.id);
      if (g.targetAmount > 0 && g.savedAmount >= g.targetAmount) void awardXp('goal_completed', g.id);
    }
    for (const b of finance.monthlyBudgets ?? []) void awardXp('create_budget', b.id);
    for (const d of finance.installmentDebts ?? []) {
      const done = d.remainingBalance <= 0.005 || (d.installmentsTotal > 0 && d.installmentsPaid >= d.installmentsTotal);
      if (done) void awardXp('installment_done', d.id);
    }
    const cards = (finance.accounts ?? []).filter((a) => a.type === 'credit' && (a.creditLimit ?? 0) > 0 && !a.isOtherPerson);
    if (cards.length > 0 && cards.every((a) => Math.abs(a.balance) / (a.creditLimit as number) < 0.1)) {
      void awardXp('credit_shield', today.slice(0, 7)); // una vez por mes
    }
  }, [loaded, enabled, finance.savingsGoals, finance.monthlyBudgets, finance.installmentDebts, finance.accounts, today]);

  /* ── Derivados ── */
  const total = useMemo(() => sumXp(events), [events]);
  const level = useMemo(() => (loaded ? levelFromXp(total) : EMPTY_LEVEL), [loaded, total]);
  const streak = useMemo(() => currentStreak(events, today), [events, today]);
  const badges: BadgeView[] = useMemo(() => {
    const p = badgeProgress(events);
    return BADGES.map((b) => ({ ...b, progress: Math.min(p[b.id as BadgeId], b.goal), earned: p[b.id as BadgeId] >= b.goal }));
  }, [events]);
  const xpToday = useMemo(() => events.filter((e) => e.day === today).reduce((s, e) => s + e.xp, 0), [events, today]);
  const xpThisMonth = useMemo(
    () => events.filter((e) => e.day.startsWith(today.slice(0, 7))).reduce((s, e) => s + e.xp, 0),
    [events, today]
  );

  const dismissLevelUp = useCallback(() => setLevelUp(null), []);

  const value: GameCtx = {
    enabled,
    loaded,
    events,
    level,
    streak,
    missions,
    missionsDone: missions.filter((m) => m.state === 'done').length,
    hoursLeft: hoursLeftToday(),
    badges,
    earnedCount: badges.filter((b) => b.earned).length,
    next: nextReward(level.level),
    xpToday,
    xpThisMonth,
    lastGain: enabled ? lastGain : null,
    levelUp: enabled ? levelUp : null,
    dismissLevelUp,
    award: awardXp,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame(): GameCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useGame debe usarse dentro de GameProvider');
  return ctx;
}

function sumXp(events: XpEvent[]): number {
  return events.reduce((s, e) => s + e.xp, 0);
}

function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}
